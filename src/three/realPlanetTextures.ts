import * as THREE from 'three';

/**
 * Local verified NASA / spacecraft-derived equirectangular planetary texture set
 * (Solar System Scope CC BY 4.0 NASA-based 2K projections + NASA Blue/Black Marble 4K/2K)
 * with prioritized lazy loading, approach-distance promotion, and real-time Sobel
 * tangent-space normal map generation from spacecraft elevation data.
 *
 * All files live inside /public/textures/ for zero external network failures,
 * zero CORS issues, and exact spherical equirectangular UV alignment.
 */

const assetUrl = (relativePath: string): string =>
  `${import.meta.env.BASE_URL}${relativePath.replace(/^\/+/, '')}`;

const TEXTURE_PATHS = {
  earthDay: assetUrl('textures/earth_day.jpg'),
  earthLights: assetUrl('textures/earth_lights.png'),
  earthNormal: assetUrl('textures/earth_normal.jpg'),
  earthSpecular: assetUrl('textures/earth_specular.jpg'),
  earthClouds: assetUrl('textures/earth_clouds_2k.jpg'),
  moonAlbedo: assetUrl('textures/moon_albedo.jpg'),
  moonBump: assetUrl('textures/moon_bump.jpg'),
  mercuryAlbedo: assetUrl('textures/mercury_albedo.jpg'),
  mercuryBump: assetUrl('textures/mercury_bump.jpg'),
  venusAtmosphere: assetUrl('textures/venus_atmosphere.jpg'),
  marsAlbedo: assetUrl('textures/mars_albedo.jpg'),
  marsBump: assetUrl('textures/mars_bump.jpg'),
  jupiterAlbedo: assetUrl('textures/jupiter_albedo.jpg'),
  saturnAlbedo: assetUrl('textures/saturn_albedo.jpg'),
  saturnRing: assetUrl('textures/saturn_ring.png'),
  uranusAlbedo: assetUrl('textures/uranus_albedo.jpg'),
  neptuneAlbedo: assetUrl('textures/neptune_albedo.jpg'),
  sunSdoEuv: assetUrl('textures/sun_sdo_euv.jpg'),
} as const;

export type TextureKey = keyof typeof TEXTURE_PATHS;

export interface LazyPlanetTextureManager {
  loadKey: (
    key: Exclude<TextureKey, 'earthSpecular'>,
    srgb: boolean,
    onLoad: (tex: THREE.Texture) => void,
    options?: { clampX?: boolean }
  ) => void;
  getEarthRoughness: (onUpdate?: () => void) => THREE.CanvasTexture;
  getDerivedNormalMap: (
    bumpKey: 'moonBump' | 'mercuryBump' | 'marsBump',
    strength: number,
    onUpdate?: () => void
  ) => THREE.CanvasTexture;
  ensurePlanet: (planetId: string) => void;
  isPlanetLoaded: (planetId: string) => boolean;
  startIdlePreload: (queue: Array<() => void>) => void;
  registerPlanetTask: (planetId: string, task: () => void) => void;
  dispose: () => void;
}

function configureTexture(
  tex: THREE.Texture,
  srgb: boolean,
  anisotropy: number,
  clampX = false
) {
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = clampX ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = Math.min(8, anisotropy);
  tex.needsUpdate = true;
}

/**
 * Builds a physically calibrated linear roughnessMap from Earth's ocean specular mask.
 * earth_specular.jpg encodes WHITE = Ocean, BLACK = Land.
 * MeshStandardMaterial roughnessMap expects the exact opposite:
 * - Ocean -> ~0.37 (94/255) for subtle natural water reflectivity (no plastic mirror glare)
 * - Land  -> ~0.94 (240/255) for matte continents, forests, deserts, and snow
 */
function buildCalibratedEarthRoughnessTexture(
  anisotropy: number,
  onUpdate?: () => void
): { texture: THREE.CanvasTexture; cancel: () => void } {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = 'rgb(205, 205, 205)';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const texture = new THREE.CanvasTexture(canvas);
  configureTexture(texture, false, anisotropy);

  let cancelled = false;
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    if (cancelled) return;
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const px = data.data;
    const OCEAN_ROUGH = 94;
    const LAND_ROUGH = 240;
    for (let i = 0; i < px.length; i += 4) {
      const spec = px[i] / 255;
      const rough = Math.round(LAND_ROUGH + (OCEAN_ROUGH - LAND_ROUGH) * spec);
      px[i] = rough;
      px[i + 1] = rough;
      px[i + 2] = rough;
      px[i + 3] = 255;
    }
    ctx.putImageData(data, 0, 0);
    texture.needsUpdate = true;
    onUpdate?.();
  };
  img.src = TEXTURE_PATHS.earthSpecular;

  return {
    texture,
    cancel: () => {
      cancelled = true;
      img.onload = null;
    },
  };
}

/**
 * Generates a seamless equirectangular Sobel tangent-space normalMap from a grayscale
 * elevation/height map so craters, rims, and canyons cast razor-sharp physical shading
 * across the planetary terminator. Horizontal sampling wraps seamlessly at ±180°.
 */
function buildNormalMapFromBump(
  url: string,
  strength: number,
  anisotropy: number,
  onUpdate?: () => void
): { texture: THREE.CanvasTexture; cancel: () => void } {
  const w = 1024;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = 'rgb(128, 128, 255)';
  ctx.fillRect(0, 0, w, h);

  const texture = new THREE.CanvasTexture(canvas);
  configureTexture(texture, false, anisotropy);

  let cancelled = false;
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    if (cancelled) return;
    ctx.drawImage(img, 0, 0, w, h);
    const srcData = ctx.getImageData(0, 0, w, h).data;
    const out = ctx.createImageData(w, h);
    const dst = out.data;

    const sample = (x: number, y: number): number => {
      const wx = ((x % w) + w) % w;
      const wy = Math.max(0, Math.min(h - 1, y));
      return srcData[(wy * w + wx) * 4] / 255;
    };

    for (let y = 0; y < h; y++) {
      // Soften longitudinal derivative slightly near poles to avoid pole pinching
      const lat = ((y + 0.5) / h) * Math.PI;
      const poleFade = Math.sin(lat);
      const localStrength = strength * (0.25 + 0.75 * poleFade);
      for (let x = 0; x < w; x++) {
        const tl = sample(x - 1, y - 1);
        const t = sample(x, y - 1);
        const tr = sample(x + 1, y - 1);
        const l = sample(x - 1, y);
        const r = sample(x + 1, y);
        const bl = sample(x - 1, y + 1);
        const b = sample(x, y + 1);
        const br = sample(x + 1, y + 1);

        const dX = (tr + 2 * r + br - (tl + 2 * l + bl)) * localStrength;
        const dY = (bl + 2 * b + br - (tl + 2 * t + tr)) * localStrength;
        let nx = -dX;
        let ny = dY;
        const nz = 1.0;
        const invLen = 1.0 / Math.sqrt(nx * nx + ny * ny + nz * nz);
        nx *= invLen;
        ny *= invLen;

        const idx = (y * w + x) * 4;
        dst[idx] = Math.round((nx * 0.5 + 0.5) * 255);
        dst[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
        dst[idx + 2] = Math.round((nz * invLen * 0.5 + 0.5) * 255);
        dst[idx + 3] = 255;
      }
    }

    ctx.putImageData(out, 0, 0);
    texture.needsUpdate = true;
    onUpdate?.();
  };
  img.src = url;

  return {
    texture,
    cancel: () => {
      cancelled = true;
      img.onload = null;
    },
  };
}

export function createLazyPlanetTextureManager(
  maxAnisotropy: number
): LazyPlanetTextureManager {
  const loader = new THREE.TextureLoader();
  const cache = new Map<string, THREE.Texture>();
  const pendingCallbacks = new Map<string, Array<(tex: THREE.Texture) => void>>();
  const planetTasks = new Map<string, Array<() => void>>();
  const loadedPlanets = new Set<string>();
  const normalCache = new Map<string, THREE.CanvasTexture>();
  const cancelFns: Array<() => void> = [];
  let disposed = false;
  let idleHandle: number | null = null;
  let timeoutHandle: number | null = null;

  const loadKey = (
    key: Exclude<TextureKey, 'earthSpecular'>,
    srgb: boolean,
    onLoad: (tex: THREE.Texture) => void,
    options?: { clampX?: boolean }
  ) => {
    if (disposed) return;
    const existing = cache.get(key);
    if (existing) {
      onLoad(existing);
      return;
    }
    const list = pendingCallbacks.get(key);
    if (list) {
      list.push(onLoad);
      return;
    }
    pendingCallbacks.set(key, [onLoad]);
    loader.load(
      TEXTURE_PATHS[key],
      (tex) => {
        if (disposed) {
          tex.dispose();
          return;
        }
        configureTexture(tex, srgb, maxAnisotropy, Boolean(options?.clampX));
        cache.set(key, tex);
        const cbs = pendingCallbacks.get(key) || [];
        pendingCallbacks.delete(key);
        cbs.forEach((cb) => cb(tex));
      },
      undefined,
      () => {
        pendingCallbacks.delete(key);
      }
    );
  };

  let roughnessTex: THREE.CanvasTexture | null = null;
  const getEarthRoughness = (onUpdate?: () => void) => {
    if (!roughnessTex) {
      const built = buildCalibratedEarthRoughnessTexture(maxAnisotropy, onUpdate);
      roughnessTex = built.texture;
      cancelFns.push(built.cancel);
    }
    return roughnessTex;
  };

  const getDerivedNormalMap = (
    bumpKey: 'moonBump' | 'mercuryBump' | 'marsBump',
    strength: number,
    onUpdate?: () => void
  ) => {
    const existing = normalCache.get(bumpKey);
    if (existing) return existing;
    const built = buildNormalMapFromBump(TEXTURE_PATHS[bumpKey], strength, maxAnisotropy, onUpdate);
    normalCache.set(bumpKey, built.texture);
    cancelFns.push(built.cancel);
    return built.texture;
  };

  const registerPlanetTask = (planetId: string, task: () => void) => {
    const existing = planetTasks.get(planetId) || [];
    existing.push(task);
    planetTasks.set(planetId, existing);
  };

  const ensurePlanet = (planetId: string) => {
    if (disposed || loadedPlanets.has(planetId)) return;
    const tasks = planetTasks.get(planetId);
    if (!tasks || tasks.length === 0) return;
    loadedPlanets.add(planetId);
    tasks.forEach((fn) => fn());
  };

  const isPlanetLoaded = (planetId: string) => loadedPlanets.has(planetId);

  const startIdlePreload = (queue: Array<() => void>) => {
    let idx = 0;
    const runNext = () => {
      if (disposed || idx >= queue.length) return;
      const fn = queue[idx++];
      fn();
      const schedule = (window as Window & {
        requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      }).requestIdleCallback;
      if (schedule) {
        idleHandle = schedule(runNext, { timeout: 520 });
      } else {
        timeoutHandle = window.setTimeout(runNext, 160);
      }
    };
    timeoutHandle = window.setTimeout(runNext, 280);
  };

  return {
    loadKey,
    getEarthRoughness,
    getDerivedNormalMap,
    ensurePlanet,
    isPlanetLoaded,
    startIdlePreload,
    registerPlanetTask,
    dispose: () => {
      disposed = true;
      if (timeoutHandle !== null) clearTimeout(timeoutHandle);
      if (idleHandle !== null) {
        const cancelIdle = (window as Window & { cancelIdleCallback?: (id: number) => void })
          .cancelIdleCallback;
        cancelIdle?.(idleHandle);
      }
      cancelFns.forEach((fn) => fn());
      cache.forEach((t) => t.dispose());
      cache.clear();
      normalCache.forEach((t) => t.dispose());
      normalCache.clear();
      roughnessTex?.dispose();
    },
  };
}

/**
 * Displays ONLY real metropolitan city lights from NASA's Black Marble night-side map
 * strictly on Earth's shadowed night hemisphere.
 */
export function createRealNightLightsMaterial(
  nightMap: THREE.Texture | null,
  sunDirection: THREE.Vector3
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uNightMap: { value: nightMap },
      uHasMap: { value: nightMap ? 1.0 : 0.0 },
      uSunDir: { value: sunDirection.clone().normalize() },
      uOpacity: { value: 1.0 },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vWorldNormal;
      void main() {
        vUv = uv;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D uNightMap;
      uniform float uHasMap;
      uniform vec3 uSunDir;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vWorldNormal;
      void main() {
        if (uHasMap < 0.5) discard;
        float sunDot = dot(normalize(vWorldNormal), normalize(uSunDir));
        float nightMask = 1.0 - smoothstep(-0.18, 0.08, sunDot);
        if (nightMask <= 0.001) discard;

        vec3 raw = texture2D(uNightMap, vUv).rgb;
        float lum = dot(raw, vec3(0.299, 0.587, 0.114));
        float city = smoothstep(0.18, 0.62, lum);
        vec3 warmCity = mix(vec3(0.95, 0.66, 0.34), vec3(1.0, 0.90, 0.68), city);
        gl_FragColor = vec4(warmCity * city * 1.15, city * nightMask * uOpacity);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
}

/**
 * Super-rotating upper sulfuric haze veil layered subtly over Venus's opaque
 * 2K atmospheric cloud deck so cloud structure has genuine multi-layer parallax
 * and warm limb darkening without ever revealing the radar ground beneath.
 */
export function createVenusUpperHazeMaterial(
  sunDirection: THREE.Vector3
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uSunDir: { value: sunDirection.clone().normalize() },
      uTime: { value: 0 },
    },
    vertexShader: `
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      varying vec3 vLocalDir;
      void main() {
        vLocalDir = normalize(position);
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uSunDir;
      uniform float uTime;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      varying vec3 vLocalDir;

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
        float ndotl = dot(n, normalize(uSunDir));
        float lit = smoothstep(-0.14, 0.72, ndotl);
        if (lit <= 0.002) discard;

        // Characteristic faint Y-shaped chevron drift of Venus's upper sulfuric clouds
        float chevron = abs(vLocalDir.y) * 2.15;
        vec3 q = vLocalDir * 4.2 + vec3(uTime * 0.028 + chevron, uTime * 0.004, 0.0);
        float wisp = noise(q) * 0.65 + noise(q * 2.2) * 0.35;
        float haze = smoothstep(0.42, 0.88, wisp);
        float fresnel = pow(max(0.0, 1.0 - max(0.0, dot(n, viewDir))), 2.6);
        vec3 col = mix(vec3(0.91, 0.85, 0.70), vec3(0.98, 0.94, 0.84), fresnel * 0.6 + haze * 0.4);
        float alpha = (haze * 0.14 + fresnel * 0.24) * lit;
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
  });
}

/**
 * Subtle physically motivated atmospheric limb-darkening & high-altitude haze shell
 * for gas/ice giants and hazy moons (Titan, Uranus, Neptune, Jupiter, Saturn).
 */
export function createPlanetaryHazeMaterial(
  colorHex: string,
  polarHex: string,
  sunDirection: THREE.Vector3,
  options: { opacity?: number; limbDarkening?: number; polarHood?: number; cirrus?: number } = {}
): THREE.ShaderMaterial {
  const { opacity = 0.22, limbDarkening = 0.28, polarHood = 0.0, cirrus = 0.0 } = options;
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uPolarColor: { value: new THREE.Color(polarHex) },
      uSunDir: { value: sunDirection.clone().normalize() },
      uTime: { value: 0 },
      uOpacity: { value: opacity },
      uLimbDark: { value: limbDarkening },
      uPolarHood: { value: polarHood },
      uCirrus: { value: cirrus },
    },
    vertexShader: `
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      varying vec3 vLocalDir;
      void main() {
        vLocalDir = normalize(position);
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform vec3 uPolarColor;
      uniform vec3 uSunDir;
      uniform float uTime;
      uniform float uOpacity;
      uniform float uLimbDark;
      uniform float uPolarHood;
      uniform float uCirrus;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      varying vec3 vLocalDir;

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
        float ndotl = dot(n, normalize(uSunDir));
        float lit = smoothstep(-0.14, 0.56, ndotl);
        if (lit <= 0.002) discard;

        float mu = max(0.0, dot(n, viewDir));
        float fresnel = pow(1.0 - mu, 3.0);
        float pole = smoothstep(0.55, 0.96, abs(vLocalDir.y)) * uPolarHood;

        float streak = 0.0;
        if (uCirrus > 0.001) {
          vec3 q = vec3(vLocalDir.x * 5.0 + uTime * 0.025, vLocalDir.y * 14.0, vLocalDir.z * 5.0);
          streak = smoothstep(0.62, 0.92, noise(q)) * uCirrus * (1.0 - abs(vLocalDir.y) * 0.45);
        }

        vec3 col = mix(uColor, uPolarColor, clamp(pole + streak * 0.85, 0.0, 1.0));
        // Subtle limb haze on sunlit side
        float alpha = (fresnel * uOpacity + pole * 0.22 + streak * 0.28) * lit;
        // Subtle darkening near the outer terminator so spheres feel genuinely deep, never flat
        float shade = mix(1.0 - uLimbDark, 1.0, smoothstep(0.0, 0.72, mu));
        gl_FragColor = vec4(col * shade * (0.35 + 0.65 * lit), clamp(alpha, 0.0, 0.68));
      }
    `,
    transparent: true,
    depthWrite: false,
  });
}

/**
 * Physically grounded solar photosphere shader blending the real 2K granulation
 * map with subtle animated convection cells, faint dark sunspot umbrae, and
 * realistic Eddington limb darkening (bright warm-white center tapering to deep
 * amber-orange along the limb — like an SDO/SOHO solar observation).
 */
export function createSolarPhotosphereMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: null },
      uHasMap: { value: 0.0 },
      uTime: { value: 0.0 },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalWorld;
      varying vec3 vWorldPos;
      varying vec3 vLocalDir;
      void main() {
        vUv = uv;
        vLocalDir = normalize(position);
        vNormalWorld = normalize(mat3(modelMatrix) * normal);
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
      varying vec3 vNormalWorld;
      varying vec3 vWorldPos;
      varying vec3 vLocalDir;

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
        vec3 n = normalize(vNormalWorld);
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float mu = clamp(dot(n, viewDir), 0.0, 1.0);

        // Animated solar convection grain
        vec3 p = vLocalDir * 7.5 + vec3(uTime * 0.022, -uTime * 0.015, uTime * 0.018);
        float fineGran = noise(p * 2.2) * 0.55 + noise(p * 5.0) * 0.45;

        // Subtle sunspot active belt (~12°–30° latitude)
        float belt = exp(-pow((abs(vLocalDir.y) - 0.28) / 0.13, 2.0));
        float spotN = noise(vLocalDir * 6.5 + vec3(uTime * 0.008, 0.0, -uTime * 0.006));
        float spotMask = smoothstep(0.76, 0.88, spotN) * belt;

        vec3 baseCol;
        if (uHasMap > 0.5) {
          vec2 driftUv = vec2(fract(vUv.x + uTime * 0.003), vUv.y);
          vec3 mapA = texture2D(uMap, driftUv).rgb;
          vec3 mapB = texture2D(uMap, vec2(fract(vUv.x - uTime * 0.0018 + 0.37), clamp(vUv.y + sin(uTime * 0.04 + vUv.x * 6.2831) * 0.004, 0.0, 1.0))).rgb;
          baseCol = mix(mapA, mapB, 0.32);
          baseCol = mix(baseCol, baseCol * (0.86 + fineGran * 0.30), 0.55);
        } else {
          vec3 deep = vec3(0.86, 0.34, 0.06);
          vec3 mid = vec3(1.0, 0.72, 0.30);
          vec3 hot = vec3(1.0, 0.94, 0.78);
          baseCol = fineGran < 0.5 ? mix(deep, mid, fineGran * 2.0) : mix(mid, hot, (fineGran - 0.5) * 2.0);
        }

        // Apply subtle sunspot umbra/penumbra darkening
        baseCol *= (1.0 - spotMask * 0.62);

        // Eddington solar limb darkening (realistic bright white-gold center -> deep amber limb)
        float limb = 0.42 + 0.58 * pow(mu, 0.58);
        vec3 limbTint = mix(vec3(0.95, 0.38, 0.08), vec3(1.0, 0.96, 0.88), pow(mu, 0.45));
        vec3 finalCol = baseCol * limbTint * (0.88 + 0.52 * limb);

        // Subtle chromospheric bright hairline at the very outer solar rim
        float rim = pow(1.0 - mu, 5.2) * 0.28;
        finalCol += vec3(1.0, 0.42, 0.12) * rim;

        gl_FragColor = vec4(finalCol, 1.0);
      }
    `,
  });
}
