import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { buildReceiptSpecs, drawReceiptPaper } from './receiptPapers.js';
import { applyFabricShader, createSunShafts, createWindowSky } from './shaders.js';
import { DAY_PRESETS } from './dayCycle.js';

function mulberry32(seed) {
  let value = seed >>> 0;
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 4294967296;
  };
}

const UP = new THREE.Vector3(0, 1, 0);

export function buildRoom(scene, textures) {
  const pickables = [];
  const interactive = {};
  const mobile = window.innerWidth < 900;

  const makeMat = (options) => new THREE.MeshStandardMaterial(options);
  const makeCloth = (options, weave) => {
    const material = new THREE.MeshPhysicalMaterial({
      roughness: 0.96,
      sheen: 0.55,
      sheenRoughness: 0.9,
      sheenColor: new THREE.Color(0xf6ead8),
      ...options,
    });
    if (weave) applyFabricShader(material, weave);
    return material;
  };

  const materials = {
    wall: makeMat({
      map: textures.uses.plaster,
      bumpMap: textures.uses.plasterBump,
      bumpScale: 0.035,
      color: 0xe2d9cc,
      roughness: 0.97,
    }),
    ceiling: makeMat({
      map: textures.uses.plaster,
      bumpMap: textures.uses.plasterBump,
      bumpScale: 0.03,
      color: 0xd3c6b4,
      emissive: 0x2a1d13,
      emissiveIntensity: 0.5,
      roughness: 0.98,
    }),
    floor: makeMat({
      map: textures.uses.floor,
      bumpMap: textures.uses.floorBump,
      bumpScale: 0.04,
      color: 0xb9aca2,
      roughness: 0.62,
    }),
    wood: makeMat({
      map: textures.uses.woodDesk,
      bumpMap: textures.uses.woodDeskBump,
      bumpScale: 0.028,
      color: 0xcbb9ab,
      roughness: 0.66,
    }),
    woodShelf: makeMat({
      map: textures.uses.woodShelf,
      bumpMap: textures.uses.woodShelfBump,
      bumpScale: 0.025,
      color: 0xcab8a9,
      roughness: 0.74,
    }),
    woodFront: makeMat({
      map: textures.uses.woodShelf,
      bumpMap: textures.uses.woodShelfBump,
      bumpScale: 0.022,
      color: 0xdacbbf,
      roughness: 0.7,
    }),
    woodDark: makeMat({
      map: textures.uses.woodShelf,
      bumpMap: textures.uses.woodShelfBump,
      bumpScale: 0.025,
      color: 0x7d6c5f,
      roughness: 0.78,
    }),
    trim: makeMat({ color: 0x3e2b1d, roughness: 0.78 }),
    frame: makeMat({ color: 0x46352a, roughness: 0.66 }),
    mattress: makeCloth(
      {
        map: textures.uses.linen,
        bumpMap: textures.uses.linenBump,
        bumpScale: 0.025,
        color: 0xfffaf0,
        sheenColor: new THREE.Color(0xfdf4e4),
      },
      { scale: 38, strength: 0.12, seed: 1 },
    ),
    duvet: makeCloth(
      {
        map: textures.uses.floralDuvet,
        bumpMap: textures.uses.linenBump,
        bumpScale: 0.02,
        sheenColor: new THREE.Color(0xf3e2cf),
      },
      { scale: 34, strength: 0.1, seed: 2 },
    ),
    pillow: makeCloth(
      {
        map: textures.uses.floralPillow,
        bumpMap: textures.uses.linenBump,
        bumpScale: 0.02,
        sheenColor: new THREE.Color(0xf6e8d6),
      },
      { scale: 36, strength: 0.1, seed: 3 },
    ),
    olive: makeCloth(
      {
        map: textures.uses.olive,
        bumpMap: textures.uses.oliveBump,
        bumpScale: 0.032,
        sheenColor: new THREE.Color(0xb4c09a),
      },
      { scale: 46, strength: 0.16, seed: 4 },
    ),
    curtain: makeCloth(
      {
        map: textures.uses.curtain,
        bumpMap: textures.uses.curtainBump,
        bumpScale: 0.03,
        sheenColor: new THREE.Color(0xd9d0ae),
        side: THREE.DoubleSide,
      },
      { scale: 44, strength: 0.16, seed: 5 },
    ),
    rug: makeMat({
      map: textures.uses.rug,
      bumpMap: textures.uses.rugBump,
      bumpScale: 0.035,
      roughness: 0.98,
    }),
    cream: makeMat({ color: 0xe8e0d1, roughness: 0.55 }),
    ceramic: new THREE.MeshPhysicalMaterial({
      color: 0xeee7da,
      roughness: 0.32,
      clearcoat: 0.55,
      clearcoatRoughness: 0.28,
    }),
    terracotta: makeMat({ color: 0xad6c4f, roughness: 0.82 }),
    dark: makeMat({ color: 0x20231f, roughness: 0.72 }),
    speakerBody: makeMat({ color: 0x1d211e, roughness: 0.62 }),
    speakerCone: makeMat({ color: 0x333832, roughness: 0.46, metalness: 0.2 }),
    chairFabric: makeCloth(
      { color: 0x232b25, sheenColor: new THREE.Color(0x8f9c88), sheen: 0.4 },
      { scale: 52, strength: 0.2, seed: 6 },
    ),
    aluminum: makeMat({ color: 0xd4d0c7, roughness: 0.34, metalness: 0.35 }),
    monitor: makeMat({ color: 0xdad7d0, roughness: 0.3, metalness: 0.22 }),
    metalDark: makeMat({ color: 0x2b2d2a, roughness: 0.42, metalness: 0.46 }),
    brass: makeMat({ color: 0xa77b48, roughness: 0.36, metalness: 0.42 }),
    bronze: makeMat({ color: 0x5c4632, roughness: 0.48, metalness: 0.3 }),
    goldBand: makeMat({ color: 0xd7b16a, roughness: 0.46, metalness: 0.32 }),
    page: makeMat({ color: 0xece5d6, roughness: 0.92 }),
    stem: makeMat({ color: 0x5e704e, roughness: 0.86 }),
    flowerCenter: makeMat({ color: 0xd6a44f, roughness: 0.78 }),
    bark: makeMat({ color: 0x393026, roughness: 0.96 }),
    coffee: makeMat({ color: 0x3c2619, roughness: 0.36 }),
    lampShade: makeMat({
      color: 0xf2dfbd,
      emissive: 0xffb55e,
      emissiveIntensity: 0.02,
      roughness: 0.86,
      side: THREE.DoubleSide,
    }),
    lampBulb: makeMat({
      color: 0xfff0d2,
      emissive: 0xffc678,
      emissiveIntensity: 0.05,
      roughness: 0.4,
    }),
    glass: new THREE.MeshPhysicalMaterial({
      color: 0xdce9dd,
      roughness: 0.08,
      metalness: 0,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    }),
    windowGlass: new THREE.MeshBasicMaterial({
      color: 0xd9ecdf,
      transparent: true,
      opacity: 0.07,
      depthWrite: false,
    }),
    hit: new THREE.MeshBasicMaterial({ visible: false }),
  };

  const bookColors = [
    0x7a4134, 0x3e4b3c, 0xc4ae80, 0x2f3b4d, 0x8d6738, 0xd8cdb8, 0x5b3a31, 0x6d7859, 0x3b3934,
    0xa86a4d, 0x8d8a70, 0xb67452,
  ];
  const bookMats = bookColors.map((color) => makeMat({ color, roughness: 0.9 }));
  const leafMats = [0x4e6245, 0x5e7450, 0x3e543e, 0x6a8058, 0x768967].map((color) =>
    makeMat({ color, roughness: 0.9 }),
  );
  const flowerMats = [0xe4a58e, 0xe8b99a, 0xf0e3cf, 0xcd7d63].map((color) =>
    makeMat({ color, roughness: 0.82 }),
  );

  function finish(mesh, parent, options = {}) {
    mesh.castShadow = options.cast !== false;
    mesh.receiveShadow = options.receive !== false;
    if (options.pick !== false) pickables.push(mesh);
    if (parent) parent.add(mesh);
    return mesh;
  }

  function addBox(parent, w, h, d, material, x, y, z, options = {}) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    mesh.position.set(x, y, z);
    if (options.rotation) mesh.rotation.set(...options.rotation);
    return finish(mesh, parent, options);
  }

  function addRounded(parent, w, h, d, radius, material, x, y, z, options = {}) {
    const safeRadius = Math.max(0.002, Math.min(radius, Math.min(w, h, d) / 2 - 0.002));
    const geometry = new RoundedBoxGeometry(w, h, d, options.segments ?? (mobile ? 3 : 4), safeRadius);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    if (options.rotation) mesh.rotation.set(...options.rotation);
    return finish(mesh, parent, options);
  }

  // A rounded slab with a welded, smoothed surface and gentle cloth-like folds.
  function addSoftSlab(parent, w, h, d, radius, material, x, y, z, options = {}) {
    const safeRadius = Math.max(0.002, Math.min(radius, Math.min(w, h, d) / 2 - 0.002));
    const geometry = new RoundedBoxGeometry(
      w,
      h,
      d,
      options.segments ?? 6,
      safeRadius,
    );
    const welded = mergeVertices(geometry, 1e-4);
    geometry.dispose();
    const position = welded.attributes.position;
    const amount = options.amount ?? 0.02;
    const scale = options.scale ?? 6.5;
    const topOnly = options.topOnly ?? 0.3;
    const rnd = mulberry32(options.seed ?? 1);
    const phaseA = rnd() * Math.PI * 2;
    const phaseB = rnd() * Math.PI * 2;
    let minY = Infinity;
    let maxY = -Infinity;
    for (let i = 0; i < position.count; i += 1) {
      const py = position.getY(i);
      if (py < minY) minY = py;
      if (py > maxY) maxY = py;
    }
    const span = maxY - minY || 1;
    for (let i = 0; i < position.count; i += 1) {
      const px = position.getX(i);
      const py = position.getY(i);
      const pz = position.getZ(i);
      const up = (py - minY) / span;
      const weight = topOnly + (1 - topOnly) * up;
      const fold =
        Math.sin(px * scale * 2.2 + phaseA) * Math.cos(pz * scale * 1.7 + phaseB) * 0.65 +
        Math.sin(px * scale * 4.1 + pz * scale * 2.6 + phaseB) * 0.35;
      position.setY(i, py + fold * amount * weight);
      // Let the soft sides bulge outward a little under the folds.
      const bulge = 1 + amount * 0.35 * weight * (0.5 + 0.5 * Math.sin(pz * scale * 1.9 + phaseA));
      position.setX(i, px * bulge);
      position.setZ(i, pz * bulge);
    }
    position.needsUpdate = true;
    welded.computeVertexNormals();
    welded.computeBoundingSphere();
    const mesh = new THREE.Mesh(welded, material);
    mesh.position.set(x, y, z);
    if (options.rotation) mesh.rotation.set(...options.rotation);
    return finish(mesh, parent, options);
  }

  // Welds duplicate vertices by position only, then rebuilds smooth normals.
  // BoxGeometry keeps split vertices on every face seam, so a plain merge would
  // leave hard edges after rounding and folding.
  function weldByPosition(geometry) {
    const position = geometry.attributes.position;
    const uv = geometry.attributes.uv;
    const index = geometry.index;
    const map = new Map();
    const positions = [];
    const uvs = [];
    const indices = [];
    const remap = new Int32Array(position.count);
    let nextId = 0;
    for (let i = 0; i < position.count; i += 1) {
      const key = `${Math.round(position.getX(i) * 10000)},${Math.round(position.getY(i) * 10000)},${Math.round(position.getZ(i) * 10000)}`;
      let id = map.get(key);
      if (id === undefined) {
        id = nextId;
        nextId += 1;
        map.set(key, id);
        positions.push(position.getX(i), position.getY(i), position.getZ(i));
        uvs.push(uv ? uv.getX(i) : 0, uv ? uv.getY(i) : 0);
      }
      remap[i] = id;
    }
    if (index) {
      for (let t = 0; t < index.count; t += 1) indices.push(remap[index.getX(t)]);
    } else {
      for (let i = 0; i < position.count; i += 1) indices.push(remap[i]);
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    out.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    out.setIndex(indices);
    return out;
  }

  // A dense subdivided box with every edge and corner rounded to the same radius,
  // welded into one smooth surface so it has no visible seams or facets.
  function softGeometry(w, h, d, radius, segments, deform) {
    const [nx, ny, nz] = segments;
    const r = Math.max(0.004, Math.min(radius, Math.min(w, h, d) / 2));
    const box = new THREE.BoxGeometry(w, h, d, nx, ny, nz);
    const position = box.attributes.position;
    const ringX = Math.max(w / 2 - r, 0);
    const ringY = Math.max(h / 2 - r, 0);
    const ringZ = Math.max(d / 2 - r, 0);
    for (let i = 0; i < position.count; i += 1) {
      const px = position.getX(i);
      const py = position.getY(i);
      const pz = position.getZ(i);
      const qx = Math.max(-ringX, Math.min(ringX, px));
      const qy = Math.max(-ringY, Math.min(ringY, py));
      const qz = Math.max(-ringZ, Math.min(ringZ, pz));
      const dx = px - qx;
      const dy = py - qy;
      const dz = pz - qz;
      const len = Math.hypot(dx, dy, dz);
      if (len > 1e-7) {
        const k = r / len;
        position.setXYZ(i, qx + dx * k, qy + dy * k, qz + dz * k);
      }
    }
    const welded = weldByPosition(box);
    box.dispose();
    const pos = welded.attributes.position;
    if (deform) {
      for (let i = 0; i < pos.count; i += 1) {
        const px = pos.getX(i);
        const py = pos.getY(i);
        const pz = pos.getZ(i);
        const result = deform(px, py, pz, {
          nx: px / (w / 2),
          ny: py / (h / 2),
          nz: pz / (d / 2),
          w,
          h,
          d,
        });
        pos.setXYZ(i, result[0], result[1], result[2]);
      }
      pos.needsUpdate = true;
    }
    welded.computeVertexNormals();
    welded.computeBoundingSphere();
    return welded;
  }

  function addSoftBody(parent, w, h, d, radius, material, x, y, z, options = {}) {
    const geometry = softGeometry(w, h, d, radius, options.segments, options.deform);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    if (options.rotation) mesh.rotation.set(...options.rotation);
    return finish(mesh, parent, options);
  }

  // A puffed pillow: rounded edges, a soft dome, pinched corners and slight creases.
  function addPillow(parent, w, h, d, material, x, y, z, options = {}) {
    const rnd = mulberry32(options.seed ?? 5);
    const phase = rnd() * Math.PI * 2;
    const segments = options.segments ?? (mobile ? [40, 12, 26] : [76, 22, 46]);
    const deform = (px, py, pz, c) => {
      const nx = Math.max(-1, Math.min(1, c.nx));
      const nz = Math.max(-1, Math.min(1, c.nz));
      const corner = Math.pow(Math.abs(nx * nz), 2.2);
      const dome = Math.max(0, 1 - nx * nx * 0.72) * Math.max(0, 1 - nz * nz * 0.72);
      const sign = c.ny >= 0 ? 1 : -1;
      const crease =
        Math.sin(px * 17 + pz * 6 + phase) * 0.005 + Math.sin(pz * 13 - px * 4 + phase * 1.7) * 0.004;
      const puff = h * 0.22 * dome + crease * (0.35 + 0.65 * dome);
      return [
        px * (1 - 0.035 * corner),
        py + sign * puff * (1 - corner * 0.6) - sign * h * 0.1 * corner,
        pz * (1 - 0.035 * corner),
      ];
    };
    return addSoftBody(parent, w, h, d, h * 0.49, material, x, y, z, {
      ...options,
      segments,
      deform,
    });
  }

  // Cloth that lies on top and hangs down the sides in soft folds.
  function makeDrapeDeform({
    seed = 1,
    foldAmp = 0.026,
    foldFreq = 15,
    billowAmp = 0.011,
    sagAmp = 0.012,
    rollAmp = 0,
  } = {}) {
    return (px, py, pz, c) => {
      const hang = Math.min(1, Math.max(0, (c.h / 2 - py) / c.h));
      const skirt = Math.pow(hang, 1.35);
      const sideW = Math.pow(Math.abs(c.nx), 6);
      const footW = Math.pow(Math.max(c.nz, 0), 6);
      const headW = Math.pow(Math.max(-c.nz, 0), 6);
      const topW = Math.pow(Math.max(c.ny, 0), 4);
      const foldsZ =
        Math.sin(pz * foldFreq + seed) * 0.6 +
        Math.sin(pz * foldFreq * 1.75 + seed * 2.3) * 0.28 +
        Math.sin(pz * foldFreq * 2.6 + 1.3) * 0.12;
      const foldsX =
        Math.sin(px * foldFreq * 0.92 + seed * 1.7) * 0.6 +
        Math.sin(px * foldFreq * 1.62 + seed) * 0.28 +
        Math.sin(px * foldFreq * 2.5) * 0.12;
      const billow =
        (Math.sin(px * 6.8 + seed) * Math.cos(pz * 5.2 + seed * 0.6) +
          Math.sin(px * 3.1 - pz * 2.4 + seed) * 0.6) *
        billowAmp;
      const sag =
        -sagAmp * (Math.pow(Math.abs(c.nx), 2.2) + Math.pow(Math.max(c.nz, 0), 2.2) * 0.55);
      const hem = -0.008 * skirt;
      const x = px + Math.sign(c.nx) * sideW * (foldsZ * foldAmp * skirt + hem);
      const z =
        pz +
        footW * (foldsX * foldAmp * skirt + hem) +
        rollAmp * footW * skirt * (0.6 + 0.4 * Math.cos(px * 7 + seed)) -
        headW * 0.006 * skirt;
      const y =
        py + topW * (billow + sag) + rollAmp * footW * 0.6 * (0.5 + 0.5 * skirt) * (0.5 + 0.5 * Math.sin(px * 9 + seed));
      return [x, y, z];
    };
  }

  function addCylinder(parent, rTop, rBottom, h, segments, material, x, y, z, options = {}) {
    const geometry = new THREE.CylinderGeometry(
      rTop,
      rBottom,
      h,
      segments,
      1,
      Boolean(options.openEnded),
    );
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    if (options.rotation) mesh.rotation.set(...options.rotation);
    return finish(mesh, parent, options);
  }

  function addSphere(parent, radius, segments, material, x, y, z, options = {}) {
    const geometry = new THREE.SphereGeometry(radius, segments, Math.max(4, Math.floor(segments * 0.65)));
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    if (options.rotation) mesh.rotation.set(...options.rotation);
    return finish(mesh, parent, options);
  }

  function addTorus(parent, radius, tube, radialSegments, tubularSegments, material, x, y, z, options = {}) {
    const geometry = new THREE.TorusGeometry(radius, tube, radialSegments, tubularSegments);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    if (options.rotation) mesh.rotation.set(...options.rotation);
    return finish(mesh, parent, options);
  }

  function addStick(parent, start, end, rTop, rBottom, material, options = {}) {
    const a = new THREE.Vector3(...start);
    const b = new THREE.Vector3(...end);
    const direction = b.clone().sub(a);
    const length = direction.length();
    const geometry = new THREE.CylinderGeometry(rTop, rBottom, length, options.radialSegments ?? 6, 1);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.copy(a).add(b).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(UP, direction.normalize());
    return finish(mesh, parent, options);
  }

  function addHit(parent, action, w, h, d, x, y, z, options = {}) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), materials.hit);
    mesh.position.set(x, y, z);
    if (options.rotation) mesh.rotation.set(...options.rotation);
    mesh.userData.action = action;
    parent.add(mesh);
    pickables.push(mesh);
    return mesh;
  }

  function setAction(object, action) {
    object.userData.action = action;
    interactive[action] = object;
    return object;
  }

  // ---------------------------------------------------------------------------
  // Room shell
  // ---------------------------------------------------------------------------

  const floor = addBox(scene, 6.6, 0.12, 8.0, materials.floor, 0, -0.06, 1.0, {
    cast: false,
    receive: true,
  });
  floor.name = 'floor';

  addBox(scene, 0.16, 3.15, 7.4, materials.wall, -3.28, 1.575, 0.9, { cast: true });
  addBox(scene, 6.56, 3.15, 0.16, materials.wall, 0, 1.575, -2.88, { cast: true });

  // Right wall, built around the window opening.
  addBox(scene, 0.16, 0.98, 7.4, materials.wall, 3.28, 0.49, 0.9, { cast: true });
  addBox(scene, 0.16, 0.59, 7.4, materials.wall, 3.28, 2.855, 0.9, { cast: true });
  addBox(scene, 0.16, 1.58, 0.85, materials.wall, 3.28, 1.77, -2.375, { cast: true });
  addBox(scene, 0.16, 1.58, 3.15, materials.wall, 3.28, 1.77, 3.025, { cast: true });

  addBox(scene, 6.72, 0.12, 7.56, materials.ceiling, 0, 3.21, 0.9, {
    cast: false,
    receive: false,
  });

  // Baseboards
  addBox(scene, 0.035, 0.12, 7.4, materials.trim, -3.185, 0.06, 0.9, { cast: false });
  addBox(scene, 6.4, 0.12, 0.035, materials.trim, 0, 0.06, -2.785, { cast: false });
  addBox(scene, 0.035, 0.12, 7.4, materials.trim, 3.185, 0.06, 0.9, { cast: false });

  // Window casing and sill
  const windowMinZ = -1.95;
  const windowMaxZ = 1.45;
  const windowMidZ = (windowMinZ + windowMaxZ) / 2;
  const windowWidth = windowMaxZ - windowMinZ;
  const sillY = 0.98;
  const windowTopY = 2.56;

  addBox(scene, 0.16, 1.66, 0.09, materials.frame, 3.2, 1.77, windowMinZ, { cast: true });
  addBox(scene, 0.16, 1.66, 0.09, materials.frame, 3.2, 1.77, windowMaxZ, { cast: true });
  addBox(scene, 0.16, 0.1, windowWidth + 0.18, materials.frame, 3.2, windowTopY, windowMidZ, {
    cast: true,
  });
  addBox(scene, 0.16, 0.09, windowWidth + 0.18, materials.frame, 3.2, sillY, windowMidZ, {
    cast: true,
  });
  addBox(scene, 0.14, 1.58, 0.07, materials.frame, 3.2, 1.77, -0.25, { cast: true });

  addRounded(scene, 0.36, 0.055, 3.74, 0.022, materials.wood, 3.04, 0.965, windowMidZ, {
    cast: true,
  });

  const glass = new THREE.Mesh(
    new THREE.PlaneGeometry(windowWidth, windowTopY - sillY),
    materials.windowGlass,
  );
  glass.rotation.y = -Math.PI / 2;
  glass.position.set(3.295, 1.77, windowMidZ);
  glass.renderOrder = 2;
  finish(glass, scene, { cast: false, receive: false });

  // A single ray target for the whole window opening.
  addHit(scene, 'curtains', 0.1, 1.54, windowWidth - 0.08, 3.11, 1.77, windowMidZ);

  // Outside sky dome and foliage
  const skyDome = createWindowSky({ segments: mobile ? [40, 26] : [72, 44] });
  scene.add(skyDome.group);

  const foliage = new THREE.Group();
  foliage.name = 'outside-foliage';
  scene.add(foliage);

  const branchData = [
    // Low boughs that follow the sill line.
    [[5.3, 0.74, -1.75], [4.12, 0.99, -1.3], 0.055, 0.03],
    [[4.2, 1.0, -1.25], [4.1, 1.03, -0.1], 0.032, 0.02],
    [[5.25, 0.8, 1.15], [4.12, 0.98, 0.35], 0.05, 0.028],
    // One light sprig at the top-right corner of the window.
    [[5.35, 3.08, -1.5], [4.22, 2.72, -0.62], 0.05, 0.028],
    // A quiet bough behind the right curtain.
    [[5.1, 2.2, 2.1], [4.6, 1.75, 1.75], 0.05, 0.03],
  ];
  branchData.forEach(([start, end, rTop, rBottom]) => {
    addStick(foliage, start, end, rTop, rBottom, materials.bark, {
      pick: false,
      cast: false,
      receive: false,
      radialSegments: mobile ? 6 : 9,
    });
  });

  // Leaves only frame the view: a low fringe above the sill, one sprig in the
  // top-right corner, and a bough behind the right curtain. The panes stay
  // open so the sun, moon, stars, and hills read clearly.
  const leafClusters = [
    [4.12, 0.99, -1.5, 0.16, 12],
    [4.12, 1.02, -1.02, 0.17, 12],
    [4.13, 1.0, -0.55, 0.16, 11],
    [4.14, 1.0, -0.08, 0.15, 10],
    [4.12, 1.0, 0.38, 0.15, 10],
    [4.22, 2.7, -0.62, 0.17, 13],
    [4.34, 2.78, -0.46, 0.13, 8],
    [4.66, 1.75, 1.76, 0.24, 14],
    [4.85, 2.35, 1.62, 0.24, 12],
  ];

  // One curled leaf blade: tapered, cupped across the middle, bent along its length.
  function makeLeafGeometry() {
    const rows = mobile ? 6 : 10;
    const cols = mobile ? 4 : 6;
    const positions = [];
    const colors = [];
    const indices = [];
    for (let r = 0; r <= rows; r += 1) {
      const along = r / rows;
      const halfWidth = 0.44 * Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(along, 0.8))), 0.82);
      const droop = -0.2 * along * along;
      for (let c = 0; c <= cols; c += 1) {
        const across = (c / cols) * 2 - 1;
        const cup = 0.2 * (1 - across * across) * Math.sin(Math.PI * Math.pow(along, 0.75));
        positions.push(across * halfWidth, along, cup + droop + 0.08 * across * across);
        const vein = 1 - Math.min(1, Math.abs(across) * 4.2);
        const shade = Math.min(1.02, 0.6 + 0.34 * along + 0.12 * vein + 0.04 * (1 - across * across));
        colors.push(shade, shade, shade);
      }
    }
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        const a = r * (cols + 1) + c;
        const b = a + 1;
        const d = a + cols + 1;
        const e = d + 1;
        indices.push(a, d, b, b, d, e);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    return geometry;
  }

  const leafRandom = mulberry32(211);
  const leafTotal = leafClusters.reduce((sum, cluster) => sum + cluster[4], 0);
  const leafGeometry = makeLeafGeometry();
  const leafMaterial = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    vertexColors: true,
    side: THREE.DoubleSide,
  });
  const leaves = new THREE.InstancedMesh(leafGeometry, leafMaterial, leafTotal);
  const leafMatrix = new THREE.Object3D();
  const leafColor = new THREE.Color();
  let leafIndex = 0;
  leafClusters.forEach(([cx, cy, cz, radius, count]) => {
    for (let i = 0; i < count; i += 1) {
      const theta = leafRandom() * Math.PI * 2;
      const phi = Math.acos(2 * leafRandom() - 1);
      const r = radius * Math.cbrt(leafRandom());
      const x = cx + Math.sin(phi) * Math.cos(theta) * r * 0.72;
      const y = cy + Math.cos(phi) * r;
      const z = cz + Math.sin(phi) * Math.sin(theta) * r * 1.15;
      const size = 0.15 + leafRandom() * 0.1;
      leafMatrix.position.set(x, y, z);
      leafMatrix.rotation.set(
        leafRandom() * 1.7 - 0.9,
        leafRandom() * Math.PI * 2,
        leafRandom() * 1.3 - 0.65,
      );
      leafMatrix.scale.set(size * (0.72 + leafRandom() * 0.2), size, size * 0.62);
      leafMatrix.updateMatrix();
      leaves.setMatrixAt(leafIndex, leafMatrix.matrix);

      const lit = leafRandom();
      const hue = 0.252 + leafRandom() * 0.07;
      const saturation = 0.42 + leafRandom() * 0.18;
      const lightness = 0.24 + lit * 0.17 + (y > 2.2 ? 0.05 : 0);
      leafColor.setHSL(hue, saturation, lightness);
      leaves.setColorAt(leafIndex, leafColor);
      leafIndex += 1;
    }
  });
  leaves.instanceMatrix.needsUpdate = true;
  if (leaves.instanceColor) leaves.instanceColor.needsUpdate = true;
  leaves.frustumCulled = false;
  foliage.add(leaves);

  // Curtain rod, rings, and curtains
  addCylinder(scene, 0.022, 0.022, windowWidth + 0.72, 24, materials.bronze, 3.04, 2.67, windowMidZ, {
    rotation: [Math.PI / 2, 0, 0],
    cast: false,
  });
  addSphere(scene, 0.05, 22, materials.bronze, 3.04, 2.67, windowMidZ - windowWidth / 2 - 0.36, {
    cast: false,
  });
  addSphere(scene, 0.05, 22, materials.bronze, 3.04, 2.67, windowMidZ + windowWidth / 2 + 0.36, {
    cast: false,
  });
  for (let i = 0; i < 10; i += 1) {
    const z = windowMidZ - windowWidth / 2 - 0.08 + (i * (windowWidth + 0.16)) / 9;
    addTorus(scene, 0.036, 0.007, 10, 22, materials.bronze, 3.04, 2.665, z, {
      cast: false,
      pick: false,
    });
  }

  function makeCurtainGeometry(width, height) {
    const geometry = new THREE.PlaneGeometry(width, height, mobile ? 40 : 64, mobile ? 10 : 18);
    const position = geometry.attributes.position;
    for (let i = 0; i < position.count; i += 1) {
      const x = position.getX(i);
      const y = position.getY(i);
      const across = (x + width / 2) / width;
      const vertical = (y + height / 2) / height;
      const depth =
        0.072 * Math.sin(across * Math.PI * 2 * 6) * (0.72 + 0.28 * (1 - vertical)) +
        0.018 * Math.sin(across * Math.PI * 2 * 11 + 1.4);
      position.setZ(i, depth);
    }
    geometry.computeVertexNormals();
    return geometry;
  }

  const curtainWidth = 1.76;
  const curtainHeight = 1.76;
  const curtainGeometry = makeCurtainGeometry(curtainWidth, curtainHeight);
  const curtainMat = materials.curtain;

  const leftCurtainGroup = new THREE.Group();
  leftCurtainGroup.position.set(3.05, 1.74, windowMinZ - 0.03);
  leftCurtainGroup.rotation.y = -Math.PI / 2;
  scene.add(leftCurtainGroup);
  const leftCurtain = new THREE.Mesh(curtainGeometry, curtainMat);
  leftCurtain.position.x = curtainWidth / 2;
  finish(leftCurtain, leftCurtainGroup, { cast: false, receive: true });

  const rightCurtainGroup = new THREE.Group();
  rightCurtainGroup.position.set(3.05, 1.74, windowMaxZ + 0.03);
  rightCurtainGroup.rotation.y = -Math.PI / 2;
  scene.add(rightCurtainGroup);
  const rightCurtain = new THREE.Mesh(curtainGeometry, curtainMat);
  rightCurtain.position.x = -curtainWidth / 2;
  finish(rightCurtain, rightCurtainGroup, { cast: false, receive: true });

  setAction(leftCurtainGroup, 'curtains');
  setAction(rightCurtainGroup, 'curtains');
  interactive.curtains = leftCurtainGroup;
  const curtains = [
    { group: leftCurtainGroup, mesh: leftCurtain, phase: 0 },
    { group: rightCurtainGroup, mesh: rightCurtain, phase: 1.8 },
  ];

  // ---------------------------------------------------------------------------
  // Bed
  // ---------------------------------------------------------------------------

  const bed = new THREE.Group();
  bed.name = 'bed';
  bed.position.set(-2.33, 0, 0.52);
  scene.add(bed);
  setAction(bed, 'bed');

  // Bed frame: platform, tapered round legs and a foot rail.
  for (const x of [-0.72, 0.72]) {
    for (const z of [-1.1, 1.06]) {
      addCylinder(bed, 0.048, 0.032, 0.14, mobile ? 18 : 28, materials.woodDark, x, 0.07, z);
    }
  }
  addRounded(bed, 1.63, 0.24, 2.34, 0.035, materials.wood, 0, 0.225, -0.03, {
    segments: mobile ? 4 : 6,
  });
  addRounded(bed, 1.65, 0.21, 0.07, 0.028, materials.wood, 0, 0.25, 1.18, {
    segments: mobile ? 4 : 6,
  });

  // Headboard: one solid panel with smoothly rounded top corners and bevelled faces.
  {
    const hbW = 1.7;
    const hbBottom = 0.012;
    const hbTop = 0.9;
    const rTop = 0.2;
    const rBot = 0.035;
    const x0 = -hbW / 2;
    const x1 = hbW / 2;
    const shape = new THREE.Shape();
    shape.moveTo(x0, hbBottom + rBot);
    shape.lineTo(x0, hbTop - rTop);
    shape.absarc(x0 + rTop, hbTop - rTop, rTop, Math.PI, Math.PI / 2, true);
    shape.lineTo(x1 - rTop, hbTop);
    shape.absarc(x1 - rTop, hbTop - rTop, rTop, Math.PI / 2, 0, true);
    shape.lineTo(x1, hbBottom + rBot);
    shape.absarc(x1 - rBot, hbBottom + rBot, rBot, 0, -Math.PI / 2, true);
    shape.lineTo(x0 + rBot, hbBottom);
    shape.absarc(x0 + rBot, hbBottom + rBot, rBot, -Math.PI / 2, Math.PI, true);
    const hbGeometry = new THREE.ExtrudeGeometry(shape, {
      depth: 0.06,
      bevelEnabled: true,
      bevelThickness: 0.022,
      bevelSize: 0.022,
      bevelSegments: mobile ? 3 : 6,
      curveSegments: mobile ? 16 : 36,
    });
    hbGeometry.computeVertexNormals();
    const headboard = new THREE.Mesh(hbGeometry, materials.wood);
    headboard.position.set(0, 0, -1.31);
    headboard.name = 'headboard';
    finish(headboard, bed);
  }

  // Mattress in a fitted sheet: soft padded surface, rounded corners.
  addSoftBody(bed, 1.54, 0.27, 2.32, 0.09, materials.mattress, 0, 0.455, 0, {
    segments: mobile ? [32, 10, 36] : [60, 16, 72],
    deform: (px, py, pz, c) => {
      const topW = Math.pow(Math.max(c.ny, 0), 3);
      const quilt =
        (Math.sin(px * 13.5) * Math.sin(pz * 9.6) * 0.0035 + Math.sin(px * 5.2 + pz * 4.1) * 0.004) *
        topW;
      return [px, py + quilt, pz];
    },
  });

  // Floral duvet: one continuous draped cloth over the foot half of the bed.
  addSoftBody(bed, 1.68, 0.44, 1.56, 0.062, materials.duvet, 0, 0.535, 0.49, {
    segments: mobile ? [40, 12, 32] : [84, 20, 72],
    deform: makeDrapeDeform({ seed: 11, foldAmp: 0.03, foldFreq: 15.5, billowAmp: 0.014, sagAmp: 0.014 }),
  });

  // Olive blanket draped over the head half, with a thick folded cuff at its edge.
  addSoftBody(bed, 1.74, 0.46, 1.14, 0.066, materials.olive, 0, 0.585, -0.42, {
    segments: mobile ? [40, 12, 26] : [84, 20, 52],
    deform: makeDrapeDeform({ seed: 21, foldAmp: 0.026, foldFreq: 16.5, billowAmp: 0.01, sagAmp: 0.01 }),
  });
  addSoftBody(bed, 1.72, 0.125, 0.3, 0.06, materials.olive, 0, 0.805, 0.0, {
    segments: mobile ? [28, 6, 8] : [56, 10, 14],
    deform: (px, py, pz, c) => {
      const wave = Math.sin(px * 8.5 + 1.1) * 0.006 + Math.sin(px * 19 + pz * 5) * 0.003;
      return [px, py + wave * Math.pow(Math.max(c.ny, 0), 2), pz];
    },
  });

  // Puffed pillow and a small linen cushion propped on the headboard.
  const pillow = addPillow(bed, 0.96, 0.21, 0.56, materials.pillow, 0.02, 0.935, -0.82, {
    rotation: [0.32, 0.03, 0.02],
    seed: 5,
  });
  pillow.name = 'pillow';
  addPillow(bed, 0.46, 0.14, 0.34, materials.mattress, -0.64, 0.975, -1.09, {
    rotation: [0.98, 0.2, 0.04],
    seed: 9,
    segments: mobile ? [24, 10, 16] : [44, 18, 30],
  });

  // A soft woven rug beside the bed.
  addRounded(scene, 1.46, 0.022, 1.92, 0.01, materials.rug, -0.48, 0.012, 0.62, {
    segments: 3,
    cast: false,
    receive: true,
  });

  // ---------------------------------------------------------------------------
  // Desk and storage
  // ---------------------------------------------------------------------------

  const desk = new THREE.Group();
  desk.name = 'desk';
  scene.add(desk);
  const deskTop = 0.9175;

  addRounded(desk, 1.28, 0.075, 5.4, 0.035, materials.wood, 2.4, 0.88, 0.05, { segments: 6 });
  addRounded(desk, 1.61, 0.075, 1.02, 0.035, materials.wood, 0.955, 0.88, -2.2, { segments: 6 });

  // Drawer cabinet under the window end of the desk.
  addRounded(desk, 1.1, 0.76, 1.1, 0.02, materials.woodShelf, 2.47, 0.465, -2.05, { segments: 4 });
  [0.23, 0.46, 0.69].forEach((y) => {
    addRounded(desk, 0.026, 0.19, 0.84, 0.012, materials.woodFront, 1.905, y, -2.05, { segments: 3 });
    addSphere(desk, 0.021, 18, materials.brass, 1.885, y, -1.84);
  });

  // Desk support near the chair.
  addBox(desk, 1.12, 0.82, 0.07, materials.woodShelf, 2.46, 0.43, 1.92);
  addBox(desk, 1.12, 0.06, 0.7, materials.woodShelf, 2.46, 0.055, 1.92);

  // Small cabinet under the return.
  addBox(desk, 0.56, 0.76, 0.72, materials.woodShelf, 0.45, 0.465, -2.25);
  addBox(desk, 0.46, 0.2, 0.026, materials.woodFront, 0.45, 0.25, -1.885);
  addBox(desk, 0.46, 0.2, 0.026, materials.woodFront, 0.45, 0.49, -1.885);
  addSphere(desk, 0.019, 10, materials.brass, 0.45, 0.3, -1.865);
  addSphere(desk, 0.019, 10, materials.brass, 0.45, 0.54, -1.865);

  // ---------------------------------------------------------------------------
  // Bookshelf on the back wall
  // ---------------------------------------------------------------------------

  const shelf = new THREE.Group();
  shelf.name = 'bookshelf';
  shelf.position.set(-2.05, 0, -2.58);
  scene.add(shelf);

  addRounded(shelf, 1.68, 0.5, 0.42, 0.025, materials.woodShelf, 0, 0.31, 0.01);
  addBox(shelf, 0.74, 0.32, 0.026, materials.woodFront, -0.4, 0.31, 0.227);
  addBox(shelf, 0.74, 0.32, 0.026, materials.woodFront, 0.4, 0.31, 0.227);
  addSphere(shelf, 0.02, 10, materials.brass, -0.1, 0.31, 0.25);
  addSphere(shelf, 0.02, 10, materials.brass, 0.1, 0.31, 0.25);

  addBox(shelf, 1.6, 1.74, 0.018, materials.woodFront, 0, 1.43, -0.163, { cast: false });
  addBox(shelf, 0.036, 1.76, 0.35, materials.woodShelf, -0.8, 1.43, 0);
  addBox(shelf, 0.036, 1.76, 0.35, materials.woodShelf, 0.8, 1.43, 0);

  const shelfLevels = [0.578, 1.001, 1.424, 1.847, 2.27];
  shelfLevels.forEach((y) => {
    addRounded(shelf, 1.61, 0.035, 0.35, 0.012, materials.woodShelf, 0, y, 0);
  });
  const shelfSurface = (index) => shelfLevels[index] + 0.0175;

  function addBookRow(parent, { startX, maxX, baseY, z, seed, limit = 26 }) {
    const rnd = mulberry32(seed);
    let x = startX;
    let count = 0;
    while (count < limit) {
      const w = 0.032 + rnd() * 0.036;
      if (x + w > maxX) break;
      const h = 0.235 + rnd() * 0.12;
      const d = 0.2 + rnd() * 0.038;
      const zOffset = (rnd() - 0.5) * 0.025;
      const material = bookMats[Math.floor(rnd() * bookMats.length)];
      addBox(parent, w, h, d, material, x + w / 2, baseY + h / 2, z + zOffset, { cast: true });
      if (rnd() < 0.32) {
        const bandY = baseY + h * (rnd() > 0.5 ? 0.3 : 0.74);
        addBox(parent, w * 0.84, 0.018, 0.006, materials.goldBand, x + w / 2, bandY, z + zOffset + d / 2 + 0.004, {
          cast: false,
        });
      }
      x += w + 0.006 + (rnd() < 0.12 ? 0.024 : 0);
      count += 1;
    }
    return x;
  }

  addBookRow(shelf, { startX: -0.74, maxX: 0.72, baseY: shelfSurface(0), z: 0.03, seed: 12, limit: 26 });
  addBookRow(shelf, { startX: -0.74, maxX: 0.12, baseY: shelfSurface(1), z: 0.03, seed: 29, limit: 13 });
  addBookRow(shelf, { startX: -0.74, maxX: -0.08, baseY: shelfSurface(2), z: 0.03, seed: 41, limit: 12 });
  addBookRow(shelf, { startX: -0.74, maxX: -0.2, baseY: shelfSurface(3), z: 0.03, seed: 57, limit: 9 });

  function addFlatBook(parent, x, yBase, z, w, thickness, depth, material, yaw = 0) {
    const group = new THREE.Group();
    group.position.set(x, yBase + thickness / 2, z);
    group.rotation.y = yaw;
    parent.add(group);
    addBox(group, w, thickness, depth, material, 0, 0, 0, { cast: true });
    addBox(group, w * 0.94, thickness * 0.56, 0.006, materials.page, 0, 0, depth / 2 + 0.003, {
      cast: false,
    });
    return group;
  }

  // Shelf 2 right side: a small stack and a vase.
  addFlatBook(shelf, 0.38, shelfSurface(1) - 0.001, 0.035, 0.3, 0.04, 0.22, bookMats[3], 0.05);
  addFlatBook(shelf, 0.39, shelfSurface(1) + 0.039, 0.04, 0.26, 0.035, 0.2, bookMats[5], -0.08);
  addSphere(shelf, 0.08, 16, materials.terracotta, 0.64, shelfSurface(1) + 0.08, 0.02).scale.set(1, 0.9, 1);
  addCylinder(shelf, 0.045, 0.06, 0.05, 16, materials.terracotta, 0.64, shelfSurface(1) + 0.17, 0.02);

  // Framed art on shelf 3.
  function addFramedArt(parent, { x, y, z, width, height, texture, wrapperRotationY = 0, lean = 0 }) {
    const wrapper = new THREE.Group();
    wrapper.position.set(x, y, z);
    wrapper.rotation.y = wrapperRotationY;
    parent.add(wrapper);
    const inner = new THREE.Group();
    inner.rotation.x = -lean;
    wrapper.add(inner);
    const artMaterial = makeMat({ map: texture, roughness: 0.9 });
    addBox(inner, width + 0.055, height + 0.055, 0.032, materials.frame, 0, height / 2 + 0.01, 0);
    addBox(inner, width, height, 0.008, artMaterial, 0, height / 2 + 0.01, 0.021, { cast: false });
    return wrapper;
  }

  addFramedArt(shelf, {
    x: 0.37,
    y: shelfSurface(2),
    z: 0.035,
    width: 0.26,
    height: 0.31,
    texture: textures.artA,
    lean: 0.13,
  });
  addSphere(shelf, 0.07, 14, materials.ceramic, 0.64, shelfSurface(2) + 0.07, 0.05).scale.set(1, 1.05, 1);
  addSphere(shelf, 0.052, 14, materials.ceramic, 0.64, shelfSurface(2) + 0.145, 0.05).scale.set(1, 0.7, 1);

  function addPottedPlant(parent, x, yBase, z, options = {}) {
    const scale = options.scale ?? 1;
    const seed = options.seed ?? 1;
    const leaves = options.leaves ?? 11;
    const spread = options.spread ?? 0.12;
    const potMat = options.potMaterial ?? materials.terracotta;
    const rnd = mulberry32(seed);
    addCylinder(parent, 0.08 * scale, 0.06 * scale, 0.135 * scale, 18, potMat, x, yBase + 0.0675 * scale, z);
    addCylinder(parent, 0.09 * scale, 0.09 * scale, 0.022 * scale, 18, potMat, x, yBase + 0.136 * scale, z);
    for (let i = 0; i < leaves; i += 1) {
      const angle = rnd() * Math.PI * 2;
      const r = spread * scale * (0.15 + rnd() * 0.95);
      const lx = x + Math.cos(angle) * r;
      const lz = z + Math.sin(angle) * r * 0.72;
      const ly = yBase + (0.17 + rnd() * 0.16) * scale - (options.trailing && rnd() > 0.5 ? rnd() * 0.08 : 0);
      const leaf = addSphere(
        parent,
        1,
        7,
        options.leafMats?.[Math.floor(rnd() * options.leafMats.length)] ??
          leafMats[Math.floor(rnd() * leafMats.length)],
        lx,
        ly,
        lz,
        { cast: options.cast !== false },
      );
      leaf.scale.set(
        (0.07 + rnd() * 0.035) * scale,
        (0.026 + rnd() * 0.014) * scale,
        (0.048 + rnd() * 0.028) * scale,
      );
      leaf.rotation.set(rnd() * 1.5, rnd() * Math.PI * 2, rnd() * 1.5);
    }
    if (options.trailing) {
      for (let i = 0; i < 4; i += 1) {
        const leaf = addSphere(parent, 1, 7, leafMats[i % leafMats.length], x + 0.11 * scale + i * 0.025, yBase - 0.02 - i * 0.065, z + 0.18 * scale, {
          cast: true,
        });
        leaf.scale.set(0.055 * scale, 0.03 * scale, 0.075 * scale);
        leaf.rotation.set(0.6, 0.4 * i, 0.4);
      }
    }
  }

  // Shelf 4: plant + small frame.
  addPottedPlant(shelf, 0.3, shelfSurface(3), 0.03, { scale: 0.92, seed: 77, leaves: 9, spread: 0.1 });
  addFramedArt(shelf, {
    x: 0.58,
    y: shelfSurface(3),
    z: 0.015,
    width: 0.2,
    height: 0.25,
    texture: textures.artC,
    lean: 0.12,
  });

  // Top of the bookcase
  addPottedPlant(shelf, -0.54, shelfSurface(4), 0.02, {
    scale: 1,
    seed: 91,
    leaves: 12,
    spread: 0.13,
    trailing: true,
    potMaterial: materials.ceramic,
  });
  addFlatBook(shelf, 0.0, shelfSurface(4), 0.02, 0.33, 0.045, 0.23, bookMats[1], 0.06);
  addFlatBook(shelf, 0.02, shelfSurface(4) + 0.044, 0.02, 0.29, 0.04, 0.21, bookMats[5], -0.05);
  addFramedArt(shelf, {
    x: 0.46,
    y: shelfSurface(4),
    z: -0.02,
    width: 0.25,
    height: 0.32,
    texture: textures.artB,
    lean: 0.14,
  });

  // ---------------------------------------------------------------------------
  // Floating shelves on the left wall
  // ---------------------------------------------------------------------------

  addRounded(scene, 0.25, 0.045, 1.3, 0.018, materials.woodShelf, -3.07, 1.62, 0.45);
  addRounded(scene, 0.25, 0.045, 0.88, 0.018, materials.woodShelf, -3.07, 2.12, -0.18);

  addFramedArt(scene, {
    x: -3.11,
    y: 1.643,
    z: -0.05,
    width: 0.33,
    height: 0.44,
    texture: textures.artB,
    wrapperRotationY: Math.PI / 2,
    lean: 0.14,
  });
  addFramedArt(scene, {
    x: -3.11,
    y: 1.643,
    z: 0.3,
    width: 0.22,
    height: 0.3,
    texture: textures.artA,
    wrapperRotationY: Math.PI / 2,
    lean: 0.14,
  });
  addPottedPlant(scene, -3.06, 1.643, 0.82, {
    scale: 0.82,
    seed: 33,
    leaves: 9,
    spread: 0.1,
    trailing: true,
    potMaterial: materials.ceramic,
  });

  // Books lying on the upper shelf, built in world space.
  addFlatBook(scene, -3.06, 2.143, -0.36, 0.28, 0.04, 0.22, bookMats[2], Math.PI / 2);
  addFlatBook(scene, -3.065, 2.183, -0.35, 0.25, 0.035, 0.2, bookMats[1], Math.PI / 2 + 0.08);
  addSphere(scene, 0.065, 14, materials.terracotta, -3.06, 2.143 + 0.065, 0.02).scale.set(1, 1.1, 1);

  // ---------------------------------------------------------------------------
  // Desk chair
  // ---------------------------------------------------------------------------

  const chair = new THREE.Group();
  chair.name = 'chair';
  chair.position.set(0.72, 0, 0.52);
  chair.rotation.y = 2.16;
  scene.add(chair);

  addCylinder(chair, 0.036, 0.046, 0.3, 24, materials.metalDark, 0, 0.26, 0);
  for (let i = 0; i < 5; i += 1) {
    const angle = 0.3 + (i * Math.PI * 2) / 5;
    const cx = Math.cos(angle) * 0.17;
    const cz = Math.sin(angle) * 0.17;
    addRounded(chair, 0.34, 0.034, 0.042, 0.016, materials.metalDark, cx, 0.075, cz, {
      rotation: [0, -angle, 0],
      segments: 3,
    });
    addSphere(chair, 0.036, 16, materials.dark, Math.cos(angle) * 0.33, 0.036, Math.sin(angle) * 0.33);
  }
  addRounded(chair, 0.54, 0.05, 0.52, 0.04, materials.metalDark, 0, 0.425, 0.0, { segments: 5 });
  addSoftSlab(chair, 0.53, 0.115, 0.5, 0.055, materials.chairFabric, 0, 0.495, 0.02, {
    segments: mobile ? 4 : 6,
    amount: 0.011,
    scale: 6.4,
    seed: 31,
    topOnly: 0.5,
  });
  addSoftSlab(chair, 0.5, 0.66, 0.095, 0.045, materials.chairFabric, 0, 0.86, -0.26, {
    rotation: [-0.14, 0, 0],
    segments: mobile ? 4 : 6,
    amount: 0.012,
    scale: 6.2,
    seed: 32,
    topOnly: 0.5,
  });
  addRounded(chair, 0.075, 0.33, 0.045, 0.02, materials.metalDark, 0, 0.74, -0.315, {
    rotation: [-0.14, 0, 0],
    segments: 4,
  });
  for (const side of [-1, 1]) {
    addRounded(chair, 0.04, 0.23, 0.05, 0.018, materials.metalDark, side * 0.305, 0.62, -0.03, {
      segments: 3,
    });
    addRounded(chair, 0.062, 0.042, 0.34, 0.022, materials.chairFabric, side * 0.305, 0.75, -0.05, {
      segments: 4,
    });
  }

  // ---------------------------------------------------------------------------
  // Monitor, keyboard, mouse
  // ---------------------------------------------------------------------------

  const MONITOR_X = 2.36;
  const MONITOR_Z = -0.62;
  const MONITOR_YAW = -0.7;
  const monitorGroup = new THREE.Group();
  monitorGroup.name = 'monitor';
  monitorGroup.position.set(MONITOR_X, 1.39, MONITOR_Z);
  monitorGroup.rotation.y = MONITOR_YAW;
  scene.add(monitorGroup);
  setAction(monitorGroup, 'monitor');

  addRounded(monitorGroup, 0.34, 0.03, 0.24, 0.012, materials.aluminum, 0, deskTop - 1.39 + 0.015, -0.01, {
    segments: 5,
  });
  addRounded(monitorGroup, 0.085, 0.2, 0.052, 0.018, materials.aluminum, 0, -0.365, -0.035, {
    segments: 5,
  });
  addRounded(monitorGroup, 0.96, 0.62, 0.055, 0.035, materials.monitor, 0, 0, 0, { segments: 7 });
  addCylinder(monitorGroup, 0.012, 0.012, 0.004, 16, materials.woodDark, 0, -0.267, 0.027, {
    rotation: [Math.PI / 2, 0, 0],
    cast: false,
  });

  const screenCanvas = document.createElement('canvas');
  screenCanvas.width = 900;
  screenCanvas.height = 500;
  const screenTexture = new THREE.CanvasTexture(screenCanvas);
  screenTexture.colorSpace = THREE.SRGBColorSpace;
  screenTexture.anisotropy = 4;
  screenTexture.needsUpdate = true;
  const screenMaterial = new THREE.MeshBasicMaterial({ map: screenTexture, toneMapped: false });
  const screenMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.482), screenMaterial);
  screenMesh.position.set(0, 0.035, 0.0285);
  finish(screenMesh, monitorGroup, { cast: false, receive: false });

  const monitorLight = new THREE.PointLight(0xd4e6c3, 0.35, 2.2, 2);
  monitorLight.position.set(0, -0.02, 0.62);
  monitorGroup.add(monitorLight);
  // The monitor's own light goes cool blue at night.
  const MONITOR_DAY = new THREE.Color(0xd4e6c3);
  const MONITOR_NIGHT = new THREE.Color(0xa9c2ee);

  const monitorFront = new THREE.Vector2(Math.sin(MONITOR_YAW), Math.cos(MONITOR_YAW));
  const monitorRight = new THREE.Vector2(Math.cos(MONITOR_YAW), -Math.sin(MONITOR_YAW));
  const monitorWorld = new THREE.Vector2(MONITOR_X, MONITOR_Z);

  // Keyboard, resting on the desk right in front of the monitor.
  const keyboard = new THREE.Group();
  keyboard.position.set(
    monitorWorld.x + monitorFront.x * 0.42,
    deskTop + 0.014,
    monitorWorld.y + monitorFront.y * 0.42,
  );
  keyboard.rotation.y = MONITOR_YAW;
  scene.add(keyboard);
  addRounded(keyboard, 0.62, 0.024, 0.2, 0.012, materials.cream, 0, 0, 0, { cast: true });
  const keysMaterial = makeMat({ map: textures.keyboard, roughness: 0.82 });
  const keys = new THREE.Mesh(new THREE.PlaneGeometry(0.57, 0.16), keysMaterial);
  keys.rotation.x = -Math.PI / 2;
  keys.position.set(0, 0.0128, 0);
  finish(keys, keyboard, { cast: false, receive: true });

  // Mouse, beside the keyboard on the desk.
  const mouseX = monitorWorld.x + monitorFront.x * 0.5 + monitorRight.x * 0.47;
  const mouseZ = monitorWorld.y + monitorFront.y * 0.5 + monitorRight.y * 0.47;
  addRounded(scene, 0.07, 0.03, 0.11, 0.03, materials.cream, mouseX, deskTop + 0.017, mouseZ, {
    rotation: [0, MONITOR_YAW, 0],
  });

  // ---------------------------------------------------------------------------
  // Speakers
  // ---------------------------------------------------------------------------

  function addSpeaker(x, z) {
    const group = new THREE.Group();
    group.position.set(x, deskTop, z);
    group.rotation.y = -0.92;
    scene.add(group);
    addRounded(group, 0.21, 0.33, 0.23, 0.03, materials.speakerBody, 0, 0.165, 0, { segments: 6 });
    addRounded(group, 0.18, 0.29, 0.014, 0.012, makeMat({ color: 0x272c27, roughness: 0.8 }), 0, 0.165, 0.117, {
      cast: false,
      segments: 4,
    });
    addCylinder(group, 0.07, 0.07, 0.018, 36, materials.speakerCone, 0, 0.115, 0.128, {
      rotation: [Math.PI / 2, 0, 0],
      cast: false,
    });
    addTorus(group, 0.072, 0.01, 12, 36, materials.metalDark, 0, 0.115, 0.139, { cast: false });
    addSphere(group, 0.032, 22, materials.speakerCone, 0, 0.255, 0.132, { cast: false });
  }

  addSpeaker(
    monitorWorld.x + monitorRight.x * -0.6 + monitorFront.x * -0.1,
    monitorWorld.y + monitorRight.y * -0.6 + monitorFront.y * -0.1,
  );
  addSpeaker(
    monitorWorld.x + monitorRight.x * 0.6 + monitorFront.x * -0.1,
    monitorWorld.y + monitorRight.y * 0.6 + monitorFront.y * -0.1,
  );

  // ---------------------------------------------------------------------------
  // Desk lamp
  // ---------------------------------------------------------------------------

  const lamp = new THREE.Group();
  lamp.name = 'lamp';
  lamp.position.set(1.56, deskTop, -1.86);
  scene.add(lamp);
  setAction(lamp, 'lamp');
  addCylinder(lamp, 0.105, 0.115, 0.028, 40, materials.brass, 0, 0.014, 0);
  addCylinder(lamp, 0.012, 0.015, 0.33, 20, materials.brass, 0, 0.165, 0);
  addSphere(lamp, 0.024, 20, materials.brass, 0, 0.335, 0);
  addCylinder(lamp, 0.075, 0.2, 0.22, mobile ? 32 : 56, materials.lampShade, 0, 0.38, 0, {
    openEnded: true,
    cast: false,
  });
  addSphere(lamp, 0.045, 24, materials.lampBulb, 0, 0.345, 0, { cast: false });
  addCylinder(lamp, 0.07, 0.07, 0.012, 32, materials.brass, 0, 0.49, 0, { cast: false });
  addHit(lamp, 'lamp', 0.52, 0.56, 0.52, 0, 0.32, 0);

  const lampLight = new THREE.PointLight(0xffb066, 12, 6.5, 1.6);
  lampLight.position.set(1.56, deskTop + 0.36, -1.86);
  scene.add(lampLight);

  // ---------------------------------------------------------------------------
  // Mug, pen cup, flowers, book stack
  // ---------------------------------------------------------------------------

  const mugX = 2.18;
  const mugZ = 0.98;
  addCylinder(scene, 0.105, 0.1, 0.012, 40, materials.ceramic, mugX, deskTop + 0.006, mugZ);
  addCylinder(scene, 0.06, 0.052, 0.105, 40, materials.ceramic, mugX, deskTop + 0.0645, mugZ);
  addCylinder(scene, 0.052, 0.052, 0.008, 40, materials.coffee, mugX, deskTop + 0.11, mugZ, { cast: false });
  addTorus(scene, 0.035, 0.012, 16, 36, materials.ceramic, mugX + 0.064, deskTop + 0.068, mugZ, {
    rotation: [0, -0.35, 0],
  });

  // Pen cup
  const penX = 2.36;
  const penZ = 1.22;
  addCylinder(scene, 0.06, 0.052, 0.11, 24, materials.terracotta, penX, deskTop + 0.055, penZ);
  const pencilMats = [0x9a5a43, 0xd0a259, 0x314250, 0xe1d6c2, 0x60704f, 0xb36c50];
  const pencilRandom = mulberry32(131);
  for (let i = 0; i < 7; i += 1) {
    const angle = (i / 7) * Math.PI * 2 + 0.3;
    const dx = Math.cos(angle) * 0.016;
    const dz = Math.sin(angle) * 0.016;
    addStick(
      scene,
      [penX + dx, deskTop + 0.02, penZ + dz],
      [penX + dx * 2.6 + pencilRandom() * 0.025, deskTop + 0.16 + pencilRandom() * 0.055, penZ + dz * 2.6],
      0.006,
      0.006,
      makeMat({ color: pencilMats[i % pencilMats.length], roughness: 0.7 }),
      { radialSegments: 5, cast: false },
    );
  }

  // Glass vase and flowers on the return desk
  const vaseX = 0.95;
  const vaseZ = -2.18;
  const vaseBaseY = deskTop;
  addCylinder(scene, 0.085, 0.07, 0.26, 40, materials.glass, vaseX, vaseBaseY + 0.13, vaseZ, {
    cast: false,
    receive: false,
  });
  addCylinder(scene, 0.066, 0.062, 0.01, 20, makeMat({ color: 0x8fa98c, roughness: 0.18 }), vaseX, vaseBaseY + 0.005, vaseZ, {
    cast: false,
  });

  const flowerRandom = mulberry32(173);
  const flowerEnds = [
    [-0.17, 0.5, 0.02],
    [-0.07, 0.62, -0.04],
    [0.02, 0.52, 0.06],
    [0.13, 0.6, -0.02],
    [0.2, 0.46, 0.07],
    [-0.02, 0.42, 0.1],
    [-0.23, 0.4, 0.08],
  ];
  flowerEnds.forEach(([dx, height, dz], index) => {
    const base = [vaseX + dx * 0.3, vaseBaseY + 0.1, vaseZ + dz * 0.3];
    const top = [vaseX + dx, vaseBaseY + height, vaseZ + dz];
    addStick(scene, base, top, 0.006, 0.008, materials.stem, {
      radialSegments: 5,
      cast: false,
    });
    const scale = 0.9 + flowerRandom() * 0.22;
    const mat = flowerMats[index % flowerMats.length];
    for (let petal = 0; petal < 5; petal += 1) {
      const angle = (petal / 5) * Math.PI * 2 + index * 0.6;
      const petalMesh = addSphere(
        scene,
        1,
        8,
        mat,
        top[0] + Math.cos(angle) * 0.036 * scale,
        top[1] + Math.sin(angle) * 0.03 * scale,
        top[2] + 0.014,
        { cast: false },
      );
      petalMesh.scale.set(0.035 * scale, 0.032 * scale, 0.02 * scale);
    }
    addSphere(scene, 0.017 * scale, 8, materials.flowerCenter, top[0], top[1], top[2] + 0.03, {
      cast: false,
    });
    if (index % 2 === 0) {
      const midX = vaseX + dx * 0.62;
      const midY = vaseBaseY + height * 0.58;
      const midZ = vaseZ + dz * 0.62;
      const leaf = addSphere(scene, 1, 7, leafMats[index % leafMats.length], midX + 0.035, midY, midZ + 0.005, {
        cast: false,
      });
      leaf.scale.set(0.058, 0.014, 0.085);
      leaf.rotation.z = index % 4 === 0 ? 0.65 : -0.65;
    }
  });

  // Book stack at the near end of the desk
  addFlatBook(scene, 2.6, deskTop, 2.22, 0.38, 0.052, 0.28, bookMats[1], 0.06);
  addFlatBook(scene, 2.59, deskTop + 0.051, 2.21, 0.34, 0.044, 0.25, bookMats[5], -0.05);
  addFlatBook(scene, 2.61, deskTop + 0.094, 2.23, 0.31, 0.046, 0.24, bookMats[9], 0.1);
  addFlatBook(scene, 2.6, deskTop + 0.139, 2.22, 0.27, 0.038, 0.21, bookMats[3], -0.08);

  // ---------------------------------------------------------------------------
  // Receipts pinned to the walls
  // ---------------------------------------------------------------------------

  const tapeMat = makeMat({ color: 0xe7dcc3, roughness: 0.84 });
  const receipts = [];
  const receiptSlots = [];

  function makeReceiptMaterial(canvasWidth, canvasHeight) {
    const canvas = document.createElement('canvas');
    canvas.width = canvasWidth;
    canvas.height = canvasHeight;
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    const material = makeMat({
      map: texture,
      roughness: 0.93,
      transparent: true,
      alphaTest: 0.35,
    });
    receiptSlots.push({ canvas, texture });
    return material;
  }

  function addWallReceipt({ wall, u, y, w, h, tilt, canvasHeight, seed = 0 }) {
    const anchor = new THREE.Group();
    if (wall === 'left') {
      anchor.position.set(-3.194, y, u);
      anchor.rotation.y = Math.PI / 2;
    } else {
      anchor.position.set(u, y, -2.794);
    }
    scene.add(anchor);

    const paperGroup = new THREE.Group();
    paperGroup.rotation.z = tilt;
    anchor.add(paperGroup);

    const material = makeReceiptMaterial(256, canvasHeight);
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
    finish(sheet, paperGroup, { cast: false, receive: true, pick: false });

    const tapeW = Math.min(0.078, w * 0.32);
    addBox(paperGroup, tapeW, 0.026, 0.003, tapeMat, -w * 0.26, h * 0.5 - 0.004, 0.004, {
      rotation: [0, 0, 0.48],
      cast: false,
      receive: false,
      pick: false,
    });
    addBox(paperGroup, tapeW, 0.026, 0.003, tapeMat, w * 0.26, h * 0.5 - 0.004, 0.004, {
      rotation: [0, 0, -0.48],
      cast: false,
      receive: false,
      pick: false,
    });

    addHit(paperGroup, 'receipt', w + 0.06, h + 0.06, 0.03, 0, 0, 0.012);
    setAction(paperGroup, 'receipt');
    receipts.push({ paperGroup, tilt, phase: seed * 1.7 });
  }

  // Back wall, above the desk return.
  addWallReceipt({ wall: 'back', u: 0.1, y: 2.2, w: 0.24, h: 0.525, tilt: -0.045, canvasHeight: 560, seed: 1 });
  addWallReceipt({ wall: 'back', u: 0.46, y: 2.335, w: 0.28, h: 0.36, tilt: 0.05, canvasHeight: 330, seed: 2 });
  addWallReceipt({ wall: 'back', u: 0.8, y: 2.16, w: 0.24, h: 0.44, tilt: -0.03, canvasHeight: 470, seed: 3 });
  addWallReceipt({ wall: 'back', u: 0.42, y: 1.92, w: 0.25, h: 0.39, tilt: 0.035, canvasHeight: 400, seed: 4 });
  addWallReceipt({ wall: 'back', u: 1.2, y: 2.3, w: 0.21, h: 0.46, tilt: 0.06, canvasHeight: 560, seed: 5 });
  // Back wall, near the window corner.
  addWallReceipt({ wall: 'back', u: 2.12, y: 2.38, w: 0.27, h: 0.35, tilt: -0.055, canvasHeight: 330, seed: 6 });
  // Left wall, above the foot of the bed.
  addWallReceipt({ wall: 'left', u: 1.42, y: 1.97, w: 0.24, h: 0.375, tilt: 0.04, canvasHeight: 400, seed: 7 });
  addWallReceipt({ wall: 'left', u: 1.68, y: 2.24, w: 0.24, h: 0.31, tilt: -0.05, canvasHeight: 330, seed: 8 });

  // Redraw every pinned receipt from the live ledger.
  function setLedger({ entries = [], currency = 'IDR', todayKey }) {
    const specs = buildReceiptSpecs({ entries, currency, todayKey });
    receiptSlots.forEach((slot, index) => {
      const ctx = slot.canvas.getContext('2d');
      drawReceiptPaper(ctx, slot.canvas.width, slot.canvas.height, {
        seed: 151 + index * 17,
        ...(specs[index] ?? {
          title: 'LEMMECHECK',
          items: [['No entries yet', '']],
          total: null,
          barcode: false,
        }),
      });
      slot.texture.needsUpdate = true;
    });
  }

  // ---------------------------------------------------------------------------
  // Dust motes in the window light
  // ---------------------------------------------------------------------------

  const dustRandom = mulberry32(233);
  const dustCount = mobile ? 34 : 54;
  const dustBase = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i += 1) {
    dustBase[i * 3] = 0.7 + dustRandom() * 2.2;
    dustBase[i * 3 + 1] = 0.85 + dustRandom() * 1.55;
    dustBase[i * 3 + 2] = -1.65 + dustRandom() * 3.0;
  }
  const dustGeometry = new THREE.BufferGeometry();
  dustGeometry.setAttribute('position', new THREE.BufferAttribute(dustBase.slice(), 3));
  const dustMaterial = new THREE.PointsMaterial({
    color: 0xffe6bc,
    size: 0.021,
    transparent: true,
    opacity: 0.46,
    depthWrite: false,
    sizeAttenuation: true,
  });
  const dust = new THREE.Points(dustGeometry, dustMaterial);
  dust.frustumCulled = false;
  scene.add(dust);

  // ---------------------------------------------------------------------------
  // Lights
  // ---------------------------------------------------------------------------

  const hemi = new THREE.HemisphereLight(0xffe6cc, 0x2a1f15, 0.72);
  scene.add(hemi);

  const ambient = new THREE.AmbientLight(0xffdcbe, 0.2);
  scene.add(ambient);

  const sun = new THREE.DirectionalLight(0xffd2a0, 3.2);
  sun.position.set(8.2, 6.2, 2.6);
  sun.target.position.set(-2.0, 0.45, 0.5);
  sun.castShadow = true;
  const shadowSize = mobile ? 1024 : 2048;
  sun.shadow.mapSize.set(shadowSize, shadowSize);
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 26;
  sun.shadow.camera.left = -7;
  sun.shadow.camera.right = 7;
  sun.shadow.camera.top = 7;
  sun.shadow.camera.bottom = -5;
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.035;
  sun.shadow.radius = 3;
  sun.shadow.camera.updateProjectionMatrix();
  scene.add(sun);
  scene.add(sun.target);

  const fill = new THREE.DirectionalLight(0xdfe6d2, 0.45);
  fill.position.set(-4, 4.5, 6);
  fill.target.position.set(-1.6, 0.8, 0.2);
  scene.add(fill);
  scene.add(fill.target);

  const bedSpot = new THREE.SpotLight(0xffd9ae, 3.8, 10, 0.62, 0.65, 1.15);
  bedSpot.position.set(3.0, 2.6, 0.1);
  bedSpot.target.position.set(-2.0, 0.5, 0.5);
  bedSpot.castShadow = false;

  const bedGlow = new THREE.PointLight(0xffe2c0, 1.9, 5.0, 2);
  bedGlow.position.set(-2.0, 2.3, 0.5);
  scene.add(bedGlow);
  scene.add(bedSpot);
  scene.add(bedSpot.target);

  // Sun beams streaming in from the window.
  const shafts = createSunShafts({ mobile });
  scene.add(shafts.group);

  // ---------------------------------------------------------------------------
  // Time-of-day mood (day, evening, night)
  // ---------------------------------------------------------------------------

  const makeEnv = (preset) => ({
    background: new THREE.Color(preset.background),
    hemiSky: new THREE.Color(preset.hemiSky),
    hemiGround: new THREE.Color(preset.hemiGround),
    ambientColor: new THREE.Color(preset.ambientColor),
    sunPos: new THREE.Vector3(...preset.sunPos),
    sunColor: new THREE.Color(preset.sunColor),
    fillColor: new THREE.Color(preset.fillColor),
    bedSpotColor: new THREE.Color(preset.bedSpotColor),
    bedGlowColor: new THREE.Color(preset.bedGlowColor),
    shaftColor: new THREE.Color(preset.shaftColor),
    dustColor: new THREE.Color(preset.dustColor),
    leafTint: new THREE.Color(preset.leafTint),
    windowTint: new THREE.Color(preset.windowTint),
    moonBlend: preset.sky.moon,
    // Window sky dome.
    skyTop: new THREE.Color(preset.sky.top),
    skyMid: new THREE.Color(preset.sky.mid),
    skyHorizon: new THREE.Color(preset.sky.horizon),
    skySun: new THREE.Color(preset.sky.sun),
    skySunDir: new THREE.Vector3(...preset.sky.sunDir),
    skyMoon: new THREE.Color(preset.sky.moonColor),
    skyMoonHalo: new THREE.Color(preset.sky.moonHalo),
    skyMoonDir: new THREE.Vector3(...preset.sky.moonDir),
    skyStars: new THREE.Color(preset.sky.stars),
    skyCloud: new THREE.Color(preset.sky.cloud),
    skyCloudShade: new THREE.Color(preset.sky.cloudShade),
    skyHillFar: new THREE.Color(preset.sky.hillFar),
    skyHillNear: new THREE.Color(preset.sky.hillNear),
    numbers: {
      exposure: preset.exposure,
      hemi: preset.hemi,
      ambient: preset.ambient,
      sun: preset.sun,
      fill: preset.fill,
      bedSpot: preset.bedSpot,
      bedGlow: preset.bedGlow,
      lampMax: preset.lampMax,
      lampShade: preset.lampShade,
      lampBulb: preset.lampBulb,
      shaft: preset.shaft,
      dust: preset.dust,
      monitorBase: preset.monitorBase,
      monitorBoost: preset.monitorBoost,
      ceilingGlow: preset.ceilingGlow,
      windowOpacity: preset.windowOpacity,
      skySunSize: preset.sky.sunSize,
      skySunGlow: preset.sky.sunGlow,
      skySunVisible: preset.sky.sunVisible,
      skyMoonSize: preset.sky.moonSize,
      skyMoonVisible: preset.sky.moonVisible,
      skyStarsAmount: preset.sky.starsAmount,
      skyClouds: preset.sky.clouds,
    },
  });

  const phaseEnvs = Object.fromEntries(
    Object.entries(DAY_PRESETS).map(([key, preset]) => [key, makeEnv(preset)]),
  );
  const env = makeEnv(DAY_PRESETS.day);
  let dayPhase = 'day';
  const TINT_KEYS = [
    'background',
    'hemiSky',
    'hemiGround',
    'ambientColor',
    'sunColor',
    'fillColor',
    'bedSpotColor',
    'bedGlowColor',
    'shaftColor',
    'dustColor',
    'leafTint',
    'windowTint',
    'skyTop',
    'skyMid',
    'skyHorizon',
    'skySun',
    'skyMoon',
    'skyMoonHalo',
    'skyStars',
    'skyCloud',
    'skyCloudShade',
    'skyHillFar',
    'skyHillNear',
  ];
  const VECTOR_KEYS = ['sunPos', 'skySunDir', 'skyMoonDir'];

  function setDayPhase(next) {
    dayPhase = DAY_PRESETS[next] ? next : 'day';
    return dayPhase;
  }

  function blendEnv(target, k) {
    for (const key of TINT_KEYS) {
      const value = env[key];
      value.lerp(target[key], k);
      if (Math.abs(value.r - target[key].r) + Math.abs(value.g - target[key].g) + Math.abs(value.b - target[key].b) < 1e-4) {
        value.copy(target[key]);
      }
    }
    for (const key of VECTOR_KEYS) {
      env[key].lerp(target[key], k);
      if (env[key].distanceToSquared(target[key]) < 1e-7) env[key].copy(target[key]);
    }
    env.moonBlend += (target.moonBlend - env.moonBlend) * k;
    if (Math.abs(env.moonBlend - target.moonBlend) < 1e-4) env.moonBlend = target.moonBlend;
    for (const key of Object.keys(env.numbers)) {
      env.numbers[key] += (target.numbers[key] - env.numbers[key]) * k;
    }
  }

  // ---------------------------------------------------------------------------
  // Runtime controls
  // ---------------------------------------------------------------------------

  const dustPosition = dustGeometry.attributes.position;

  function update({ time = 0, lamp = 1, curtainsOpen = 1, restDim = 0, monitorGlow = 0, motion = true, dt = 0, phase, snap = false }) {
    if (phase) setDayPhase(phase);
    const target = phaseEnvs[dayPhase] ?? phaseEnvs.day;
    const k = snap || dt <= 0 ? 1 : 1 - Math.exp(-dt * 1.6);
    blendEnv(target, k);
    const n = env.numbers;

    const open = Math.max(0, Math.min(1, curtainsOpen));
    const dim = Math.max(0, Math.min(1, restDim));
    const lampLevel = Math.max(0, Math.min(1, lamp));

    // Paint the blended mood onto the lights, sky, and materials.
    const sceneBackground = scene.background;
    if (sceneBackground?.isColor) sceneBackground.copy(env.background);
    hemi.color.copy(env.hemiSky);
    hemi.groundColor.copy(env.hemiGround);
    ambient.color.copy(env.ambientColor);
    sun.color.copy(env.sunColor);
    fill.color.copy(env.fillColor);
    bedSpot.color.copy(env.bedSpotColor);
    bedGlow.color.copy(env.bedGlowColor);
    dustMaterial.color.copy(env.dustColor);
    leafMaterial.color.copy(env.leafTint);
    materials.windowGlass.color.copy(env.windowTint);
    materials.windowGlass.opacity = n.windowOpacity;
    materials.ceiling.emissiveIntensity = n.ceilingGlow;
    monitorLight.color.copy(MONITOR_DAY).lerp(MONITOR_NIGHT, env.moonBlend);
    let sunMoved = false;
    if (sun.position.distanceToSquared(env.sunPos) > 1e-10) {
      sun.position.copy(env.sunPos);
      sunMoved = true;
    }

    materials.lampShade.emissiveIntensity = 0.02 + lampLevel * n.lampShade;
    materials.lampBulb.emissiveIntensity = 0.05 + lampLevel * n.lampBulb;
    lampLight.intensity = n.lampMax * lampLevel;

    hemi.intensity = n.hemi * (1 - dim * 0.45) * (0.82 + 0.18 * open);
    ambient.intensity = n.ambient * (1 - dim * 0.4) * (0.85 + 0.15 * open);
    sun.intensity = n.sun * (1 - dim * 0.45) * (0.12 + 0.88 * open);
    fill.intensity = n.fill * (1 - dim * 0.4) * (1 + (1 - open) * 0.25);
    bedSpot.intensity = n.bedSpot * (1 - dim * 0.35) * (0.22 + 0.78 * open);
    bedGlow.intensity = n.bedGlow * (1 - dim * 0.35) * (0.82 + 0.18 * open);
    monitorLight.intensity = (n.monitorBase + monitorGlow * n.monitorBoost) * (1 - dim * 0.35);
    shafts.update({ time, open, dim, color: env.shaftColor, opacity: n.shaft });
    skyDome.update({ time: motion ? time : 0, env });

    const scale = 0.16 + 0.84 * (1 - open);
    curtains.forEach(({ group, mesh, phase }, index) => {
      group.scale.x = scale;
      if (motion) {
        group.rotation.y = -Math.PI / 2 + Math.sin(time * 0.55 + phase) * 0.008 * open;
        mesh.rotation.z = Math.sin(time * 0.82 + phase + index) * 0.005 * (0.3 + open);
      } else {
        group.rotation.y = -Math.PI / 2;
        mesh.rotation.z = 0;
      }
    });

    if (motion) {
      foliage.position.z = Math.sin(time * 0.42) * 0.04 * (0.25 + 0.75 * open);
      foliage.position.y = Math.sin(time * 0.31 + 0.8) * 0.015 * open;
      foliage.rotation.x = Math.sin(time * 0.29) * 0.006 * open;
      foliage.rotation.y = Math.sin(time * 0.23 + 1.0) * 0.01 * open;
    } else {
      foliage.position.set(0, 0, 0);
      foliage.rotation.set(0, 0, 0);
    }

    receipts.forEach(({ paperGroup, tilt, phase }) => {
      paperGroup.rotation.z = motion
        ? tilt + Math.sin(time * 0.62 + phase) * 0.009 * (0.35 + 0.65 * open)
        : tilt;
    });

    dustMaterial.opacity = n.dust * (1 - dim * 0.5) * (0.25 + 0.75 * open);
    dust.visible = dustMaterial.opacity > 0.02;
    if (motion && dust.visible) {
      for (let i = 0; i < dustCount; i += 1) {
        const bx = dustBase[i * 3];
        const by = dustBase[i * 3 + 1];
        const bz = dustBase[i * 3 + 2];
        dustPosition.setXYZ(
          i,
          bx + Math.sin(time * 0.16 + i * 1.7) * 0.05 * open,
          by + Math.sin(time * 0.24 + i * 0.91) * 0.075,
          bz + Math.cos(time * 0.13 + i * 1.1) * 0.035 * open,
        );
      }
      dustPosition.needsUpdate = true;
    }
    return sunMoved;
  }

  update({ time: 0, lamp: 1, curtainsOpen: 1, restDim: 0, monitorGlow: 0, motion: false, snap: true });

  return {
    pickables,
    interactive,
    screen: {
      canvas: screenCanvas,
      texture: screenTexture,
    },
    receiptTextures: receiptSlots.map((slot) => slot.texture),
    setLedger,
    setDayPhase,
    update,
  };
}
