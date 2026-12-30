import * as THREE from 'three';

export function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export function createAfterDrawScheduler(
  renderer: THREE.WebGLRenderer,
  setTimer: (id: number) => void
) {
  return (cb: () => void) => {
    const gl = renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      setTimer(window.setTimeout(cb, 80));
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        setTimer(window.setTimeout(poll, 5));
      } else {
        if (sync) gl.deleteSync(sync);
        setTimer(window.setTimeout(cb, 80));
      }
    };
    setTimer(window.setTimeout(poll, 5));
  };
}

// Fast deterministic 3D seamless value noise for spherical equirectangular maps
function hash3(x: number, y: number, z: number, seed: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + z * 74.7 + seed * 19.31) * 43758.5453123;
  return n - Math.floor(n);
}

function smooth(t: number): number {
  return t * t * (3 - 2 * t);
}

function noise3(x: number, y: number, z: number, seed: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const iz = Math.floor(z);
  const fx = smooth(x - ix);
  const fy = smooth(y - iy);
  const fz = smooth(z - iz);

  const c000 = hash3(ix, iy, iz, seed);
  const c100 = hash3(ix + 1, iy, iz, seed);
  const c010 = hash3(ix, iy + 1, iz, seed);
  const c110 = hash3(ix + 1, iy + 1, iz, seed);
  const c001 = hash3(ix, iy, iz + 1, seed);
  const c101 = hash3(ix + 1, iy, iz + 1, seed);
  const c011 = hash3(ix, iy + 1, iz + 1, seed);
  const c111 = hash3(ix + 1, iy + 1, iz + 1, seed);

  const x00 = c000 + (c100 - c000) * fx;
  const x10 = c010 + (c110 - c010) * fx;
  const x01 = c001 + (c101 - c001) * fx;
  const x11 = c011 + (c111 - c011) * fx;

  const y0 = x00 + (x10 - x00) * fy;
  const y1 = x01 + (x11 - x01) * fy;
  return y0 + (y1 - y0) * fz;
}

function fbm3(x: number, y: number, z: number, seed: number, octaves = 4): number {
  let value = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    value += amp * noise3(x * freq, y * freq, z * freq, seed + i * 7.1);
    freq *= 2.04;
    amp *= 0.5;
  }
  return value;
}

function mixRgb(
  a: [number, number, number],
  b: [number, number, number],
  t: number
): [number, number, number] {
  const k = Math.max(0, Math.min(1, t));
  return [
    a[0] + (b[0] - a[0]) * k,
    a[1] + (b[1] - a[1]) * k,
    a[2] + (b[2] - a[2]) * k,
  ];
}

function clampByte(v: number): number {
  return Math.max(0, Math.min(255, Math.round(v)));
}

export interface PlanetPBRTextures {
  albedoMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  cloudsMap?: THREE.CanvasTexture;
  dispose: () => void;
}

export function generatePlanetPBRTextures(
  planetId: string,
  maxAnisotropy: number,
  width = 512,
  height = 256
): PlanetPBRTextures {
  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = width;
  albedoCanvas.height = height;
  const albedoCtx = albedoCanvas.getContext('2d')!;
  const albedoImg = albedoCtx.createImageData(width, height);

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = width;
  bumpCanvas.height = height;
  const bumpCtx = bumpCanvas.getContext('2d')!;
  const bumpImg = bumpCtx.createImageData(width, height);

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = width;
  roughCanvas.height = height;
  const roughCtx = roughCanvas.getContext('2d')!;
  const roughImg = roughCtx.createImageData(width, height);

  const hasClouds = planetId === 'earth' || planetId === 'hero-world';
  let cloudsCanvas: HTMLCanvasElement | undefined;
  let cloudsCtx: CanvasRenderingContext2D | undefined;
  let cloudsImg: ImageData | undefined;
  if (hasClouds) {
    cloudsCanvas = document.createElement('canvas');
    cloudsCanvas.width = width;
    cloudsCanvas.height = height;
    cloudsCtx = cloudsCanvas.getContext('2d')!;
    cloudsImg = cloudsCtx.createImageData(width, height);
  }

  // Multi-scale deterministic craters & dark basalt basins for rocky worlds
  const craters: Array<{ cx: number; cy: number; cz: number; r: number; depth: number; ray: boolean }> = [];
  if (planetId === 'mercury' || planetId === 'moon' || planetId === 'mars') {
    const count = planetId === 'moon' ? 145 : planetId === 'mercury' ? 155 : 64;
    const seed = planetId === 'moon' ? 51 : planetId === 'mercury' ? 17 : 91;
    for (let i = 0; i < count; i++) {
      const lat = (hash3(i, 1, 2, seed) - 0.5) * Math.PI * 0.94;
      const lon = hash3(i, 3, 4, seed + 3) * Math.PI * 2;
      const roll = hash3(i, 9, 10, seed + 13);
      const r =
        roll < 0.72
          ? 0.018 + hash3(i, 5, 6, seed + 7) * 0.045
          : roll < 0.93
          ? 0.048 + hash3(i, 5, 6, seed + 7) * 0.085
          : 0.11 + hash3(i, 5, 6, seed + 7) * 0.13;
      craters.push({
        cx: Math.cos(lat) * Math.cos(lon),
        cy: Math.sin(lat),
        cz: Math.cos(lat) * Math.sin(lon),
        r,
        depth: 0.25 + hash3(i, 7, 8, seed + 11) * 0.55,
        ray: (planetId === 'moon' || planetId === 'mercury') && i < 6 && roll > 0.85,
      });
    }
  }

  for (let py = 0; py < height; py++) {
    const v = (py + 0.5) / height;
    const lat = (v - 0.5) * Math.PI;
    const cosLat = Math.cos(lat);
    const sinLat = Math.sin(lat);

    for (let px = 0; px < width; px++) {
      const u = (px + 0.5) / width;
      const lon = u * Math.PI * 2;
      const sx = cosLat * Math.cos(lon);
      const sy = sinLat;
      const sz = cosLat * Math.sin(lon);

      let rgb: [number, number, number] = [140, 140, 150];
      let bumpVal = 128;
      let roughVal = 210;

      if (planetId === 'hero-world' || planetId === 'earth') {
        const seed = planetId === 'hero-world' ? 105 : 61;
        const n = fbm3(sx * 2.15, sy * 2.15, sz * 2.15, seed, 5);
        const detail = fbm3(sx * 7.2, sy * 7.2, sz * 7.2, seed + 19, 3);
        const elev = n * 0.78 + detail * 0.22;
        const polar = Math.abs(sinLat) + (detail - 0.5) * 0.09;

        const seaLevel = planetId === 'hero-world' ? 0.51 : 0.49;
        if (polar > 0.895) {
          rgb = [228, 238, 248];
          bumpVal = 148;
          roughVal = 185;
        } else if (elev < seaLevel) {
          const depthT = Math.max(0, Math.min(1, elev / seaLevel));
          if (planetId === 'hero-world') {
            rgb = mixRgb([5, 16, 48], [16, 86, 152], Math.pow(depthT, 1.5));
          } else {
            rgb = mixRgb([7, 28, 78], [22, 108, 178], Math.pow(depthT, 1.4));
          }
          bumpVal = 96;
          roughVal = 66; // glossy specular ocean
        } else {
          const landT = Math.min(1, (elev - seaLevel) / 0.28);
          if (planetId === 'hero-world') {
            const arid = fbm3(sx * 3.1, sy * 3.1, sz * 3.1, 202, 3);
            const coast = mixRgb([28, 62, 82], [58, 92, 96], arid);
            const ridge = mixRgb([124, 146, 162], [202, 214, 226], landT);
            rgb = mixRgb(coast, ridge, Math.min(1, landT * 1.15));
          } else {
            const arid = Math.max(0, 1 - Math.abs(Math.abs(sinLat) - 0.32) * 3.2);
            const greenLand = mixRgb([34, 86, 56], [84, 126, 72], detail);
            const desert = mixRgb([164, 142, 104], [204, 174, 126], detail);
            const base = mixRgb(greenLand, desert, arid * 0.72);
            rgb = landT > 0.65 ? mixRgb(base, [142, 134, 124], (landT - 0.65) / 0.35) : base;
          }
          bumpVal = 128 + landT * 120;
          roughVal = 216;
        }

        if (cloudsImg) {
          const w1 = fbm3(sx * 2.5, sy * 3.2, sz * 2.5, seed + 41, 4);
          const w2 = fbm3(sx * 5.8 + w1 * 0.85, sy * 4.8, sz * 5.8 - w1 * 0.7, seed + 57, 3);
          const cMask = Math.max(0, (w1 * 0.52 + w2 * 0.48 - 0.48) * 2.65);
          const ci = (py * width + px) * 4;
          cloudsImg.data[ci] = 240;
          cloudsImg.data[ci + 1] = 247;
          cloudsImg.data[ci + 2] = 255;
          cloudsImg.data[ci + 3] = clampByte(Math.min(1, cMask) * 235);
        }
      } else if (planetId === 'mercury' || planetId === 'moon') {
        const seed = planetId === 'moon' ? 88 : 4;
        const maria = fbm3(sx * 2.1, sy * 2.1, sz * 2.1, seed, 5);
        const ridge = 1.0 - Math.abs(fbm3(sx * 5.2, sy * 5.2, sz * 5.2, seed + 17, 4) * 2.0 - 1.0);
        const grit = fbm3(sx * 16.5, sy * 16.5, sz * 16.5, seed + 33, 3);
        const dust = fbm3(sx * 34.0, sy * 34.0, sz * 34.0, seed + 51, 2);

        let hVal = maria * 0.52 + ridge * 0.18 + grit * 0.2 + dust * 0.1;
        let ejecta = 0;
        for (let c = 0; c < craters.length; c++) {
          const cr = craters[c];
          const dot = Math.max(-1, Math.min(1, sx * cr.cx + sy * cr.cy + sz * cr.cz));
          if (dot < 0.72 && !cr.ray) continue;
          const d = Math.acos(dot);
          if (d < cr.r * 1.32) {
            const norm = d / cr.r;
            if (norm < 0.82) {
              const bowl = 1.0 - Math.pow(norm / 0.82, 2);
              hVal -= cr.depth * bowl * 0.34;
              // Crisp central peak inside large impact craters
              if (cr.r > 0.08 && norm < 0.18) {
                hVal += (1.0 - norm / 0.18) * 0.14;
              }
            } else {
              const rim = Math.max(0, 1.0 - Math.abs(norm - 0.96) / 0.24);
              hVal += rim * cr.depth * 0.26;
              ejecta += rim * 0.12;
            }
          } else if (cr.ray && d < cr.r * 3.8) {
            const rayNoise = Math.abs(Math.sin(Math.atan2(sy - cr.cy, sx - cr.cx) * 9.0 + c * 2.1));
            ejecta += Math.pow(rayNoise, 4.0) * (1.0 - d / (cr.r * 3.8)) * 0.24;
          }
        }
        const mariaDark = maria < 0.44 ? (0.44 - maria) * 1.35 : 0;
        const lum = Math.max(0.08, Math.min(1.0, hVal - mariaDark * 0.36 + ejecta));
        const coolShift = planetId === 'moon' ? 1.02 : 0.98;
        rgb =
          lum < 0.42
            ? mixRgb([40, 44, 52], [116, 118, 126], lum / 0.42)
            : mixRgb([116, 118, 126], [206 * coolShift, 206, 204], (lum - 0.42) / 0.58);
        bumpVal = 18 + Math.max(0, Math.min(1, hVal)) * 228;
        roughVal = 250; // truly matte dusty regolith
      } else if (planetId === 'venus') {
        const warp = fbm3(sx * 2.2, sy * 3.1, sz * 2.2, 21, 5);
        const chevron = Math.sin((sy * 13.5 + warp * 4.4 + Math.cos(lon) * 1.1 * Math.abs(sy)) * 1.25);
        const clouds = fbm3(sx * 4.1 + warp * 1.05, sy * 6.8, sz * 4.1 - warp * 0.75, 31, 4);
        const streaks = fbm3(sx * 9.8 + warp * 0.5, sy * 14.5, sz * 9.8, 43, 3);
        const band = Math.max(0, Math.min(1, 0.5 + 0.36 * chevron * 0.5 + (clouds - 0.5) * 0.82 + (streaks - 0.5) * 0.28));
        rgb =
          band < 0.44
            ? mixRgb([138, 102, 62], [198, 168, 118], band / 0.44)
            : mixRgb([198, 168, 118], [234, 218, 182], (band - 0.44) / 0.56);
        // Subtle brighter sulfuric polar hoods
        if (Math.abs(sinLat) > 0.78) {
          rgb = mixRgb(rgb, [232, 224, 200], ((Math.abs(sinLat) - 0.78) / 0.22) * 0.35);
        }
        bumpVal = 114 + band * 26;
        roughVal = 236;
      } else if (planetId === 'mars') {
        const continent = fbm3(sx * 2.3, sy * 2.3, sz * 2.3, 41, 5);
        const ridge = 1.0 - Math.abs(fbm3(sx * 6.8, sy * 6.8, sz * 6.8, 53, 4) * 2.0 - 1.0);
        const grit = fbm3(sx * 16.0, sy * 16.0, sz * 16.0, 67, 3);
        let h = continent * 0.58 + ridge * 0.2 + grit * 0.22;
        for (let c = 0; c < craters.length; c++) {
          const cr = craters[c];
          const dot = Math.max(-1, Math.min(1, sx * cr.cx + sy * cr.cy + sz * cr.cz));
          if (dot < 0.82) continue;
          const d = Math.acos(dot);
          if (d < cr.r * 1.2) {
            const norm = d / cr.r;
            h += norm < 0.8 ? -cr.depth * (1.0 - norm * norm) * 0.2 : Math.max(0, 1.0 - Math.abs(norm - 0.96) / 0.22) * cr.depth * 0.14;
          }
        }
        const canyon =
          Math.exp(-Math.pow((lat + 0.14) / 0.048, 2)) *
          Math.exp(-Math.pow((lon - 2.3) / 0.44, 2)) *
          0.42;
        const t = Math.max(0, Math.min(1, h - canyon));
        const basaltDark = fbm3(sx * 3.1, sy * 2.4, sz * 3.1, 109, 3);
        rgb =
          t < 0.44
            ? mixRgb([84, 38, 28], [174, 92, 56], t / 0.44)
            : mixRgb([174, 92, 56], [218, 146, 102], (t - 0.44) / 0.56);
        if (basaltDark < 0.42) {
          rgb = mixRgb(rgb, [68, 42, 34], (0.42 - basaltDark) * 1.45);
        }
        const polarLat = Math.abs(sinLat) + (grit - 0.5) * 0.09;
        if (polarLat > 0.915) {
          rgb = mixRgb(rgb, [238, 234, 228], Math.min(1, (polarLat - 0.915) / 0.048));
        }
        bumpVal = 40 + t * 204;
        roughVal = 248;
      } else if (planetId === 'jupiter') {
        const turb = fbm3(sx * 4.4, sy * 10.5, sz * 4.4, 71, 5);
        const eddy = fbm3(sx * 10.2 + turb * 1.65, sy * 20.0, sz * 10.2 - turb * 1.35, 89, 4);
        const festoon = fbm3(sx * 16.0 - eddy * 0.8, sy * 26.0, sz * 16.0, 113, 3);
        const zBand = Math.sin(lat * 25.0 + turb * 3.2 + (eddy - 0.5) * 1.75);
        const secondary = Math.cos(lat * 12.2 - turb * 2.1 + eddy * 0.95);
        const fineBelt = Math.sin(lat * 44.0 + festoon * 2.4) * 0.14;
        const t = Math.max(0, Math.min(1, 0.5 + 0.31 * zBand + 0.15 * secondary + fineBelt));

        const darkBelt: [number, number, number] = [110, 70, 48];
        const ochre: [number, number, number] = [178, 136, 98];
        const ivory: [number, number, number] = [224, 212, 192];
        const slate: [number, number, number] = [126, 124, 122];
        rgb =
          t < 0.32
            ? mixRgb(darkBelt, ochre, t / 0.32)
            : t < 0.7
            ? mixRgb(ochre, ivory, (t - 0.32) / 0.38)
            : mixRgb(ivory, slate, (t - 0.7) / 0.3);

        // Subtle cool-slate polar cyclones (Juno-inspired)
        if (Math.abs(sinLat) > 0.76) {
          const polarT = (Math.abs(sinLat) - 0.76) / 0.24;
          rgb = mixRgb(rgb, [104, 110, 118], polarT * (0.42 + 0.28 * eddy));
        }

        // Great Red Spot with layered swirled collar & subtle pale inner eye
        const dLat = (lat + 0.36) / 0.132;
        const dLon = Math.atan2(Math.sin(lon - 1.4), Math.cos(lon - 1.4)) / 0.265;
        const dist2 = dLat * dLat + dLon * dLon;
        if (dist2 < 1.55) {
          const rNorm = Math.sqrt(dist2);
          const collar = Math.exp(-Math.pow((rNorm - 1.05) / 0.22, 2)) * 0.28;
          rgb = mixRgb(rgb, [232, 224, 208], collar);
          const spotMask = Math.exp(-dist2 * 2.45);
          const swirlRing = 0.76 + 0.24 * Math.sin(rNorm * 13.0 + turb * 2.8);
          rgb = mixRgb(rgb, [168 * swirlRing, 72 * swirlRing, 44 * swirlRing], spotMask * 0.9);
          if (rNorm < 0.34) {
            rgb = mixRgb(rgb, [196, 118, 86], (1 - rNorm / 0.34) * 0.36);
          }
        }
        bumpVal = 114 + t * 28;
        roughVal = 238;
      } else if (planetId === 'saturn') {
        // Multi-frequency zonal jet streams & subtle eddies inspired by Cassini imaging
        const haze = fbm3(sx * 2.6, sy * 11.0, sz * 2.6, 93, 5);
        const eddy = fbm3(sx * 7.5 + haze * 1.1, sy * 18.0, sz * 7.5 - haze * 0.8, 131, 4);
        const b1 = Math.sin(lat * 26.0 + haze * 0.95);
        const b2 = Math.cos(lat * 11.5 - haze * 0.65);
        const b3 = Math.sin(lat * 52.0 + eddy * 1.15) * 0.22;
        const band = Math.max(0, Math.min(1, 0.5 + 0.24 * b1 + 0.19 * b2 + 0.12 * b3 + (eddy - 0.5) * 0.14));

        // Realistic subdued Cassini palette: warm taupe, pale ochre, buttercream, soft ivory
        const taupe: [number, number, number] = [152, 132, 100];
        const ochre: [number, number, number] = [198, 176, 136];
        const cream: [number, number, number] = [232, 216, 180];
        const paleGray: [number, number, number] = [176, 168, 148];
        rgb =
          band < 0.34
            ? mixRgb(taupe, ochre, band / 0.34)
            : band < 0.76
            ? mixRgb(ochre, cream, (band - 0.34) / 0.42)
            : mixRgb(cream, paleGray, (band - 0.76) / 0.24);

        // Subtle north-polar hexagonal vortex tint (darker olive-slate/blue-grey)
        if (sinLat > 0.78) {
          const hexAngle = lon * 6.0;
          const hexRadius = 0.855 + Math.cos(hexAngle) * 0.022;
          const pFade = Math.max(0, Math.min(1, (sinLat - 0.78) / 0.22));
          rgb = mixRgb(rgb, [118, 124, 126], pFade * 0.52);
          if (sinLat > hexRadius) {
            rgb = mixRgb(rgb, [86, 106, 118], Math.min(1, (sinLat - hexRadius) / 0.08) * 0.58);
          }
        } else if (sinLat < -0.78) {
          const pFade = Math.max(0, Math.min(1, (-sinLat - 0.78) / 0.22));
          rgb = mixRgb(rgb, [132, 132, 124], pFade * 0.44);
        }
        bumpVal = 122 + band * 14;
        roughVal = 232;
      } else if (planetId === 'uranus') {
        const haze = fbm3(sx * 1.8, sy * 6.2, sz * 1.8, 67, 4);
        const fine = fbm3(sx * 5.2, sy * 12.0, sz * 5.2, 151, 3);
        const band = 0.5 + 0.5 * Math.sin(lat * 14.0 + haze * 0.55);
        rgb = mixRgb([102, 178, 198], [166, 218, 232], band * 0.55 + haze * 0.3 + fine * 0.15);
        // Subtle brighter polar methane haze hood
        if (Math.abs(sinLat) > 0.65) {
          const hood = Math.pow((Math.abs(sinLat) - 0.65) / 0.35, 1.3);
          rgb = mixRgb(rgb, [202, 236, 244], hood * 0.42);
        }
        bumpVal = 125 + band * 6;
        roughVal = 224;
      } else if (planetId === 'neptune') {
        const warp = fbm3(sx * 2.8, sy * 6.2, sz * 2.8, 79, 4);
        const fine = fbm3(sx * 7.4 + warp * 0.7, sy * 14.0, sz * 7.4, 163, 3);
        const band = 0.5 + 0.5 * Math.sin(lat * 16.0 + warp * 0.95);
        const subBand = 0.5 + 0.5 * Math.cos(lat * 30.0 - fine * 0.8);
        rgb = mixRgb([22, 54, 134], [52, 114, 210], band * 0.62 + warp * 0.24 + subBand * 0.14);
        const dLat = (lat + 0.32) / 0.13;
        const dLon = Math.atan2(Math.sin(lon - 1.9), Math.cos(lon - 1.9)) / 0.26;
        const spot = Math.exp(-(dLat * dLat + dLon * dLon) * 1.9);
        rgb = mixRgb(rgb, [12, 28, 86], spot * 0.76);
        // High-altitude white methane cirrus streaks
        const cirrus = fbm3(sx * 2.1 + warp * 0.5, sy * 17.5, sz * 2.1, 97, 3);
        if (cirrus > 0.66 && Math.abs(sinLat) < 0.82) {
          rgb = mixRgb(rgb, [192, 224, 255], Math.min(0.85, (cirrus - 0.66) * 2.8));
        }
        bumpVal = 122 + band * 14;
        roughVal = 216;
      }

      const idx = (py * width + px) * 4;
      albedoImg.data[idx] = clampByte(rgb[0]);
      albedoImg.data[idx + 1] = clampByte(rgb[1]);
      albedoImg.data[idx + 2] = clampByte(rgb[2]);
      albedoImg.data[idx + 3] = 255;

      const bByte = clampByte(bumpVal);
      bumpImg.data[idx] = bByte;
      bumpImg.data[idx + 1] = bByte;
      bumpImg.data[idx + 2] = bByte;
      bumpImg.data[idx + 3] = 255;

      const rByte = clampByte(roughVal);
      roughImg.data[idx] = rByte;
      roughImg.data[idx + 1] = rByte;
      roughImg.data[idx + 2] = rByte;
      roughImg.data[idx + 3] = 255;
    }
  }

  albedoCtx.putImageData(albedoImg, 0, 0);
  bumpCtx.putImageData(bumpImg, 0, 0);
  roughCtx.putImageData(roughImg, 0, 0);

  const albedoMap = new THREE.CanvasTexture(albedoCanvas);
  albedoMap.colorSpace = THREE.SRGBColorSpace;
  albedoMap.wrapS = THREE.RepeatWrapping;
  albedoMap.anisotropy = Math.min(8, maxAnisotropy);

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.anisotropy = Math.min(4, maxAnisotropy);

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;

  let cloudsMap: THREE.CanvasTexture | undefined;
  if (cloudsCanvas && cloudsCtx && cloudsImg) {
    cloudsCtx.putImageData(cloudsImg, 0, 0);
    cloudsMap = new THREE.CanvasTexture(cloudsCanvas);
    cloudsMap.colorSpace = THREE.SRGBColorSpace;
    cloudsMap.wrapS = THREE.RepeatWrapping;
    cloudsMap.anisotropy = Math.min(8, maxAnisotropy);
  }

  return {
    albedoMap,
    bumpMap,
    roughnessMap,
    cloudsMap,
    dispose: () => {
      albedoMap.dispose();
      bumpMap.dispose();
      roughnessMap.dispose();
      cloudsMap?.dispose();
    },
  };
}

export function createAtmosphereMaterial(
  colorHex: string,
  intensity = 1.0,
  power = 3.2,
  sunDirection = new THREE.Vector3(-0.8, 0.35, 0.6).normalize()
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uIntensity: { value: intensity },
      uPower: { value: power },
      uSunDir: { value: sunDirection.clone().normalize() },
    },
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
      uniform vec3 uColor;
      uniform float uIntensity;
      uniform float uPower;
      uniform vec3 uSunDir;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      void main() {
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float rim = pow(max(0.0, 1.0 - max(0.0, dot(viewDir, vWorldNormal))), uPower);
        float sunWrap = smoothstep(-0.22, 0.55, dot(vWorldNormal, uSunDir));
        float alpha = rim * uIntensity * (0.04 + 0.96 * sunWrap);
        gl_FragColor = vec4(uColor * (0.72 + 0.52 * sunWrap), alpha);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.FrontSide,
  });
}

export function createOuterCoronaMaterial(
  colorHex: string,
  intensity = 0.65,
  sunDirection = new THREE.Vector3(-0.8, 0.35, 0.6).normalize()
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uIntensity: { value: intensity },
      uSunDir: { value: sunDirection.clone().normalize() },
    },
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
      uniform vec3 uColor;
      uniform float uIntensity;
      uniform vec3 uSunDir;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      void main() {
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float edge = clamp(0.64 - dot(-vWorldNormal, viewDir), 0.0, 1.0);
        float glow = pow(edge, 4.4) * uIntensity;
        float sunSide = smoothstep(-0.26, 0.62, dot(vWorldNormal, uSunDir));
        gl_FragColor = vec4(uColor, glow * (0.05 + 0.95 * sunSide));
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.BackSide,
  });
}

export function createPlanetaryRingMaterial(
  planetId: string,
  innerRadius: number,
  outerRadius: number,
  planetRadius: number,
  sunDirWorld: THREE.Vector3
): THREE.ShaderMaterial {
  const isUranus = planetId === 'uranus';
  const isHero = planetId === 'hero-world';

  const cInner = new THREE.Color(isUranus ? '#7DD3FC' : isHero ? '#93C5FD' : '#D9C8A6');
  const cOuter = new THREE.Color(isUranus ? '#BAE6FD' : isHero ? '#38BDF8' : '#A8977B');

  return new THREE.ShaderMaterial({
    uniforms: {
      uInner: { value: innerRadius },
      uOuter: { value: outerRadius },
      uPlanetR: { value: planetRadius },
      uSunDir: { value: sunDirWorld.clone().normalize() },
      uColorA: { value: cInner },
      uColorB: { value: cOuter },
      uIsUranus: { value: isUranus ? 1.0 : 0.0 },
      uIsHero: { value: isHero ? 1.0 : 0.0 },
      uRingTex: { value: null },
      uHasRingTex: { value: 0.0 },
    },
    vertexShader: `
      varying vec3 vLocalPos;
      varying vec3 vWorldPos;
      varying vec3 vCenterWorld;
      void main() {
        vLocalPos = position;
        vCenterWorld = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uInner;
      uniform float uOuter;
      uniform float uPlanetR;
      uniform vec3 uSunDir;
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      uniform float uIsUranus;
      uniform float uIsHero;
      uniform sampler2D uRingTex;
      uniform float uHasRingTex;
      varying vec3 vLocalPos;
      varying vec3 vWorldPos;
      varying vec3 vCenterWorld;

      void main() {
        float r = length(vLocalPos.xy);
        float t = clamp((r - uInner) / max(0.0001, uOuter - uInner), 0.0, 1.0);

        float edgeFade = smoothstep(0.0, 0.03, t) * (1.0 - smoothstep(0.96, 1.0, t));
        float fineRinglets = 0.72 + 0.28 * sin(t * 145.0) * cos(t * 53.0 + 0.8);
        float microRinglets = 0.86 + 0.14 * sin(t * 320.0 + 1.4);

        // Fallback analytical Saturn ring radial optical-depth profile
        float cRing = smoothstep(0.0, 0.05, t) * (1.0 - smoothstep(0.18, 0.24, t)) * 0.26;
        float bRing = smoothstep(0.19, 0.25, t) * (1.0 - smoothstep(0.56, 0.60, t)) * 0.92;
        float aRing = smoothstep(0.64, 0.68, t) * (1.0 - smoothstep(0.91, 0.95, t)) * 0.64;
        float fRing = exp(-pow((t - 0.968) / 0.009, 2.0)) * 0.28;

        float cassini = 1.0 - smoothstep(0.57, 0.60, t) * (1.0 - smoothstep(0.64, 0.67, t)) * 0.94;
        float encke = 1.0 - smoothstep(0.848, 0.858, t) * (1.0 - smoothstep(0.866, 0.876, t)) * 0.86;
        float keeler = 1.0 - smoothstep(0.918, 0.924, t) * (1.0 - smoothstep(0.926, 0.932, t)) * 0.6;

        float saturnDensity = clamp((cRing + bRing + aRing + fRing) * cassini * encke * keeler, 0.0, 1.0);
        float alpha = edgeFade * saturnDensity * fineRinglets * microRinglets;

        vec3 colC = vec3(0.46, 0.43, 0.39);
        vec3 colB = mix(vec3(0.84, 0.77, 0.64), vec3(0.93, 0.87, 0.74), fineRinglets);
        vec3 colA = mix(vec3(0.68, 0.63, 0.55), vec3(0.76, 0.71, 0.62), microRinglets);
        vec3 col = t < 0.22 ? colC : (t < 0.61 ? mix(colC, colB, smoothstep(0.18, 0.28, t)) : colA);

        if (uHasRingTex > 0.5 && uIsUranus < 0.5 && uIsHero < 0.5) {
          vec4 ringSample = texture2D(uRingTex, vec2(t, 0.5));
          col = ringSample.rgb * vec3(1.06, 1.01, 0.94);
          alpha = clamp(ringSample.a * 0.96, 0.0, 0.96) * edgeFade;
        }

        if (uIsUranus > 0.5) {
          float uranusBands = pow(max(0.0, sin(t * 42.0)), 7.0);
          alpha = edgeFade * (0.08 + uranusBands * 0.34);
          col = mix(uColorA, uColorB, t);
        } else if (uIsHero > 0.5) {
          alpha *= 0.68;
          col = mix(uColorA, uColorB, t);
        }

        // Analytical planet shadow cast onto the ring plane
        vec3 fromCenter = vWorldPos - vCenterWorld;
        float proj = dot(fromCenter, uSunDir);
        float shadow = 1.0;
        if (proj < 0.0) {
          vec3 perp = fromCenter - uSunDir * proj;
          float d = length(perp);
          shadow = smoothstep(uPlanetR * 0.94, uPlanetR * 1.05, d);
        }

        // Subtle phase scattering when looking across sunlit ring plane
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float forwardScatter = pow(max(0.0, dot(-viewDir, uSunDir)), 3.0) * 0.16;
        vec3 finalCol = col * (0.05 + 0.95 * shadow + forwardScatter * shadow);
        gl_FragColor = vec4(finalCol, alpha);
      }
    `,
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
}

// Analytical shadow shell sitting infinitesimally above Saturn's globe so its rings
// cast physically accurate dark bands (including the bright Cassini sunlight gap) onto the clouds.
export function createRingShadowOnPlanetMaterial(
  innerRadius: number,
  outerRadius: number,
  sunDirWorld: THREE.Vector3
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uInner: { value: innerRadius },
      uOuter: { value: outerRadius },
      uSunDir: { value: sunDirWorld.clone().normalize() },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec3 vRingNormalWorld;
      varying vec3 vRingAxisX;
      varying vec3 vRingAxisZ;
      varying vec3 vCenterWorld;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        vCenterWorld = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        // Ring plane lies in local XZ plane (normal = local +Y)
        vRingNormalWorld = normalize(mat3(modelMatrix) * vec3(0.0, 1.0, 0.0));
        vRingAxisX = normalize(mat3(modelMatrix) * vec3(1.0, 0.0, 0.0));
        vRingAxisZ = normalize(mat3(modelMatrix) * vec3(0.0, 0.0, 1.0));
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uInner;
      uniform float uOuter;
      uniform vec3 uSunDir;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec3 vRingNormalWorld;
      varying vec3 vRingAxisX;
      varying vec3 vRingAxisZ;
      varying vec3 vCenterWorld;

      void main() {
        vec3 n = normalize(vWorldNormal);
        vec3 sunDir = normalize(uSunDir);
        float ndotl = dot(n, sunDir);
        if (ndotl <= 0.0) discard;

        // Intersect ray from surface point toward Sun with the ring plane through planet center
        vec3 ringN = normalize(vRingNormalWorld);
        float denom = dot(sunDir, ringN);
        if (abs(denom) < 0.001) discard;
        vec3 pLocal = vWorldPos - vCenterWorld;
        float hitT = -dot(pLocal, ringN) / denom;
        if (hitT <= 0.0) discard;

        vec3 hit = pLocal + sunDir * hitT;
        float rx = dot(hit, vRingAxisX);
        float rz = dot(hit, vRingAxisZ);
        float r = length(vec2(rx, rz));
        if (r < uInner || r > uOuter) discard;

        float t = clamp((r - uInner) / max(0.0001, uOuter - uInner), 0.0, 1.0);
        float edgeFade = smoothstep(0.0, 0.035, t) * (1.0 - smoothstep(0.955, 1.0, t));
        float cRing = smoothstep(0.0, 0.05, t) * (1.0 - smoothstep(0.18, 0.24, t)) * 0.24;
        float bRing = smoothstep(0.19, 0.25, t) * (1.0 - smoothstep(0.56, 0.60, t)) * 0.86;
        float aRing = smoothstep(0.64, 0.68, t) * (1.0 - smoothstep(0.91, 0.95, t)) * 0.58;
        float cassini = 1.0 - smoothstep(0.57, 0.60, t) * (1.0 - smoothstep(0.64, 0.67, t)) * 0.94;
        float encke = 1.0 - smoothstep(0.848, 0.858, t) * (1.0 - smoothstep(0.866, 0.876, t)) * 0.82;
        float bandRipples = 0.82 + 0.18 * sin(t * 96.0);

        float shadowAlpha = edgeFade * clamp((cRing + bRing + aRing) * cassini * encke, 0.0, 1.0) * bandRipples;
        float litFade = smoothstep(0.0, 0.18, ndotl);
        gl_FragColor = vec4(0.015, 0.018, 0.028, shadowAlpha * litFade * 0.78);
      }
    `,
    transparent: true,
    depthWrite: false,
  });
}
