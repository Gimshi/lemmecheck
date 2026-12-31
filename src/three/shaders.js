import * as THREE from 'three';

// Adds a fine woven-cloth pattern to a built-in lit material.
// The weave varies the albedo in world space, so it stays even on scaled meshes.
export function applyFabricShader(material, { scale = 42, strength = 0.14, seed = 0 } = {}) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uFabricScale = { value: scale };
    shader.uniforms.uFabricStrength = { value: strength };
    shader.uniforms.uFabricSeed = { value: seed };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vFabricPos;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvFabricPos = (modelMatrix * vec4(transformed, 1.0)).xyz;',
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uFabricScale;
        uniform float uFabricStrength;
        uniform float uFabricSeed;
        varying vec3 vFabricPos;
        float fabricHash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
        }
        float fabricWeave(vec2 p) {
          vec2 cell = floor(p);
          vec2 f = fract(p);
          float a = fabricHash(cell);
          float b = fabricHash(cell + vec2(19.7, 7.3));
          float warp = 0.5 + 0.5 * sin(f.x * 6.2831 + a * 4.0);
          float weft = 0.5 + 0.5 * sin(f.y * 6.2831 + b * 4.0);
          float over = step(0.5, fract((cell.x + cell.y) * 0.5));
          return mix(warp, weft, over) + (fabricHash(cell + 3.1) - 0.5) * 0.4;
        }`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec2 fabricUv =
          vec2(vFabricPos.x + vFabricPos.z, vFabricPos.y * 1.3 + vFabricPos.z * 0.45) * uFabricScale +
          uFabricSeed;
        float weave = fabricWeave(fabricUv) - 0.5;
        diffuseColor.rgb *= 1.0 + weave * uFabricStrength;`,
      );
  };
  material.customProgramCacheKey = () => `fabric-${scale}-${strength}-${seed}`;
  return material;
}

// Soft, warm sun beams that stretch from the window into the room.
export function createSunShafts({ mobile = false } = {}) {
  const group = new THREE.Group();
  group.name = 'sun-shafts';
  group.renderOrder = 3;

  const material = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uColor: { value: new THREE.Color(0xffd7a3) },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uOpacity;
      uniform vec3 uColor;
      varying vec2 vUv;

      float shaftHash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }
      float shaftNoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(shaftHash(i), shaftHash(i + vec2(1.0, 0.0)), f.x),
          mix(shaftHash(i + vec2(0.0, 1.0)), shaftHash(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }

      void main() {
        float across = smoothstep(0.0, 0.34, vUv.x) * (1.0 - smoothstep(0.66, 1.0, vUv.x));
        float along = smoothstep(0.0, 0.1, vUv.y) * (1.0 - smoothstep(0.4, 1.0, vUv.y));
        float dust = shaftNoise(vec2(vUv.x * 5.0 + uTime * 0.03, vUv.y * 2.2 - uTime * 0.018));
        float fine = shaftNoise(vec2(vUv.x * 13.0 - uTime * 0.05, vUv.y * 5.0 + 3.0));
        float alpha = across * along * (0.5 + 0.32 * dust + 0.18 * fine) * uOpacity;
        gl_FragColor = vec4(uColor, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });

  const sunDir = new THREE.Vector3(-0.85, -0.48, -0.18).normalize();
  const up = new THREE.Vector3(0, 1, 0);
  const align = new THREE.Quaternion().setFromUnitVectors(up, sunDir);
  const beams = mobile
    ? [
        { start: [3.13, 2.15, -0.9], width: 1.05, length: 5.4, roll: 0.12 },
        { start: [3.13, 2.05, 0.7], width: 0.8, length: 5.0, roll: -0.2 },
      ]
    : [
        { start: [3.13, 2.24, -1.35], width: 0.78, length: 5.3, roll: 0.14 },
        { start: [3.13, 2.12, 0.05], width: 1.1, length: 6.1, roll: -0.06 },
        { start: [3.13, 2.02, 1.1], width: 0.62, length: 4.7, roll: -0.24 },
      ];
  const rollQuat = new THREE.Quaternion();

  beams.forEach(({ start, width, length, roll }) => {
    const geometry = new THREE.PlaneGeometry(width, length, 1, 6);
    geometry.translate(0, length / 2, 0);
    const mesh = new THREE.Mesh(geometry, material);
    rollQuat.setFromAxisAngle(up, roll);
    mesh.quaternion.copy(rollQuat).multiply(align);
    mesh.position.set(...start);
    mesh.frustumCulled = false;
    mesh.renderOrder = 3;
    group.add(mesh);
  });

  group.visible = false;

  return {
    group,
    update({ time = 0, open = 1, dim = 0, color, opacity = 0.115 }) {
      material.uniforms.uTime.value = time;
      if (color) material.uniforms.uColor.value.copy(color);
      const amount = opacity * open * (1 - dim * 0.85);
      material.uniforms.uOpacity.value = amount;
      group.visible = amount > 0.004;
    },
    dispose() {
      material.dispose();
    },
  };
}
