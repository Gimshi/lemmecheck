"""Build the static architectural shell of the lemmecheck room in Blender.

Run headless:
    blender --background --python blender/build_shell.py
    blender --background --python blender/build_shell.py -- --no-render

Coordinates are real-world meters, Z up in Blender, -Y is the open front side.
glTF export converts to Y up. The script is deterministic: it starts from an
empty scene and rebuilds every mesh, material, UV layer, slot empty, and the
preview camera.

Outputs:
    blender/room_shell.blend           editable shell with slots and preview rig
    blender/room_shell.glb             Y-up glTF of shell meshes and slot empties
    blender/room_shell_preview.png     fast preview from the reference viewpoint

Geometry comes from the dimensions below. Slot positions come from
room_manifest.json so the shell and gameplay code share one list of anchors.
"""

from __future__ import annotations

import json
import math
import sys
from pathlib import Path

import bmesh
import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parent.parent
BLENDER_DIR = ROOT / "blender"
MANIFEST_PATH = ROOT / "room_manifest.json"
BLEND_PATH = BLENDER_DIR / "room_shell.blend"
GLB_PATH = BLENDER_DIR / "room_shell.glb"
PREVIEW_PATH = BLENDER_DIR / "room_shell_preview.png"

# ---------------------------------------------------------------------------
# Dimensions (meters)
# ---------------------------------------------------------------------------
X_MIN, X_MAX = -1.10, 1.10          # interior width 2.20 m
Y_FRONT, Y_BACK = -1.80, 1.80       # interior depth 3.60 m (open front side)
Z_FLOOR, Z_CEIL = 0.0, 2.65         # interior height 2.65 m
WALL_T = 0.12                       # wall thickness built outward

# Window opening on the right wall (X = +1.10).
WIN_Y0, WIN_Y1 = -1.00, 1.30        # 2.30 m wide along Y
WIN_Z0, WIN_Z1 = 0.80, 2.40         # sill and head height
FRAME_W = 0.06                      # outer frame member width
FRAME_D = 0.07                      # frame depth (X)
MULLION_Y0, MULLION_Y1 = -0.475, -0.425   # 50 mm mullion near the front pane
GLASS_X = 1.135
INSET = 0.001                       # hairline gap so surfaces never z-fight

# Left wall floating shelves (X = -1.10).
SHELF_DEPTH = 0.20
SHELF_T = 0.03
SHELF_UPPER = {"y0": 0.62, "y1": 1.62, "top": 1.35}
SHELF_LOWER = {"y0": 0.30, "y1": 1.62, "top": 1.00}

# Back wall cabinet base (Y = +1.80).
CAB_Y0, CAB_Y1 = 1.38, 1.80         # 0.42 m deep
CAB_Z0, CAB_Z1 = 0.06, 0.78         # carcass, top at 0.78
CAB_FRONT_T = 0.02                  # door and drawer fronts
CAB_CARCASS_Y0 = CAB_Y0 + CAB_FRONT_T

# Bookshelf on top of the cabinet (4 tiers, top at 2.05).
BS_X0, BS_X1 = -1.02, 1.02
BS_Y0, BS_Y1 = 1.50, 1.80
BS_Z0, BS_Z1 = 0.78, 2.05
BS_PANEL = 0.035                    # side and top panel thickness
BS_SHELF = 0.028                    # shelf thickness
BS_DIVIDER = 0.04
BS_BACK = 0.012
BS_TIER_CLEAR = (BS_Z1 - BS_PANEL - BS_Z0 - 3 * BS_SHELF) / 4.0
BS_SHELF_BOTTOMS = [BS_Z0 + k * (BS_TIER_CLEAR + BS_SHELF) for k in (1, 2, 3)]

# Curved desk along the right wall.
DESK_Y0, DESK_Y1 = -1.55, 1.38
DESK_TOP_Z = 0.74
DESK_T = 0.04
DESK_DEPTH_BACK = 0.68
DESK_DEPTH_MID = 0.50
DESK_DEPTH_FRONT = 0.68
DESK_WALL_X = X_MAX - INSET

# Exterior backdrop, about 1.5 m outside the window wall.
BACKDROP_CENTER = (0.60, 0.15)
BACKDROP_RADIUS = 2.00
BACKDROP_ARC = math.radians(88.0)
BACKDROP_Z0, BACKDROP_Z1 = -0.50, 4.20

UV0 = "UVMap"
UV1 = "UVMap_Lightmap"
LM_MARGIN = 0.010                   # 10 mm pack margin, inside the 8-15 mm spec

PREVIEW_OBJ_NAMES = {"Preview_Camera", "Preview_WindowSun", "Preview_DeskLamp", "Preview_Fill", "Preview_Bounce"}


# ---------------------------------------------------------------------------
# Small helpers
# ---------------------------------------------------------------------------
def log(message: str) -> None:
    print(f"[build_shell] {message}", flush=True)


def desk_depth(y: float) -> float:
    """Depth of the desk from the right wall: wide at both ends, narrow mid."""
    t = (y - DESK_Y0) / (DESK_Y1 - DESK_Y0)
    c = math.cos(math.pi * t)
    return DESK_DEPTH_MID + (DESK_DEPTH_BACK - DESK_DEPTH_MID) * (c * c)


def collection(name: str) -> bpy.types.Collection:
    coll = bpy.data.collections.get(name)
    if coll is None:
        coll = bpy.data.collections.new(name)
        bpy.context.scene.collection.children.link(coll)
    return coll


def upright_box(bm: bmesh.types.BMesh, x0, x1, y0, y1, z0, z1) -> None:
    """Append a closed box to a bmesh with outward normals."""
    verts = [
        bm.verts.new((x0, y0, z0)),
        bm.verts.new((x1, y0, z0)),
        bm.verts.new((x1, y1, z0)),
        bm.verts.new((x0, y1, z0)),
        bm.verts.new((x0, y0, z1)),
        bm.verts.new((x1, y0, z1)),
        bm.verts.new((x1, y1, z1)),
        bm.verts.new((x0, y1, z1)),
    ]
    for idx in ((0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)):
        bm.faces.new([verts[i] for i in idx])


def finish_mesh(
    name: str,
    verts,
    faces,
    material: bpy.types.Material,
    coll: bpy.types.Collection,
    *,
    recalc: bool = True,
    bevel: float = 0.0,
    bevel_segments: int = 2,
    bevel_angle: float = 40.0,
    smooth: bool = False,
) -> bpy.types.Object:
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([tuple(v) for v in verts], [], [tuple(f) for f in faces])
    mesh.validate(verbose=False)
    mesh.update()

    bm = bmesh.new()
    bm.from_mesh(mesh)
    if recalc:
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new(name, mesh)
    coll.objects.link(obj)
    if material is not None:
        mesh.materials.append(material)
    for poly in mesh.polygons:
        poly.use_smooth = smooth
    if bevel > 0.0:
        apply_bevel(obj, bevel, bevel_segments, bevel_angle)
    return obj


def apply_bevel(obj: bpy.types.Object, width: float, segments: int = 2, angle: float = 40.0) -> None:
    mod = obj.modifiers.new("EdgeBevel", "BEVEL")
    mod.width = width
    mod.segments = segments
    mod.limit_method = "ANGLE"
    mod.angle_limit = math.radians(angle)
    mod.use_clamp_overlap = True
    apply_modifier(obj, mod.name)


def apply_modifier(obj: bpy.types.Object, name: str) -> None:
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    result = bpy.ops.object.modifier_apply(modifier=name)
    if "FINISHED" not in result:
        raise RuntimeError(f"modifier {name} failed on {obj.name}: {result}")


def box(
    name: str,
    x0,
    x1,
    y0,
    y1,
    z0,
    z1,
    material,
    coll,
    *,
    bevel: float = 0.0,
    bevel_segments: int = 2,
    bevel_angle: float = 40.0,
    smooth: bool = False,
) -> bpy.types.Object:
    bm = bmesh.new()
    upright_box(bm, x0, x1, y0, y1, z0, z1)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    coll.objects.link(obj)
    if material is not None:
        mesh.materials.append(material)
    for poly in mesh.polygons:
        poly.use_smooth = smooth
    if bevel > 0.0:
        apply_bevel(obj, bevel, bevel_segments, bevel_angle)
    return obj


def ring_prism(
    name: str,
    outer: tuple[float, float, float, float],
    inner: tuple[float, float, float, float],
    x0: float,
    x1: float,
    material,
    coll,
    *,
    bevel: float = 0.0,
    bevel_segments: int = 2,
    bevel_angle: float = 40.0,
    smooth: bool = True,
) -> bpy.types.Object:
    """Extrude a rectangular ring in the YZ plane from x0 to x1 (window walls)."""
    oy0, oy1, oz0, oz1 = outer
    iy0, iy1, iz0, iz1 = inner
    oc = [(oy0, oz0), (oy1, oz0), (oy1, oz1), (oy0, oz1)]
    ic = [(iy0, iz0), (iy1, iz0), (iy1, iz1), (iy0, iz1)]
    verts = []
    for x in (x0, x1):
        verts += [(x, y, z) for y, z in oc]
        verts += [(x, y, z) for y, z in ic]
    # indices: outer x0 -> 0..3, outer x1 -> 4..7, inner x0 -> 8..11, inner x1 -> 12..15
    faces = []
    for i in range(4):
        j = (i + 1) % 4
        faces.append((i, j, 8 + j, 8 + i))                       # x0 face
        faces.append((4 + i, 12 + i, 12 + j, 4 + j))             # x1 face
        faces.append((i, 4 + i, 4 + j, j))                       # outer perimeter
        faces.append((8 + i, 8 + j, 12 + j, 12 + i))             # inner reveal
    return finish_mesh(
        name,
        verts,
        faces,
        material,
        coll,
        recalc=True,
        bevel=bevel,
        bevel_segments=bevel_segments,
        bevel_angle=bevel_angle,
        smooth=smooth,
    )


def quad(name, corners, material, coll) -> bpy.types.Object:
    return finish_mesh(name, corners, [(0, 1, 2, 3)], material, coll, recalc=False)


# ---------------------------------------------------------------------------
# Materials (procedural PBR starts; baked texture maps come in a later task)
# ---------------------------------------------------------------------------
def mix_color(nt, fac_socket, a_socket, b_socket):
    """Color mix node that works across ShaderNodeMix in Blender 4.x and 5.x."""
    node = nt.nodes.new("ShaderNodeMix")
    node.data_type = "RGBA"
    node.blend_type = "MIX"
    links = nt.links
    if fac_socket is not None:
        links.new(fac_socket, node.inputs[0])
    if a_socket is not None:
        links.new(a_socket, node.inputs[6])
    if b_socket is not None:
        links.new(b_socket, node.inputs[7])
    return node


def set_ramp(ramp_node, stops):
    ramp = ramp_node.color_ramp
    while len(ramp.elements) > 1:
        ramp.elements.remove(ramp.elements[-1])
    ramp.elements[0].position = stops[0][0]
    ramp.elements[0].color = stops[0][1]
    for pos, col in stops[1:]:
        el = ramp.elements.new(pos)
        el.color = col


def new_principled(name: str):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    return mat, nt, bsdf


def make_wood(name: str, dark, mid, light, *, scale=(2.2, 0.55, 2.2), rough=(0.34, 0.5), grain_scale=2.4):
    """Warm knotted wood: distorted wave bands for grain, noise for pores.

    Texture coordinates are object space, so the grain follows each piece.
    """
    mat, nt, bsdf = new_principled(name)
    nodes, links = nt.nodes, nt.links

    tc = nodes.new("ShaderNodeTexCoord")
    mp = nodes.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = scale
    links.new(tc.outputs["Object"], mp.inputs["Vector"])

    wave = nodes.new("ShaderNodeTexWave")
    wave.wave_type = "BANDS"
    wave.bands_direction = "X"
    wave.inputs["Scale"].default_value = grain_scale
    wave.inputs["Distortion"].default_value = 4.2
    wave.inputs["Detail"].default_value = 3.0
    wave.inputs["Detail Scale"].default_value = 1.4
    wave.inputs["Detail Roughness"].default_value = 0.62
    links.new(mp.outputs["Vector"], wave.inputs["Vector"])

    ramp = nodes.new("ShaderNodeValToRGB")
    set_ramp(ramp, [(0.05, (*dark, 1.0)), (0.5, (*mid, 1.0)), (0.95, (*light, 1.0))])
    links.new(wave.outputs["Fac"], ramp.inputs["Fac"])
    links.new(ramp.outputs["Color"], bsdf.inputs["Base Color"])

    # Fine pores darken the color slightly and break up roughness.
    pores = nodes.new("ShaderNodeTexNoise")
    pores.inputs["Scale"].default_value = 46.0
    pores.inputs["Detail"].default_value = 3.0
    pores.inputs["Roughness"].default_value = 0.65
    links.new(mp.outputs["Vector"], pores.inputs["Vector"])

    pore_mix = mix_color(nt, None, ramp.outputs["Color"], None)
    pore_mix.inputs[0].default_value = 0.0
    pore_ramp = nodes.new("ShaderNodeValToRGB")
    set_ramp(pore_ramp, [(0.25, (0.55, 0.5, 0.45, 1.0)), (0.75, (1.0, 1.0, 1.0, 1.0))])
    links.new(pores.outputs["Fac"], pore_ramp.inputs["Fac"])
    pore_mix.blend_type = "MULTIPLY"
    pore_mix.inputs[0].default_value = 0.22
    links.new(ramp.outputs["Color"], pore_mix.inputs[6])
    links.new(pore_ramp.outputs["Color"], pore_mix.inputs[7])
    links.new(pore_mix.outputs[2], bsdf.inputs["Base Color"])

    rough_map = nodes.new("ShaderNodeMapRange")
    rough_map.inputs["From Min"].default_value = 0.2
    rough_map.inputs["From Max"].default_value = 0.8
    rough_map.inputs["To Min"].default_value = rough[0]
    rough_map.inputs["To Max"].default_value = rough[1]
    links.new(wave.outputs["Fac"], rough_map.inputs["Value"])
    links.new(rough_map.outputs["Result"], bsdf.inputs["Roughness"])

    bump = nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.07
    bump.inputs["Distance"].default_value = 0.0015
    links.new(pores.outputs["Fac"], bump.inputs["Height"])
    links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])

    bsdf.inputs["Metallic"].default_value = 0.0
    bsdf.inputs["IOR"].default_value = 1.5
    return mat


def make_floor_planks(name: str):
    """Wood plank floor. UV0 is in meters, so planks have real-world size."""
    mat, nt, bsdf = new_principled(name)
    nodes, links = nt.nodes, nt.links

    tc = nodes.new("ShaderNodeTexCoord")
    mp = nodes.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (1.0, 2.0, 1.0)
    mp.inputs["Rotation"].default_value = (0.0, 0.0, math.radians(90.0))
    links.new(tc.outputs["UV"], mp.inputs["Vector"])

    brick = nodes.new("ShaderNodeTexBrick")
    brick.offset = 0.5
    brick.offset_frequency = 2
    brick.squash = 1.0
    brick.inputs["Color1"].default_value = (0.235, 0.11, 0.045, 1.0)
    brick.inputs["Color2"].default_value = (0.315, 0.16, 0.068, 1.0)
    brick.inputs["Mortar"].default_value = (0.07, 0.035, 0.016, 1.0)
    brick.inputs["Scale"].default_value = 1.0
    brick.inputs["Mortar Size"].default_value = 0.0016
    brick.inputs["Mortar Smooth"].default_value = 0.35
    brick.inputs["Bias"].default_value = 0.0
    brick.inputs["Brick Width"].default_value = 0.42
    brick.inputs["Row Height"].default_value = 0.25
    links.new(mp.outputs["Vector"], brick.inputs["Vector"])

    grain_map = nodes.new("ShaderNodeMapping")
    grain_map.inputs["Scale"].default_value = (9.0, 1.1, 1.0)
    links.new(tc.outputs["UV"], grain_map.inputs["Vector"])
    grain = nodes.new("ShaderNodeTexNoise")
    grain.inputs["Scale"].default_value = 3.0
    grain.inputs["Detail"].default_value = 5.0
    grain.inputs["Roughness"].default_value = 0.6
    grain.inputs["Distortion"].default_value = 0.8
    links.new(grain_map.outputs["Vector"], grain.inputs["Vector"])
    grain_ramp = nodes.new("ShaderNodeValToRGB")
    set_ramp(grain_ramp, [(0.28, (0.58, 0.5, 0.44, 1.0)), (0.72, (1.0, 1.0, 1.0, 1.0))])
    links.new(grain.outputs["Fac"], grain_ramp.inputs["Fac"])

    grain_mix = mix_color(nt, None, brick.outputs["Color"], grain_ramp.outputs["Color"])
    grain_mix.blend_type = "MULTIPLY"
    grain_mix.inputs[0].default_value = 0.55
    links.new(brick.outputs["Color"], grain_mix.inputs[6])
    links.new(grain_ramp.outputs["Color"], grain_mix.inputs[7])

    # Darken plank gaps slightly more than the brick mortar color.
    mortar_mix = mix_color(nt, brick.outputs["Fac"], grain_mix.outputs[2], None)
    mortar_mix.blend_type = "MIX"
    mortar_mix.inputs[7].default_value = (0.065, 0.03, 0.013, 1.0)
    links.new(brick.outputs["Fac"], mortar_mix.inputs[0])
    links.new(grain_mix.outputs[2], mortar_mix.inputs[6])
    links.new(mortar_mix.outputs[2], bsdf.inputs["Base Color"])

    rough = nodes.new("ShaderNodeMapRange")
    rough.inputs["From Min"].default_value = 0.2
    rough.inputs["From Max"].default_value = 0.8
    rough.inputs["To Min"].default_value = 0.36
    rough.inputs["To Max"].default_value = 0.55
    links.new(grain.outputs["Fac"], rough.inputs["Value"])
    links.new(rough.outputs["Result"], bsdf.inputs["Roughness"])

    # Bump: grain relief plus recessed seams.
    gap_ramp = nodes.new("ShaderNodeMapRange")
    gap_ramp.inputs["To Min"].default_value = 0.12
    gap_ramp.inputs["To Max"].default_value = 0.0
    links.new(brick.outputs["Fac"], gap_ramp.inputs["Value"])
    height = nodes.new("ShaderNodeMath")
    height.operation = "ADD"
    links.new(grain.outputs["Fac"], height.inputs[0])
    links.new(gap_ramp.outputs["Result"], height.inputs[1])
    bump = nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.12
    bump.inputs["Distance"].default_value = 0.002
    links.new(height.outputs["Value"], bump.inputs["Height"])
    links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])

    bsdf.inputs["Metallic"].default_value = 0.0
    bsdf.inputs["IOR"].default_value = 1.5
    return mat


def make_plaster(name: str, base=(0.86, 0.83, 0.78)):
    mat, nt, bsdf = new_principled(name)
    nodes, links = nt.nodes, nt.links
    tc = nodes.new("ShaderNodeTexCoord")
    noise = nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 2.6
    noise.inputs["Detail"].default_value = 4.0
    noise.inputs["Roughness"].default_value = 0.55
    links.new(tc.outputs["Object"], noise.inputs["Vector"])
    ramp = nodes.new("ShaderNodeValToRGB")
    lo = tuple(max(0.0, c * 0.94) for c in base) + (1.0,)
    hi = tuple(min(1.0, c * 1.03) for c in base) + (1.0,)
    set_ramp(ramp, [(0.3, lo), (0.72, hi)])
    links.new(noise.outputs["Fac"], ramp.inputs["Fac"])
    links.new(ramp.outputs["Color"], bsdf.inputs["Base Color"])

    fine = nodes.new("ShaderNodeTexNoise")
    fine.inputs["Scale"].default_value = 140.0
    fine.inputs["Detail"].default_value = 2.0
    links.new(tc.outputs["Object"], fine.inputs["Vector"])
    bump = nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.06
    bump.inputs["Distance"].default_value = 0.0012
    links.new(fine.outputs["Fac"], bump.inputs["Height"])
    links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])

    bsdf.inputs["Metallic"].default_value = 0.0
    bsdf.inputs["Roughness"].default_value = 0.9
    bsdf.inputs["Specular IOR Level"].default_value = 0.35
    return mat


def make_aluminum_black(name: str):
    mat, nt, bsdf = new_principled(name)
    nodes, links = nt.nodes, nt.links
    tc = nodes.new("ShaderNodeTexCoord")
    noise = nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 260.0
    noise.inputs["Detail"].default_value = 2.0
    links.new(tc.outputs["Object"], noise.inputs["Vector"])
    rough = nodes.new("ShaderNodeMapRange")
    rough.inputs["To Min"].default_value = 0.36
    rough.inputs["To Max"].default_value = 0.5
    links.new(noise.outputs["Fac"], rough.inputs["Value"])
    links.new(rough.outputs["Result"], bsdf.inputs["Roughness"])
    bump = nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.05
    bump.inputs["Distance"].default_value = 0.0006
    links.new(noise.outputs["Fac"], bump.inputs["Height"])
    links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    bsdf.inputs["Base Color"].default_value = (0.018, 0.019, 0.022, 1.0)
    bsdf.inputs["Metallic"].default_value = 1.0
    bsdf.inputs["IOR"].default_value = 1.45
    return mat


def make_glass(name: str):
    mat, nt, bsdf = new_principled(name)
    bsdf.inputs["Base Color"].default_value = (0.72, 0.84, 0.88, 1.0)
    bsdf.inputs["Metallic"].default_value = 0.0
    bsdf.inputs["Roughness"].default_value = 0.03
    bsdf.inputs["IOR"].default_value = 1.45
    bsdf.inputs["Alpha"].default_value = 0.16
    bsdf.inputs["Transmission Weight"].default_value = 1.0
    for attr, value in (("blend_method", "BLEND"), ("surface_render_method", "BLENDED")):
        if hasattr(mat, attr):
            try:
                setattr(mat, attr, value)
            except Exception:
                pass
    return mat


def make_backdrop_placeholder(name: str):
    """Stand-in backdrop material: sky-to-foliage gradient. Final view comes later."""
    mat, nt, bsdf = new_principled(name)
    nodes, links = nt.nodes, nt.links
    tc = nodes.new("ShaderNodeTexCoord")
    sep = nodes.new("ShaderNodeSeparateXYZ")
    links.new(tc.outputs["UV"], sep.inputs["Vector"])
    ramp = nodes.new("ShaderNodeValToRGB")
    set_ramp(
        ramp,
        [
            (0.0, (0.035, 0.10, 0.045, 1.0)),
            (0.42, (0.09, 0.21, 0.08, 1.0)),
            (0.56, (0.16, 0.32, 0.24, 1.0)),
            (0.64, (0.86, 0.78, 0.66, 1.0)),
            (0.82, (0.42, 0.66, 0.90, 1.0)),
            (1.0, (0.24, 0.50, 0.84, 1.0)),
        ],
    )
    links.new(sep.outputs["Y"], ramp.inputs["Fac"])
    noise = nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 5.0
    noise.inputs["Detail"].default_value = 5.0
    links.new(tc.outputs["UV"], noise.inputs["Vector"])
    leaves = nodes.new("ShaderNodeValToRGB")
    set_ramp(leaves, [(0.45, (1.0, 1.0, 1.0, 1.0)), (0.62, (0.55, 0.68, 0.56, 1.0))])
    links.new(noise.outputs["Fac"], leaves.inputs["Fac"])
    mix = mix_color(nt, None, ramp.outputs["Color"], leaves.outputs["Color"])
    mix.blend_type = "MULTIPLY"
    mix.inputs[0].default_value = 0.75
    links.new(ramp.outputs["Color"], mix.inputs[6])
    links.new(leaves.outputs["Color"], mix.inputs[7])
    links.new(mix.outputs[2], bsdf.inputs["Base Color"])
    links.new(mix.outputs[2], bsdf.inputs["Emission Color"])
    bsdf.inputs["Emission Strength"].default_value = 0.9
    bsdf.inputs["Roughness"].default_value = 1.0
    bsdf.inputs["Specular IOR Level"].default_value = 0.0
    return mat


# ---------------------------------------------------------------------------
# Scene build
# ---------------------------------------------------------------------------
def build_materials():
    wood = make_wood("M_Wood_WarmKnot", dark=(0.25, 0.115, 0.048), mid=(0.37, 0.195, 0.085), light=(0.47, 0.265, 0.12))
    wood_dark = make_wood("M_Wood_DarkTrim", dark=(0.13, 0.065, 0.03), mid=(0.21, 0.11, 0.05), light=(0.29, 0.16, 0.075), scale=(3.0, 0.5, 3.0))
    floor = make_floor_planks("M_Wood_FloorPlanks")
    plaster = make_plaster("M_Plaster_OffWhite")
    aluminum = make_aluminum_black("M_Aluminum_MatteBlack")
    glass = make_glass("M_Window_Glass")
    backdrop = make_backdrop_placeholder("M_Exterior_Backdrop_Placeholder")
    return {
        "wood": wood,
        "wood_dark": wood_dark,
        "floor": floor,
        "plaster": plaster,
        "aluminum": aluminum,
        "glass": glass,
        "backdrop": backdrop,
    }


def build_room_shell(coll, mats):
    objs = []

    # Floor: high-resolution grid with sub-millimeter height variation.
    nx, ny = 40, 64
    fx0, fx1 = X_MIN - WALL_T, X_MAX + WALL_T
    fy0, fy1 = Y_FRONT, Y_BACK + WALL_T
    verts, faces = [], []
    for iy in range(ny + 1):
        y = fy0 + (fy1 - fy0) * iy / ny
        for ix in range(nx + 1):
            x = fx0 + (fx1 - fx0) * ix / nx
            z = Z_FLOOR + 0.00035 * (math.sin(x * 11.3 + y * 2.1) + 0.5 * math.sin(x * 5.7 - y * 13.9))
            verts.append((x, y, z))
    for iy in range(ny):
        for ix in range(nx):
            a = iy * (nx + 1) + ix
            faces.append((a, a + nx + 1, a + nx + 2, a + 1))
    objs.append(finish_mesh("mesh_floor", verts, faces, mats["floor"], coll, recalc=False, smooth=True))

    # Ceiling: single plane facing down at Z = 2.65.
    objs.append(
        quad(
            "mesh_ceiling",
            [(X_MIN - WALL_T, Y_FRONT, Z_CEIL), (X_MIN - WALL_T, Y_BACK + WALL_T, Z_CEIL),
             (X_MAX + WALL_T, Y_BACK + WALL_T, Z_CEIL), (X_MAX + WALL_T, Y_FRONT, Z_CEIL)],
            mats["plaster"],
            coll,
        )
    )

    # Left wall (X = -1.10 interior face).
    objs.append(box("mesh_wall_left", X_MIN - WALL_T, X_MIN, Y_FRONT, Y_BACK, Z_FLOOR, Z_CEIL, mats["plaster"], coll))

    # Back wall (Y = +1.80 interior face).
    objs.append(box("mesh_wall_back", X_MIN - WALL_T, X_MAX + WALL_T, Y_BACK, Y_BACK + WALL_T, Z_FLOOR, Z_CEIL, mats["plaster"], coll))

    # Right wall: one watertight ring with the window cutout.
    objs.append(
        ring_prism(
            "mesh_wall_right",
            (Y_FRONT, Y_BACK, Z_FLOOR, Z_CEIL),
            (WIN_Y0, WIN_Y1, WIN_Z0, WIN_Z1),
            X_MAX,
            X_MAX + WALL_T,
            mats["plaster"],
            coll,
            smooth=False,
        )
    )

    # Floating shelves on the left wall.
    for name, spec in (("mesh_shelf_upper", SHELF_UPPER), ("mesh_shelf_lower", SHELF_LOWER)):
        objs.append(
            box(
                name,
                X_MIN + INSET,
                X_MIN + SHELF_DEPTH,
                spec["y0"],
                spec["y1"],
                spec["top"] - SHELF_T,
                spec["top"],
                mats["wood"],
                coll,
                bevel=0.003,
                bevel_segments=3,
            )
        )

    # Back cabinet: carcass, plinth, four door fronts.
    objs.append(
        box("mesh_cabinet_carcass", X_MIN, X_MAX - INSET, CAB_CARCASS_Y0, Y_BACK - INSET, CAB_Z0, CAB_Z1, mats["wood"], coll, bevel=0.003)
    )
    objs.append(
        box("mesh_cabinet_plinth", X_MIN + 0.03, X_MAX - 0.03, CAB_CARCASS_Y0 + 0.04, Y_BACK - INSET, 0.0, CAB_Z0, mats["wood_dark"], coll, bevel=0.002)
    )
    gap, margin = 0.004, 0.008
    span = (X_MAX - INSET - margin) - (X_MIN + margin)
    front_w = (span - 3 * gap) / 4.0
    for i in range(4):
        x0 = X_MIN + margin + i * (front_w + gap)
        objs.append(
            box(
                f"mesh_cabinet_front_{i + 1}",
                x0,
                x0 + front_w,
                CAB_Y0,
                CAB_CARCASS_Y0,
                CAB_Z0 + 0.012,
                CAB_Z1 - 0.010,
                mats["wood"],
                coll,
                bevel=0.002,
            )
        )

    # Bookshelf on the cabinet top: sides, top, divider, back, three shelves = 4 tiers.
    bs_y1 = Y_BACK - INSET
    objs.append(box("mesh_bookshelf_side_l", BS_X0, BS_X0 + BS_PANEL, BS_Y0, bs_y1, BS_Z0, BS_Z1, mats["wood"], coll, bevel=0.0025))
    objs.append(box("mesh_bookshelf_side_r", BS_X1 - BS_PANEL, BS_X1, BS_Y0, bs_y1, BS_Z0, BS_Z1, mats["wood"], coll, bevel=0.0025))
    objs.append(box("mesh_bookshelf_top", BS_X0, BS_X1, BS_Y0, bs_y1, BS_Z1 - BS_PANEL, BS_Z1, mats["wood"], coll, bevel=0.0025))
    objs.append(box("mesh_bookshelf_divider", -BS_DIVIDER / 2, BS_DIVIDER / 2, BS_Y0 + 0.006, Y_BACK - BS_BACK - 0.002, BS_Z0, BS_Z1 - BS_PANEL, mats["wood"], coll, bevel=0.002))
    objs.append(box("mesh_bookshelf_back", BS_X0, BS_X1, Y_BACK - BS_BACK - 0.002, Y_BACK - 0.002, BS_Z0, BS_Z1, mats["wood_dark"], coll))
    for i, zb in enumerate(BS_SHELF_BOTTOMS, start=1):
        objs.append(
            box(
                f"mesh_bookshelf_shelf_{i}",
                BS_X0 + BS_PANEL,
                BS_X1 - BS_PANEL,
                BS_Y0 + 0.01,
                Y_BACK - BS_BACK - 0.002,
                zb,
                zb + BS_SHELF,
                mats["wood"],
                coll,
                bevel=0.002,
            )
        )

    # Window: black aluminum outer frame ring, vertical mullion, separate glass.
    objs.append(
        ring_prism(
            "mesh_window_frame",
            (WIN_Y0, WIN_Y1, WIN_Z0, WIN_Z1),
            (WIN_Y0 + FRAME_W, WIN_Y1 - FRAME_W, WIN_Z0 + FRAME_W, WIN_Z1 - FRAME_W),
            X_MAX,
            X_MAX + FRAME_D,
            mats["aluminum"],
            coll,
            bevel=0.002,
            bevel_segments=2,
        )
    )
    objs.append(
        box(
            "mesh_window_mullion",
            X_MAX + 0.015,
            X_MAX + 0.065,
            MULLION_Y0,
            MULLION_Y1,
            WIN_Z0 + FRAME_W,
            WIN_Z1 - FRAME_W,
            mats["aluminum"],
            coll,
            bevel=0.002,
        )
    )
    gy0, gy1, gz0, gz1 = WIN_Y0 + FRAME_W, WIN_Y1 - FRAME_W, WIN_Z0 + FRAME_W, WIN_Z1 - FRAME_W
    glass = quad(
        "mesh_window_glass",
        [(GLASS_X, gy0, gz0), (GLASS_X, gy0, gz1), (GLASS_X, gy1, gz1), (GLASS_X, gy1, gz0)],
        mats["glass"],
        coll,
    )
    glass.visible_shadow = False
    glass["casts_shadow"] = False
    objs.append(glass)

    # Curved desk top: grid top and bottom with a welded rim, then a 3 mm bevel.
    rows, cols = 48, 6
    top_verts, top_faces = [], []
    for i in range(rows + 1):
        y = DESK_Y0 + (DESK_Y1 - DESK_Y0) * i / rows
        depth = desk_depth(y)
        for j in range(cols + 1):
            x = DESK_WALL_X - depth * j / cols
            top_verts.append((x, y, DESK_TOP_Z))
    for i in range(rows + 1):
        for j in range(cols + 1):
            top_verts.append((top_verts[i * (cols + 1) + j][0], top_verts[i * (cols + 1) + j][1], DESK_TOP_Z - DESK_T))
    stride = (rows + 1) * (cols + 1)
    tv = top_verts
    tf = []

    def ti(i, j, bottom=False):
        return (stride if bottom else 0) + i * (cols + 1) + j

    for i in range(rows):
        for j in range(cols):
            tf.append((ti(i, j), ti(i + 1, j), ti(i + 1, j + 1), ti(i, j + 1)))
            tf.append((ti(i, j, True), ti(i, j + 1, True), ti(i + 1, j + 1, True), ti(i + 1, j, True)))
    for i in range(rows):
        tf.append((ti(i, cols), ti(i + 1, cols), ti(i + 1, cols, True), ti(i, cols, True)))        # curved front
        tf.append((ti(i, 0), ti(i, 0, True), ti(i + 1, 0, True), ti(i + 1, 0)))                    # wall side
    for j in range(cols):
        tf.append((ti(0, j), ti(0, j, True), ti(0, j + 1, True), ti(0, j + 1)))                    # foreground end
        tf.append((ti(rows, j), ti(rows, j + 1), ti(rows, j + 1, True), ti(rows, j, True)))        # back end
    objs.append(finish_mesh("mesh_desk_top", tv, tf, mats["wood"], coll, recalc=True, bevel=0.003, bevel_segments=2, bevel_angle=35.0))

    # Under-desk drawer unit near the far end, facing the room (-X).
    objs.append(box("mesh_desk_drawer_unit", 0.68, DESK_WALL_X, 0.62, 1.30, 0.06, DESK_TOP_Z - DESK_T, mats["wood"], coll, bevel=0.0025))
    objs.append(box("mesh_desk_drawer_plinth", 0.71, DESK_WALL_X, 0.64, 1.30, 0.0, 0.06, mats["wood_dark"], coll, bevel=0.002))
    for name, z0, z1 in (("mesh_desk_drawer_front_lower", 0.085, 0.36), ("mesh_desk_drawer_front_upper", 0.38, 0.675)):
        objs.append(box(name, 0.662, 0.68, 0.635, 1.285, z0, z1, mats["wood"], coll, bevel=0.002))
    # Foreground end panel leg, inset 2 mm behind the desk's front edge.
    end_x0 = DESK_WALL_X - desk_depth(-1.55) + 0.006
    objs.append(box("mesh_desk_end_panel", end_x0, DESK_WALL_X, -1.548, -1.508, 0.0, DESK_TOP_Z - DESK_T, mats["wood"], coll, bevel=0.002))

    # Exterior backdrop: curved sheet about 1.5 m outside the window wall.
    seg_a, seg_z = 32, 6
    xc, yc = BACKDROP_CENTER
    bverts, bfaces = [], []
    for iz in range(seg_z + 1):
        z = BACKDROP_Z0 + (BACKDROP_Z1 - BACKDROP_Z0) * iz / seg_z
        for ia in range(seg_a + 1):
            a = -BACKDROP_ARC / 2 + BACKDROP_ARC * ia / seg_a
            bverts.append((xc + BACKDROP_RADIUS * math.cos(a), yc + BACKDROP_RADIUS * math.sin(a), z))
    for iz in range(seg_z):
        for ia in range(seg_a):
            a = iz * (seg_a + 1) + ia
            b = a + seg_a + 1
            # Inward-facing (toward the room) winding.
            bfaces.append((a, a + 1, b + 1, b))
    backdrop = finish_mesh("mesh_exterior_backdrop", bverts, bfaces, mats["backdrop"], coll, recalc=False, smooth=True)
    bmesh_fix = bmesh.new()
    bmesh_fix.from_mesh(backdrop.data)
    uv_layer = bmesh_fix.loops.layers.uv.new(UV0)
    for face in bmesh_fix.faces:
        for loop in face.loops:
            co = loop.vert.co
            angle = math.atan2(co.y - yc, co.x - xc)
            u = (angle + BACKDROP_ARC / 2) / BACKDROP_ARC
            v = (co.z - BACKDROP_Z0) / (BACKDROP_Z1 - BACKDROP_Z0)
            loop[uv_layer].uv = (u, v)
    bmesh_fix.to_mesh(backdrop.data)
    bmesh_fix.free()
    objs.append(backdrop)

    return objs


# ---------------------------------------------------------------------------
# UV layers
# ---------------------------------------------------------------------------
def ensure_uv_layers(obj) -> None:
    me = obj.data
    bm = bmesh.new()
    bm.from_mesh(me)
    for name in (UV0, UV1):
        if bm.loops.layers.uv.get(name) is None:
            bm.loops.layers.uv.new(name)
    bm.to_mesh(me)
    bm.free()
    # Keep layer order: UVMap first (TEXCOORD_0), UVMap_Lightmap second (TEXCOORD_1).
    names = [layer.name for layer in me.uv_layers]
    if names.index(UV0) > names.index(UV1):
        raise RuntimeError(f"unexpected UV layer order on {obj.name}: {names}")


def project_uv0_world(obj) -> None:
    """Real-world tiling UVs: 1 UV unit = 1 meter, projected on the dominant axis."""
    me = obj.data
    bm = bmesh.new()
    bm.from_mesh(me)
    layer = bm.loops.layers.uv.get(UV0)
    bm.faces.ensure_lookup_table()
    for face in bm.faces:
        n = face.normal
        ax = max(range(3), key=lambda k: abs(n[k]))
        for loop in face.loops:
            co = loop.vert.co
            if ax == 2:
                loop[layer].uv = (co.x, co.y)
            elif ax == 0:
                loop[layer].uv = (co.y, co.z)
            else:
                loop[layer].uv = (co.x, co.z)
    bm.to_mesh(me)
    bm.free()


def set_active_uv(obj, layer_name: str) -> None:
    me = obj.data
    idx = me.uv_layers.find(layer_name)
    if idx < 0:
        raise RuntimeError(f"{obj.name}: missing UV layer {layer_name}")
    me.uv_layers.active_index = idx
    try:
        me.uv_layers[idx].active_render = True
    except Exception:
        pass


def smart_unwrap_lightmap(obj) -> None:
    set_active_uv(obj, UV1)
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(
        angle_limit=math.radians(66.0),
        margin_method="SCALED",
        rotate_method="AXIS_ALIGNED",
        island_margin=0.0,
        area_weight=0.0,
        correct_aspect=True,
        scale_to_bounds=False,
    )
    bpy.ops.object.mode_set(mode="OBJECT")


def pack_lightmap_all(objs) -> str:
    """Pack every object's lightmap islands in one shared 0-1 atlas."""
    bpy.ops.object.select_all(action="DESELECT")
    for obj in objs:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    for obj in objs:
        set_active_uv(obj, UV1)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    result = bpy.ops.uv.pack_islands(
        udim_source="CLOSEST_UDIM",
        rotate=True,
        rotate_method="ANY",
        scale=True,
        merge_overlap=False,
        margin_method="FRACTION",
        margin=LM_MARGIN,
        pin=False,
        shape_method="AABB",
    )
    bpy.ops.object.mode_set(mode="OBJECT")
    if "FINISHED" not in result:
        raise RuntimeError(f"uv.pack_islands failed: {result}")
    return "blender multi-object pack_islands"


def lightmap_bbox(obj):
    """UV bounds of one layer, per object."""
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    layer = bm.loops.layers.uv.get(UV1)
    us, vs = [], []
    for face in bm.faces:
        for loop in face.loops:
            uv = loop[layer].uv
            us.append(uv.x)
            vs.append(uv.y)
    bm.free()
    return min(us), max(us), min(vs), max(vs)


def pack_lightmap_fallback(objs, margin: float = LM_MARGIN) -> str:
    """Guaranteed non-overlapping shelf pack, used only if multi-object pack fails."""
    rects = []
    for obj in objs:
        u0, u1, v0, v1 = lightmap_bbox(obj)
        w, h = max(u1 - u0, 1e-6), max(v1 - v0, 1e-6)
        rects.append([obj, u0, v0, w, h, w * h])
    total = sum(r[5] for r in rects)
    scale = 1.0
    placed = None
    for _ in range(40):
        ordered = sorted(rects, key=lambda r: -r[4])
        x = margin
        y = margin
        row_h = 0.0
        out = []
        ok = True
        for obj, u0, v0, w, h, area in ordered:
            s = math.sqrt(scale / total)
            sw, sh = w * s, h * s
            if sw > 1.0 - 2 * margin or sh > 1.0 - 2 * margin:
                ok = False
                break
            if x + sw > 1.0 - margin:
                x = margin
                y += row_h + margin
                row_h = 0.0
            if y + sh > 1.0 - margin:
                ok = False
                break
            out.append((obj, u0, v0, s, x, y, sw, sh))
            x += sw + margin
            row_h = max(row_h, sh)
        if ok:
            placed = out
            break
        scale *= 0.9
    if placed is None:
        raise RuntimeError("could not shelf-pack lightmap atlas")
    for obj, u0, v0, s, x, y, sw, sh in placed:
        bm = bmesh.new()
        bm.from_mesh(obj.data)
        layer = bm.loops.layers.uv.get(UV1)
        for face in bm.faces:
            for loop in face.loops:
                uv = loop[layer].uv
                loop[layer].uv = (x + (uv.x - u0) * s, y + (uv.y - v0) * s)
        bm.to_mesh(obj.data)
        bm.free()
    return "shelf pack (fallback)"


def verify_lightmap(objs, res: int = 1024) -> dict:
    """Rasterize all lightmap triangles into one grid and count shared pixels."""
    owner = bytearray(res * res)
    overlap = 0
    out_of_bounds = 0
    per_obj = {}
    for oi, obj in enumerate(objs, start=1):
        me = obj.data
        bm = bmesh.new()
        bm.from_mesh(me)
        layer = bm.loops.layers.uv.get(UV1)
        bm.faces.ensure_lookup_table()
        covered = 0
        covered_lo_x, covered_hi_x = res, -1
        covered_lo_y, covered_hi_y = res, -1
        # Walk faces, fan-triangulate (every face here is a triangle, quad, or planar n-gon).
        for face in bm.faces:
            puv = [(loop[layer].uv.x, loop[layer].uv.y) for loop in face.loops]
            for k in range(1, len(puv) - 1):
                ax, ay = puv[0]
                bx, by = puv[k]
                cx, cy = puv[k + 1]
                lo_x = max(0, int(math.floor(min(ax, bx, cx) * res)))
                hi_x = min(res - 1, int(math.ceil(max(ax, bx, cx) * res)) - 1)
                lo_y = max(0, int(math.floor(min(ay, by, cy) * res)))
                hi_y = min(res - 1, int(math.ceil(max(ay, by, cy) * res)) - 1)
                if min(ax, bx, cx) < -1e-5 or max(ax, bx, cx) > 1 + 1e-5 or min(ay, by, cy) < -1e-5 or max(ay, by, cy) > 1 + 1e-5:
                    out_of_bounds += 1
                den = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy)
                if abs(den) < 1e-12:
                    continue
                for py in range(lo_y, hi_y + 1):
                    fy = (py + 0.5) / res
                    for px in range(lo_x, hi_x + 1):
                        fx = (px + 0.5) / res
                        w0 = ((by - cy) * (fx - cx) + (cx - bx) * (fy - cy)) / den
                        w1 = ((cy - ay) * (fx - cx) + (ax - cx) * (fy - cy)) / den
                        w2 = 1.0 - w0 - w1
                        if w0 < 0.0 or w1 < 0.0 or w2 < 0.0:
                            continue
                        idx = py * res + px
                        prev = owner[idx]
                        if prev == 0:
                            owner[idx] = oi
                            covered += 1
                            if px < covered_lo_x:
                                covered_lo_x = px
                            if px > covered_hi_x:
                                covered_hi_x = px
                            if py < covered_lo_y:
                                covered_lo_y = py
                            if py > covered_hi_y:
                                covered_hi_y = py
                        elif prev != oi:
                            overlap += 1
        bm.free()
        per_obj[obj.name] = {
            "texels": covered,
            "bbox_px": [covered_lo_x, covered_lo_y, covered_hi_x, covered_hi_y] if covered else None,
        }
    total_covered = sum(v["texels"] for v in per_obj.values())
    return {
        "resolution": res,
        "coverage_pct": round(100.0 * total_covered / (res * res), 2),
        "overlapping_pixels": overlap,
        "out_of_bounds_triangles": out_of_bounds,
        "objects": len(objs),
    }


# ---------------------------------------------------------------------------
# Slots (named empties from room_manifest.json)
# ---------------------------------------------------------------------------
def build_slots(coll) -> list[bpy.types.Object]:
    manifest = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
    empties = []
    seen = set()
    eps = 0.002
    for slot in manifest["slots"]:
        sid = slot["id"]
        if not sid.startswith("slot_"):
            raise ValueError(f"slot id must start with slot_: {sid}")
        if sid in seen:
            raise ValueError(f"duplicate slot id: {sid}")
        seen.add(sid)
        x, y, z = slot["position"]
        if not (X_MIN - eps <= x <= X_MAX + eps and Y_FRONT - eps <= y <= Y_BACK + 0.25 and Z_FLOOR - eps <= z <= Z_CEIL + eps):
            raise ValueError(f"slot {sid} is outside the room: {slot['position']}")
        empty = bpy.data.objects.new(sid, None)
        empty.empty_display_type = "PLAIN_AXES"
        empty.empty_display_size = 0.06
        empty.location = (x, y, z)
        empty.rotation_euler = tuple(slot.get("rotation", (0, 0, 0)))
        empty.scale = (1.0, 1.0, 1.0)
        empty["slot_id"] = sid
        empty["surface"] = slot.get("surface", "")
        empty["label"] = slot.get("label", "")
        empty["facing"] = slot.get("facing", "")
        empty.hide_render = True
        coll.objects.link(empty)
        empties.append(empty)
    # Every slot in the manifest has an empty, and every slot_* empty is in the manifest.
    missing = seen.symmetric_difference({e.name for e in empties})
    if missing:
        raise RuntimeError(f"slot mismatch: {sorted(missing)}")
    log(f"slots: {len(empties)} empties from {MANIFEST_PATH.name}")
    return empties


# ---------------------------------------------------------------------------
# Preview rig and render
# ---------------------------------------------------------------------------
def look_at(obj, target) -> None:
    direction = Vector(target) - obj.location
    obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()


def build_preview(coll):
    cam_data = bpy.data.cameras.new("Preview_Camera")
    cam_data.lens = 13.0
    cam_data.sensor_width = 36.0
    cam_data.sensor_fit = "VERTICAL"
    cam_data.clip_start = 0.02
    cam = bpy.data.objects.new("Preview_Camera", cam_data)
    cam.location = (-0.80, -1.75, 1.42)
    look_at(cam, (0.62, 0.95, 1.00))
    coll.objects.link(cam)
    bpy.context.scene.camera = cam

    def area(name, loc, target, energy, size, size_y, color):
        data = bpy.data.lights.new(name, "AREA")
        data.energy = energy
        data.shape = "RECTANGLE"
        data.size = size
        data.size_y = size_y
        data.color = color
        ob = bpy.data.objects.new(name, data)
        ob.location = loc
        look_at(ob, target)
        coll.objects.link(ob)
        return ob

    # One soft sun key from outside the window (indoor window recipe).
    sun_data = bpy.data.lights.new("Preview_WindowSun", "SUN")
    sun_data.energy = 5.0
    sun_data.color = (1.0, 0.93, 0.84)
    sun_data.angle = math.radians(3.0)
    sun = bpy.data.objects.new("Preview_WindowSun", sun_data)
    sun.location = (6.0, 1.7, 2.1)
    look_at(sun, (-0.9, 0.15, 0.55))
    coll.objects.link(sun)

    # Practical desk lamp at the slot, warm against the cool fill.
    lamp_data = bpy.data.lights.new("Preview_DeskLamp", "POINT")
    lamp_data.energy = 10.0
    lamp_data.color = (1.0, 0.72, 0.42)
    lamp_data.shadow_soft_size = 0.04
    lamp = bpy.data.objects.new("Preview_DeskLamp", lamp_data)
    lamp.location = (0.82, 1.12, 1.02)
    coll.objects.link(lamp)

    # Small cool fill from the camera side so shapes stay readable.
    area("Preview_Fill", (-0.5, -1.6, 2.2), (0.2, 0.7, 1.0), 60.0, 1.8, 1.3, (0.86, 0.92, 1.0))
    area("Preview_Bounce", (0.0, -0.1, 2.56), (0.0, 0.0, 0.0), 16.0, 1.7, 2.6, (1.0, 0.9, 0.78))

    world = bpy.data.worlds.new("Preview_World")
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg is not None:
        bg.inputs["Color"].default_value = (0.04, 0.05, 0.07, 1.0)
        bg.inputs["Strength"].default_value = 0.3
    bpy.context.scene.world = world
    return cam


def configure_render():
    scene = bpy.context.scene
    scene.render.resolution_x = 800
    scene.render.resolution_y = 1150
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.render.filepath = str(PREVIEW_PATH)
    scene.render.film_transparent = False
    try:
        scene.view_settings.view_transform = "AgX"
        scene.view_settings.look = "AgX - Medium High Contrast"
    except Exception:
        pass
    scene.view_settings.exposure = 0.0


def render_preview() -> str:
    scene = bpy.context.scene
    configure_render()
    try:
        scene.render.engine = "BLENDER_EEVEE"
        scene.eevee.taa_render_samples = 32
        log("rendering preview with EEVEE")
        bpy.ops.render.render(write_still=True)
        return "BLENDER_EEVEE"
    except Exception as exc:  # pragma: no cover - depends on GPU/display
        log(f"EEVEE render failed ({exc}); falling back to Cycles CPU")
        scene.render.engine = "CYCLES"
        scene.cycles.device = "CPU"
        scene.cycles.samples = 24
        scene.cycles.use_denoising = True
        bpy.ops.render.render(write_still=True)
        return "CYCLES"


# ---------------------------------------------------------------------------
# Final checks and files
# ---------------------------------------------------------------------------
def mesh_stats(obj) -> dict:
    me = obj.data
    bm = bmesh.new()
    bm.from_mesh(me)
    boundary = sum(1 for e in bm.edges if e.is_boundary)
    non_manifold = sum(1 for e in bm.edges if not e.is_manifold)
    bm.free()
    return {
        "verts": len(me.vertices),
        "tris": sum(len(p.vertices) - 2 for p in me.polygons),
        "boundary_edges": boundary,
        "non_manifold_edges": non_manifold,
        "scale": [round(v, 6) for v in obj.scale],
        "uv_layers": [layer.name for layer in me.uv_layers],
        "materials": [slot.material.name for slot in obj.material_slots if slot.material],
    }


def main() -> None:
    args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    do_render = "--no-render" not in args

    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = "METRIC"
    scene.unit_settings.scale_length = 1.0
    scene.unit_settings.length_unit = "METERS"

    shell_coll = collection("Shell")
    slots_coll = collection("Slots")
    preview_coll = collection("Preview")

    log("building materials")
    mats = build_materials()
    log("building static shell")
    objs = build_room_shell(shell_coll, mats)

    # Apply scale on every object (built at 1.0 already; applying keeps the file clean).
    bpy.ops.object.select_all(action="DESELECT")
    for obj in objs:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)

    log("adding UV layers")
    for obj in objs:
        ensure_uv_layers(obj)
        if obj.name != "mesh_exterior_backdrop":
            project_uv0_world(obj)

    log("unwrapping lightmap UVs")
    for obj in objs:
        smart_unwrap_lightmap(obj)

    log("packing shared lightmap atlas")
    pack_method = pack_lightmap_all(objs)
    verify = verify_lightmap(objs)
    if verify["overlapping_pixels"] > 0 or verify["out_of_bounds_triangles"] > 0:
        log(f"shared pack has overlap ({verify}); using guaranteed shelf pack")
        # Re-project and pack with the fallback so the atlas is strictly unique.
        for obj in objs:
            smart_unwrap_lightmap(obj)
        pack_method = pack_lightmap_fallback(objs)
        verify = verify_lightmap(objs)

    # Restore UVMap as the active and render UV layer; lightmap stays second.
    for obj in objs:
        set_active_uv(obj, UV0)

    log("building slot empties")
    empties = build_slots(slots_coll)

    build_preview(preview_coll)
    configure_render()

    summary = {
        "objects": {o.name: mesh_stats(o) for o in objs},
        "slots": [e.name for e in empties],
        "lightmap": {"pack_method": pack_method, "margin": LM_MARGIN, **verify},
        "dimensions": {
            "interior": [X_MAX - X_MIN, Y_BACK - Y_FRONT, Z_CEIL - Z_FLOOR],
            "window_opening": [WIN_Y1 - WIN_Y0, WIN_Z1 - WIN_Z0],
        },
    }

    BLENDER_DIR.mkdir(parents=True, exist_ok=True)
    # Save the blend before any export changes the selection state.
    bpy.ops.object.select_all(action="DESELECT")
    bpy.context.view_layer.objects.active = None
    bpy.ops.wm.save_as_mainfile(filepath=str(BLEND_PATH))
    log(f"saved {BLEND_PATH.relative_to(ROOT)}")

    # Y-up GLB of the shell meshes and slot empties only (no preview rig).
    bpy.ops.object.select_all(action="DESELECT")
    for obj in objs + empties:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.export_scene.gltf(
        filepath=str(GLB_PATH),
        export_format="GLB",
        use_selection=True,
        export_apply=True,
        export_yup=True,
        export_cameras=False,
        export_lights=False,
        export_extras=True,
    )
    log(f"exported {GLB_PATH.relative_to(ROOT)} (Y-up glTF)")
    bpy.ops.object.select_all(action="DESELECT")

    summary["render_engine"] = None
    if do_render:
        summary["render_engine"] = render_preview()
        log(f"rendered {PREVIEW_PATH.relative_to(ROOT)}")

    total_tris = sum(s["tris"] for s in summary["objects"].values())
    log(f"shell objects: {len(objs)}, total tris: {total_tris}")
    log(f"lightmap: {pack_method}, margin {LM_MARGIN}, coverage {verify['coverage_pct']}%, overlaps {verify['overlapping_pixels']}, out of bounds {verify['out_of_bounds_triangles']}")
    print("SHELL_RESULT " + json.dumps(summary, sort_keys=True), flush=True)


if __name__ == "__main__":
    main()
