# Blender shell

`build_shell.py` builds the static architectural shell of the room in Blender from code. No manual modelling is needed. It rebuilds everything from an empty scene, so the output is always the same.

## Run it

Needs Blender 5.3 or newer, installed at the default Windows path.

```bash
"C:/Program Files/Blender Foundation/Blender 5.3/blender.exe" --background --python blender/build_shell.py
```

Skip the preview render for a faster rebuild:

```bash
"C:/Program Files/Blender Foundation/Blender 5.3/blender.exe" --background --python blender/build_shell.py -- --no-render
```

The run takes about 20 seconds with EEVEE on this computer.

## Outputs

| File | What it is |
| --- | --- |
| `blender/room_shell.blend` | Editable shell with UV maps, procedural materials, slot empties, preview camera, and preview lights. |
| `blender/room_shell.glb` | Y-up glTF of the shell meshes and slot empties only. No camera or lights. |
| `blender/room_shell_preview.png` | 800 x 1150 preview from the reference viewpoint (front-left, looking to the back-right corner). |

## What the script builds

Units are meters. Blender is Z-up. The open front side is `-Y`.

- Room interior: 2.20 m wide (X: -1.10 to 1.10), 3.60 m deep (Y: -1.80 to 1.80), 2.65 m high (Z: 0 to 2.65). Walls are 0.12 m thick and run outward.
- Left wall: matte plaster with two staggered floating wood shelves, 0.03 m thick and 0.20 m deep. Top surfaces at Z 1.35 m (Y 0.62 to 1.62) and Z 1.00 m (Y 0.30 to 1.62). Wood edges have 3 mm bevels.
- Back wall: built-in wood cabinet 0.42 m deep (Y 1.38 to 1.80), top at Z 0.78 m, with plinth and four beveled door fronts. On top sits a four-tier bookshelf, 2.04 m wide (X -1.02 to 1.02), 0.30 m deep, top at Z 2.05 m, with a centre divider. Each tier is 0.288 m clear. The wall above Z 2.05 m stays free for the AC unit. Wood edges have 2 to 2.5 mm bevels.
- Right wall: one watertight wall ring with a 2.30 m by 1.60 m window cutout (Y -1.00 to 1.30, sill Z 0.80 m, head Z 2.40 m). Matte black aluminum outer frame (60 mm members, 2 mm bevels) and one 50 mm vertical mullion at Y -0.475 to -0.425. Wide main pane on the back side, narrow side pane on the front side.
- `mesh_window_glass`: one thin plane at X 1.135. Shadow casting is off (`visible_shadow = False`, custom property `casts_shadow = False`).
- Curved built-in desk along the right wall: top at Z 0.74 m, 0.04 m thick, Y -1.55 to 1.38. Depth from the wall is 0.68 m at both ends and narrows to 0.50 m at the main workspace. Front edge has a 3 mm bevel. Under the far end: drawer unit with two drawer fronts and a plinth. A slim end panel supports the foreground end.
- Floor: 40 x 64 plank grid with sub-millimeter height variation, UV-tiled plank material.
- `mesh_exterior_backdrop`: curved sheet about 1.5 m outside the window wall (X 2.09 to 2.60, Y -1.19 to 1.49, Z -0.50 to 4.20) for the parallax foliage and sky view. The material is a placeholder gradient. No 3D leaves.

## UV layout

Every shell mesh has two UV layers, in this order:

1. `UVMap` (`uv0`, exported as `TEXCOORD_0`). Real-world tiling: 1 UV unit = 1 meter, projected on the dominant axis. The backdrop uses a 0 to 1 fit across the curved sheet instead.
2. `UVMap_Lightmap` (`uv1`, exported as `TEXCOORD_1`). Smart UV Project on each mesh, then one shared pack across all 31 shell meshes (`uv.pack_islands`, margin 0.010). Islands never overlap between meshes. A script check rasterizes the atlas at 1024 x 1024 and reports shared pixels.

On the last build: 0 overlapping pixels, 0 out-of-bounds triangles, 37.4% coverage at 1024 x 1024. Boundary edges come only from the flat ceiling, the glass plane, the floor sheet, and the backdrop sheet. All solid pieces are closed and manifold.

All objects have scale 1.0. The script also runs `transform_apply(scale=True)` on every shell object.

## Slot empties

`room_manifest.json` at the project root lists 24 `slot_*` anchors. The script creates one Blender Empty per slot in the `Slots` collection, with location from the manifest, rotation zero, scale 1.0. It fails if a slot ID is missing, duplicated, or outside the room. Custom properties: `slot_id`, `surface`, `label`, `facing`.

The manifest also records the resting heights that the slots use: desk top 0.74, cabinet top 0.78, upper shelf 1.35, lower shelf 1.00, and bookshelf tier rests at 0.78, 1.09575, 1.4115, and 1.72725.

## Materials

All materials are procedural Principled BSDF graphs so the blend file has no external texture files yet:

- `M_Wood_WarmKnot` and `M_Wood_DarkTrim`: knotted wood for the desk, bookshelf, cabinet, and shelves.
- `M_Wood_FloorPlanks`: staggered planks for the floor.
- `M_Plaster_OffWhite`: matte plaster for walls and ceiling.
- `M_Aluminum_MatteBlack`: matte black anodized metal for the window frame.
- `M_Window_Glass`: thin transparent glass.
- `M_Exterior_Backdrop_Placeholder`: stand-in sky and foliage gradient.

glTF does not carry procedural node graphs. The `.glb` keeps the meshes, UV layers, materials by name, and base colors. Baked image maps for the web build come in the materials task.

## Preview rig

The `Preview` collection holds the camera (`Preview_Camera`) and a small indoor window lighting rig: one soft sun key outside the window (`Preview_WindowSun`), a warm practical lamp at the desk lamp slot (`Preview_DeskLamp`), a cool camera-side fill (`Preview_Fill`), and a low warm ceiling bounce (`Preview_Bounce`). The camera looks from the front-left toward the back-right corner, like `room_reference.jpg`. The light rig is for the preview only. It is not in the `.glb`.
