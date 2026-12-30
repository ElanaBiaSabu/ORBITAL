import * as THREE from 'three';

export interface SpiralGalaxyOptions {
  radius: number;
  arms?: number;
  starCount: number;
  dustCount?: number;
  coreColor?: string;
  innerArmColor?: string;
  outerArmColor?: string;
  nebulaViolet?: string;
  nebulaPink?: string;
  spinFactor?: number;
  tilt?: [number, number, number];
  seed?: number;
}

export interface SpiralGalaxyHandle {
  group: THREE.Group;
  update: (elapsed: number, dt: number, opacity: number, paused?: boolean) => void;
  dispose: () => void;
}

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

function createSoftGasTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size / 2;

  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0.0, 'rgba(255, 255, 255, 0.92)');
  grad.addColorStop(0.24, 'rgba(255, 255, 255, 0.48)');
  grad.addColorStop(0.55, 'rgba(255, 255, 255, 0.14)');
  grad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates an enormous, richly layered 3D spiral galaxy combining:
 * 1. Continuous GLSL volumetric spiral gas disk with blue/silver/violet/pink emission arms and dark dust lanes.
 * 2. Luminous multi-layer central galactic core & soft elliptical bulge halo.
 * 3. Thousands of spectrally tinted stars, blue-white young clusters, and H-II pink knots.
 * 4. Soft wispy gas clouds arranged along the curved arms for authentic parallax depth.
 *
 * NOTE: Strictly an illustrative deep-space visual style—not a scientific map of any named galaxy.
 */
export function createGrandSpiralGalaxy(opts: SpiralGalaxyOptions): SpiralGalaxyHandle {
  const {
    radius,
    arms = 2,
    starCount,
    dustCount = Math.round(starCount * 0.06),
    coreColor = '#FFF5E0',
    innerArmColor = '#DCE8FF',
    outerArmColor = '#4F8EF7',
    nebulaViolet = '#8B5CF6',
    nebulaPink = '#E07AB8',
    spinFactor = 3.1,
    tilt = [1.08, -0.24, 0.32],
    seed = 1337,
  } = opts;

  const rand = mulberry32(seed);
  const group = new THREE.Group();
  group.rotation.set(tilt[0], tilt[1], tilt[2]);

  const disposables: Array<{ dispose: () => void }> = [];

  // 1. Volumetric logarithmic spiral gas disk & dark absorption dust lanes (GLSL ShaderMaterial)
  const diskGeo = new THREE.PlaneGeometry(radius * 2.35, radius * 2.35, 1, 1);
  const diskMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 1.0 },
      uArms: { value: arms },
      uSpin: { value: spinFactor },
      uCoreColor: { value: new THREE.Color(coreColor) },
      uInnerColor: { value: new THREE.Color(innerArmColor) },
      uBlueArm: { value: new THREE.Color(outerArmColor) },
      uViolet: { value: new THREE.Color(nebulaViolet) },
      uPink: { value: new THREE.Color(nebulaPink) },
      uSeed: { value: seed * 0.13 },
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
      uniform float uOpacity;
      uniform float uArms;
      uniform float uSpin;
      uniform vec3 uCoreColor;
      uniform vec3 uInnerColor;
      uniform vec3 uBlueArm;
      uniform vec3 uViolet;
      uniform vec3 uPink;
      uniform float uSeed;
      varying vec2 vUv;

      float hash(vec2 p) {
        p = fract(p * vec2(123.34, 456.21) + uSeed);
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash(i);
        float b = hash(i + vec2(1.0, 0.0));
        float c = hash(i + vec2(0.0, 1.0));
        float d = hash(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
        for (int i = 0; i < 5; i++) {
          v += a * noise(p);
          p = rot * p * 2.04 + vec2(0.17, -0.11);
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        if (r > 1.05) discard;

        // Subtle differential swirl evolution
        float angle = atan(p.y, p.x) + uTime * 0.011 / (0.28 + r);

        // Domain-warped polar turbulence for organic feathery arms
        float warp = fbm(p * 3.1 + vec2(uTime * 0.012, -uTime * 0.008));
        float fine = fbm(p * 7.8 - vec2(warp * 1.4, -uTime * 0.01));

        // Logarithmic grand-design spiral arms + delicate secondary spurs
        float logR = log(max(r, 0.025));
        float phase = angle * uArms - logR * uSpin * uArms + (warp - 0.5) * 1.85;
        float primaryArm = pow(0.5 + 0.5 * cos(phase), 3.1);

        float spurPhase = angle * (uArms + 2.0) - logR * (uSpin * 1.15) * uArms + (fine - 0.5) * 2.2 + 1.1;
        float spurArm = pow(0.5 + 0.5 * cos(spurPhase), 4.6) * 0.55;

        float spiralStructure = clamp(primaryArm * (0.62 + 0.62 * warp) + spurArm * (0.5 + 0.7 * fine), 0.0, 1.0);

        // Dark absorbing dust lanes running strictly along the inner leading edge of the main arms
        float dustPhase = phase + 0.55;
        float dustRidge = pow(0.5 + 0.5 * cos(dustPhase), 7.5);
        float dustMask = 1.0 - dustRidge * smoothstep(0.08, 0.34, r) * (1.0 - smoothstep(0.25, 0.9, r)) * (0.45 + 0.55 * fine) * 0.68;

        // Radial falloff profiles
        float diskFade = (1.0 - smoothstep(0.12, 1.02, r)) * smoothstep(0.0, 0.08, r + 0.06);
        float coreBulge = exp(-r * r * 28.0);
        float coreHalo = exp(-r * 4.9) * 0.58;

        // Luminous astronomical palette: ivory core -> silver -> electric blue -> violet -> subtle pink H-II knots
        vec3 col = vec3(0.0);
        col += uCoreColor * coreBulge * 1.65;
        col += mix(uCoreColor, uInnerColor, smoothstep(0.05, 0.38, r)) * coreHalo * 0.85;

        float outerT = smoothstep(0.14, 0.78, r);
        vec3 armTint = mix(uInnerColor, uBlueArm, smoothstep(0.12, 0.58, r));
        armTint = mix(armTint, uViolet, smoothstep(0.32, 0.86, r) * smoothstep(0.35, 0.78, warp));

        // Subtle pink/rose star-forming H-II nebula pockets beaded along bright outer ridges
        float pinkPocket = smoothstep(0.58, 0.86, fine) * primaryArm * smoothstep(0.18, 0.55, r) * (1.0 - smoothstep(0.45, 0.92, r));
        armTint = mix(armTint, uPink, pinkPocket * 0.72);

        col += armTint * spiralStructure * diskFade * (0.42 + 0.65 * (1.0 - outerT * 0.42));
        col *= mix(1.0, dustMask, 1.0 - coreBulge * 0.85);

        // Edge alpha carefully tapers to zero so no plane border is ever visible
        float alpha = clamp(
          (coreBulge * 0.95 + coreHalo * 0.58 + spiralStructure * diskFade * 0.78) * (1.0 - smoothstep(0.62, 1.02, r)),
          0.0,
          1.0
        ) * uOpacity;

        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const diskMesh = new THREE.Mesh(diskGeo, diskMat);
  diskMesh.rotation.x = -Math.PI / 2;
  group.add(diskMesh);
  disposables.push(diskGeo, diskMat);

  // Subtle offset upper/lower halo gas sheets so galaxies hold real 3D thickness when orbited
  const upperHaloMat = diskMat.clone();
  upperHaloMat.uniforms = THREE.UniformsUtils.clone(diskMat.uniforms);
  upperHaloMat.uniforms.uOpacity.value = 0.28;
  const upperHalo = new THREE.Mesh(diskGeo, upperHaloMat);
  upperHalo.rotation.x = -Math.PI / 2 + 0.04;
  upperHalo.position.y = radius * 0.032;
  upperHalo.scale.set(0.86, 0.86, 1);
  group.add(upperHalo);

  const lowerHalo = new THREE.Mesh(diskGeo, upperHaloMat);
  lowerHalo.rotation.x = -Math.PI / 2 - 0.04;
  lowerHalo.position.y = -radius * 0.032;
  lowerHalo.scale.set(0.84, 0.84, 1);
  group.add(lowerHalo);
  disposables.push(upperHaloMat);

  // 2. Soft luminous volumetric core sphere so the bulge feels 3D from any inclination
  const coreGeo = new THREE.SphereGeometry(radius * 0.24, 24, 18);
  const coreMat = new THREE.ShaderMaterial({
    uniforms: {
      uOpacity: { value: 1.0 },
      uCoreColor: { value: new THREE.Color(coreColor) },
      uHaloColor: { value: new THREE.Color(innerArmColor) },
    },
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
      uniform float uOpacity;
      uniform vec3 uCoreColor;
      uniform vec3 uHaloColor;
      varying vec3 vNormal;
      varying vec3 vViewPos;
      void main() {
        float ndotv = max(0.0, dot(normalize(vNormal), normalize(vViewPos)));
        float core = pow(ndotv, 2.8);
        float halo = pow(ndotv, 1.35) * 0.45;
        vec3 col = mix(uHaloColor, uCoreColor, smoothstep(0.15, 0.82, ndotv));
        gl_FragColor = vec4(col * 1.15, (core + halo) * 0.65 * uOpacity);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const coreMesh = new THREE.Mesh(coreGeo, coreMat);
  coreMesh.scale.set(1.25, 0.52, 1.25); // flattened galactic bulge ellipsoid
  group.add(coreMesh);
  disposables.push(coreGeo, coreMat);

  // 3. Dense logarithmic spiral star population (bulge + O/B blue-silver clusters + H-II pink knots + halo)
  const positions = new Float32Array(starCount * 3);
  const colors = new Float32Array(starCount * 3);
  const sizes = new Float32Array(starCount);
  const seeds = new Float32Array(starCount);

  const cCore = new THREE.Color(coreColor);
  const cSilver = new THREE.Color(innerArmColor);
  const cBlue = new THREE.Color(outerArmColor);
  const cViolet = new THREE.Color(nebulaViolet);
  const cPink = new THREE.Color(nebulaPink);
  const tmpCol = new THREE.Color();

  for (let i = 0; i < starCount; i++) {
    const roll = rand();
    let r = 0;
    let angle = 0;
    let ySpread = 0;

    if (roll < 0.22) {
      // Dense central elliptical bulge stars
      r = Math.pow(rand(), 1.95) * radius * 0.34;
      angle = rand() * Math.PI * 2;
      ySpread = (rand() - 0.5) * radius * 0.14 * (1 - r / (radius * 0.4));
      tmpCol.copy(cCore).lerp(cSilver, Math.pow(r / (radius * 0.34), 1.2) * 0.5);
      sizes[i] = 1.4 + rand() * 2.2;
    } else if (roll < 0.86) {
      // Grand curved logarithmic spiral arm stars (tight near bulge, fanning gracefully outward)
      const armIdx = Math.floor(rand() * arms);
      const isSpur = rand() < 0.26;
      const effArm = isSpur ? armIdx + 0.48 : armIdx;
      r = (0.06 + Math.pow(rand(), 1.18) * 0.96) * radius;
      const logAngle = Math.log(Math.max(0.04, r / radius)) * spinFactor;
      const armAngle = (effArm / arms) * Math.PI * 2;
      const scatterScale = isSpur ? 0.44 : 0.22 + (r / radius) * 0.24;
      // Gaussian-like spread around ridge centerline
      const gScatter = ((rand() + rand() + rand()) / 3 - 0.5) * 2.0 * scatterScale;
      angle = armAngle + logAngle + gScatter;
      ySpread = ((rand() + rand()) / 2 - 0.5) * radius * (0.055 / (1 + (r / radius) * 1.4) + 0.02);

      const t = Math.min(1, r / radius);
      const nodeRoll = rand();
      if (nodeRoll < 0.085 && t > 0.18 && t < 0.88) {
        // Subtle pink/rose H-II star-forming nebula knots
        tmpCol.copy(cPink).lerp(cViolet, rand() * 0.35);
        sizes[i] = 2.6 + rand() * 2.8;
      } else if (nodeRoll < 0.28) {
        // Luminous blue-white young supergiant clusters
        tmpCol.copy(cSilver).lerp(cBlue, 0.35 + rand() * 0.45);
        sizes[i] = 1.9 + rand() * 2.4;
      } else if (nodeRoll < 0.48) {
        // Soft violet outer nebula tint
        tmpCol.copy(cBlue).lerp(cViolet, 0.35 + rand() * 0.45);
        sizes[i] = 1.1 + rand() * 1.5;
      } else {
        tmpCol.copy(cCore).lerp(cSilver, Math.min(1, t * 1.4)).lerp(cBlue, Math.pow(t, 1.35) * 0.72);
        sizes[i] = 0.85 + rand() * 1.35;
      }
    } else {
      // Sparse outer spherical halo stars giving natural deep-space scatter
      r = Math.pow(rand(), 0.72) * radius * 1.24;
      angle = rand() * Math.PI * 2;
      ySpread = (rand() - 0.5) * radius * 0.38;
      tmpCol.copy(cSilver).lerp(rand() < 0.5 ? cViolet : cCore, 0.38);
      sizes[i] = 0.65 + rand() * 1.05;
    }

    positions[i * 3] = Math.cos(angle) * r;
    positions[i * 3 + 1] = ySpread;
    positions[i * 3 + 2] = Math.sin(angle) * r;

    colors[i * 3] = tmpCol.r;
    colors[i * 3 + 1] = tmpCol.g;
    colors[i * 3 + 2] = tmpCol.b;
    seeds[i] = rand() * Math.PI * 2;
  }

  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  starGeo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
  starGeo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  starGeo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));

  const starMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 1.0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
    },
    vertexShader: `
      attribute vec3 aColor;
      attribute float aSize;
      attribute float aSeed;
      uniform float uTime;
      uniform float uPixelRatio;
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        vColor = aColor;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        float dist = max(2.0, -mv.z);
        float twinkle = 0.74 + 0.26 * sin(uTime * (0.9 + fract(aSeed) * 1.3) + aSeed * 6.2831);
        vAlpha = twinkle;
        gl_PointSize = clamp(aSize * uPixelRatio * (74.0 / dist), 0.75, 8.8);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform float uOpacity;
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        vec2 uv = gl_PointCoord - vec2(0.5);
        float d = length(uv);
        if (d > 0.5) discard;
        float core = exp(-d * d * 24.0);
        float halo = exp(-d * 5.8) * 0.45;
        gl_FragColor = vec4(vColor, (core + halo) * vAlpha * uOpacity);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const starPoints = new THREE.Points(starGeo, starMat);
  group.add(starPoints);
  disposables.push(starGeo, starMat);

  // 4. Soft volumetric nebula gas cloud puffs nestled along the curved arms (3D parallax thickness!)
  const gasTex = createSoftGasTexture();
  disposables.push(gasTex);

  const cloudGroup = new THREE.Group();
  const cloudSprites: THREE.SpriteMaterial[] = [];
  const paletteClouds = [
    new THREE.Color(outerArmColor),
    new THREE.Color(nebulaViolet),
    new THREE.Color(innerArmColor),
    new THREE.Color(nebulaPink),
  ];

  for (let i = 0; i < dustCount; i++) {
    const armIdx = i % arms;
    const t = 0.16 + Math.pow(rand(), 0.9) * 0.78;
    const r = t * radius;
    const logAngle = Math.log(Math.max(0.04, t)) * spinFactor;
    const angle = (armIdx / arms) * Math.PI * 2 + logAngle + (rand() - 0.5) * 0.36;

    const cPick =
      t > 0.25 && rand() < 0.22
        ? paletteClouds[3] // pink H-II pocket
        : paletteClouds[Math.floor(rand() * 3)];

    const sMat = new THREE.SpriteMaterial({
      map: gasTex,
      color: cPick,
      transparent: true,
      opacity: 0.085,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const sprite = new THREE.Sprite(sMat);
    const scale = radius * (0.24 + rand() * 0.28);
    sprite.scale.set(scale, scale * (0.65 + rand() * 0.3), 1);
    sprite.position.set(
      Math.cos(angle) * r,
      (rand() - 0.5) * radius * 0.08,
      Math.sin(angle) * r
    );
    sprite.userData.baseOpacity = 0.048 + rand() * 0.068;
    cloudGroup.add(sprite);
    cloudSprites.push(sMat);
    disposables.push(sMat);
  }
  group.add(cloudGroup);

  return {
    group,
    update: (elapsed: number, dt: number, opacity: number, paused = false) => {
      diskMat.uniforms.uTime.value = paused ? 0 : elapsed;
      diskMat.uniforms.uOpacity.value = opacity;
      upperHaloMat.uniforms.uTime.value = paused ? 0 : elapsed;
      upperHaloMat.uniforms.uOpacity.value = opacity * 0.28;
      coreMat.uniforms.uOpacity.value = opacity;
      starMat.uniforms.uTime.value = paused ? 0 : elapsed;
      starMat.uniforms.uOpacity.value = opacity;

      for (let i = 0; i < cloudGroup.children.length; i++) {
        const sp = cloudGroup.children[i] as THREE.Sprite;
        const base = (sp.userData.baseOpacity as number) || 0.06;
        cloudSprites[i].opacity = base * opacity;
      }

      if (!paused) {
        group.rotation.y += dt * 0.0085;
      }
    },
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
