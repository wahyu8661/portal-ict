import { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export type Hero3DFocusId = 'overview' | 'materi' | 'it-skills' | 'games' | 'nilai';
export type Hero3DNavTarget = Exclude<Hero3DFocusId, 'overview'>;

interface Hero3DFocusMeta {
  id: Hero3DFocusId;
  label: string;
  title: string;
  subtitle: string;
  ctaLabel?: string;
  camPos: [number, number, number];
  lookAt: [number, number, number];
}

export const HERO_3D_PRESETS: Hero3DFocusMeta[] = [
  {
    id: 'overview',
    label: 'Konstelasi',
    title: 'Konstelasi Lab ICT 1',
    subtitle: 'Seret area 3D atau pilih modul untuk eksplorasi.',
    camPos: [0, 0.35, 11.4],
    lookAt: [0, -0.1, 0],
  },
  {
    id: 'materi',
    label: 'Prosesor CPU',
    title: 'Arsitektur & Materi Kelas',
    subtitle: 'Modul Informatika & KKA jenjang SMP–SMA.',
    ctaLabel: 'Buka Materi Kelas →',
    camPos: [-3.1, 2.25, 3.3],
    lookAt: [-5.5, 1.35, -1.1],
  },
  {
    id: 'it-skills',
    label: 'Globe Jaringan',
    title: 'IT Skills & Jaringan Digital',
    subtitle: 'Konektivitas, desain, dan praktik teknologi terapan.',
    ctaLabel: 'Buka IT Skills →',
    camPos: [3.1, 2.35, 3.4],
    lookAt: [5.5, 1.45, -0.9],
  },
  {
    id: 'games',
    label: 'Kubus Logika',
    title: 'Games & Berpikir Komputasional',
    subtitle: 'Tantangan EduQuest Adventure dan Ketik Cepat.',
    ctaLabel: 'Buka Games →',
    camPos: [-2.75, -0.75, 4.45],
    lookAt: [-5.0, -1.75, 0.25],
  },
  {
    id: 'nilai',
    label: 'Pilar Data',
    title: 'Rekap Nilai & Evaluasi',
    subtitle: 'Pantau capaian belajar siswa berbasis NISN.',
    ctaLabel: 'Cek Nilai Siswa →',
    camPos: [2.85, -0.65, 4.5],
    lookAt: [5.1, -1.65, 0.35],
  },
];

// Reusable math helpers allocated once at module scope (zero GC in animation loop)
const _targetCamPos = new THREE.Vector3(0, 0.35, 11.4);
const _targetLookAt = new THREE.Vector3(0, -0.1, 0);
const _pointerNdc = new THREE.Vector2(0, 0);
const _dummy = new THREE.Object3D();
const _tempColor = new THREE.Color();

function detectSoftwareWebGL(): boolean {
  if (typeof document === 'undefined') return false;
  const probe = document.createElement('canvas');
  const gl = probe.getContext('webgl2') || probe.getContext('webgl');
  if (!gl) return true;
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
  const gpu = String(gl.getParameter(param) ?? '');
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
}

function createChipDieTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#091544';
    ctx.fillRect(0, 0, 512, 512);

    ctx.strokeStyle = 'rgba(0, 161, 233, 0.45)';
    ctx.lineWidth = 2;
    for (let i = 32; i < 512; i += 32) {
      ctx.beginPath();
      ctx.moveTo(i, 16);
      ctx.lineTo(i, 496);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(16, i);
      ctx.lineTo(496, i);
      ctx.stroke();
    }

    ctx.strokeStyle = '#FDD000';
    ctx.lineWidth = 4;
    ctx.strokeRect(48, 48, 416, 416);
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 3;
    ctx.strokeRect(112, 112, 288, 288);

    // Inner logic blocks
    ctx.fillStyle = '#142D8F';
    ctx.fillRect(140, 140, 102, 102);
    ctx.fillRect(270, 140, 102, 102);
    ctx.fillRect(140, 270, 102, 102);
    ctx.fillRect(270, 270, 102, 102);

    ctx.fillStyle = '#FDD000';
    for (let i = 72; i <= 440; i += 28) {
      ctx.fillRect(i - 4, 24, 8, 16);
      ctx.fillRect(i - 4, 472, 8, 16);
      ctx.fillRect(24, i - 4, 16, 8);
      ctx.fillRect(472, i - 4, 16, 8);
    }

    ctx.fillStyle = '#FFE885';
    ctx.font = '700 28px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('ICT-01', 256, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

function createGlobeGridTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#0C2175');
    grad.addColorStop(0.5, '#1232A6');
    grad.addColorStop(1, '#09174F');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 256);

    ctx.strokeStyle = 'rgba(56, 189, 248, 0.5)';
    ctx.lineWidth = 2;
    for (let x = 0; x <= 512; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 256);
      ctx.stroke();
    }
    for (let y = 0; y <= 256; y += 32) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(512, y);
      ctx.stroke();
    }

    ctx.fillStyle = '#FDD000';
    for (let x = 32; x < 512; x += 64) {
      for (let y = 32; y < 256; y += 64) {
        ctx.beginPath();
        ctx.arc(x, y, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

function createFloorGridTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 1024, 1024);
    const cx = 512;
    const cy = 512;

    ctx.strokeStyle = 'rgba(0, 161, 233, 0.16)';
    ctx.lineWidth = 1.5;
    for (let i = 64; i < 1024; i += 64) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 1024);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(1024, i);
      ctx.stroke();
    }

    ctx.strokeStyle = 'rgba(253, 208, 0, 0.28)';
    ctx.lineWidth = 2;
    [140, 250, 360, 465].forEach((r) => {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    });
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

function createContactShadowTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const radial = ctx.createRadialGradient(128, 128, 8, 128, 128, 124);
    radial.addColorStop(0, 'rgba(3, 8, 34, 0.72)');
    radial.addColorStop(0.5, 'rgba(5, 13, 52, 0.35)');
    radial.addColorStop(1, 'rgba(5, 13, 52, 0)');
    ctx.fillStyle = radial;
    ctx.fillRect(0, 0, 256, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

function buildRoundedFrameShape(outerHalf: number, innerHalf: number, radius: number): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(-outerHalf + radius, -outerHalf);
  s.lineTo(outerHalf - radius, -outerHalf);
  s.quadraticCurveTo(outerHalf, -outerHalf, outerHalf, -outerHalf + radius);
  s.lineTo(outerHalf, outerHalf - radius);
  s.quadraticCurveTo(outerHalf, outerHalf, outerHalf - radius, outerHalf);
  s.lineTo(-outerHalf + radius, outerHalf);
  s.quadraticCurveTo(-outerHalf, outerHalf, -outerHalf, outerHalf - radius);
  s.lineTo(-outerHalf, -outerHalf + radius);
  s.quadraticCurveTo(-outerHalf, -outerHalf, -outerHalf + radius, -outerHalf);

  const hole = new THREE.Path();
  hole.moveTo(-innerHalf, -innerHalf);
  hole.lineTo(-innerHalf, innerHalf);
  hole.lineTo(innerHalf, innerHalf);
  hole.lineTo(innerHalf, -innerHalf);
  hole.lineTo(-innerHalf, -innerHalf);
  s.holes.push(hole);
  return s;
}

function createCpuCluster(
  dieTexture: THREE.CanvasTexture,
  goldMat: THREE.MeshStandardMaterial,
  slateMat: THREE.MeshStandardMaterial,
  skyAccentMat: THREE.MeshStandardMaterial
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'cluster-materi';

  const substrate = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.22, 2.1), slateMat);
  substrate.castShadow = true;
  substrate.receiveShadow = true;
  group.add(substrate);

  const frameGeo = new THREE.ExtrudeGeometry(buildRoundedFrameShape(0.86, 0.56, 0.14), {
    depth: 0.12,
    bevelEnabled: true,
    bevelThickness: 0.035,
    bevelSize: 0.035,
    bevelSegments: 2,
  });
  frameGeo.rotateX(-Math.PI / 2);
  const goldFrame = new THREE.Mesh(frameGeo, goldMat);
  goldFrame.position.y = 0.11;
  goldFrame.castShadow = true;
  group.add(goldFrame);

  const dieMat = new THREE.MeshStandardMaterial({
    map: dieTexture,
    roughness: 0.28,
    metalness: 0.48,
    emissive: new THREE.Color('#0E3B8A'),
    emissiveIntensity: 0.35,
  });
  const die = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.1, 1.06), dieMat);
  die.position.y = 0.17;
  die.castShadow = true;
  group.add(die);

  const pinGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.34, 16);
  const corners: [number, number][] = [
    [-0.82, -0.82],
    [0.82, -0.82],
    [-0.82, 0.82],
    [0.82, 0.82],
  ];
  corners.forEach(([cx, cz]) => {
    const pin = new THREE.Mesh(pinGeo, goldMat);
    pin.position.set(cx, 0.06, cz);
    pin.castShadow = true;
    group.add(pin);
  });

  const busCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.72, 0.2, -0.45),
    new THREE.Vector3(-0.2, 0.42, -0.15),
    new THREE.Vector3(0.35, 0.42, 0.2),
    new THREE.Vector3(0.72, 0.2, 0.48),
  ]);
  const busPipe = new THREE.Mesh(new THREE.TubeGeometry(busCurve, 28, 0.04, 10, false), skyAccentMat);
  group.add(busPipe);

  const halo = new THREE.Mesh(new THREE.TorusGeometry(1.24, 0.028, 12, 48), skyAccentMat);
  halo.rotation.x = Math.PI / 2;
  halo.position.y = -0.02;
  group.add(halo);

  return group;
}

function createNetworkGlobeCluster(
  globeTex: THREE.CanvasTexture,
  isSoftwareGl: boolean,
  goldMat: THREE.MeshStandardMaterial,
  slateMat: THREE.MeshStandardMaterial,
  skyAccentMat: THREE.MeshStandardMaterial
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'cluster-it-skills';

  const coreMat = new THREE.MeshStandardMaterial({
    map: globeTex,
    roughness: 0.44,
    metalness: 0.32,
  });
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.82, 28, 28), coreMat);
  core.castShadow = true;
  group.add(core);

  const shellMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#7DD3FC'),
    roughness: 0.08,
    metalness: 0.05,
    transmission: isSoftwareGl ? 0 : 0.72,
    transparent: true,
    opacity: isSoftwareGl ? 0.28 : 0.88,
    ior: 1.45,
    thickness: 0.4,
    depthWrite: false,
  });
  const glassShell = new THREE.Mesh(new THREE.SphereGeometry(0.92, 28, 28), shellMat);
  glassShell.renderOrder = 2;
  group.add(glassShell);

  const ringA = new THREE.Mesh(new THREE.TorusGeometry(1.24, 0.038, 14, 56), goldMat);
  ringA.rotation.set(Math.PI / 2.6, 0.35, 0);
  group.add(ringA);

  const ringB = new THREE.Mesh(new THREE.TorusGeometry(1.42, 0.024, 12, 56), skyAccentMat);
  ringB.rotation.set(-Math.PI / 3.2, -0.5, 0.3);
  group.add(ringB);

  const baseProfile = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.75, 0),
    new THREE.Vector2(0.62, 0.14),
    new THREE.Vector2(0.32, 0.24),
    new THREE.Vector2(0.24, 0.36),
    new THREE.Vector2(0, 0.36),
  ];
  const pedestal = new THREE.Mesh(new THREE.LatheGeometry(baseProfile, 24), slateMat);
  pedestal.position.y = -1.28;
  pedestal.castShadow = true;
  group.add(pedestal);

  // Relay satellites along ringA
  const satBodyGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.22, 12);
  const satWingGeo = new THREE.BoxGeometry(0.36, 0.02, 0.14);
  for (let i = 0; i < 3; i += 1) {
    const angle = (i * Math.PI * 2) / 3;
    const sat = new THREE.Group();
    const body = new THREE.Mesh(satBodyGeo, goldMat);
    const wings = new THREE.Mesh(satWingGeo, skyAccentMat);
    sat.add(body, wings);
    sat.position.set(Math.cos(angle) * 1.24, Math.sin(angle) * 0.45, Math.sin(angle) * 1.24);
    sat.lookAt(0, 0, 0);
    group.add(sat);
  }

  return group;
}

function createLogicCubeCluster(
  goldMat: THREE.MeshStandardMaterial,
  slateMat: THREE.MeshStandardMaterial,
  skyAccentMat: THREE.MeshStandardMaterial,
  emeraldMat: THREE.MeshStandardMaterial
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'cluster-games';

  const crystal = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.46, 0),
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#FDD000'),
      roughness: 0.14,
      metalness: 0.85,
      clearcoat: 1,
      emissive: new THREE.Color('#8A6600'),
      emissiveIntensity: 0.28,
    })
  );
  crystal.castShadow = true;
  group.add(crystal);

  const frameGeo = new THREE.ExtrudeGeometry(buildRoundedFrameShape(0.76, 0.56, 0.12), {
    depth: 0.14,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.03,
    bevelSegments: 2,
  });
  frameGeo.center();

  const frameFront = new THREE.Mesh(frameGeo, emeraldMat);
  frameFront.rotation.y = Math.PI / 4;
  frameFront.castShadow = true;
  group.add(frameFront);

  const gimbalOuter = new THREE.Mesh(new THREE.TorusGeometry(1.16, 0.04, 14, 52), goldMat);
  gimbalOuter.rotation.x = Math.PI / 3;
  group.add(gimbalOuter);

  const gimbalInner = new THREE.Mesh(new THREE.TorusGeometry(0.96, 0.03, 12, 48), skyAccentMat);
  gimbalInner.rotation.y = Math.PI / 3;
  group.add(gimbalInner);

  const nodeGeo = new THREE.BoxGeometry(0.26, 0.26, 0.26);
  const offsets: [number, number, number][] = [
    [-0.64, 0.64, 0.2],
    [0.64, 0.64, -0.2],
    [-0.64, -0.64, -0.2],
    [0.64, -0.64, 0.2],
  ];
  offsets.forEach(([x, y, z]) => {
    const node = new THREE.Mesh(nodeGeo, slateMat);
    node.position.set(x, y, z);
    node.castShadow = true;
    group.add(node);
  });

  return group;
}

function createDataPylonCluster(
  goldMat: THREE.MeshStandardMaterial,
  slateMat: THREE.MeshStandardMaterial,
  skyAccentMat: THREE.MeshStandardMaterial,
  emeraldMat: THREE.MeshStandardMaterial
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'cluster-nilai';

  const plinthProfile = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.95, 0),
    new THREE.Vector2(0.88, 0.16),
    new THREE.Vector2(0.76, 0.28),
    new THREE.Vector2(0, 0.28),
  ];
  const plinth = new THREE.Mesh(new THREE.LatheGeometry(plinthProfile, 8), slateMat);
  plinth.position.y = -0.82;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  group.add(plinth);

  const bar1 = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.78, 0.28), skyAccentMat);
  bar1.position.set(-0.36, -0.15, 0.1);
  bar1.castShadow = true;

  const bar2 = new THREE.Mesh(new THREE.BoxGeometry(0.3, 1.32, 0.3), goldMat);
  bar2.position.set(0, 0.12, -0.05);
  bar2.castShadow = true;

  const bar3 = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.02, 0.28), emeraldMat);
  bar3.position.set(0.36, -0.03, 0.1);
  bar3.castShadow = true;
  group.add(bar1, bar2, bar3);

  const crown = new THREE.Mesh(new THREE.TorusGeometry(0.88, 0.032, 12, 48), goldMat);
  crown.rotation.x = Math.PI / 2;
  crown.position.y = -0.5;
  group.add(crown);

  const beacon = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), goldMat);
  beacon.position.set(0, 1.08, -0.05);
  group.add(beacon);

  const conduitCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.7, -0.55, 0.35),
    new THREE.Vector3(-0.4, 0.35, 0.55),
    new THREE.Vector3(0.4, 0.65, 0.45),
    new THREE.Vector3(0.72, -0.5, 0.25),
  ]);
  const conduit = new THREE.Mesh(
    new THREE.TubeGeometry(conduitCurve, 28, 0.028, 10, false),
    skyAccentMat
  );
  group.add(conduit);

  return group;
}

interface Hero3DSceneProps {
  onNavigate?: (page: Hero3DNavTarget) => void;
  zenMode: boolean;
  onToggleZenMode: () => void;
}

export function Hero3DScene({ onNavigate, zenMode, onToggleZenMode }: Hero3DSceneProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [webglReady, setWebglReady] = useState(true);
  const [contextLost, setContextLost] = useState(false);
  const [activePreset, setActivePreset] = useState<Hero3DFocusId>('overview');
  const [hoveredCluster, setHoveredCluster] = useState<Hero3DNavTarget | null>(null);
  const [dockCollapsed, setDockCollapsed] = useState(false);

  const activePresetRef = useRef<Hero3DFocusId>('overview');
  const zenModeRef = useRef<boolean>(zenMode);
  const isTransitioningRef = useRef<boolean>(false);
  const onNavigateRef = useRef(onNavigate);
  onNavigateRef.current = onNavigate;

  useEffect(() => {
    zenModeRef.current = zenMode;
  }, [zenMode]);

  const selectPreset = useCallback((id: Hero3DFocusId) => {
    setActivePreset(id);
    activePresetRef.current = id;
    const preset = HERO_3D_PRESETS.find((p) => p.id === id) || HERO_3D_PRESETS[0];
    _targetCamPos.set(...preset.camPos);
    _targetLookAt.set(...preset.lookAt);
    isTransitioningRef.current = true;
  }, []);

  useEffect(() => {
    if (zenMode && activePresetRef.current === 'overview') {
      _targetCamPos.set(0, 0.7, 10.6);
      _targetLookAt.set(0, -0.1, 0);
      isTransitioningRef.current = true;
    } else if (!zenMode && activePresetRef.current !== 'overview') {
      selectPreset('overview');
    }
  }, [zenMode, selectPreset]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const isSoftwareGl = detectSoftwareWebGL();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglReady(false);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.className = 'hero-3d-canvas';

    const initWidth = Math.max(container.clientWidth, 320);
    const initHeight = Math.max(container.clientHeight, 320);
    renderer.setSize(initWidth, initHeight);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0B1A63');
    scene.fog = new THREE.FogExp2('#0B1A63', 0.026);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(42, initWidth / initHeight, 0.1, 80);
    camera.position.set(0, 0.35, 11.4);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.enablePan = false;
    controls.enableZoom = true;
    controls.minDistance = 2.8;
    controls.maxDistance = 16;
    controls.minPolarAngle = Math.PI * 0.22;
    controls.maxPolarAngle = Math.PI * 0.68;
    controls.target.set(0, -0.1, 0);

    const cancelTransition = () => {
      isTransitioningRef.current = false;
    };
    controls.addEventListener('start', cancelTransition);

    // Three-point warm/cool studio lighting
    const keyLight = new THREE.DirectionalLight('#FFE6B0', 2.25);
    keyLight.position.set(7, 11, 8);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 30;
    keyLight.shadow.camera.left = -10;
    keyLight.shadow.camera.right = 10;
    keyLight.shadow.camera.top = 10;
    keyLight.shadow.camera.bottom = -10;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const hemiLight = new THREE.HemisphereLight('#60C8FF', '#09113B', 0.95);
    scene.add(hemiLight);

    const rimLight = new THREE.DirectionalLight('#38BDF8', 1.2);
    rimLight.position.set(-8, 4, -7);
    scene.add(rimLight);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const chipDieTex = createChipDieTexture(maxAniso);
    const globeTex = createGlobeGridTexture(maxAniso);
    const floorTex = createFloorGridTexture(maxAniso);
    const contactShadowTex = createContactShadowTexture(maxAniso);

    // Calibrated PBR Material Library (varied metalness & >= 0.25 roughness contrast)
    const brushedGoldMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#FDD000'),
      roughness: 0.18,
      metalness: 0.94,
      anisotropy: 0.8,
      clearcoat: 0.4,
    });
    const ceramicSlateMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#162B7A'),
      roughness: 0.68,
      metalness: 0.14,
    });
    const skyAccentMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#00A1E9'),
      roughness: 0.34,
      metalness: 0.55,
      emissive: new THREE.Color('#0068A8'),
      emissiveIntensity: 0.28,
    });
    const emeraldMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#10B981'),
      roughness: 0.38,
      metalness: 0.45,
      emissive: new THREE.Color('#044E36'),
      emissiveIntensity: 0.22,
    });

    // Horizon orbital floor + soft contact shadows beneath each cluster
    const floorPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(36, 36),
      new THREE.MeshStandardMaterial({
        map: floorTex,
        transparent: true,
        opacity: 0.85,
        roughness: 0.85,
        metalness: 0.1,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    );
    floorPlane.rotation.x = -Math.PI / 2;
    floorPlane.position.y = -4.05;
    floorPlane.receiveShadow = !isSoftwareGl;
    scene.add(floorPlane);

    const shadowGeo = new THREE.PlaneGeometry(3.1, 3.1);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.65,
    });
    const clusterOrigins: Array<{ id: Hero3DNavTarget; pos: [number, number, number] }> = [
      { id: 'materi', pos: [-5.5, 1.35, -1.1] },
      { id: 'it-skills', pos: [5.5, 1.45, -0.9] },
      { id: 'games', pos: [-5.0, -1.75, 0.25] },
      { id: 'nilai', pos: [5.1, -1.65, 0.35] },
    ];

    clusterOrigins.forEach((c) => {
      const shadowDisc = new THREE.Mesh(shadowGeo, shadowMat);
      shadowDisc.rotation.x = -Math.PI / 2;
      shadowDisc.position.set(c.pos[0], -4.02, c.pos[2]);
      scene.add(shadowDisc);
    });

    // Sweeping golden orbit arc spanning the hero constellation
    const orbitCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-8.5, -3.0, -3.2),
      new THREE.Vector3(-3.2, -1.5, -2.5),
      new THREE.Vector3(2.8, 0.7, -2.2),
      new THREE.Vector3(7.6, 2.9, -1.6),
    ]);
    const orbitArc = new THREE.Mesh(
      new THREE.TubeGeometry(orbitCurve, 72, 0.032, 10, false),
      brushedGoldMat
    );
    scene.add(orbitArc);

    // 4 Composite Hero Subject Groups
    const cpuCluster = createCpuCluster(chipDieTex, brushedGoldMat, ceramicSlateMat, skyAccentMat);
    cpuCluster.position.set(...clusterOrigins[0].pos);
    cpuCluster.rotation.set(0.32, 0.48, -0.14);

    const globeCluster = createNetworkGlobeCluster(
      globeTex,
      isSoftwareGl,
      brushedGoldMat,
      ceramicSlateMat,
      skyAccentMat
    );
    globeCluster.position.set(...clusterOrigins[1].pos);
    globeCluster.rotation.set(0.18, -0.45, 0.12);

    const logicCluster = createLogicCubeCluster(
      brushedGoldMat,
      ceramicSlateMat,
      skyAccentMat,
      emeraldMat
    );
    logicCluster.position.set(...clusterOrigins[2].pos);
    logicCluster.rotation.set(-0.22, 0.55, 0.16);

    const pylonCluster = createDataPylonCluster(
      brushedGoldMat,
      ceramicSlateMat,
      skyAccentMat,
      emeraldMat
    );
    pylonCluster.position.set(...clusterOrigins[3].pos);
    pylonCluster.rotation.set(0.14, -0.52, -0.08);

    const interactiveGroups: Array<{
      id: Hero3DNavTarget;
      group: THREE.Group;
      baseY: number;
      phase: number;
    }> = [
      { id: 'materi', group: cpuCluster, baseY: clusterOrigins[0].pos[1], phase: 0 },
      { id: 'it-skills', group: globeCluster, baseY: clusterOrigins[1].pos[1], phase: 1.4 },
      { id: 'games', group: logicCluster, baseY: clusterOrigins[2].pos[1], phase: 2.8 },
      { id: 'nilai', group: pylonCluster, baseY: clusterOrigins[3].pos[1], phase: 4.1 },
    ];

    const raycastHitTargets: THREE.Mesh[] = [];
    const hitProxyGeo = new THREE.SphereGeometry(1.55, 12, 12);
    const hitProxyMat = new THREE.MeshBasicMaterial({ visible: false });

    interactiveGroups.forEach(({ id, group }) => {
      const proxy = new THREE.Mesh(hitProxyGeo, hitProxyMat);
      proxy.layers.set(1);
      proxy.userData.clusterId = id;
      group.add(proxy);
      raycastHitTargets.push(proxy);
      scene.add(group);
    });

    // Instanced star/data particles (>20 items grouped via InstancedMesh)
    const particleCount = 140;
    const particleGeo = new THREE.OctahedronGeometry(0.065, 0);
    const particleMat = new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      roughness: 0.25,
      metalness: 0.6,
      emissive: new THREE.Color('#2854C5'),
      emissiveIntensity: 0.35,
    });
    const starField = new THREE.InstancedMesh(particleGeo, particleMat, particleCount);
    const starPalette = ['#FDD000', '#38BDF8', '#FFFFFF', '#93C5FD'];
    for (let i = 0; i < particleCount; i += 1) {
      const radius = 5.5 + (i % 9) * 1.35;
      const theta = i * 2.39996;
      const ySpread = ((i % 13) - 6) * 0.92;
      _dummy.position.set(
        Math.cos(theta) * radius * 1.15,
        ySpread,
        Math.sin(theta) * radius * 0.75 - 3.6
      );
      _dummy.rotation.set(i * 0.4, i * 0.7, 0);
      const scale = 0.75 + (i % 5) * 0.16;
      _dummy.scale.setScalar(scale);
      _dummy.updateMatrix();
      starField.setMatrixAt(i, _dummy.matrix);
      _tempColor.set(starPalette[i % starPalette.length]);
      starField.setColorAt(i, _tempColor);
    }
    starField.instanceMatrix.needsUpdate = true;
    if (starField.instanceColor) starField.instanceColor.needsUpdate = true;
    starField.computeBoundingSphere();
    starField.frustumCulled = false;
    scene.add(starField);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Raycaster restricted to proxy layer 1
    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(1);
    let lastRaycastAt = 0;
    let pointerDownPos = { x: 0, y: 0 };

    const updatePointer = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      _pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      _pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    };

    const handlePointerMove = (e: PointerEvent) => {
      updatePointer(e.clientX, e.clientY);
      const now = performance.now();
      if (now - lastRaycastAt < 55) return;
      lastRaycastAt = now;

      raycaster.setFromCamera(_pointerNdc, camera);
      const hits = raycaster.intersectObjects(raycastHitTargets, false);
      const hitId = (hits[0]?.object.userData.clusterId as Hero3DNavTarget | undefined) ?? null;
      setHoveredCluster(hitId);
      renderer.domElement.style.cursor = hitId ? 'pointer' : zenModeRef.current ? 'grab' : 'default';
    };

    const handlePointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const handlePointerUp = (e: PointerEvent) => {
      const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (dist > 6) return;
      updatePointer(e.clientX, e.clientY);
      raycaster.setFromCamera(_pointerNdc, camera);
      const hits = raycaster.intersectObjects(raycastHitTargets, false);
      const hitId = hits[0]?.object.userData.clusterId as Hero3DNavTarget | undefined;
      if (hitId) {
        if (zenModeRef.current) {
          selectPreset(hitId);
        } else {
          onNavigateRef.current?.(hitId);
        }
      }
    };

    renderer.domElement.addEventListener('pointermove', handlePointerMove);
    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const handleContextRestored = () => {
      setContextLost(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    const handleResize = () => {
      const w = Math.max(container.clientWidth, 320);
      const h = Math.max(container.clientHeight, 320);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);

    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const tick = () => {
      if (disposed) return;
      const delta = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.getElapsedTime();

      if (!prefersReducedMotion) {
        interactiveGroups.forEach(({ id, group, baseY, phase }) => {
          group.position.y = baseY + Math.sin(elapsed * 1.15 + phase) * 0.14;
          group.rotation.y += delta * (id === 'it-skills' ? 0.24 : 0.18);
          const isFocused = activePresetRef.current === id;
          const targetScale = isFocused ? 1.12 : 1;
          const nextScale = THREE.MathUtils.damp(group.scale.x, targetScale, 6, delta);
          group.scale.setScalar(nextScale);
        });
        starField.rotation.y = elapsed * 0.028;
      }

      if (isTransitioningRef.current) {
        camera.position.x = THREE.MathUtils.damp(camera.position.x, _targetCamPos.x, 5.2, delta);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _targetCamPos.y, 5.2, delta);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _targetCamPos.z, 5.2, delta);

        controls.target.x = THREE.MathUtils.damp(controls.target.x, _targetLookAt.x, 5.5, delta);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, _targetLookAt.y, 5.5, delta);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, _targetLookAt.z, 5.5, delta);

        if (
          camera.position.distanceTo(_targetCamPos) < 0.03 &&
          controls.target.distanceTo(_targetLookAt) < 0.03
        ) {
          isTransitioningRef.current = false;
        }
      } else if (!zenModeRef.current && activePresetRef.current === 'overview' && !prefersReducedMotion) {
        // Subtle pointer parallax in overview mode
        const parallaxX = _pointerNdc.x * 0.42;
        const parallaxY = 0.35 + _pointerNdc.y * 0.22;
        camera.position.x = THREE.MathUtils.damp(camera.position.x, parallaxX, 3.2, delta);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, parallaxY, 3.2, delta);
      }

      controls.update();
      renderer.render(scene, camera);

      if (prefersReducedMotion && !isTransitioningRef.current) {
        // Render one settled frame and wait on user interaction or preset change
        frameId = window.setTimeout(tick, 220);
      } else if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = window.requestAnimationFrame(tick);
      }
    };

    tick();

    return () => {
      disposed = true;
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', cancelTransition);
      controls.dispose();
      renderer.domElement.removeEventListener('pointermove', handlePointerMove);
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);

      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.InstancedMesh) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material.dispose();
          }
        }
      });
      chipDieTex.dispose();
      globeTex.dispose();
      floorTex.dispose();
      contactShadowTex.dispose();
      envTarget.dispose();
      renderer.dispose();
    };
  }, [selectPreset]);

  const currentMeta =
    HERO_3D_PRESETS.find((p) => p.id === activePreset) || HERO_3D_PRESETS[0];
  const hoveredMeta = hoveredCluster
    ? HERO_3D_PRESETS.find((p) => p.id === hoveredCluster)
    : null;

  return (
    <>
      <div
        ref={containerRef}
        className={`hero-3d-mount${zenMode ? ' interactive' : ''}`}
        aria-hidden={!zenMode}
      />

      {!webglReady || contextLost ? null : (
        <>
          {hoveredMeta && !zenMode ? (
            <div className="hero-3d-hover-note" role="status">
              <strong>{hoveredMeta.title}</strong>
              <span>{hoveredMeta.subtitle}</span>
            </div>
          ) : null}

          {zenMode ? (
            <div className="hero-3d-zen-caption">
              <strong>{currentMeta.title}</strong>
              <p>{currentMeta.subtitle}</p>
              {currentMeta.ctaLabel && activePreset !== 'overview' ? (
                <button
                  type="button"
                  className="hero-3d-zen-cta"
                  onClick={() => onNavigate?.(activePreset as Hero3DNavTarget)}
                >
                  {currentMeta.ctaLabel}
                </button>
              ) : null}
            </div>
          ) : null}

          <div className={`hero-3d-dock-wrap${dockCollapsed ? ' collapsed' : ''}`}>
            <button
              type="button"
              className="hero-3d-dock-toggle"
              onClick={() => setDockCollapsed((v) => !v)}
              aria-expanded={!dockCollapsed}
            >
              {dockCollapsed ? '▴ Kontrol 3D' : '▾ Sembunyikan Kontrol'}
            </button>

            <div className="hero-3d-dock" role="toolbar" aria-label="Kontrol Tampilan 3D Hero">
              <div className="hero-3d-presets">
                {HERO_3D_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    className={`hero-3d-preset-btn${activePreset === preset.id ? ' active' : ''}`}
                    onClick={() => {
                      selectPreset(preset.id);
                      if (!zenMode && preset.id !== 'overview') {
                        onToggleZenMode();
                      }
                    }}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                className={`hero-3d-mode-btn${zenMode ? ' active' : ''}`}
                onClick={onToggleZenMode}
              >
                {zenMode ? 'Tampilkan Menu' : 'Jelajah 3D'}
              </button>
            </div>
          </div>
        </>
      )}
    </>
  );
}
