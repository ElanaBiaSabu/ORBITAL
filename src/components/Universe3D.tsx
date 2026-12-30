import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { AnimatePresence, motion } from 'framer-motion';
import {
  createAfterDrawScheduler,
  createAtmosphereMaterial,
  createOuterCoronaMaterial,
  createPlanetaryRingMaterial,
  createRingShadowOnPlanetMaterial,
  detectSoftwareGl,
} from '../three/planetAssets';
import {
  createLazyPlanetTextureManager,
  createPlanetaryHazeMaterial,
  createRealNightLightsMaterial,
  createVenusUpperHazeMaterial,
} from '../three/realPlanetTextures';
import { createRealisticSun } from '../three/sunAsset';
import { createGrandSpiralGalaxy } from '../three/galaxyAssets';
import { createBlackHole3D, createVolumetricNebulaRegion } from '../three/universeObjects';
import { cosmicAudio } from '../audio/cosmicAudio';

export interface Universe3DHandle {
  flyToObject: (id: string) => void;
  setJourneyRegion: (t: number) => void;
  zoomBy: (delta: number) => void;
  goBack: () => void;
  resetView: () => void;
}

export interface UniverseRegionInfo {
  label: string;
  progress: number;
  mode: 'journey' | 'free' | 'inspect';
}

interface Universe3DProps {
  introPhaseRef?: React.MutableRefObject<number>;
  selectedObjectId: string | null;
  suppressProximityLabels?: boolean;
  onSelectObject: (id: string | null) => void;
  onRegionChange: (info: UniverseRegionInfo) => void;
  onHistoryChange?: (canGoBack: boolean) => void;
  onFirstInteract?: () => void;
}

interface OrbitSpec {
  id: string;
  name: string;
  subtitle: string;
  orbitR: number;
  radius: number;
  speed: number;
  startAngle: number;
  eccentricity: number;
  inclination: number;
  tiltDeg: number;
  atmoColor: string;
  atmoIntensity: number;
  hasRings?: boolean;
  ringInner?: number;
  ringOuter?: number;
}

const PLANET_ORBITS: OrbitSpec[] = [
  { id: 'mercury', name: 'Mercury', subtitle: 'Terrestrial · 0.39 AU', orbitR: 8.2, radius: 0.48, speed: 0.068, startAngle: 0.35, eccentricity: 0.05, inclination: 0.04, tiltDeg: 0.03, atmoColor: '#94A3B8', atmoIntensity: 0.0 },
  { id: 'venus', name: 'Venus', subtitle: 'Terrestrial · 0.72 AU', orbitR: 11.8, radius: 0.88, speed: 0.046, startAngle: 2.25, eccentricity: 0.01, inclination: 0.03, tiltDeg: 177.4, atmoColor: '#E8D8B6', atmoIntensity: 0.42 },
  { id: 'earth', name: 'Earth', subtitle: 'Ocean Biosphere · 1.00 AU', orbitR: 16.5, radius: 1.32, speed: 0.032, startAngle: 0.78, eccentricity: 0.014, inclination: 0.0, tiltDeg: 23.44, atmoColor: '#4BA3FF', atmoIntensity: 0.58 },
  { id: 'mars', name: 'Mars', subtitle: 'Terrestrial · 1.52 AU', orbitR: 21.5, radius: 0.72, speed: 0.025, startAngle: 3.5, eccentricity: 0.035, inclination: 0.02, tiltDeg: 25.2, atmoColor: '#D48A6A', atmoIntensity: 0.18 },
  { id: 'jupiter', name: 'Jupiter', subtitle: 'Gas Giant · 5.20 AU', orbitR: 32.0, radius: 2.55, speed: 0.015, startAngle: 5.22, eccentricity: 0.018, inclination: 0.015, tiltDeg: 3.1, atmoColor: '#D8B994', atmoIntensity: 0.16 },
  { id: 'saturn', name: 'Saturn', subtitle: 'Ringed Giant · 9.58 AU', orbitR: 41.5, radius: 2.15, speed: 0.01, startAngle: 2.38, eccentricity: 0.022, inclination: 0.03, tiltDeg: 26.7, atmoColor: '#E2D0AA', atmoIntensity: 0.16, hasRings: true, ringInner: 2.75, ringOuter: 5.15 },
  { id: 'uranus', name: 'Uranus', subtitle: 'Ice Giant · 19.20 AU', orbitR: 50.5, radius: 1.38, speed: 0.007, startAngle: 4.18, eccentricity: 0.018, inclination: 0.01, tiltDeg: 97.8, atmoColor: '#8CD7E8', atmoIntensity: 0.28, hasRings: true, ringInner: 1.88, ringOuter: 2.55 },
  { id: 'neptune', name: 'Neptune', subtitle: 'Ice Giant · 30.05 AU', orbitR: 58.0, radius: 1.34, speed: 0.0055, startAngle: 0.15, eccentricity: 0.01, inclination: 0.025, tiltDeg: 28.3, atmoColor: '#4B82E8', atmoIntensity: 0.36 },
];

interface LabelMarker {
  id: string;
  name: string;
  subtitle: string;
  x: number;
  y: number;
  opacity: number;
  isHovered: boolean;
}

function resolveRegionLabel(t: number): string {
  if (t < 0.16) return 'Deep Space · Spiral Galaxy Horizon';
  if (t < 0.34) return 'Nebula Corridor · Star-Forming Clouds';
  if (t < 0.56) return 'Solar System · Eight Worlds';
  if (t < 0.74) return 'Earth & Moon · Orbit Approach';
  if (t < 0.90) return 'Outer Giants · Saturn & Jupiter';
  return 'Galactic Core · Relativistic Black Hole';
}

function Fallback2DUniverse() {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    const draw = () => {
      const w = (c.width = window.innerWidth);
      const h = (c.height = window.innerHeight);
      const g = ctx.createRadialGradient(w * 0.55, h * 0.45, 30, w * 0.5, h * 0.5, Math.max(w, h) * 0.75);
      g.addColorStop(0, '#13244A');
      g.addColorStop(0.45, '#091124');
      g.addColorStop(1, '#04070E');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 240; i++) {
        ctx.fillStyle = `rgba(226,238,255,${0.2 + Math.random() * 0.65})`;
        ctx.beginPath();
        ctx.arc(Math.random() * w, Math.random() * h, 0.5 + Math.random() * 1.4, 0, Math.PI * 2);
        ctx.fill();
      }
    };
    draw();
    window.addEventListener('resize', draw);
    return () => window.removeEventListener('resize', draw);
  }, []);
  return <canvas ref={ref} aria-hidden="true" className="fixed inset-0 h-full w-full" />;
}

interface ShootingStar {
  line: THREE.Line;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
}

interface CameraSnapshot {
  pos: THREE.Vector3;
  target: THREE.Vector3;
  selectedId: string | null;
  journeyT: number;
  mode: 'journey' | 'free' | 'inspect';
}

interface CameraBridge {
  flyToObject: (id: string) => void;
  setJourneyRegion: (t: number) => void;
  zoomBy: (delta: number) => void;
  goBack: () => void;
  resetView: () => void;
  syncExternalSelection: (id: string | null) => void;
}

export const Universe3D = forwardRef<Universe3DHandle, Universe3DProps>(function Universe3D(
  {
    introPhaseRef,
    selectedObjectId,
    suppressProximityLabels = false,
    onSelectObject,
    onRegionChange,
    onHistoryChange,
    onFirstInteract,
  },
  ref
) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);
  const [labels, setLabels] = useState<LabelMarker[]>([]);

  const selectedIdRef = useRef<string | null>(selectedObjectId);
  const suppressLabelsRef = useRef<boolean>(suppressProximityLabels);
  const hasInteractedRef = useRef<boolean>(false);
  const bridgeRef = useRef<CameraBridge | null>(null);

  const onSelectObjectRef = useRef(onSelectObject);
  const onRegionChangeRef = useRef(onRegionChange);
  const onHistoryChangeRef = useRef(onHistoryChange);
  const onFirstInteractRef = useRef(onFirstInteract);

  useEffect(() => {
    selectedIdRef.current = selectedObjectId;
    bridgeRef.current?.syncExternalSelection(selectedObjectId);
  }, [selectedObjectId]);

  useEffect(() => {
    suppressLabelsRef.current = suppressProximityLabels;
  }, [suppressProximityLabels]);

  useEffect(() => {
    onSelectObjectRef.current = onSelectObject;
  }, [onSelectObject]);

  useEffect(() => {
    onRegionChangeRef.current = onRegionChange;
  }, [onRegionChange]);

  useEffect(() => {
    onHistoryChangeRef.current = onHistoryChange;
  }, [onHistoryChange]);

  useEffect(() => {
    onFirstInteractRef.current = onFirstInteract;
  }, [onFirstInteract]);

  const markInteracted = () => {
    if (!hasInteractedRef.current) {
      hasInteractedRef.current = true;
      onFirstInteractRef.current?.();
    }
  };

  useImperativeHandle(ref, () => ({
    flyToObject: (id: string) => {
      markInteracted();
      cosmicAudio.playTransitionImpact(0.75);
      bridgeRef.current?.flyToObject(id);
    },
    setJourneyRegion: (t: number) => {
      markInteracted();
      cosmicAudio.playTransitionImpact(0.6);
      bridgeRef.current?.setJourneyRegion(t);
    },
    zoomBy: (delta: number) => {
      markInteracted();
      bridgeRef.current?.zoomBy(delta);
    },
    goBack: () => {
      markInteracted();
      cosmicAudio.playTransitionImpact(0.45);
      bridgeRef.current?.goBack();
    },
    resetView: () => {
      markInteracted();
      cosmicAudio.playTransitionImpact(0.5);
      bridgeRef.current?.resetView();
    },
  }));

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isSoftwareGl = detectSoftwareGl();
    const isMobile = window.innerWidth < 768;

    let width = window.innerWidth;
    let height = window.innerHeight;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
        alpha: false,
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#020409');
    scene.fog = new THREE.FogExp2('#020409', 0.0014);

    const camera = new THREE.PerspectiveCamera(46, width / height, 0.1, 680);
    camera.position.set(-22, 14, 116);

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.94;
    const basePr = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2);
    let currentPr = basePr;
    renderer.setPixelRatio(currentPr);
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl && !prefersReducedMotion;
    controls.dampingFactor = 0.055;
    controls.enablePan = false;
    controls.enableZoom = false; // Handled manually for unified free dolly, journey, and planet zoom
    controls.rotateSpeed = 0.65;
    controls.minDistance = 0.9;
    controls.maxDistance = 240;
    controls.target.set(-22, 4, -40);

    let composer: EffectComposer | null = null;
    let bloomPass: UnrealBloomPass | null = null;
    let bloomEnabled = !isSoftwareGl && !isMobile;
    if (bloomEnabled) {
      composer = new EffectComposer(renderer);
      composer.addPass(new RenderPass(scene, camera));
      bloomPass = new UnrealBloomPass(
        new THREE.Vector2(Math.floor(width / 2), Math.floor(height / 2)),
        0.10,
        0.30,
        0.94
      );
      composer.addPass(bloomPass);
    }

    // No studio RoomEnvironment: deep space keeps night hemispheres truly black without plastic reflections.
    const sunLight = new THREE.PointLight('#FFF7E8', 3.1, 0, 0.08);
    sunLight.position.set(0, 0, 0);
    if (!isSoftwareGl) {
      sunLight.castShadow = true;
      sunLight.shadow.mapSize.set(1024, 1024);
      sunLight.shadow.camera.near = 5;
      sunLight.shadow.camera.far = 70;
      sunLight.shadow.bias = -0.0008;
      sunLight.shadow.normalBias = 0.02;
    }
    scene.add(sunLight);

    const ambHemi = new THREE.HemisphereLight('#284068', '#020408', 0.045);
    scene.add(ambHemi);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const disposables: Array<{ dispose: () => void }> = [];

    // Register every clickable celestial landmark for raycast & subtle labels
    interface TargetEntry {
      id: string;
      name: string;
      subtitle: string;
      node: THREE.Object3D;
      focusDist: number;
      hitRadius: number;
      labelOffsetY: number;
      alwaysHint?: boolean;
      sunLitSide?: boolean;
    }

    const targets = new Map<string, TargetEntry>();
    const hitMeshes: THREE.Mesh[] = [];

    const addHitProxy = (entry: TargetEntry) => {
      const geo = new THREE.SphereGeometry(entry.hitRadius, 14, 12);
      const mat = new THREE.MeshBasicMaterial({ visible: false });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.userData.objectId = entry.id;
      entry.node.add(mesh);
      hitMeshes.push(mesh);
      targets.set(entry.id, entry);
      disposables.push(geo, mat);
    };

    // 1. Flowing volumetric GLSL nebula sky dome wrapping the entire universe
    const skyGeo = new THREE.SphereGeometry(320, 32, 24);
    const skyMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uIntensity: { value: 1.0 },
      },
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uIntensity;
        varying vec3 vDir;

        float hash(vec3 p) {
          p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3));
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

        float fbm(vec3 p) {
          float v = 0.0;
          float a = 0.52;
          for (int i = 0; i < 5; i++) {
            v += a * noise(p);
            p = p * 2.08 + vec3(0.13, -0.09, 0.07);
            a *= 0.49;
          }
          return v;
        }

        void main() {
          vec3 d = normalize(vDir);
          float flow = uTime * 0.006;
          vec3 q = d * 2.8 + vec3(flow, flow * 0.14, -flow * 0.18);

          // Domain-warped filamentary gas structures (telescope-captured emission nebula feel)
          float w1 = fbm(q);
          float w2 = fbm(q * 1.9 + vec3(w1 * 1.6, -flow * 0.2, w1 * 1.15));
          float fil = 1.0 - abs(fbm(q * 3.4 - vec3(w2 * 1.35, w1 * 0.8, -flow * 0.12)) * 2.0 - 1.0);
          float crispFil = pow(clamp(fil, 0.0, 1.0), 2.4);

          // Subtle wispy slate-teal cosmic smoke sweeping the deep sky
          float band = smoothstep(0.08, 0.86, 1.0 - abs(d.y * 1.18 + d.x * 0.3 + sin(d.x * 2.2) * 0.14));
          vec3 voidCol = vec3(0.004, 0.007, 0.016);
          vec3 slateTeal = vec3(0.018, 0.062, 0.082);
          vec3 deepBlue = vec3(0.02, 0.062, 0.17);
          vec3 electricCyan = vec3(0.036, 0.42, 0.56);
          vec3 turquoise = vec3(0.048, 0.36, 0.40);
          vec3 violet = vec3(0.18, 0.07, 0.34);
          vec3 magenta = vec3(0.35, 0.085, 0.24);
          vec3 warmEdge = vec3(0.44, 0.24, 0.10);

          // Enormous dark molecular cavity nebula framing the right-hand distant horizon (-Z, +X)
          vec3 cavCenter = normalize(vec3(0.22, 0.08, -0.97));
          float cavAng = acos(clamp(dot(d, cavCenter), -1.0, 1.0));
          float cavMask = 1.0 - smoothstep(0.16, 0.86, cavAng);
          float cavDistort = cavAng + (w1 - 0.5) * 0.22 + (w2 - 0.5) * 0.12;
          float cavWall = smoothstep(0.14, 0.30, cavDistort) * (1.0 - smoothstep(0.32, 0.72, cavDistort));
          float cavInnerDark = 1.0 - smoothstep(0.06, 0.26, cavDistort);

          vec3 col = voidCol;
          // Restrained moody slate-teal & deep blue gas ribbons
          col += slateTeal * smoothstep(0.36, 0.86, w1) * (0.24 + 0.5 * band) * 0.62;
          col += deepBlue * smoothstep(0.34, 0.82, w2) * (0.22 + 0.72 * band) * 0.68;

          // Intricate cyan, turquoise, violet & subtle magenta nebula formation around the cavity
          float ridgeAmt = cavWall * (0.45 + 0.85 * crispFil) * cavMask;
          col += electricCyan * ridgeAmt * smoothstep(-0.45, 0.15, -(d.x - 0.22)) * 0.62;
          col += turquoise * ridgeAmt * smoothstep(0.42, 0.85, w2) * 0.45;
          col += violet * ridgeAmt * smoothstep(-0.15, 0.4, d.x - 0.22) * 0.58;
          col += magenta * cavWall * smoothstep(0.56, 0.92, fil) * smoothstep(-0.22, 0.36, (d.x - 0.22) + 0.14) * 0.44;
          // Delicate ionized warm-amber edge hugging the dark inner dust pocket
          float rimLine = exp(-pow((cavDistort - 0.21) / 0.045, 2.0)) * smoothstep(0.38, 0.76, fil);
          col += warmEdge * rimLine * smoothstep(-0.08, 0.26, (d.x - 0.22) + 0.05) * 0.5;

          // Dark absorbing dust rifts + crisp near-black central cavity for photographic depth
          float dustRift = smoothstep(0.46, 0.78, fbm(q * 3.8 + vec3(2.1, -1.4, 0.7))) * band;
          col *= (1.0 - dustRift * 0.58);
          col = mix(col, voidCol, cavInnerDark * 0.88);

          gl_FragColor = vec4(col * uIntensity, 1.0);
        }
      `,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    });
    scene.add(new THREE.Mesh(skyGeo, skyMat));
    disposables.push(skyGeo, skyMat);

    // 2. Three distinct depth-layered starfields using realistic Harvard O/B/A/F/G/K/M spectral classes
    const spectralClasses = [
      { color: new THREE.Color('#9BB8FF'), weight: 0.03, lum: 1.0 },  // O/B blue supergiant (rare, luminous)
      { color: new THREE.Color('#C4D7FF'), weight: 0.08, lum: 0.92 }, // A blue-white
      { color: new THREE.Color('#F6F7FF'), weight: 0.14, lum: 0.85 }, // F crisp white
      { color: new THREE.Color('#FFF4E4'), weight: 0.20, lum: 0.78 }, // G solar yellow-white
      { color: new THREE.Color('#FFD2A1'), weight: 0.25, lum: 0.70 }, // K warm orange
      { color: new THREE.Color('#FFAD72'), weight: 0.30, lum: 0.58 }, // M red-orange dwarf (abundant, dimmer)
    ];
    const pickSpectral = () => {
      let r = Math.random();
      for (const sc of spectralClasses) {
        r -= sc.weight;
        if (r <= 0) return sc;
      }
      return spectralClasses[spectralClasses.length - 1];
    };
    const buildStarLayer = (
      count: number,
      rMin: number,
      rMax: number,
      spikeProb: number,
      sizeScale: number
    ) => {
      const sPos = new Float32Array(count * 3);
      const sCol = new Float32Array(count * 3);
      const sSizes = new Float32Array(count);
      const sSeeds = new Float32Array(count);
      const sSpikes = new Float32Array(count);
      for (let i = 0; i < count; i++) {
        const r = rMin + Math.random() * (rMax - rMin);
        const th = Math.random() * Math.PI * 2;
        const ph = Math.acos(2 * Math.random() - 1);
        sPos[i * 3] = r * Math.sin(ph) * Math.cos(th);
        sPos[i * 3 + 1] = r * Math.cos(ph);
        sPos[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th);
        const spec = pickSpectral();
        sCol[i * 3] = spec.color.r * spec.lum;
        sCol[i * 3 + 1] = spec.color.g * spec.lum;
        sCol[i * 3 + 2] = spec.color.b * spec.lum;

        // Power-law apparent magnitude distribution (many crisp pinpoints, rare bright giants)
        const rr = Math.random();
        if (rr < 1 - spikeProb && rr < 0.80) {
          sSizes[i] = (0.58 + Math.random() * 0.72) * sizeScale;
          sSpikes[i] = 0.0;
        } else if (rr < 1 - spikeProb) {
          sSizes[i] = (1.35 + Math.random() * 1.0) * sizeScale;
          sSpikes[i] = 0.0;
        } else {
          sSizes[i] = (4.2 + Math.random() * 2.8) * sizeScale * (0.8 + spec.lum * 0.25);
          sSpikes[i] = 1.0;
        }
        sSeeds[i] = Math.random() * Math.PI * 2;
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
      g.setAttribute('aColor', new THREE.BufferAttribute(sCol, 3));
      g.setAttribute('aSize', new THREE.BufferAttribute(sSizes, 1));
      g.setAttribute('aSeed', new THREE.BufferAttribute(sSeeds, 1));
      g.setAttribute('aSpike', new THREE.BufferAttribute(sSpikes, 1));
      return g;
    };

    const starMat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uPixelRatio: { value: currentPr }, uAlpha: { value: 1.0 } },
      vertexShader: `
        attribute vec3 aColor;
        attribute float aSize;
        attribute float aSeed;
        attribute float aSpike;
        uniform float uTime;
        uniform float uPixelRatio;
        varying vec3 vColor;
        varying float vAlpha;
        varying float vSpike;
        void main() {
          vColor = aColor;
          vSpike = aSpike;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          float dist = max(4.0, -mv.z);
          float baseMag = aSpike > 0.5 ? 1.0 : (0.58 + 0.42 * fract(aSeed * 3.17));
          vAlpha = baseMag * (0.82 + 0.18 * sin(uTime * 1.1 + aSeed * 6.2831));
          float maxPx = aSpike > 0.5 ? 24.0 : 5.4;
          gl_PointSize = clamp(aSize * uPixelRatio * (68.0 / dist), 0.7, maxPx);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        uniform float uAlpha;
        varying vec3 vColor;
        varying float vAlpha;
        varying float vSpike;
        void main() {
          vec2 p = gl_PointCoord - vec2(0.5);
          float d = length(p);
          if (d > 0.5) discard;

          if (vSpike > 0.5) {
            float core = exp(-d * d * 190.0);
            float halo = exp(-d * 10.5) * 0.45;
            float sx = exp(-abs(p.y) * 58.0) * (1.0 - smoothstep(0.0, 0.48, abs(p.x)));
            float sy = exp(-abs(p.x) * 58.0) * (1.0 - smoothstep(0.0, 0.48, abs(p.y)));
            float spikes = (sx + sy) * 0.65;
            vec3 finalCol = mix(vColor, vec3(1.0), core * 0.85);
            gl_FragColor = vec4(finalCol, clamp(core + halo + spikes, 0.0, 1.0) * vAlpha * uAlpha);
          } else {
            float core = exp(-d * d * 32.0);
            float halo = exp(-d * 6.8) * 0.28;
            gl_FragColor = vec4(vColor, (core + halo) * vAlpha * uAlpha);
          }
        }
      `,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    const nearStarGeo = buildStarLayer(isMobile ? 280 : 720, 62, 118, 0.06, 1.05);
    const midStarGeo = buildStarLayer(isMobile ? 900 : 2500, 120, 208, 0.025, 0.96);
    const farStarGeo = buildStarLayer(isMobile ? 1100 : 3200, 212, 294, 0.012, 0.82);

    const nearStars = new THREE.Points(nearStarGeo, starMat);
    const midStars = new THREE.Points(midStarGeo, starMat);
    const farStars = new THREE.Points(farStarGeo, starMat);
    scene.add(nearStars, midStars, farStars);
    disposables.push(nearStarGeo, midStarGeo, farStarGeo, starMat);

    // 3. Instanced foreground 3D cosmic dust crystal flecks (single draw call)
    const dustCount = isMobile ? 70 : 160;
    const dustGeo = new THREE.OctahedronGeometry(0.11, 0);
    const dustMat = new THREE.MeshBasicMaterial({
      color: '#BAE6FD',
      transparent: true,
      opacity: 0.24,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const dustMesh = new THREE.InstancedMesh(dustGeo, dustMat, dustCount);
    const dustDummy = new THREE.Object3D();
    const dustColTmp = new THREE.Color();
    for (let i = 0; i < dustCount; i++) {
      dustDummy.position.set(
        (Math.random() - 0.5) * 145,
        (Math.random() - 0.5) * 65,
        (Math.random() - 0.5) * 185
      );
      dustDummy.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, 0);
      dustDummy.scale.setScalar(0.5 + Math.random() * 1.45);
      dustDummy.updateMatrix();
      dustMesh.setMatrixAt(i, dustDummy.matrix);
      dustColTmp.setHSL(0.55 + Math.random() * 0.14, 0.65, 0.82);
      dustMesh.setColorAt(i, dustColTmp);
    }
    dustMesh.instanceMatrix.needsUpdate = true;
    if (dustMesh.instanceColor) dustMesh.instanceColor.needsUpdate = true;
    dustMesh.computeBoundingSphere();
    dustMesh.frustumCulled = false;
    scene.add(dustMesh);
    disposables.push(dustGeo, dustMat);

    // 4. ENORMOUS VOLUMETRIC 3D SPIRAL GALAXIES (illustrative deep-space vistas, not named galaxies)
    const primaryGalaxy = createGrandSpiralGalaxy({
      radius: isMobile ? 42 : 58,
      arms: 2,
      starCount: isMobile ? 3200 : 8800,
      dustCount: isMobile ? 55 : 140,
      coreColor: '#FFF3DC',
      innerArmColor: '#C8E6FF',
      outerArmColor: '#0EA5C6',
      nebulaViolet: '#7C3AED',
      nebulaPink: '#C84B9B',
      spinFactor: 3.15,
      tilt: [0.95, -0.22, 0.28],
      seed: 2049,
    });
    primaryGalaxy.group.position.set(22, 12, -138);
    scene.add(primaryGalaxy.group);
    disposables.push(primaryGalaxy);

    const galaxyAnchor = new THREE.Object3D();
    galaxyAnchor.position.copy(primaryGalaxy.group.position);
    scene.add(galaxyAnchor);
    addHitProxy({
      id: 'spiral-galaxy',
      name: 'Spiral Galaxy Environment',
      subtitle: 'Illustrative · Not a named galaxy',
      node: galaxyAnchor,
      focusDist: 68,
      hitRadius: 22,
      labelOffsetY: 16,
      alwaysHint: true,
    });

    // Distant companion spiral galaxies for deep intergalactic scale
    const companionGalaxy = createGrandSpiralGalaxy({
      radius: isMobile ? 18 : 26,
      arms: 2,
      starCount: isMobile ? 1000 : 2800,
      dustCount: isMobile ? 18 : 42,
      coreColor: '#F3F4FF',
      innerArmColor: '#CFE0FF',
      outerArmColor: '#60A5FA',
      nebulaViolet: '#9D6BFF',
      nebulaPink: '#D875B2',
      spinFactor: 2.8,
      tilt: [1.26, 0.34, -0.44],
      seed: 8081,
    });
    companionGalaxy.group.position.set(62, 26, -168);
    scene.add(companionGalaxy.group);
    disposables.push(companionGalaxy);

    const thirdGalaxy = createGrandSpiralGalaxy({
      radius: isMobile ? 16 : 22,
      arms: 2,
      starCount: isMobile ? 800 : 2100,
      dustCount: isMobile ? 14 : 32,
      coreColor: '#FFF1DB',
      innerArmColor: '#D6E4FF',
      outerArmColor: '#5B8DF5',
      nebulaViolet: '#8A5CF6',
      nebulaPink: '#DC7AB4',
      spinFactor: 3.3,
      tilt: [1.38, -0.42, 0.18],
      seed: 4412,
    });
    thirdGalaxy.group.position.set(-76, -24, -158);
    scene.add(thirdGalaxy.group);
    disposables.push(thirdGalaxy);

    // 5. VOLUMETRIC 3D DEEP-SPACE LANDMARKS (Filamentary cyan/turquoise/violet/magenta nebulae, cluster, black hole)
    const orionNebula = createVolumetricNebulaRegion({
      radius: 16,
      palette: ['#06B6D4', '#2563EB', '#7C3AED', '#C026D3'],
      starColors: ['#FFFFFF', '#BAE6FD', '#E9D5FF'],
      cloudCount: isMobile ? 16 : 30,
      starCount: isMobile ? 160 : 380,
      seed: 420,
      coreIntensity: 0.48,
    });
    orionNebula.group.position.set(-48, 12, 34);
    scene.add(orionNebula.group);
    disposables.push(orionNebula);
    addHitProxy({
      id: 'orion-nebula',
      name: 'Orion Nebula',
      subtitle: 'Emission Nebula · M42',
      node: orionNebula.group,
      focusDist: 28,
      hitRadius: 11,
      labelOffsetY: 11,
      alwaysHint: true,
    });

    const carinaNebula = createVolumetricNebulaRegion({
      radius: 17,
      palette: ['#0891B2', '#0E7490', '#6D28D9', '#D97706'],
      starColors: ['#FFFFFF', '#E0F2FE', '#FDE68A'],
      cloudCount: isMobile ? 16 : 30,
      starCount: isMobile ? 160 : 340,
      seed: 3372,
      coreIntensity: 0.44,
    });
    carinaNebula.group.position.set(52, 12, -16);
    scene.add(carinaNebula.group);
    disposables.push(carinaNebula);
    addHitProxy({
      id: 'carina-nebula',
      name: 'Carina Nebula',
      subtitle: 'Cosmic Cliffs · NGC 3372',
      node: carinaNebula.group,
      focusDist: 30,
      hitRadius: 12,
      labelOffsetY: 12,
      alwaysHint: true,
    });

    const pleiadesCluster = createVolumetricNebulaRegion({
      radius: 11,
      palette: ['#60A5FA', '#3B82F6', '#CFE4FF'],
      starColors: ['#FFFFFF', '#BAE6FD', '#DBEAFE'],
      cloudCount: isMobile ? 10 : 18,
      starCount: isMobile ? 95 : 220,
      seed: 450,
      coreIntensity: 0.36,
    });
    pleiadesCluster.group.position.set(34, -8, 60);
    scene.add(pleiadesCluster.group);
    disposables.push(pleiadesCluster);
    addHitProxy({
      id: 'pleiades',
      name: 'Pleiades Cluster',
      subtitle: 'Open Cluster · M45',
      node: pleiadesCluster.group,
      focusDist: 22,
      hitRadius: 9.5,
      labelOffsetY: 8.5,
      alwaysHint: true,
    });

    const blackHole = createBlackHole3D(3.2);
    blackHole.group.position.set(-46, -8, -56);
    scene.add(blackHole.group);
    disposables.push(blackHole);
    addHitProxy({
      id: 'sagittarius-a-star',
      name: 'Sagittarius A*',
      subtitle: 'Supermassive Black Hole',
      node: blackHole.group,
      focusDist: 20,
      hitRadius: 9.5,
      labelOffsetY: 8,
      alwaysHint: true,
    });

    // 6. HIGH-DETAIL 3D SUN at [0, 0, 0] (seamless granulation, sunspots, 3D prominences, delicate corona)
    const texMgr = createLazyPlanetTextureManager(maxAniso);
    disposables.push(texMgr);
    let markSceneDirty = () => {};

    const sunAsset = createRealisticSun(3.25, () => markSceneDirty());
    scene.add(sunAsset.group);
    disposables.push(sunAsset);

    addHitProxy({
      id: 'sun',
      name: 'The Sun',
      subtitle: 'G2V Main-Sequence Star',
      node: sunAsset.group,
      focusDist: 11.5,
      hitRadius: 4.5,
      labelOffsetY: 4.8,
      alwaysHint: true,
    });

    // Instanced 3D rocky asteroid belt between Mars (21.5) and Jupiter (32.0) in 1 draw call
    const beltCount = isMobile ? 240 : 620;
    const beltGeo = new THREE.IcosahedronGeometry(1, 0);
    const bPosAttr = beltGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < bPosAttr.count; i++) {
      const vx = bPosAttr.getX(i);
      const vy = bPosAttr.getY(i);
      const vz = bPosAttr.getZ(i);
      const n = 0.8 + 0.36 * Math.sin(vx * 3.7 + vy * 2.9 + vz * 4.3);
      bPosAttr.setXYZ(i, vx * n, vy * n * 0.82, vz * n);
    }
    beltGeo.computeVertexNormals();
    const beltMat = new THREE.MeshStandardMaterial({
      color: '#B2ADA6',
      roughness: 0.96,
      metalness: 0.04,
      flatShading: true,
    });
    const beltMesh = new THREE.InstancedMesh(beltGeo, beltMat, beltCount);
    const beltDummy = new THREE.Object3D();
    const beltTint = new THREE.Color();
    for (let i = 0; i < beltCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 24.5 + Math.random() * 3.4;
      beltDummy.position.set(Math.cos(a) * r, (Math.random() - 0.5) * 1.35, Math.sin(a) * r);
      beltDummy.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
      const sx = 0.055 + Math.pow(Math.random(), 2.2) * 0.16;
      beltDummy.scale.set(sx * (0.85 + Math.random() * 0.4), sx * (0.7 + Math.random() * 0.4), sx);
      beltDummy.updateMatrix();
      beltMesh.setMatrixAt(i, beltDummy.matrix);
      const lum = 0.52 + Math.random() * 0.36;
      beltTint.setRGB(lum * 1.02, lum * 0.98, lum * 0.93);
      beltMesh.setColorAt(i, beltTint);
    }
    beltMesh.instanceMatrix.needsUpdate = true;
    if (beltMesh.instanceColor) beltMesh.instanceColor.needsUpdate = true;
    beltMesh.computeBoundingSphere();
    beltMesh.frustumCulled = false;
    scene.add(beltMesh);
    disposables.push(beltGeo, beltMat);

    // 7. ALL 8 PLANETS & MAJOR MOONS — PRIORITIZED LAZY + APPROACH-DISTANCE 2K/4K LOADING
    interface PlanetRig {
      spec: OrbitSpec;
      pivot: THREE.Group;
      globe: THREE.Mesh;
      clouds?: THREE.Mesh;
      moonOrbit?: THREE.Group;
      orbitLineMat: THREE.LineBasicMaterial;
      atmoMat?: THREE.ShaderMaterial;
      coronaMat?: THREE.ShaderMaterial;
      ringMat?: THREE.ShaderMaterial;
      ringShadowMat?: THREE.ShaderMaterial;
      nightMat?: THREE.ShaderMaterial;
      venusVeilMat?: THREE.ShaderMaterial;
      hazeMat?: THREE.ShaderMaterial;
      titanHazeMat?: THREE.ShaderMaterial;
      angle: number;
    }

    const rigs: PlanetRig[] = [];
    const idleQueue: Array<() => void> = [];

    for (const spec of PLANET_ORBITS) {
      const orbitSegs = 128;
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= orbitSegs; i++) {
        const a = (i / orbitSegs) * Math.PI * 2;
        const rx = spec.orbitR * (1 + spec.eccentricity);
        const rz = spec.orbitR * (1 - spec.eccentricity);
        pts.push(new THREE.Vector3(Math.cos(a) * rx, Math.sin(a) * spec.inclination * 2.5, Math.sin(a) * rz));
      }
      const oGeo = new THREE.BufferGeometry().setFromPoints(pts);
      const orbitLineMat = new THREE.LineBasicMaterial({ color: '#93C5FD', transparent: true, opacity: 0.11 });
      scene.add(new THREE.Line(oGeo, orbitLineMat));
      disposables.push(oGeo, orbitLineMat);

      const pivot = new THREE.Group();
      scene.add(pivot);

      const tiltGroup = new THREE.Group();
      tiltGroup.rotation.z = -THREE.MathUtils.degToRad(spec.tiltDeg);
      pivot.add(tiltGroup);

      const segW = spec.id === 'earth' ? 72 : 56;
      const segH = spec.id === 'earth' ? 54 : 42;
      const sGeo = new THREE.SphereGeometry(spec.radius, segW, segH);
      disposables.push(sGeo);

      let globe: THREE.Mesh;
      let clouds: THREE.Mesh | undefined;
      let nightMat: THREE.ShaderMaterial | undefined;
      let venusVeilMat: THREE.ShaderMaterial | undefined;
      let hazeMat: THREE.ShaderMaterial | undefined;
      let titanHazeMat: THREE.ShaderMaterial | undefined;

      if (spec.id === 'earth') {
        const eMat = new THREE.MeshStandardMaterial({
          color: '#345E8C',
          normalScale: new THREE.Vector2(0.55, 0.55),
          roughnessMap: texMgr.getEarthRoughness(() => markSceneDirty()),
          roughness: 1.0,
          metalness: 0.04,
        });
        globe = new THREE.Mesh(sGeo, eMat);
        globe.castShadow = !isSoftwareGl;
        globe.receiveShadow = !isSoftwareGl;
        tiltGroup.add(globe);
        disposables.push(eMat);

        const nightGeo = new THREE.SphereGeometry(spec.radius * 1.004, 64, 48);
        nightMat = createRealNightLightsMaterial(null, new THREE.Vector3(-1, 0, 0));
        globe.add(new THREE.Mesh(nightGeo, nightMat));
        disposables.push(nightGeo, nightMat);

        // Crisp 2K cloud layer using earth_clouds_2k.jpg grayscale alpha mask (zero fringe halos)
        const cGeo = new THREE.SphereGeometry(spec.radius * 1.016, 64, 48);
        const cMat = new THREE.MeshStandardMaterial({
          color: '#F4F8FF',
          transparent: true,
          opacity: 0.0,
          depthWrite: false,
          roughness: 1.0,
          metalness: 0.0,
        });
        clouds = new THREE.Mesh(cGeo, cMat);
        tiltGroup.add(clouds);
        disposables.push(cGeo, cMat);

        // Load Earth's core textures immediately so the centerpiece is razor-sharp right away
        const loadEarth = () => {
          texMgr.loadKey('earthDay', true, (t) => {
            eMat.map = t;
            eMat.color.set('#ffffff');
            eMat.needsUpdate = true;
            markSceneDirty();
          });
          texMgr.loadKey('earthNormal', false, (t) => {
            eMat.normalMap = t;
            eMat.needsUpdate = true;
            markSceneDirty();
          });
          texMgr.loadKey('earthLights', true, (t) => {
            if (nightMat) {
              nightMat.uniforms.uNightMap.value = t;
              nightMat.uniforms.uHasMap.value = 1.0;
              markSceneDirty();
            }
          });
          texMgr.loadKey('earthClouds', false, (t) => {
            cMat.alphaMap = t;
            cMat.opacity = 0.84;
            cMat.needsUpdate = true;
            markSceneDirty();
          });
        };
        texMgr.registerPlanetTask('earth', loadEarth);
        texMgr.ensurePlanet('earth');
      } else if (spec.id === 'mercury') {
        const pMat = new THREE.MeshStandardMaterial({
          color: '#9C968E',
          normalScale: new THREE.Vector2(1.15, 1.15),
          roughness: 0.98,
          metalness: 0.0,
        });
        globe = new THREE.Mesh(sGeo, pMat);
        globe.castShadow = !isSoftwareGl;
        globe.receiveShadow = !isSoftwareGl;
        tiltGroup.add(globe);
        disposables.push(pMat);
        const task = () => {
          texMgr.loadKey('mercuryAlbedo', true, (t) => {
            pMat.map = t;
            pMat.color.set('#D2CBC2');
            pMat.needsUpdate = true;
            markSceneDirty();
          });
          pMat.normalMap = texMgr.getDerivedNormalMap('mercuryBump', 3.4, () => markSceneDirty());
          pMat.needsUpdate = true;
        };
        texMgr.registerPlanetTask('mercury', task);
        idleQueue.push(() => texMgr.ensurePlanet('mercury'));
      } else if (spec.id === 'venus') {
        // Authentic opaque 2K yellowish-white sulfuric cloud deck (NO exposed Magellan radar ground!)
        const pMat = new THREE.MeshStandardMaterial({
          color: '#E6D6B4',
          roughness: 0.94,
          metalness: 0.0,
        });
        globe = new THREE.Mesh(sGeo, pMat);
        globe.castShadow = !isSoftwareGl;
        globe.receiveShadow = !isSoftwareGl;
        tiltGroup.add(globe);
        disposables.push(pMat);

        // Super-rotating upper atmospheric chevron haze for multi-layer cloud depth
        const veilGeo = new THREE.SphereGeometry(spec.radius * 1.016, 52, 40);
        venusVeilMat = createVenusUpperHazeMaterial(new THREE.Vector3(-1, 0, 0));
        tiltGroup.add(new THREE.Mesh(veilGeo, venusVeilMat));
        disposables.push(veilGeo, venusVeilMat);

        const task = () => {
          texMgr.loadKey('venusAtmosphere', true, (t) => {
            pMat.map = t;
            pMat.color.set('#F5E9D0');
            pMat.needsUpdate = true;
            markSceneDirty();
          });
        };
        texMgr.registerPlanetTask('venus', task);
        idleQueue.push(() => texMgr.ensurePlanet('venus'));
      } else if (spec.id === 'mars') {
        const pMat = new THREE.MeshStandardMaterial({
          color: '#B57054',
          normalScale: new THREE.Vector2(1.05, 1.05),
          roughness: 0.97,
          metalness: 0.0,
        });
        globe = new THREE.Mesh(sGeo, pMat);
        globe.castShadow = !isSoftwareGl;
        globe.receiveShadow = !isSoftwareGl;
        tiltGroup.add(globe);
        disposables.push(pMat);
        const task = () => {
          texMgr.loadKey('marsAlbedo', true, (t) => {
            pMat.map = t;
            pMat.color.set('#E6DDD4');
            pMat.needsUpdate = true;
            markSceneDirty();
          });
          pMat.normalMap = texMgr.getDerivedNormalMap('marsBump', 3.0, () => markSceneDirty());
          pMat.needsUpdate = true;
        };
        texMgr.registerPlanetTask('mars', task);
        idleQueue.push(() => texMgr.ensurePlanet('mars'));
      } else if (spec.id === 'jupiter') {
        const pMat = new THREE.MeshStandardMaterial({
          color: '#C7AC8C',
          roughness: 0.92,
          metalness: 0.0,
        });
        globe = new THREE.Mesh(sGeo, pMat);
        globe.castShadow = !isSoftwareGl;
        globe.receiveShadow = !isSoftwareGl;
        tiltGroup.add(globe);
        disposables.push(pMat);

        const hGeo = new THREE.SphereGeometry(spec.radius * 1.012, 48, 36);
        hazeMat = createPlanetaryHazeMaterial('#DFC9A8', '#B8A89A', new THREE.Vector3(-1, 0, 0), {
          opacity: 0.16,
          limbDarkening: 0.34,
          polarHood: 0.16,
        });
        tiltGroup.add(new THREE.Mesh(hGeo, hazeMat));
        disposables.push(hGeo, hazeMat);

        const task = () => {
          texMgr.loadKey('jupiterAlbedo', true, (t) => {
            pMat.map = t;
            pMat.color.set('#ffffff');
            pMat.needsUpdate = true;
            markSceneDirty();
          });
        };
        texMgr.registerPlanetTask('jupiter', task);
        idleQueue.push(() => texMgr.ensurePlanet('jupiter'));
      } else if (spec.id === 'saturn') {
        const pMat = new THREE.MeshStandardMaterial({
          color: '#CEBC96',
          roughness: 0.93,
          metalness: 0.0,
        });
        globe = new THREE.Mesh(sGeo, pMat);
        globe.castShadow = !isSoftwareGl;
        globe.receiveShadow = !isSoftwareGl;
        tiltGroup.add(globe);
        disposables.push(pMat);

        const hGeo = new THREE.SphereGeometry(spec.radius * 1.012, 48, 36);
        hazeMat = createPlanetaryHazeMaterial('#E8DAC0', '#A4B0B8', new THREE.Vector3(-1, 0, 0), {
          opacity: 0.15,
          limbDarkening: 0.32,
          polarHood: 0.22,
        });
        tiltGroup.add(new THREE.Mesh(hGeo, hazeMat));
        disposables.push(hGeo, hazeMat);

        const task = () => {
          texMgr.loadKey('saturnAlbedo', true, (t) => {
            pMat.map = t;
            pMat.color.set('#ffffff');
            pMat.needsUpdate = true;
            markSceneDirty();
          });
        };
        texMgr.registerPlanetTask('saturn', task);
        idleQueue.push(() => texMgr.ensurePlanet('saturn'));
      } else if (spec.id === 'uranus') {
        const pMat = new THREE.MeshStandardMaterial({
          color: '#8CD2DC',
          roughness: 0.90,
          metalness: 0.0,
        });
        globe = new THREE.Mesh(sGeo, pMat);
        globe.castShadow = !isSoftwareGl;
        globe.receiveShadow = !isSoftwareGl;
        tiltGroup.add(globe);
        disposables.push(pMat);

        const hGeo = new THREE.SphereGeometry(spec.radius * 1.015, 44, 34);
        hazeMat = createPlanetaryHazeMaterial('#9CE3EB', '#DDF7FA', new THREE.Vector3(-1, 0, 0), {
          opacity: 0.26,
          limbDarkening: 0.28,
          polarHood: 0.42,
        });
        tiltGroup.add(new THREE.Mesh(hGeo, hazeMat));
        disposables.push(hGeo, hazeMat);

        const task = () => {
          texMgr.loadKey('uranusAlbedo', true, (t) => {
            pMat.map = t;
            pMat.color.set('#ffffff');
            pMat.needsUpdate = true;
            markSceneDirty();
          });
        };
        texMgr.registerPlanetTask('uranus', task);
        idleQueue.push(() => texMgr.ensurePlanet('uranus'));
      } else {
        const pMat = new THREE.MeshStandardMaterial({
          color: '#4674C4',
          roughness: 0.89,
          metalness: 0.0,
        });
        globe = new THREE.Mesh(sGeo, pMat);
        globe.castShadow = !isSoftwareGl;
        globe.receiveShadow = !isSoftwareGl;
        tiltGroup.add(globe);
        disposables.push(pMat);

        const hGeo = new THREE.SphereGeometry(spec.radius * 1.015, 48, 36);
        hazeMat = createPlanetaryHazeMaterial('#5C95F0', '#E4F0FF', new THREE.Vector3(-1, 0, 0), {
          opacity: 0.28,
          limbDarkening: 0.30,
          polarHood: 0.14,
          cirrus: 0.45,
        });
        tiltGroup.add(new THREE.Mesh(hGeo, hazeMat));
        disposables.push(hGeo, hazeMat);

        const task = () => {
          texMgr.loadKey('neptuneAlbedo', true, (t) => {
            pMat.map = t;
            pMat.color.set('#ffffff');
            pMat.needsUpdate = true;
            markSceneDirty();
          });
        };
        texMgr.registerPlanetTask('neptune', task);
        idleQueue.push(() => texMgr.ensurePlanet('neptune'));
      }

      let atmoMat: THREE.ShaderMaterial | undefined;
      let coronaMat: THREE.ShaderMaterial | undefined;
      if (spec.atmoIntensity > 0.01) {
        const atmoGeo = new THREE.SphereGeometry(spec.radius * 1.032, 42, 32);
        atmoMat = createAtmosphereMaterial(
          spec.atmoColor,
          spec.atmoIntensity,
          spec.id === 'earth' ? 3.8 : 3.5,
          new THREE.Vector3(-1, 0, 0)
        );
        tiltGroup.add(new THREE.Mesh(atmoGeo, atmoMat));
        disposables.push(atmoGeo, atmoMat);

        const coronaGeo = new THREE.SphereGeometry(spec.radius * 1.15, 32, 24);
        coronaMat = createOuterCoronaMaterial(
          spec.atmoColor,
          spec.atmoIntensity * 0.25,
          new THREE.Vector3(-1, 0, 0)
        );
        tiltGroup.add(new THREE.Mesh(coronaGeo, coronaMat));
        disposables.push(coronaGeo, coronaMat);
      }

      let ringMat: THREE.ShaderMaterial | undefined;
      let ringShadowMat: THREE.ShaderMaterial | undefined;
      if (spec.hasRings && spec.ringInner && spec.ringOuter) {
        const rGeo = new THREE.RingGeometry(spec.ringInner, spec.ringOuter, 160, 2);
        ringMat = createPlanetaryRingMaterial(spec.id, spec.ringInner, spec.ringOuter, spec.radius, new THREE.Vector3(-1, 0, 0));
        const rMesh = new THREE.Mesh(rGeo, ringMat);
        rMesh.rotation.x = Math.PI / 2;
        tiltGroup.add(rMesh);
        disposables.push(rGeo, ringMat);

        if (spec.id === 'saturn') {
          const rsGeo = new THREE.SphereGeometry(spec.radius * 1.004, 48, 36);
          ringShadowMat = createRingShadowOnPlanetMaterial(spec.ringInner, spec.ringOuter, new THREE.Vector3(-1, 0, 0));
          tiltGroup.add(new THREE.Mesh(rsGeo, ringShadowMat));
          disposables.push(rsGeo, ringShadowMat);

          const saturnRingMatRef = ringMat;
          texMgr.loadKey(
            'saturnRing',
            true,
            (t) => {
              saturnRingMatRef.uniforms.uRingTex.value = t;
              saturnRingMatRef.uniforms.uHasRingTex.value = 1.0;
              markSceneDirty();
            },
            { clampX: true }
          );
        }
      }

      let moonOrbit: THREE.Group | undefined;
      if (spec.id === 'earth') {
        moonOrbit = new THREE.Group();
        pivot.add(moonOrbit);
        const mGeo = new THREE.SphereGeometry(0.34, 48, 36);
        const mMat = new THREE.MeshStandardMaterial({
          color: '#B8B4AE',
          normalScale: new THREE.Vector2(1.25, 1.25),
          roughness: 0.98,
          metalness: 0.0,
        });
        const mMesh = new THREE.Mesh(mGeo, mMat);
        mMesh.position.set(3.35, 0.24, 0.9);
        mMesh.castShadow = !isSoftwareGl;
        mMesh.receiveShadow = !isSoftwareGl;
        moonOrbit.add(mMesh);
        disposables.push(mGeo, mMat);

        const loadMoon = () => {
          texMgr.loadKey('moonAlbedo', true, (t) => {
            mMat.map = t;
            mMat.color.set('#DEDBD6');
            mMat.needsUpdate = true;
            markSceneDirty();
          });
          mMat.normalMap = texMgr.getDerivedNormalMap('moonBump', 3.6, () => markSceneDirty());
          mMat.needsUpdate = true;
        };
        texMgr.registerPlanetTask('moon', loadMoon);
        texMgr.ensurePlanet('moon');

        addHitProxy({
          id: 'moon',
          name: 'The Moon',
          subtitle: 'Earth Satellite',
          node: mMesh,
          focusDist: 1.65,
          hitRadius: 0.78,
          labelOffsetY: 0.62,
          sunLitSide: true,
        });
      } else if (spec.id === 'jupiter') {
        // Subtle scientific visualization of Jupiter's four Galilean moons (Io, Europa, Ganymede, Callisto)
        moonOrbit = new THREE.Group();
        pivot.add(moonOrbit);
        const galileans = [
          { r: 0.14, d: 3.45, ang: 0.4, y: 0.06, col: '#D4B65B', rough: 0.96 }, // Io (sulfur volcanic)
          { r: 0.125, d: 4.15, ang: 2.1, y: -0.05, col: '#D8CFC2', rough: 0.72 }, // Europa (icy shell)
          { r: 0.19, d: 4.95, ang: 3.9, y: 0.09, col: '#9B9285', rough: 0.94 }, // Ganymede (grooved rock-ice)
          { r: 0.175, d: 5.75, ang: 5.2, y: -0.08, col: '#6E675D', rough: 0.98 }, // Callisto (ancient cratered)
        ];
        for (const gm of galileans) {
          const gGeo = new THREE.SphereGeometry(gm.r, 22, 16);
          const gMat = new THREE.MeshStandardMaterial({ color: gm.col, roughness: gm.rough, metalness: 0.0 });
          const gMesh = new THREE.Mesh(gGeo, gMat);
          gMesh.position.set(Math.cos(gm.ang) * gm.d, gm.y, Math.sin(gm.ang) * gm.d);
          gMesh.castShadow = !isSoftwareGl;
          gMesh.receiveShadow = !isSoftwareGl;
          moonOrbit.add(gMesh);
          disposables.push(gGeo, gMat);
        }
      } else if (spec.id === 'saturn') {
        // Titan rendered with dense hazy orange-amber nitrogen-methane atmosphere shell
        moonOrbit = new THREE.Group();
        pivot.add(moonOrbit);
        const tGeo = new THREE.SphereGeometry(0.32, 32, 24);
        const tMat = new THREE.MeshStandardMaterial({ color: '#B88946', roughness: 0.95, metalness: 0.0 });
        const tMesh = new THREE.Mesh(tGeo, tMat);
        tMesh.position.set(6.1, 0.22, 0.8);
        tMesh.castShadow = !isSoftwareGl;
        tMesh.receiveShadow = !isSoftwareGl;
        const thGeo = new THREE.SphereGeometry(0.32 * 1.12, 28, 22);
        titanHazeMat = createPlanetaryHazeMaterial('#E0A858', '#C47B2B', new THREE.Vector3(-1, 0, 0), {
          opacity: 0.56,
          limbDarkening: 0.18,
          polarHood: 0.32,
        });
        tMesh.add(new THREE.Mesh(thGeo, titanHazeMat));
        moonOrbit.add(tMesh);
        disposables.push(tGeo, tMat, thGeo, titanHazeMat);
      }

      const focusDist =
        spec.id === 'earth'
          ? 4.6
          : spec.id === 'saturn'
          ? 12.4
          : spec.id === 'jupiter'
          ? 9.4
          : Math.max(4.4, spec.radius * 3.8);

      addHitProxy({
        id: spec.id,
        name: spec.name,
        subtitle: spec.subtitle,
        node: pivot,
        focusDist,
        hitRadius: Math.max(1.55, spec.radius * 1.5),
        labelOffsetY: spec.radius + 0.85,
        alwaysHint: spec.id === 'earth' || spec.id === 'saturn' || spec.id === 'jupiter',
        sunLitSide: true,
      });

      rigs.push({
        spec,
        pivot,
        globe,
        clouds,
        moonOrbit,
        orbitLineMat,
        atmoMat,
        coronaMat,
        ringMat,
        ringShadowMat,
        nightMat,
        venusVeilMat,
        hazeMat,
        titanHazeMat,
        angle: spec.startAngle,
      });
    }

    // Begin lazy idle loading for the rest of the solar system after Earth/Moon paint
    texMgr.startIdlePreload(idleQueue);

    // Shooting stars
    const meteors: ShootingStar[] = [];
    const spawnMeteor = () => {
      const start = new THREE.Vector3((Math.random() - 0.5) * 90, 20 + Math.random() * 25, (Math.random() - 0.5) * 110);
      const vel = new THREE.Vector3(-(26 + Math.random() * 14), -(8 + Math.random() * 8), 8 + Math.random() * 10);
      const geo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0, 0, 0),
        vel.clone().normalize().multiplyScalar(-9.5),
      ]);
      const mat = new THREE.LineBasicMaterial({
        color: '#E0F2FE',
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
      });
      const line = new THREE.Line(geo, mat);
      line.position.copy(start);
      scene.add(line);
      meteors.push({ line, vel, life: 0, maxLife: 1.2 + Math.random() * 0.6 });
    };

    // Sweeping continuous Journey Spline through the universe
    const journeyCamCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-22, 14, 116),  // 0.00 Distant galaxy horizon (cosmos framed cleanly right of hero copy)
      new THREE.Vector3(-10, 16, 72),   // 0.20 Nebula passage past Orion/Pleiades
      new THREE.Vector3(6, 26, 56),     // 0.40 Solar System grand sweep
      new THREE.Vector3(14, 11, 24),    // 0.60 Inner system approaching Earth & Moon
      new THREE.Vector3(-12, 13, 38),   // 0.80 Ringed outer giants vista
      new THREE.Vector3(-28, -2, -26),  // 1.00 Event horizon overlooking black hole & spiral galaxies
    ]);

    const journeyLookCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-22, 4, -40),
      new THREE.Vector3(-12, 6, 8),
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(6, 0, 4),
      new THREE.Vector3(-16, 1, -4),
      new THREE.Vector3(-42, -5, -62),
    ]);

    // Unified Free / Journey / Inspect camera state + history stack
    let cameraMode: 'journey' | 'free' | 'inspect' = 'journey';
    let targetJourneyT = 0;
    let smoothJourneyT = 0;
    let inspectTransition = false;
    let inspectZoomOffset = 0;
    let userOrbiting = false;
    let lastTrackedTargetWorld = new THREE.Vector3();
    let hasTrackedTargetWorld = false;
    let restoreSnap: CameraSnapshot | null = null;
    let internalSelId: string | null = selectedIdRef.current;

    const historyStack: CameraSnapshot[] = [];
    const syncHistoryUi = () => onHistoryChangeRef.current?.(historyStack.length > 0);
    const pushSnapshot = () => {
      const top = historyStack[historyStack.length - 1];
      if (top && top.pos.distanceTo(camera.position) < 0.75 && top.selectedId === internalSelId && top.mode === cameraMode) {
        return;
      }
      historyStack.push({
        pos: camera.position.clone(),
        target: controls.target.clone(),
        selectedId: internalSelId,
        journeyT: smoothJourneyT,
        mode: cameraMode,
      });
      if (historyStack.length > 15) historyStack.shift();
      syncHistoryUi();
    };

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2(-10, -10);
    let hoveredId: string | null = null;
    let isPointerDown = false;
    let downX = 0;
    let downY = 0;
    let pointerParallaxX = 0;
    let pointerParallaxY = 0;
    const keys = new Set<string>();
    const moveVel = new THREE.Vector3();

    let needsRender = true;
    const scheduleReducedRender = () => {
      needsRender = true;
      if (prefersReducedMotion && !frameId && !timerId) {
        frameId = requestAnimationFrame(tick);
      }
    };
    markSceneDirty = scheduleReducedRender;

    const applyDolly = (amount: number) => {
      const forward = new THREE.Vector3();
      camera.getWorldDirection(forward);
      if (cameraMode === 'inspect' && internalSelId && targets.has(internalSelId)) {
        const entry = targets.get(internalSelId)!;
        const minDist = entry.id === 'moon' ? 1.05 : entry.id === 'mercury' ? 1.35 : 2.0;
        if (inspectTransition) {
          inspectZoomOffset = Math.max(minDist - entry.focusDist, Math.min(34, inspectZoomOffset + amount));
        } else {
          const offset = camera.position.clone().sub(controls.target);
          const curDist = offset.length();
          const nextDist = Math.max(minDist, Math.min(48, curDist + amount));
          if (curDist > 0.001) {
            camera.position.copy(controls.target).addScaledVector(offset, nextDist / curDist);
          }
        }
      } else {
        cameraMode = 'free';
        restoreSnap = null;
        const toTarget = controls.target.clone().sub(camera.position);
        const curDist = toTarget.length();
        const step = -amount * Math.max(0.55, curDist * 0.08);
        camera.position.addScaledVector(forward, step);
        if (curDist - step < 3.0) {
          controls.target.addScaledVector(forward, step);
        }
        // Keep within cosmic sky dome
        if (camera.position.length() > 235) {
          camera.position.setLength(235);
        }
      }
      scheduleReducedRender();
    };

    const startFlyTo = (id: string, recordHistory = true) => {
      if (!targets.has(id)) return;
      if (recordHistory) pushSnapshot();
      texMgr.ensurePlanet(id);
      internalSelId = id;
      cameraMode = 'inspect';
      restoreSnap = null;
      inspectTransition = true;
      inspectZoomOffset = 0;
      hasTrackedTargetWorld = false;
      onSelectObjectRef.current(id);
      scheduleReducedRender();
    };

    const startJourney = (t: number, recordHistory = true) => {
      if (recordHistory) pushSnapshot();
      internalSelId = null;
      cameraMode = 'journey';
      restoreSnap = null;
      inspectTransition = false;
      hasTrackedTargetWorld = false;
      targetJourneyT = Math.max(0, Math.min(1, t));
      onSelectObjectRef.current(null);
      scheduleReducedRender();
    };

    const performGoBack = () => {
      const snap = historyStack.pop();
      syncHistoryUi();
      if (!snap) {
        startJourney(0, false);
        return;
      }
      internalSelId = snap.selectedId;
      if (snap.selectedId) texMgr.ensurePlanet(snap.selectedId);
      cameraMode = snap.mode;
      targetJourneyT = snap.journeyT;
      smoothJourneyT = snap.journeyT;
      inspectTransition = false;
      hasTrackedTargetWorld = false;
      restoreSnap = snap;
      onSelectObjectRef.current(snap.selectedId);
      scheduleReducedRender();
    };

    bridgeRef.current = {
      flyToObject: (id: string) => startFlyTo(id, true),
      setJourneyRegion: (t: number) => startJourney(t, true),
      zoomBy: (delta: number) => applyDolly(delta),
      goBack: performGoBack,
      resetView: () => startJourney(0, true),
      syncExternalSelection: (id: string | null) => {
        if (id === internalSelId) return;
        if (id) {
          startFlyTo(id, true);
        } else {
          // Closing dossier keeps camera right where user is orbiting in free mode!
          internalSelId = null;
          inspectTransition = false;
          hasTrackedTargetWorld = false;
          if (cameraMode === 'inspect') cameraMode = 'free';
          scheduleReducedRender();
        }
      },
    };

    const updateNdc = (e: PointerEvent) => {
      const r = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - r.left) / r.width) * 2 - 1;
      pointer.y = -((e.clientY - r.top) / r.height) * 2 + 1;
      pointerParallaxX = pointer.x;
      pointerParallaxY = pointer.y;
    };

    const onPointerDown = (e: PointerEvent) => {
      isPointerDown = true;
      downX = e.clientX;
      downY = e.clientY;
    };

    let lastHoverCast = 0;
    const onPointerMove = (e: PointerEvent) => {
      updateNdc(e);
      if (isPointerDown) return;
      const now = performance.now();
      if (now - lastHoverCast < 40) return;
      lastHoverCast = now;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(hitMeshes, false);
      const next = (hits[0]?.object?.userData?.objectId as string) || null;
      if (next !== hoveredId) {
        hoveredId = next;
        renderer.domElement.style.cursor = next ? 'pointer' : 'grab';
        if (next) {
          texMgr.ensurePlanet(next);
          cosmicAudio.playHoverTick();
        }
        scheduleReducedRender();
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      const moved = Math.hypot(e.clientX - downX, e.clientY - downY);
      isPointerDown = false;
      if (moved > 6) {
        markInteracted();
        return;
      }
      updateNdc(e);
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(hitMeshes, false);
      const hitId = (hits[0]?.object?.userData?.objectId as string) || null;
      if (hitId) {
        markInteracted();
        cosmicAudio.playTransitionImpact(0.75);
        startFlyTo(hitId, true);
      }
    };

    const onWheel = (e: WheelEvent) => {
      const targetEl = e.target as HTMLElement | null;
      if (targetEl?.closest('[data-scroll-container="true"]')) return;
      e.preventDefault();
      markInteracted();
      applyDolly(e.deltaY * 0.015);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.altKey && e.code === 'ArrowLeft') {
        e.preventDefault();
        markInteracted();
        performGoBack();
        return;
      }
      if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
        if (internalSelId && (e.code === 'ArrowLeft' || e.code === 'ArrowRight')) return; // let dossier Prev/Next handle arrows
        keys.add(e.code);
        markInteracted();
        if (cameraMode === 'journey') cameraMode = 'free';
        restoreSnap = null;
        scheduleReducedRender();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => keys.delete(e.code);

    const onControlStart = () => {
      userOrbiting = true;
      restoreSnap = null;
      inspectTransition = false;
      if (cameraMode === 'journey') cameraMode = 'free';
      markInteracted();
    };
    const onControlEnd = () => {
      userOrbiting = false;
      if (cameraMode === 'inspect' && internalSelId && targets.has(internalSelId)) {
        targets.get(internalSelId)!.node.getWorldPosition(lastTrackedTargetWorld);
        hasTrackedTargetWorld = true;
      }
    };
    const onControlChange = () => {
      if (prefersReducedMotion) scheduleReducedRender();
    };

    controls.addEventListener('start', onControlStart);
    controls.addEventListener('end', onControlEnd);
    controls.addEventListener('change', onControlChange);

    renderer.domElement.style.cursor = 'grab';
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    window.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    const onResize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height);
      currentPr = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, width < 768 ? 1.5 : 2);
      renderer.setPixelRatio(currentPr);
      starMat.uniforms.uPixelRatio.value = currentPr;
      if (composer && bloomPass) {
        composer.setSize(width, height);
        bloomPass.resolution.set(Math.floor(width / 2), Math.floor(height / 2));
      }
      scheduleReducedRender();
    };
    window.addEventListener('resize', onResize);

    if (!isSoftwareGl) renderer.compile(scene, camera);

    let frameId = 0;
    let timerId = 0;
    const afterDraw = createAfterDrawScheduler(renderer, (id) => {
      timerId = id;
    });

    const clock = new THREE.Clock();
    let elapsed = 0;
    let nextMeteor = 3.5;
    let lastUiSync = 0;
    let lastRegionLabel = '';
    let lastMode: 'journey' | 'free' | 'inspect' = 'journey';
    let smoothStarAlpha = 1;
    let smoothNebula = 1;

    // Adaptive quality rolling frame timer (GPU devices only)
    let avgFrameMs = 16.6;
    let adaptiveCooldown = 0;

    const worldTmp = new THREE.Vector3();
    const targetDeltaTmp = new THREE.Vector3();
    const sunDirTmp = new THREE.Vector3();
    const desiredCam = new THREE.Vector3();
    const desiredTarget = new THREE.Vector3();
    const projTmp = new THREE.Vector3();
    const curvePos = new THREE.Vector3();
    const curveLook = new THREE.Vector3();
    const sideTmp = new THREE.Vector3();
    const dirTmp = new THREE.Vector3();
    const upOffsetTmp = new THREE.Vector3();
    const fwdTmp = new THREE.Vector3();
    const rightTmp = new THREE.Vector3();
    const moveInputTmp = new THREE.Vector3();

    const tick = () => {
      frameId = 0;
      const rawDt = clock.getDelta();
      const dt = Math.min(rawDt, 0.05);
      elapsed += dt;

      // Adaptive rendering quality on real GPUs
      if (!isSoftwareGl && !prefersReducedMotion && rawDt > 0 && rawDt < 0.25) {
        avgFrameMs = avgFrameMs * 0.94 + rawDt * 1000 * 0.06;
        adaptiveCooldown -= dt;
        if (adaptiveCooldown <= 0) {
          if (avgFrameMs > 35 && currentPr > 1.0) {
            currentPr = Math.max(1.0, +(currentPr - 0.25).toFixed(2));
            renderer.setPixelRatio(currentPr);
            starMat.uniforms.uPixelRatio.value = currentPr;
            composer?.setPixelRatio(currentPr);
            adaptiveCooldown = 2.0;
          } else if (avgFrameMs > 44 && bloomEnabled) {
            bloomEnabled = false;
            adaptiveCooldown = 2.5;
          } else if (avgFrameMs < 19 && currentPr < basePr) {
            currentPr = Math.min(basePr, +(currentPr + 0.25).toFixed(2));
            renderer.setPixelRatio(currentPr);
            starMat.uniforms.uPixelRatio.value = currentPr;
            composer?.setPixelRatio(currentPr);
            adaptiveCooldown = 3.0;
          }
        }
      }

      const phase = introPhaseRef ? introPhaseRef.current : 7;
      smoothStarAlpha = prefersReducedMotion
        ? 1.0
        : THREE.MathUtils.damp(smoothStarAlpha, phase <= 1 ? 0.16 : phase === 2 ? 0.72 : 1.0, 2.2, dt);
      smoothNebula = prefersReducedMotion
        ? 1.0
        : THREE.MathUtils.damp(smoothNebula, phase <= 1 ? 0.16 : phase === 2 ? 0.42 : 1.0, 1.9, dt);

      skyMat.uniforms.uTime.value = prefersReducedMotion ? 0 : elapsed;
      skyMat.uniforms.uIntensity.value = smoothNebula;
      starMat.uniforms.uTime.value = prefersReducedMotion ? 0 : elapsed;
      starMat.uniforms.uAlpha.value = smoothStarAlpha;
      sunAsset.update(elapsed, dt, Boolean(prefersReducedMotion));

      primaryGalaxy.update(elapsed, dt, smoothNebula, Boolean(prefersReducedMotion));
      companionGalaxy.update(elapsed * 0.78 + 8.0, dt * 0.65, smoothNebula * 0.9, Boolean(prefersReducedMotion));
      thirdGalaxy.update(elapsed * 0.7 + 16.0, dt * 0.55, smoothNebula * 0.85, Boolean(prefersReducedMotion));
      orionNebula.update(elapsed, dt, Boolean(prefersReducedMotion));
      carinaNebula.update(elapsed, dt, Boolean(prefersReducedMotion));
      pleiadesCluster.update(elapsed, dt, Boolean(prefersReducedMotion));
      blackHole.update(elapsed, dt, Boolean(prefersReducedMotion));

      if (!prefersReducedMotion) {
        beltMesh.rotation.y += dt * 0.004;
        dustMesh.rotation.y += dt * 0.0022;
        nearStars.rotation.y += dt * 0.0005;

        if (elapsed >= nextMeteor && phase >= 2) {
          spawnMeteor();
          nextMeteor = elapsed + 4.5 + Math.random() * 5.0;
        }
        for (let i = meteors.length - 1; i >= 0; i--) {
          const m = meteors[i];
          m.life += dt;
          m.line.position.addScaledVector(m.vel, deltaSafe(dt));
          (m.line.material as THREE.LineBasicMaterial).opacity = Math.max(0, Math.sin((m.life / m.maxLife) * Math.PI) * 0.88);
          if (m.life >= m.maxLife) {
            scene.remove(m.line);
            m.line.geometry.dispose();
            (m.line.material as THREE.Material).dispose();
            meteors.splice(i, 1);
          }
        }
      }

      const selId = internalSelId;

      // Update planets & point sunlight-facing shaders toward the Sun at [0,0,0]
      for (const rig of rigs) {
        if (!prefersReducedMotion) {
          const speedMult = selId === rig.spec.id || (selId === 'moon' && rig.spec.id === 'earth') ? 0.06 : selId ? 0.2 : 1.0;
          rig.angle += dt * rig.spec.speed * speedMult;
          const rotRate =
            rig.spec.id === 'venus'
              ? -0.024
              : rig.spec.id === 'jupiter' || rig.spec.id === 'saturn'
              ? 0.065
              : 0.04;
          rig.globe.rotation.y += dt * rotRate;
          if (rig.clouds) rig.clouds.rotation.y += dt * 0.058;
          if (rig.moonOrbit) {
            const moonRate = rig.spec.id === 'earth' ? (selId === 'moon' ? 0.018 : 0.072) : 0.042;
            rig.moonOrbit.rotation.y += dt * moonRate;
          }
        }
        const rx = rig.spec.orbitR * (1 + rig.spec.eccentricity);
        const rz = rig.spec.orbitR * (1 - rig.spec.eccentricity);
        rig.pivot.position.set(
          Math.cos(rig.angle) * rx,
          Math.sin(rig.angle) * rig.spec.inclination * 2.5,
          Math.sin(rig.angle) * rz
        );
        sunDirTmp.copy(rig.pivot.position).negate().normalize();
        if (rig.atmoMat) rig.atmoMat.uniforms.uSunDir.value.copy(sunDirTmp);
        if (rig.coronaMat) rig.coronaMat.uniforms.uSunDir.value.copy(sunDirTmp);
        if (rig.ringMat) rig.ringMat.uniforms.uSunDir.value.copy(sunDirTmp);
        if (rig.ringShadowMat) rig.ringShadowMat.uniforms.uSunDir.value.copy(sunDirTmp);
        if (rig.nightMat) rig.nightMat.uniforms.uSunDir.value.copy(sunDirTmp);
        if (rig.venusVeilMat) {
          rig.venusVeilMat.uniforms.uSunDir.value.copy(sunDirTmp);
          rig.venusVeilMat.uniforms.uTime.value = prefersReducedMotion ? 0 : elapsed;
        }
        if (rig.hazeMat) {
          rig.hazeMat.uniforms.uSunDir.value.copy(sunDirTmp);
          rig.hazeMat.uniforms.uTime.value = prefersReducedMotion ? 0 : elapsed;
        }
        if (rig.titanHazeMat) {
          rig.titanHazeMat.uniforms.uSunDir.value.copy(sunDirTmp);
        }

        // Approach-distance LOD promotion: immediately load any planet the user approaches
        if (!texMgr.isPlanetLoaded(rig.spec.id)) {
          const approachDist = camera.position.distanceTo(rig.pivot.position);
          if (approachDist < Math.max(18, rig.spec.radius * 12)) {
            texMgr.ensurePlanet(rig.spec.id);
          }
        }

        const active = hoveredId === rig.spec.id || selId === rig.spec.id;
        rig.orbitLineMat.opacity = THREE.MathUtils.damp(
          rig.orbitLineMat.opacity,
          active ? 0.58 : selId ? 0.05 : 0.12,
          5.0,
          dt
        );
      }

      // Free-flight WASD / Arrow / Q-E translation relative to camera facing direction
      moveInputTmp.set(0, 0, 0);
      if (keys.size > 0 && cameraMode === 'free') {
        camera.getWorldDirection(fwdTmp);
        rightTmp.crossVectors(fwdTmp, camera.up).normalize();
        const speed = 28 * dt;
        if (keys.has('KeyW') || keys.has('ArrowUp')) moveInputTmp.addScaledVector(fwdTmp, speed);
        if (keys.has('KeyS') || keys.has('ArrowDown')) moveInputTmp.addScaledVector(fwdTmp, -speed);
        if (keys.has('KeyD') || keys.has('ArrowRight')) moveInputTmp.addScaledVector(rightTmp, speed);
        if (keys.has('KeyA') || keys.has('ArrowLeft')) moveInputTmp.addScaledVector(rightTmp, -speed);
        if (keys.has('KeyE')) moveInputTmp.y += speed * 0.7;
        if (keys.has('KeyQ')) moveInputTmp.y -= speed * 0.7;
      }
      moveVel.lerp(moveInputTmp, Math.min(1, dt * 8));
      if (moveVel.lengthSq() > 0.00001) {
        camera.position.add(moveVel);
        controls.target.add(moveVel);
        if (camera.position.length() > 235) {
          const clamped = camera.position.clone().setLength(235);
          controls.target.add(clamped.sub(camera.position));
          camera.position.setLength(235);
        }
        needsRender = true;
      }

      // Camera Mode Controller (Restore Snapshot | Inspect | Journey | Free)
      if (restoreSnap) {
        const lambda = prefersReducedMotion ? 16 : 4.2;
        camera.position.x = THREE.MathUtils.damp(camera.position.x, restoreSnap.pos.x, lambda, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, restoreSnap.pos.y, lambda, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, restoreSnap.pos.z, lambda, dt);
        controls.target.x = THREE.MathUtils.damp(controls.target.x, restoreSnap.target.x, lambda, dt);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, restoreSnap.target.y, lambda, dt);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, restoreSnap.target.z, lambda, dt);
        if (camera.position.distanceTo(restoreSnap.pos) < 0.14 && controls.target.distanceTo(restoreSnap.target) < 0.14) {
          restoreSnap = null;
        }
        needsRender = true;
      } else if (cameraMode === 'inspect' && selId && targets.has(selId)) {
        const entry = targets.get(selId)!;
        entry.node.getWorldPosition(worldTmp);

        if (inspectTransition) {
          const minDist = entry.id === 'moon' ? 1.05 : entry.id === 'mercury' ? 1.35 : 2.0;
          const dist = Math.max(minDist, entry.focusDist + inspectZoomOffset);
          if (entry.sunLitSide) {
            sunDirTmp.copy(worldTmp).negate().normalize();
            sideTmp.set(-sunDirTmp.z, 0, sunDirTmp.x).normalize();
            upOffsetTmp.set(0, dist * 0.24, 0);
            desiredCam
              .copy(worldTmp)
              .addScaledVector(sunDirTmp, dist * 0.68)
              .addScaledVector(sideTmp, dist * 0.72)
              .add(upOffsetTmp);
            const shiftRight = width >= 900 ? dist * 0.16 : 0;
            desiredTarget.copy(worldTmp).addScaledVector(sideTmp, -shiftRight);
          } else {
            dirTmp.set(0, 0, 1);
            sideTmp.set(1, 0, 0);
            upOffsetTmp.set(0, dist * 0.18, 0);
            desiredCam.copy(worldTmp).addScaledVector(dirTmp, dist).add(upOffsetTmp);
            const shiftRight = width >= 900 ? dist * 0.15 : 0;
            desiredTarget.copy(worldTmp).addScaledVector(sideTmp, shiftRight);
          }

          const lambda = prefersReducedMotion ? 18 : 3.2;
          camera.position.x = THREE.MathUtils.damp(camera.position.x, desiredCam.x, lambda, dt);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, desiredCam.y, lambda, dt);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, desiredCam.z, lambda, dt);
          controls.target.x = THREE.MathUtils.damp(controls.target.x, desiredTarget.x, lambda * 1.15, dt);
          controls.target.y = THREE.MathUtils.damp(controls.target.y, desiredTarget.y, lambda * 1.15, dt);
          controls.target.z = THREE.MathUtils.damp(controls.target.z, desiredTarget.z, lambda * 1.15, dt);

          if (camera.position.distanceTo(desiredCam) < 0.16 && controls.target.distanceTo(desiredTarget) < 0.16) {
            inspectTransition = false;
            lastTrackedTargetWorld.copy(worldTmp);
            hasTrackedTargetWorld = true;
          }
          needsRender = true;
        } else {
          // Ride seamlessly with the moving planet without fighting the user's chosen orbit angle!
          if (hasTrackedTargetWorld) {
            targetDeltaTmp.copy(worldTmp).sub(lastTrackedTargetWorld);
            camera.position.add(targetDeltaTmp);
            controls.target.add(targetDeltaTmp);
          }
          lastTrackedTargetWorld.copy(worldTmp);
          hasTrackedTargetWorld = true;
        }
      } else if (cameraMode === 'journey') {
        smoothJourneyT = prefersReducedMotion
          ? targetJourneyT
          : THREE.MathUtils.damp(smoothJourneyT, targetJourneyT, 2.8, dt);
        const jt = smoothJourneyT;
        journeyCamCurve.getPoint(jt, curvePos);
        journeyLookCurve.getPoint(jt, curveLook);

        const earthRig = rigs.find((r) => r.spec.id === 'earth');
        if (earthRig) {
          const earthWeight = Math.exp(-Math.pow((jt - 0.64) / 0.1, 2));
          if (earthWeight > 0.01) {
            earthRig.pivot.getWorldPosition(worldTmp);
            sunDirTmp.copy(worldTmp).negate().normalize();
            sideTmp.set(-sunDirTmp.z, 0, sunDirTmp.x).normalize();
            upOffsetTmp.set(0, 1.3, 0);
            desiredCam
              .copy(worldTmp)
              .addScaledVector(sunDirTmp, 4.4)
              .addScaledVector(sideTmp, 4.8)
              .add(upOffsetTmp);
            curvePos.lerp(desiredCam, earthWeight * 0.85);
            curveLook.lerp(worldTmp, earthWeight * 0.9);
          }
        }

        if (!userOrbiting) {
          const px = prefersReducedMotion ? 0 : pointerParallaxX * 1.4;
          const py = prefersReducedMotion ? 0 : pointerParallaxY * 0.9;
          const lambda = prefersReducedMotion ? 16 : 2.6;
          camera.position.x = THREE.MathUtils.damp(camera.position.x, curvePos.x + px, lambda, dt);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, curvePos.y + py, lambda, dt);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, curvePos.z, lambda, dt);
        }
        const lookLambda = prefersReducedMotion ? 16 : 2.8;
        controls.target.x = THREE.MathUtils.damp(controls.target.x, curveLook.x, lookLambda, dt);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, curveLook.y, lookLambda, dt);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, curveLook.z, lookLambda, dt);
      }

      controls.update();

      if (composer && bloomEnabled) composer.render();
      else renderer.render(scene, camera);

      // Throttled UI sync for region label & subtle proximity/hover markers
      const now = performance.now();
      if (now - lastUiSync > 48 || prefersReducedMotion) {
        lastUiSync = now;
        const regLabel =
          cameraMode === 'free'
            ? 'Free Exploration · Universe'
            : resolveRegionLabel(smoothJourneyT);
        if (regLabel !== lastRegionLabel || cameraMode !== lastMode) {
          lastRegionLabel = regLabel;
          lastMode = cameraMode;
          onRegionChangeRef.current({ label: regLabel, progress: smoothJourneyT, mode: cameraMode });
        }

        const nextLabels: LabelMarker[] = [];
        const hideProximity = suppressLabelsRef.current;
        targets.forEach((entry) => {
          if (selId === entry.id) return;
          const isHovered = hoveredId === entry.id;
          entry.node.getWorldPosition(projTmp);
          const dist = camera.position.distanceTo(projTmp);

          const nearThreshold = entry.id === 'spiral-galaxy' ? 260 : entry.id === 'moon' ? 14 : 92;
          const show =
            isHovered ||
            (!hideProximity && !selId && entry.alwaysHint && dist < nearThreshold && dist > entry.focusDist * 1.15);
          if (!show) return;

          projTmp.y += entry.labelOffsetY;
          projTmp.project(camera);
          if (projTmp.z >= 1 || projTmp.z < -1) return;
          const sx = ((projTmp.x + 1) / 2) * width;
          const sy = ((-projTmp.y + 1) / 2) * height;
          if (sx < 40 || sx > width - 40 || sy < 72 || sy > height - 88) return;

          const opacity = isHovered ? 1 : Math.min(0.62, Math.max(0.18, 1 - dist / nearThreshold));
          nextLabels.push({
            id: entry.id,
            name: entry.name,
            subtitle: entry.subtitle,
            x: sx,
            y: sy,
            opacity,
            isHovered,
          });
        });
        setLabels(nextLabels.slice(0, 6));
      }

      if (!prefersReducedMotion) {
        if (isSoftwareGl) afterDraw(tick);
        else frameId = requestAnimationFrame(tick);
      } else {
        const stillAnimating = Boolean(restoreSnap || inspectTransition || moveVel.lengthSq() > 0.0001 || needsRender);
        needsRender = false;
        if (stillAnimating) {
          if (isSoftwareGl) afterDraw(tick);
          else frameId = requestAnimationFrame(tick);
        }
      }
    };

    tick();

    return () => {
      cancelAnimationFrame(frameId);
      clearTimeout(timerId);
      bridgeRef.current = null;
      controls.removeEventListener('start', onControlStart);
      controls.removeEventListener('end', onControlEnd);
      controls.removeEventListener('change', onControlChange);
      controls.dispose();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('resize', onResize);
      meteors.forEach((m) => {
        m.line.geometry.dispose();
        (m.line.material as THREE.Material).dispose();
      });
      disposables.forEach((d) => d.dispose());
      composer?.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [introPhaseRef]);

  if (webglFailed) return <Fallback2DUniverse />;

  return (
    <div className="fixed inset-0 z-0 h-screen w-screen overflow-hidden bg-[#04070E]">
      <div ref={mountRef} className="h-full w-full" />

      {/* Subtle world-projected hover & proximity labels floating in 3D space */}
      <div className="pointer-events-none fixed inset-0 z-10 overflow-hidden">
        <AnimatePresence>
          {labels.map((lbl) => (
            <motion.div
              key={lbl.id}
              initial={{ opacity: 0 }}
              animate={{ opacity: lbl.opacity }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              style={{ left: lbl.x, top: lbl.y }}
              className="absolute -translate-x-1/2 -translate-y-full flex flex-col items-center select-none"
            >
              <span
                className={`whitespace-nowrap px-2.5 py-1 font-sans text-[12px] tracking-[0.02em] transition-colors ${
                  lbl.isHovered
                    ? 'border border-[#38BDF8]/60 bg-[#04070E]/92 font-medium text-white shadow-lg'
                    : 'text-[#DCEBFF] font-medium [text-shadow:0_1px_10px_rgba(4,7,14,0.95)]'
                }`}
              >
                {lbl.name}
              </span>
              {lbl.isHovered && (
                <span className="mt-1 font-sans text-[10.5px] font-normal tracking-[0.02em] text-[#93C5FD] bg-[#04070E]/88 px-2 py-0.5 whitespace-nowrap">
                  {lbl.subtitle}
                </span>
              )}
              <span
                aria-hidden="true"
                className={`mt-1 block h-2.5 w-px ${lbl.isHovered ? 'bg-[#38BDF8]' : 'bg-white/35'}`}
              />
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
});

function deltaSafe(dt: number) {
  return Math.min(dt, 0.05);
}
