import * as THREE from 'three';

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash2(x: number, y: number, seed: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

function noise2(x: number, y: number, seed: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy, seed);
  const b = hash2(ix + 1, iy, seed);
  const c = hash2(ix, iy + 1, seed);
  const d = hash2(ix + 1, iy + 1, seed);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function fbm2(x: number, y: number, seed: number, octaves = 5): number {
  let v = 0;
  let a = 0.52;
  let f = 1;
  for (let i = 0; i < octaves; i++) {
    v += a * noise2(x * f, y * f, seed + i * 11.3);
    f *= 2.08;
    a *= 0.49;
  }
  return v;
}

function createNebulaCloudTexture(seed: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);

  for (let py = 0; py < size; py++) {
    const ny = (py / size) * 2 - 1;
    for (let px = 0; px < size; px++) {
      const nx = (px / size) * 2 - 1;
      const dist = Math.hypot(nx, ny);
      if (dist > 0.99) continue;

      // Domain-warped filamentary gas tendrils (telescope photography structure, zero circular blobs!)
      const qx = fbm2(nx * 2.2 + 3.1, ny * 2.2 - 1.7, seed, 4);
      const qy = fbm2(nx * 2.2 - 2.4, ny * 2.2 + 4.3, seed + 19, 4);
      const base = fbm2(nx * 2.8 + qx * 1.4, ny * 2.8 + qy * 1.4, seed + 37, 5);
      const ridge = 1.0 - Math.abs(fbm2(nx * 4.5 - qy * 1.1, ny * 4.5 + qx * 1.1, seed + 61, 4) * 2.0 - 1.0);

      // Subtle dark dust absorption pocket carving authentic contrast
      const dust = Math.max(0, Math.min(1, (fbm2(nx * 3.8 + qx * 0.9, ny * 3.8 - qy * 0.9, seed + 83, 4) - 0.56) * 2.8));
      const mask = Math.max(0, 1.0 - Math.pow(dist / 0.98, 1.8));
      const density = Math.max(0, (base * 0.58 + Math.pow(ridge, 2.2) * 0.56 - 0.28) * mask * (1.0 - dust * 0.72));

      const i = (py * size + px) * 4;
      img.data[i] = 255;
      img.data[i + 1] = 255;
      img.data[i + 2] = 255;
      img.data[i + 3] = Math.round(Math.min(1, density * 1.05) * 255);
    }
  }
  ctx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export interface UniverseLandmarkHandle {
  group: THREE.Group;
  update: (elapsed: number, dt: number, paused?: boolean) => void;
  dispose: () => void;
}

/**
 * Builds an immersive 3D volumetric nebula / star-cluster cloud region
 * with layered wispy additive clouds, dark dust contrast, and sparkling young stars.
 */
export function createVolumetricNebulaRegion(opts: {
  radius: number;
  palette: string[];
  starColors: string[];
  cloudCount: number;
  starCount: number;
  seed: number;
  coreIntensity?: number;
}): UniverseLandmarkHandle {
  const {
    radius,
    palette,
    starColors,
    cloudCount,
    starCount,
    seed,
    coreIntensity = 0.42,
  } = opts;
  const rand = mulberry32(seed);
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  const texA = createNebulaCloudTexture(seed + 7);
  const texB = createNebulaCloudTexture(seed + 31);
  disposables.push(texA, texB);

  const sprites: Array<{ sprite: THREE.Sprite; baseOpacity: number; phase: number }> = [];
  for (let i = 0; i < cloudCount; i++) {
    const col = new THREE.Color(palette[i % palette.length]);
    const mat = new THREE.SpriteMaterial({
      map: i % 2 === 0 ? texA : texB,
      color: col,
      transparent: true,
      opacity: 0.22,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const sp = new THREE.Sprite(mat);
    const rr = Math.pow(rand(), 0.72) * radius;
    const th = rand() * Math.PI * 2;
    const ph = Math.acos(2 * rand() - 1);
    sp.position.set(
      rr * Math.sin(ph) * Math.cos(th),
      rr * Math.cos(ph) * 0.65,
      rr * Math.sin(ph) * Math.sin(th)
    );
    const sc = radius * (0.8 + rand() * 0.9);
    sp.scale.set(sc, sc * (0.68 + rand() * 0.42), 1);
    const baseOpacity = (0.14 + rand() * 0.2) * (0.6 + coreIntensity);
    sprites.push({ sprite: sp, baseOpacity, phase: rand() * Math.PI * 2 });
    group.add(sp);
    disposables.push(mat);
  }

  // Embedded luminous young stars (e.g., Trapezium / Pleiades / O-B supergiants)
  const pos = new Float32Array(starCount * 3);
  const cols = new Float32Array(starCount * 3);
  const sizes = new Float32Array(starCount);
  for (let i = 0; i < starCount; i++) {
    const isCore = i < Math.min(8, starCount);
    const rr = isCore ? Math.pow(rand(), 1.4) * radius * 0.28 : Math.pow(rand(), 0.78) * radius * 0.92;
    const th = rand() * Math.PI * 2;
    const ph = Math.acos(2 * rand() - 1);
    pos[i * 3] = rr * Math.sin(ph) * Math.cos(th);
    pos[i * 3 + 1] = rr * Math.cos(ph) * 0.7;
    pos[i * 3 + 2] = rr * Math.sin(ph) * Math.sin(th);
    const c = new THREE.Color(starColors[Math.floor(rand() * starColors.length)]);
    cols[i * 3] = c.r;
    cols[i * 3 + 1] = c.g;
    cols[i * 3 + 2] = c.b;
    sizes[i] = isCore ? 4.2 + rand() * 3.0 : 1.3 + rand() * 2.1;
  }

  const sGeo = new THREE.BufferGeometry();
  sGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  sGeo.setAttribute('aColor', new THREE.BufferAttribute(cols, 3));
  sGeo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  const sMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
    },
    vertexShader: `
      attribute vec3 aColor;
      attribute float aSize;
      uniform float uTime;
      uniform float uPixelRatio;
      varying vec3 vColor;
      void main() {
        vColor = aColor;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        float dist = max(2.0, -mv.z);
        gl_PointSize = clamp(aSize * uPixelRatio * (68.0 / dist), 1.0, 14.0);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      varying vec3 vColor;
      void main() {
        vec2 uv = gl_PointCoord - vec2(0.5);
        float d = length(uv);
        if (d > 0.5) discard;
        float core = exp(-d * d * 28.0);
        float halo = exp(-d * 5.2) * 0.55;
        gl_FragColor = vec4(vColor, core + halo);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  group.add(new THREE.Points(sGeo, sMat));
  disposables.push(sGeo, sMat);

  return {
    group,
    update: (elapsed: number, dt: number, paused = false) => {
      sMat.uniforms.uTime.value = paused ? 0 : elapsed;
      if (!paused) {
        group.rotation.y += dt * 0.014;
        for (const item of sprites) {
          item.sprite.material.opacity =
            item.baseOpacity * (0.86 + 0.14 * Math.sin(elapsed * 0.35 + item.phase));
        }
      }
    },
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}

/**
 * Builds an artistically rendered 3D supermassive black hole (Sagittarius A*)
 * featuring a light-absorbing shadow core, relativistic Doppler-beamed accretion disk,
 * and gravitational-lensing photon halo ring.
 */
export function createBlackHole3D(radius = 3.2): UniverseLandmarkHandle {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  // Pitch-black event horizon shadow
  const shadowGeo = new THREE.SphereGeometry(radius, 48, 36);
  const shadowMat = new THREE.MeshBasicMaterial({ color: '#010205' });
  group.add(new THREE.Mesh(shadowGeo, shadowMat));
  disposables.push(shadowGeo, shadowMat);

  // Subtle golden photon ring edge around the shadow
  const photonGeo = new THREE.SphereGeometry(radius * 1.07, 48, 36);
  const photonMat = new THREE.ShaderMaterial({
    vertexShader: `
      varying vec3 vNormal;
      varying vec3 vViewPos;
      void main() {
        vNormal = normalize(normalMatrix * normal);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mv.xyz;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      varying vec3 vNormal;
      varying vec3 vViewPos;
      void main() {
        float ndv = max(0.0, dot(normalize(vNormal), normalize(vViewPos)));
        float rim = pow(max(0.0, 1.0 - ndv), 3.6);
        vec3 col = mix(vec3(0.95, 0.56, 0.12), vec3(1.0, 0.92, 0.72), rim);
        gl_FragColor = vec4(col * 1.4, rim * 0.92);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  group.add(new THREE.Mesh(photonGeo, photonMat));
  disposables.push(photonGeo, photonMat);

  // Swirling relativistic accretion disk shader
  const outerR = radius * 4.4;
  const diskGeo = new THREE.RingGeometry(radius * 1.15, outerR, 128, 1);
  const diskMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uOuterR: { value: outerR } },
    vertexShader: `
      varying vec2 vPos;
      void main() {
        vPos = position.xy;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uOuterR;
      varying vec2 vPos;
      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1,0)), f.x),
                   mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), f.x), f.y);
      }
      void main() {
        float r = length(vPos) / max(0.001, uOuterR);
        float a = atan(vPos.y, vPos.x);
        float swirl = noise(vec2(r * 16.0, a * 3.0 - uTime * (1.15 / (0.2 + r))));
        float streaks = noise(vec2(r * 34.0, a * 5.0 - uTime * 0.8));
        // Relativistic Doppler beaming brightens one approaching arc
        float beam = 0.62 + 0.52 * cos(a + 0.6);
        float radial = smoothstep(0.24, 0.34, r) * (1.0 - smoothstep(0.45, 0.99, r));
        float density = radial * (0.45 + 0.65 * swirl) * (0.65 + 0.35 * streaks) * beam;
        vec3 inner = vec3(1.0, 0.94, 0.78);
        vec3 mid = vec3(0.98, 0.62, 0.16);
        vec3 outer = vec3(0.55, 0.18, 0.08);
        vec3 col = r < 0.45 ? mix(inner, mid, smoothstep(0.26, 0.45, r)) : mix(mid, outer, smoothstep(0.45, 0.92, r));
        gl_FragColor = vec4(col * 1.35, clamp(density, 0.0, 1.0));
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const diskMesh = new THREE.Mesh(diskGeo, diskMat);
  diskMesh.rotation.x = Math.PI * 0.44;
  diskMesh.rotation.y = -0.18;
  group.add(diskMesh);

  // Secondary faint gravitationally lensed upper halo arc
  const haloDiskGeo = new THREE.RingGeometry(radius * 1.12, radius * 2.55, 96, 1);
  const haloDisk = new THREE.Mesh(haloDiskGeo, diskMat);
  haloDisk.rotation.x = 0.16;
  haloDisk.rotation.y = 0.18;
  haloDisk.scale.set(1.0, 0.88, 1.0);
  group.add(haloDisk);

  disposables.push(diskGeo, haloDiskGeo, diskMat);

  return {
    group,
    update: (elapsed: number, _dt: number, paused = false) => {
      diskMat.uniforms.uTime.value = paused ? 0 : elapsed;
    },
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
