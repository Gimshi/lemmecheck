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

// A painted sky dome seen through the window. One shader draws the gradient,
// drifting clouds, a sun with rays, a textured moon, twinkling stars, and far
// hill ridges. Every colour and amount is a uniform, so buildRoom can blend
// the weather between moods.
export function createWindowSky({ radius = 26, center = [1.4, 2.0, 2.6], segments = [64, 40] } = {}) {
  const group = new THREE.Group();
  group.name = 'window-sky';

  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    // Drawn late among opaque objects without writing depth, so the depth test
    // skips every pixel the room covers. Phones only shade the visible window sky.
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uTop: { value: new THREE.Color(0x2c6cb4) },
      uMid: { value: new THREE.Color(0x7db7e4) },
      uHorizon: { value: new THREE.Color(0xfff0d2) },
      uSunColor: { value: new THREE.Color(0xfff3d6) },
      uSunDir: { value: new THREE.Vector3(0.4, 0.09, -0.91).normalize() },
      uSunSize: { value: 0.018 },
      uSunGlow: { value: 1 },
      uSunVisible: { value: 1 },
      uMoonColor: { value: new THREE.Color(0xf3f6ff) },
      uMoonHalo: { value: new THREE.Color(0x9db8f0) },
      uMoonDir: { value: new THREE.Vector3(0.4, 0.09, -0.91).normalize() },
      uMoonSize: { value: 0.022 },
      uMoonVisible: { value: 0 },
      uStarColor: { value: new THREE.Color(0xdde9ff) },
      uStars: { value: 0 },
      uCloudColor: { value: new THREE.Color(0xffffff) },
      uCloudShade: { value: new THREE.Color(0xa9c2dc) },
      uClouds: { value: 0.4 },
      uHillFar: { value: new THREE.Color(0x9fbccd) },
      uHillNear: { value: new THREE.Color(0x608673) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uTop;
      uniform vec3 uMid;
      uniform vec3 uHorizon;
      uniform vec3 uSunColor;
      uniform vec3 uSunDir;
      uniform float uSunSize;
      uniform float uSunGlow;
      uniform float uSunVisible;
      uniform vec3 uMoonColor;
      uniform vec3 uMoonHalo;
      uniform vec3 uMoonDir;
      uniform float uMoonSize;
      uniform float uMoonVisible;
      uniform vec3 uStarColor;
      uniform float uStars;
      uniform vec3 uCloudColor;
      uniform vec3 uCloudShade;
      uniform float uClouds;
      uniform vec3 uHillFar;
      uniform vec3 uHillNear;
      varying vec3 vDir;

      float skyHash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }

      float skyNoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(skyHash(i), skyHash(i + vec2(1.0, 0.0)), f.x),
          mix(skyHash(i + vec2(0.0, 1.0)), skyHash(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }

      float skyFbm(vec2 p) {
        float value = 0.0;
        float amp = 0.5;
        for (int i = 0; i < 4; i += 1) {
          value += amp * skyNoise(p);
          p = p * 2.03 + vec2(17.1, 9.3);
          amp *= 0.5;
        }
        return value;
      }

      // One layer of round stars: soft core, plus a fine cross glint on the
      // brightest ones. Each cell has its own colour rank and twinkle phase.
      float starCells(vec2 uv, float seed) {
        vec2 g = floor(uv);
        vec2 f = fract(uv);
        float h = skyHash(g + seed);
        float present = step(0.4, h);
        vec2 c = vec2(skyHash(g + seed + 1.3), skyHash(g + seed + 2.7)) * 0.62 + 0.19;
        vec2 d = f - c;
        float dist = length(d);
        float rank = fract(h * 7.3);
        float radius = 0.05 + 0.11 * rank * rank;
        float core = 1.0 - smoothstep(0.0, radius, dist);
        float glintAmt = smoothstep(0.8, 1.0, rank);
        float glint =
          exp(-abs(d.y) * 190.0) * exp(-abs(d.x) * 22.0) +
          exp(-abs(d.x) * 190.0) * exp(-abs(d.y) * 22.0);
        float twinkle = 0.72 + 0.28 * sin(uTime * (0.7 + h * 2.6) + h * 41.0);
        float value = core * core * 1.15 + glint * glintAmt * 0.6;
        return value * twinkle * present * (0.4 + 0.6 * rank);
      }

      float ridge(float az, float freq, float seed) {
        return skyNoise(vec2(az * freq + seed, seed * 2.3)) * 0.65 +
          skyNoise(vec2(az * freq * 3.1 + seed * 1.7, 5.0 + seed)) * 0.35;
      }

      void main() {
        vec3 n = normalize(vDir);
        float e = n.y;
        float az = atan(n.z, n.x);

        // Sky gradient across the strip the window shows (horizon to a little above).
        float t = clamp(e / 0.062, 0.0, 1.0);
        vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.5, t));
        col = mix(col, uTop, smoothstep(0.38, 1.0, t));

        // Warm glow along the horizon, strongest toward the sun.
        vec2 flatDir = normalize(vec2(n.x, n.z) + vec2(1e-5, 1e-5));
        float sunSide = max(dot(flatDir, normalize(vec2(uSunDir.x, uSunDir.z) + vec2(1e-5, 1e-5))), 0.0);
        float horizonBand = exp(-max(e, 0.0) * 46.0);
        col += uSunColor * horizonBand * (0.1 + 0.42 * pow(sunSide, 10.0)) * uSunVisible * (0.4 + 0.6 * uSunGlow);
        col += uHorizon * horizonBand * 0.05;

        // Stars, fading near the horizon haze, over a faint milky dust band.
        if (uStars > 0.001) {
          float fade = smoothstep(-0.002, 0.03, e) * uStars;
          vec2 suv = vec2(az * 76.0, e * 140.0);
          float s =
            starCells(suv, 0.0) +
            starCells(suv * 1.9 + vec2(7.3, 2.1), 17.0) * 0.78 +
            starCells(suv * 0.6 + vec2(1.7, 5.9), 41.0) * 1.35;
          vec3 starTint = mix(uStarColor, vec3(1.0, 0.85, 0.7), 0.25 * skyHash(floor(suv * 1.9) + 4.0));
          col += starTint * s * fade * 1.35;
          float bandT = (e * 0.85 + az * 0.55 + 0.64) * 6.5;
          float band = exp(-bandT * bandT);
          float dust = skyFbm(vec2(az * 22.0, e * 40.0));
          col += uStarColor * band * dust * fade * 0.1;
        }

        // The sun: corona, horizon streak, soft rays, and a hot core.
        if (uSunVisible > 0.001) {
          vec3 sRight = normalize(cross(vec3(0.0, 1.0, 0.0), uSunDir));
          vec3 sUp = cross(uSunDir, sRight);
          vec2 sp = vec2(dot(n, sRight), dot(n, sUp));
          float sd = acos(clamp(dot(n, uSunDir), -1.0, 1.0));
          float ang = atan(sp.y, sp.x);
          float corona = exp(-sd * 26.0) * 0.85 + exp(-sd * 8.0) * 0.2;
          float streak = exp(-abs(sp.y) * 150.0) * exp(-abs(sp.x) * 9.0) * 0.3;
          float rays = pow(0.5 + 0.5 * sin(ang * 9.0 + 1.7), 4.0) * exp(-sd * 9.0) * 0.32;
          float raysFine = pow(0.5 + 0.5 * sin(ang * 15.0 + 0.4), 6.0) * exp(-sd * 13.0) * 0.2;
          col += uSunColor * (corona + streak + rays + raysFine) * uSunVisible * (0.4 + 0.6 * uSunGlow) * 0.72;
          float disc = 1.0 - smoothstep(uSunSize * 0.92, uSunSize, sd);
          float core = 1.0 - smoothstep(0.0, uSunSize * 0.62, sd);
          vec3 sunCol = mix(uSunColor, vec3(1.0, 0.97, 0.9), 0.35);
          col = mix(col, sunCol + vec3(1.0, 0.95, 0.85) * core * 0.25, disc * uSunVisible);
        }

        // The moon: soft halo with a thin ring, shaded disc, seas and craters.
        if (uMoonVisible > 0.001) {
          float md = acos(clamp(dot(n, uMoonDir), -1.0, 1.0));
          float halo = exp(-md * 34.0) * 0.62 + exp(-md * 9.0) * 0.16;
          float ringT = (md - 0.1) / 0.01;
          float ring = exp(-ringT * ringT) * 0.045;
          col += uMoonHalo * (halo + ring) * uMoonVisible;
          float disc = 1.0 - smoothstep(uMoonSize * 0.93, uMoonSize, md);
          if (disc > 0.0) {
            vec3 mRight = normalize(cross(vec3(0.0, 1.0, 0.0), uMoonDir));
            vec3 mUp = cross(uMoonDir, mRight);
            vec2 mp = vec2(dot(n, mRight), dot(n, mUp)) / uMoonSize;
            float r = clamp(length(mp), 0.0, 1.0);
            float limb = sqrt(max(0.0, 1.0 - r * r));
            vec2 sp = mp * 0.5;
            float maria = smoothstep(0.44, 0.72, skyNoise(sp * 2.6 + vec2(3.1, 1.7)));
            float basin = smoothstep(0.55, 0.8, skyNoise(sp * 5.2 + vec2(9.0, 4.0)));
            float craters = skyNoise(sp * 12.0 + 2.0) * 0.5 + skyNoise(sp * 24.0 + 5.0) * 0.25;
            float shade = 0.76 + 0.3 * limb + 0.08 * craters;
            vec3 moonCol = uMoonColor * shade;
            moonCol = mix(moonCol, moonCol * vec3(0.62, 0.7, 0.88), clamp(maria * 0.62 + basin * 0.34, 0.0, 0.8));
            moonCol += uMoonColor * pow(1.0 - r, 10.0) * 0.1;
            col = mix(col, moonCol, disc * uMoonVisible);
          }
        }

        // Thin clouds drifting low in the sky, lit by the sun or moon.
        if (uClouds > 0.001) {
          vec2 cuv = n.xz / max(e + 0.22, 0.07) * 0.8 + vec2(uTime * 0.0045, 0.0);
          float c = skyFbm(cuv * 1.2);
          float detail = skyFbm(cuv * 2.9 + vec2(5.0, 2.0));
          float density = smoothstep(1.0 - uClouds + 0.1, 1.0 - uClouds + 0.34, c + detail * 0.26);
          density *= smoothstep(-0.12, 0.02, e) * (1.0 - smoothstep(0.04, 0.085, e) * 0.6);
          float sunLit = clamp(dot(n, uSunDir), 0.0, 1.0);
          float moonLit = clamp(dot(n, uMoonDir), 0.0, 1.0);
          float silver = pow(sunLit, 14.0) * uSunVisible + pow(moonLit, 18.0) * uMoonVisible;
          vec3 cloudCol = mix(uCloudShade, uCloudColor, clamp(0.15 + 0.4 * sunLit * uSunVisible + 0.32 * moonLit * uMoonVisible, 0.0, 1.0));
          cloudCol = mix(cloudCol, uCloudColor, smoothstep(0.45, 1.0, detail) * 0.35);
          cloudCol += uCloudColor * silver * 0.4;
          col = mix(col, cloudCol, density * 0.72);
        }

        // Three hill ridges with haze between them for depth.
        float aa = 0.0026;
        float farH = -0.062 + 0.052 * ridge(az, 1.1, 11.0);
        float midH = -0.092 + 0.06 * ridge(az, 1.9, 23.0);
        float nearH = -0.128 + 0.07 * ridge(az, 2.6, 37.0) + 0.01 * skyNoise(vec2(az * 70.0, 2.0));
        float farMask = 1.0 - smoothstep(farH - aa, farH + aa, e);
        col = mix(col, mix(uHillFar, uHorizon, 0.36), farMask);
        col = mix(col, uHorizon, exp(-abs(e - farH) * 38.0) * 0.14);
        float midMask = 1.0 - smoothstep(midH - aa, midH + aa, e);
        col = mix(col, mix(uHillFar, uHillNear, 0.5), midMask);
        float nearMask = 1.0 - smoothstep(nearH - aa, nearH + aa, e);
        col = mix(col, uHillNear, nearMask);

        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }
    `,
  });

  const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, segments[0], segments[1]), material);
  mesh.position.set(...center);
  mesh.renderOrder = 4;
  group.add(mesh);

  return {
    group,
    material,
    update({ time = 0, env }) {
      const u = material.uniforms;
      u.uTime.value = time;
      if (!env) return;
      u.uTop.value.copy(env.skyTop);
      u.uMid.value.copy(env.skyMid);
      u.uHorizon.value.copy(env.skyHorizon);
      u.uSunColor.value.copy(env.skySun);
      u.uSunDir.value.copy(env.skySunDir).normalize();
      u.uMoonColor.value.copy(env.skyMoon);
      u.uMoonHalo.value.copy(env.skyMoonHalo);
      u.uMoonDir.value.copy(env.skyMoonDir).normalize();
      u.uStarColor.value.copy(env.skyStars);
      u.uCloudColor.value.copy(env.skyCloud);
      u.uCloudShade.value.copy(env.skyCloudShade);
      u.uHillFar.value.copy(env.skyHillFar);
      u.uHillNear.value.copy(env.skyHillNear);
      const n = env.numbers;
      u.uSunSize.value = n.skySunSize;
      u.uSunGlow.value = n.skySunGlow;
      u.uSunVisible.value = n.skySunVisible;
      u.uMoonSize.value = n.skyMoonSize;
      u.uMoonVisible.value = n.skyMoonVisible;
      u.uStars.value = n.skyStarsAmount;
      u.uClouds.value = n.skyClouds;
    },
    dispose() {
      mesh.geometry.dispose();
      material.dispose();
    },
  };
}
