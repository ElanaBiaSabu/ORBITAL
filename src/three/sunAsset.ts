import * as THREE from 'three';

/**
 * True-3D NASA SDO/AIA (304Å + 171Å composite) Sun built to match the exact
 * visual drama, color contrast, limb brightening, fiery crimson corona,
 * incandescent golden-yellow active loop arcades, and limb flare plumes
 * of the user's reference solar image — while being genuinely spherical 3D
 * from every angle with subtle live plasma animation.
 */

export interface RealisticSunHandle {
  group: THREE.Group;
  update: (elapsed: number, dt: number, reducedMotion: boolean) => void;
  dispose: () => void;
}

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function latLonToDir(latDeg: number, lonDeg: number): THREE.Vector3 {
  const lat = THREE.MathUtils.degToRad(latDeg);
  const lon = THREE.MathUtils.degToRad(lonDeg);
  return new THREE.Vector3(
    Math.cos(lat) * Math.cos(lon),
    Math.sin(lat),
    Math.cos(lat) * Math.sin(lon)
  ).normalize();
}

function buildTangentBasis(n: THREE.Vector3, axisAngle: number): { t: THREE.Vector3; b: THREE.Vector3 } {
  const ref = Math.abs(n.y) < 0.92 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
  const rawT = new THREE.Vector3().crossVectors(ref, n).normalize();
  const rawB = new THREE.Vector3().crossVectors(n, rawT).normalize();
  const ca = Math.cos(axisAngle);
  const sa = Math.sin(axisAngle);
  const t = rawT.clone().multiplyScalar(ca).addScaledVector(rawB, sa).normalize();
  const b = new THREE.Vector3().crossVectors(n, t).normalize();
  return { t, b };
}

function createProminenceLoop(
  sunRadius: number,
  dir: THREE.Vector3,
  axisAngle: number,
  span: number,
  lateral: number,
  archHeight: number,
  tubeRadius: number,
  skew: number,
  material: THREE.ShaderMaterial
): { mesh: THREE.Mesh; geo: THREE.TubeGeometry } {
  const { t, b } = buildTangentBasis(dir, axisAngle);
  const p0Dir = dir.clone().addScaledVector(t, -span).addScaledVector(b, lateral).normalize();
  const p3Dir = dir.clone().addScaledVector(t, span).addScaledVector(b, lateral * 0.9).normalize();
  const midDir = p0Dir.clone().add(p3Dir).normalize().addScaledVector(b, skew).normalize();

  const p0 = p0Dir.clone().multiplyScalar(sunRadius * 0.985);
  const p3 = p3Dir.clone().multiplyScalar(sunRadius * 0.985);
  const p1 = p0Dir.clone().lerp(midDir, 0.36).normalize().multiplyScalar(sunRadius + archHeight * 0.85);
  const p2 = p3Dir.clone().lerp(midDir, 0.36).normalize().multiplyScalar(sunRadius + archHeight * 0.82);
  const peak = midDir.clone().multiplyScalar(sunRadius + archHeight);

  const curve = new THREE.CatmullRomCurve3([p0, p1, peak, p2, p3]);
  const geo = new THREE.TubeGeometry(curve, 32, tubeRadius, 7, false);
  const mesh = new THREE.Mesh(geo, material);
  mesh.renderOrder = 3;
  return { mesh, geo };
}

/**
 * Builds a crossed 3D radial active-region flare plume anchored cleanly on the sphere surface
 * so bright golden-yellow EUV eruption fans protrude organically past the curved limb
 * from any viewing angle (zero flat billboard sticker!).
 */
function createActiveFlarePlume(
  sunRadius: number,
  dir: THREE.Vector3,
  height: number,
  width: number,
  material: THREE.ShaderMaterial
): { group: THREE.Group; geo: THREE.PlaneGeometry } {
  const plumeGroup = new THREE.Group();
  const geo = new THREE.PlaneGeometry(width, height, 6, 8);
  // Shift pivot to base edge so plume grows radially outward from the surface
  geo.translate(0, height * 0.42, 0);

  // Two crossed radial sheets give genuine 3D volumetric thickness as camera orbits
  const pA = new THREE.Mesh(geo, material);
  const pB = new THREE.Mesh(geo, material);
  pB.rotation.y = Math.PI * 0.5;
  pA.renderOrder = 4;
  pB.renderOrder = 4;
  plumeGroup.add(pA, pB);

  const anchor = dir.clone().multiplyScalar(sunRadius * 0.992);
  plumeGroup.position.copy(anchor);
  plumeGroup.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);

  return { group: plumeGroup, geo };
}

export function createRealisticSun(radius = 3.25, onReady?: () => void): RealisticSunHandle {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  let disposed = false;

  // Load baked 2K composite NASA SDO/AIA 304Å + 171Å equirectangular texture
  const loader = new THREE.TextureLoader();
  let sunTex: THREE.Texture | null = null;

  // ---------------------------------------------------------------------------
  // 1. PRIMARY 3D SPHERE — REAL NASA SDO/AIA 304Å + 171Å CHROMOSPHERE & LOOPS
  //    With subtle animated plasma drift + authentic EUV limb brightening!
  // ---------------------------------------------------------------------------
  const photoGeo = new THREE.SphereGeometry(radius, 96, 72);
  const photoMat = new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: null },
      uHasMap: { value: 0.0 },
      uTime: { value: 0.0 },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vLocalDir;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vLocalDir = normalize(position);
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform sampler2D uMap;
      uniform float uHasMap;
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vLocalDir;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;

      float hash(vec3 p) {
        p = fract(p * 0.3183099 + 0.1);
        p *= 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }
      float noise(vec3 x) {
        vec3 i = floor(x);
        vec3 f = fract(x);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(mix(hash(i + vec3(0,0,0)), hash(i + vec3(1,0,0)), f.x),
              mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
          mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
              mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y),
          f.z
        );
      }

      void main() {
        vec3 n = normalize(vWorldNormal);
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float mu = clamp(dot(n, viewDir), 0.0, 1.0);

        // Subtle animated convection curl keeping NASA SDO fibrils razor sharp
        float t = uTime * 0.065;
        vec3 q = vLocalDir * 6.5 + vec3(t, -t * 0.55, t * 0.38);
        float nx = noise(q) - 0.5;
        float ny = noise(q + vec3(3.7, 1.9, -2.1)) - 0.5;
        vec2 curl = vec2(nx, ny) * 0.008;

        // Dual subtle counter-drift adds alive boiling motion without blurring active regions
        vec2 uvA = vec2(fract(vUv.x + curl.x + uTime * 0.0018), clamp(vUv.y + curl.y, 0.002, 0.998));
        vec2 uvB = vec2(fract(vUv.x - curl.x * 0.6 - uTime * 0.0011), clamp(vUv.y + curl.y * 0.6, 0.002, 0.998));

        vec3 col;
        if (uHasMap > 0.5) {
          vec3 sA = texture2D(uMap, uvA).rgb;
          vec3 sB = texture2D(uMap, uvB).rgb;
          col = mix(sA, sB, 0.24);
          // Slight dynamic shimmer strictly on blazing yellow-white active magnetic loops
          float lum = dot(col, vec3(0.35, 0.55, 0.10));
          float shimmer = 0.94 + 0.10 * sin(uTime * 1.45 + (nx + ny) * 18.0);
          float activeMask = smoothstep(0.42, 0.88, lum);
          col = mix(col, col * shimmer, activeMask);
          // Preserve deep dark crimson magnetic valleys while brightening luminous arcs
          col = pow(max(col, vec3(0.0)), vec3(1.04)) * 1.12;
          // Crisp golden-white incandescent tip lift on hottest loop knots
          col += vec3(0.24, 0.22, 0.10) * smoothstep(0.76, 1.0, lum);
        } else {
          // Instant crisp fallback matching SDO 304/171 palette during first frame
          float f = noise(vLocalDir * 12.0 + vec3(uTime * 0.04));
          col = mix(vec3(0.22, 0.015, 0.0), vec3(0.98, 0.44, 0.04), f);
        }

        // AUTHENTIC EUV LIMB BRIGHTENING (exact blazing crimson-orange-gold horizon ring!)
        float limb = 1.0 - mu;
        float rimBand = pow(limb, 2.8);
        float tightEdge = pow(limb, 6.2);
        vec3 rimCrimson = vec3(0.86, 0.12, 0.01);
        vec3 rimGold = vec3(1.00, 0.58, 0.08);
        col += rimCrimson * rimBand * 0.52;
        col += rimGold * tightEdge * 0.68;

        // Slight crisp micro-relief shading toward extreme horizon so sphere reads strongly 3D
        col *= (0.94 + 0.12 * mu);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const photoMesh = new THREE.Mesh(photoGeo, photoMat);
  group.add(photoMesh);
  disposables.push(photoGeo, photoMat);

  loader.load(`${import.meta.env.BASE_URL}textures/sun_sdo_euv.jpg`, (tex) => {
    if (disposed) {
      tex.dispose();
      return;
    }
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.anisotropy = 8;
    tex.needsUpdate = true;
    sunTex = tex;
    photoMat.uniforms.uMap.value = tex;
    photoMat.uniforms.uHasMap.value = 1.0;
    onReady?.();
  });

  // ---------------------------------------------------------------------------
  // 2. SPICULE-TEXTURED FIERY CHROMOSPHERE RIM (fuzzy glowing hair-thin edge)
  // ---------------------------------------------------------------------------
  const chromoGeo = new THREE.SphereGeometry(radius * 1.022, 72, 54);
  const chromoMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    vertexShader: `
      varying vec3 vLocalDir;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      void main() {
        vLocalDir = normalize(position);
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec3 vLocalDir;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      float hash(vec3 p) {
        p = fract(p * 0.3183099 + 0.1);
        p *= 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }
      float noise(vec3 x) {
        vec3 i = floor(x);
        vec3 f = fract(x);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(mix(hash(i + vec3(0,0,0)), hash(i + vec3(1,0,0)), f.x),
              mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
          mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
              mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y),
          f.z
        );
      }
      void main() {
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float rim = 1.0 - max(0.0, dot(normalize(vWorldNormal), viewDir));
        float spicule = noise(vLocalDir * 52.0 + vec3(uTime * 0.22, -uTime * 0.16, uTime * 0.12));
        float tuft = noise(vLocalDir * 19.0 - vec3(uTime * 0.08, uTime * 0.05, 0.0));
        float alpha = pow(rim, 3.6) * (0.28 + 0.45 * spicule + 0.28 * tuft);
        vec3 col = mix(vec3(0.76, 0.06, 0.005), vec3(1.0, 0.46, 0.04), spicule * 0.75 + rim * 0.25);
        gl_FragColor = vec4(col, alpha * 0.78);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.FrontSide,
  });
  group.add(new THREE.Mesh(chromoGeo, chromoMat));
  disposables.push(chromoGeo, chromoMat);

  // ---------------------------------------------------------------------------
  // 3. GENUINE 3D SOLAR PROMINENCE LOOPS & RADIANT GOLDEN LIMB FLARE PLUMES
  //    Distributed cleanly around the ±10°–35° solar active belts so dramatic
  //    golden eruptions & arching red-orange loops appear around every angle!
  // ---------------------------------------------------------------------------
  const rand = seededRand(304171);
  const animatedMats: THREE.ShaderMaterial[] = [];

  // A) Fine arching crimson-orange-gold prominence loops (like bottom-right & limb of ref)
  const loopAnchors: Array<[number, number, number]> = [
    [-22, 18, 1.0],
    [16, 42, 0.92],
    [24, 92, 1.15],
    [-18, 128, 1.12],
    [12, 178, 0.95],
    [-28, -42, 1.25],
    [20, -78, 1.10],
    [-14, -126, 1.05],
    [26, -158, 0.90],
    [8, 6, 0.85],
    [-12, 68, 0.95],
    [-8, -14, 1.02],
  ];

  for (let i = 0; i < loopAnchors.length; i++) {
    const [lat, lon, scale] = loopAnchors[i];
    const dir = latLonToDir(lat, lon);
    const axis = (rand() - 0.5) * 0.9 + (lat > 0 ? 0.2 : -0.2);
    const count = i % 3 === 0 ? 3 : 2;
    for (let j = 0; j < count; j++) {
      const mat = new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uPhase: { value: rand() * Math.PI * 2 },
          uFlowDir: { value: j % 2 === 0 ? 1.0 : -1.0 },
          uIntensity: { value: 0.65 + rand() * 0.35 },
        },
        vertexShader: `
          varying vec2 vUv;
          varying vec3 vNormalWorld;
          varying vec3 vWorldPos;
          void main() {
            vUv = uv;
            vNormalWorld = normalize(mat3(modelMatrix) * normal);
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vWorldPos = wp.xyz;
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: `
          uniform float uTime;
          uniform float uPhase;
          uniform float uFlowDir;
          uniform float uIntensity;
          varying vec2 vUv;
          varying vec3 vNormalWorld;
          varying vec3 vWorldPos;
          void main() {
            vec3 viewDir = normalize(cameraPosition - vWorldPos);
            float core = pow(max(0.0, abs(dot(normalize(vNormalWorld), viewDir))), 1.25);
            float env = smoothstep(0.0, 0.14, vUv.x) * (1.0 - smoothstep(0.86, 1.0, vUv.x));
            float stream = 0.45 + 0.38 * sin(vUv.x * 20.0 - uTime * 1.1 * uFlowDir + uPhase + sin(vUv.y * 12.566) * 0.8);
            float pulse = 0.86 + 0.14 * sin(uTime * 0.55 + uPhase);
            // Footpoints blaze golden-white, arching softly through molten orange into crimson
            float apex = sin(vUv.x * 3.14159);
            vec3 colFoot = vec3(1.00, 0.90, 0.42);
            vec3 colApex = vec3(0.92, 0.16, 0.015);
            vec3 col = mix(colFoot, colApex, apex * 0.78);
            float alpha = core * env * stream * pulse * uIntensity * 0.62;
            if (alpha < 0.004) discard;
            gl_FragColor = vec4(col, alpha);
          }
        `,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });

      const span = 0.068 + rand() * 0.072;
      const latOff = (j - (count - 1) * 0.5) * 0.032;
      const height = (0.14 + rand() * 0.24) * scale;
      const tubeR = 0.016 + rand() * 0.022;
      const skew = (rand() - 0.5) * 0.07;

      const { mesh, geo } = createProminenceLoop(radius, dir, axis, span, latOff, height, tubeR, skew, mat);
      group.add(mesh);
      animatedMats.push(mat);
      disposables.push(geo, mat);
    }
  }

  // B) Dramatic blazing golden-yellow radial flare plumes erupting past the limb (exact match to top-right & bottom-right of ref!)
  const plumeSpecs: Array<[number, number, number, number]> = [
    // [latDeg, lonDeg, height, width]
    [28, 72, 0.78, 0.68],
    [-26, 62, 0.66, 0.58],
    [18, -88, 0.84, 0.72],
    [-20, -102, 0.72, 0.62],
    [10, 148, 0.62, 0.55],
    [-32, -18, 0.68, 0.60],
  ];

  for (const [lat, lon, h, w] of plumeSpecs) {
    const dir = latLonToDir(lat, lon);
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uPhase: { value: rand() * Math.PI * 2 },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uPhase;
        varying vec2 vUv;
        void main() {
          // Fan outward from bottom center (u=0.5, v=0.0) into delicate radial rays
          vec2 p = vec2((vUv.x - 0.5) * 2.0, vUv.y);
          float r = length(vec2(p.x * 0.92, p.y));
          float ang = atan(p.x, max(0.001, p.y));
          float rays = 0.52 + 0.30 * sin(ang * 22.0 + uPhase + sin(uTime * 0.5 + ang * 6.0) * 0.6)
                            + 0.22 * sin(ang * 41.0 - uPhase * 0.7);
          float widthMask = exp(-p.x * p.x * (3.2 - p.y * 1.4));
          float radialFade = (1.0 - smoothstep(0.08, 0.95, r)) * smoothstep(0.0, 0.08, p.y);
          float pulse = 0.88 + 0.12 * sin(uTime * 0.7 + uPhase);

          // Intense golden-white eruption core -> fiery orange rays -> deep crimson mist tip
          float core = exp(-r * r * 12.0) * widthMask;
          vec3 col = mix(vec3(0.80, 0.06, 0.0), vec3(1.0, 0.42, 0.02), smoothstep(0.0, 0.55, 1.0 - r));
          col = mix(col, vec3(1.0, 0.92, 0.48), clamp(core * 1.6 + (1.0 - smoothstep(0.0, 0.35, r)) * 0.7, 0.0, 1.0));
          float alpha = clamp((radialFade * widthMask * rays * 0.68 + core * 0.55) * pulse, 0.0, 0.88);
          if (alpha < 0.004) discard;
          gl_FragColor = vec4(col, alpha);
        }
      `,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    const { group: plumeGroup, geo } = createActiveFlarePlume(radius, dir, h, w, mat);
    group.add(plumeGroup);
    animatedMats.push(mat);
    disposables.push(geo, mat);
  }

  // ---------------------------------------------------------------------------
  // 4. DELICATE CRIMSON-RED ATMOSPHERIC CORONA (EXACT MATCH TO REFERENCE LIMB!)
  //    Tight ruby-crimson halo hugging the blazing rim — fades cleanly to black.
  // ---------------------------------------------------------------------------
  const innerCoronaGeo = new THREE.SphereGeometry(radius * 1.28, 56, 42);
  const innerCoronaMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    vertexShader: `
      varying vec3 vLocalDir;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      void main() {
        vLocalDir = normalize(position);
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec3 vLocalDir;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;

      float hash(vec3 p) {
        p = fract(p * 0.3183099 + 0.1);
        p *= 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }
      float noise(vec3 x) {
        vec3 i = floor(x);
        vec3 f = fract(x);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(mix(hash(i + vec3(0,0,0)), hash(i + vec3(1,0,0)), f.x),
              mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
          mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
              mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y),
          f.z
        );
      }

      void main() {
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float ndotv = clamp(dot(-normalize(vWorldNormal), viewDir), 0.0, 1.0);
        float halo = pow(clamp(0.76 - ndotv, 0.0, 1.0), 3.6);

        // Asymmetric fiery wisps extending softly into space (stronger near active belts!)
        float wisp = noise(vLocalDir * 6.5 + vec3(uTime * 0.04, -uTime * 0.025, 0.0));
        float streak = noise(vLocalDir * 14.0 - vec3(uTime * 0.03, 0.0, uTime * 0.02));
        float eqBoost = 0.72 + 0.35 * (1.0 - abs(vLocalDir.y));
        float structure = (0.58 + 0.32 * wisp + 0.22 * streak) * eqBoost;

        vec3 colDeep = vec3(0.68, 0.035, 0.004);
        vec3 colMid = vec3(0.96, 0.22, 0.015);
        vec3 colInner = vec3(1.00, 0.62, 0.08);
        vec3 col = mix(colDeep, colMid, smoothstep(0.08, 0.55, halo));
        col = mix(col, colInner, smoothstep(0.62, 0.95, halo));

        float alpha = halo * structure * 0.62;
        if (alpha < 0.003) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.BackSide,
  });
  group.add(new THREE.Mesh(innerCoronaGeo, innerCoronaMat));
  disposables.push(innerCoronaGeo, innerCoronaMat);

  // Soft wispy outer crimson dust scatter fading smoothly to black void
  const outerCoronaGeo = new THREE.SphereGeometry(radius * 1.54, 42, 32);
  const outerCoronaMat = new THREE.ShaderMaterial({
    vertexShader: `
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      void main() {
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      void main() {
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float ndotv = clamp(dot(-normalize(vWorldNormal), viewDir), 0.0, 1.0);
        float glow = pow(clamp(0.68 - ndotv, 0.0, 1.0), 5.2);
        vec3 col = vec3(0.72, 0.06, 0.008);
        gl_FragColor = vec4(col, glow * 0.22);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.BackSide,
  });
  group.add(new THREE.Mesh(outerCoronaGeo, outerCoronaMat));
  disposables.push(outerCoronaGeo, outerCoronaMat);

  const update = (elapsed: number, dt: number, reducedMotion: boolean) => {
    const t = reducedMotion ? 0 : elapsed;
    photoMat.uniforms.uTime.value = t;
    chromoMat.uniforms.uTime.value = t;
    innerCoronaMat.uniforms.uTime.value = t;
    for (let i = 0; i < animatedMats.length; i++) {
      animatedMats[i].uniforms.uTime.value = t;
    }
    if (!reducedMotion) {
      group.rotation.y += dt * 0.012;
    }
  };

  return {
    group,
    update,
    dispose: () => {
      disposed = true;
      sunTex?.dispose();
      disposables.forEach((d) => d.dispose());
    },
  };
}
