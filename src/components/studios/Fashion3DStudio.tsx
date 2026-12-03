import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  Pause,
  Play,
  Sun,
} from 'lucide-react';
import {
  Garment3DSettings,
  GarmentVectorPath,
  MannequinType,
  PatternPiece,
  PatternPlacementZone,
  ReachCadProject,
} from '../../types/cad';
import { renderSeamlessTextileCanvas } from '../../engine/textileRenderer';
import { triggerDownload } from '../../engine/exporters';
import { computeGradedPoints } from '../../engine/geometry';

interface Fashion3DStudioProps {
  project: ReachCadProject;
  onUpdate: (updater: (prev: ReachCadProject) => ReachCadProject) => void;
}

type CameraPreset = 'front' | 'three-quarter' | 'back' | 'detail';

interface DrapableSurface {
  mesh: THREE.Mesh;
  basePos: Float32Array;
  minY: number;
  height: number;
}

const _targetPos = new THREE.Vector3();
const _targetLook = new THREE.Vector3();

function disposeGroupChildren(group: THREE.Group) {
  while (group.children.length > 0) {
    const child = group.children[0];
    group.remove(child);
    child.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.LineSegments) {
        obj.geometry?.dispose();
      }
    });
  }
}

/**
 * Computes horizontal scanline [minX, maxX] intersections inside any 2D polygon
 * and builds a curved, UV-mapped 3D cloth panel around a cylindrical/conical torso or sleeve frame.
 */
function buildCurvedPanelGeometryFromPolygon(
  poly: { x: number; y: number }[],
  opts: {
    yTop: number;
    yBottom: number;
    rTop: number;
    rBottom: number;
    thetaStart: number;
    thetaEnd: number;
    offsetX?: number;
    offsetZ?: number;
    tiltZ?: number;
  },
): THREE.BufferGeometry {
  const xs = poly.map((p) => p.x);
  const ys = poly.map((p) => p.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const w = Math.max(1, maxX - minX);
  const h = Math.max(1, maxY - minY);

  const rows = 16;
  const cols = 14;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let r = 0; r <= rows; r++) {
    const vNorm = r / rows; // 0 = top, 1 = bottom
    const scanY = minY + vNorm * h;
    // Slight epsilon inset at exact top/bottom to ensure clean edge intersections
    const testY = r === 0 ? scanY + h * 0.01 : r === rows ? scanY - h * 0.01 : scanY;
    const hits: number[] = [];
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i];
      const b = poly[(i + 1) % poly.length];
      if ((a.y <= testY && b.y > testY) || (b.y <= testY && a.y > testY)) {
        const t = (testY - a.y) / (b.y - a.y);
        hits.push(a.x + t * (b.x - a.x));
      }
    }
    const rowMinX = hits.length >= 2 ? Math.min(...hits) : minX;
    const rowMaxX = hits.length >= 2 ? Math.max(...hits) : maxX;
    const uStart = THREE.MathUtils.clamp((rowMinX - minX) / w, 0, 1);
    const uEnd = THREE.MathUtils.clamp((rowMaxX - minX) / w, uStart + 0.04, 1);

    const radius = THREE.MathUtils.lerp(opts.rTop, opts.rBottom, vNorm);
    const worldY = THREE.MathUtils.lerp(opts.yTop, opts.yBottom, vNorm);

    for (let c = 0; c <= cols; c++) {
      const colFrac = c / cols;
      const uNorm = THREE.MathUtils.lerp(uStart, uEnd, colFrac);
      const theta = THREE.MathUtils.lerp(opts.thetaStart, opts.thetaEnd, uNorm);
      const px = Math.sin(theta) * radius + (opts.offsetX ?? 0);
      const pz = Math.cos(theta) * radius + (opts.offsetZ ?? 0);
      const py = worldY;
      positions.push(px, py, pz);
      uvs.push(uNorm, 1 - vNorm);
    }
  }

  const stride = cols + 1;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const a = r * stride + c;
      const b = a + 1;
      const d = (r + 1) * stride + c;
      const e = d + 1;
      indices.push(a, d, b, b, d, e);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  if (opts.tiltZ) {
    geo.rotateZ(opts.tiltZ);
  }
  geo.computeVertexNormals();
  return geo;
}

function inferZoneFromPath(p: GarmentVectorPath): PatternPlacementZone {
  const lower = p.name.toLowerCase();
  if (lower.includes('sleeve')) return 'sleeve';
  if (lower.includes('collar') || lower.includes('lapel')) return 'collar';
  if (lower.includes('hood')) return 'hood';
  if (lower.includes('skirt')) return 'skirt';
  if (lower.includes('pant') || lower.includes('trouser') || lower.includes('cargo')) return 'trouser';
  if (lower.includes('bag') || lower.includes('tote') || lower.includes('scarf')) return 'accessory';
  if (p.view === 'back') return 'back';
  return 'front';
}

export const Fashion3DStudio: React.FC<Fashion3DStudioProps> = ({
  project,
  onUpdate,
}) => {
  const { studio3d, textile, measurements } = project;
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [webglError, setWebglError] = useState<string | null>(null);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('three-quarter');

  const mannequinType: MannequinType = studio3d.mannequinType ?? 'women';

  const simRunningRef = useRef(studio3d.simulationRunning);
  const windRef = useRef(studio3d.windIntensity);
  const swatchRef = useRef(
    textile.swatches.find((s) => s.id === textile.activeSwatchId) ??
      textile.swatches[0],
  );
  const presetTriggerRef = useRef<{
    active: boolean;
    pos: THREE.Vector3;
    look: THREE.Vector3;
  }>({
    active: false,
    pos: new THREE.Vector3(1.55, 1.45, 2.35),
    look: new THREE.Vector3(0, 1.1, 0),
  });

  const sceneRefs = useRef<{
    renderer?: THREE.WebGLRenderer;
    scene?: THREE.Scene;
    camera?: THREE.PerspectiveCamera;
    controls?: OrbitControls;
    garmentMat?: THREE.MeshPhysicalMaterial;
    trimMat?: THREE.MeshStandardMaterial;
    linenMat?: THREE.MeshStandardMaterial;
    woodMat?: THREE.MeshStandardMaterial;
    brassMat?: THREE.MeshStandardMaterial;
    fabricTexture?: THREE.CanvasTexture;
    seamLinesGroup?: THREE.Group;
    avatarGroup?: THREE.Group;
    garmentGroup?: THREE.Group;
    keyLight?: THREE.DirectionalLight;
    fillLight?: THREE.HemisphereLight;
    rimLight?: THREE.DirectionalLight;
    drapableSurfaces: DrapableSurface[];
    requestRender?: () => void;
  }>({ drapableSurfaces: [] });

  const activeSwatch = useMemo(
    () =>
      textile.swatches.find((s) => s.id === textile.activeSwatchId) ??
      textile.swatches[0],
    [textile],
  );

  const hasCustomDesignData =
    project.patterns.some((p) => p.points.length >= 3) ||
    project.garmentPaths.some((p) => p.nodes.length >= 3);

  useEffect(() => {
    simRunningRef.current = studio3d.simulationRunning;
    windRef.current = studio3d.windIntensity;
    swatchRef.current = activeSwatch;
    sceneRefs.current.requestRender?.();
  }, [studio3d.simulationRunning, studio3d.windIntensity, activeSwatch]);

  // Initialize Three.js WebGL Viewport once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: false,
      });
    } catch {
      setWebglError('WebGL context unavailable in this browser session.');
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2),
    );
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth, container.clientHeight);
    container.appendChild(renderer.domElement);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setWebglError('3D Viewport paused (WebGL context lost).');
    };
    const handleContextRestored = () => {
      setWebglError(null);
      requestRender();
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#E8ECF1');
    scene.fog = new THREE.Fog('#E8ECF1', 6, 16);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    scene.environment = pmremGenerator.fromScene(
      new RoomEnvironment(),
      0.04,
    ).texture;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(
      40,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.1,
      40,
    );
    camera.position.set(1.55, 1.45, 2.35);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 1.1, 0);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.minDistance = 1.0;
    controls.maxDistance = 5.5;
    controls.maxPolarAngle = Math.PI * 0.54;
    controls.update();

    controls.addEventListener('start', () => {
      presetTriggerRef.current.active = false;
    });

    // 3-Point Studio Lighting
    const fillLight = new THREE.HemisphereLight('#F8FAFC', '#CBD5E1', 0.85);
    scene.add(fillLight);

    const keyLight = new THREE.DirectionalLight('#FFF7ED', 1.85);
    keyLight.position.set(2.8, 4.2, 3.0);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.left = -2;
    keyLight.shadow.camera.right = 2;
    keyLight.shadow.camera.top = 3;
    keyLight.shadow.camera.bottom = -1;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#DBEAFE', 1.1);
    rimLight.position.set(-2.5, 3.0, -2.8);
    scene.add(rimLight);

    // Atelier floor & radial contact shadow
    const floorMat = new THREE.MeshStandardMaterial({
      color: '#DFE4EC',
      roughness: 0.9,
      metalness: 0.02,
    });
    const floor = new THREE.Mesh(new THREE.CircleGeometry(6, 48), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    const shadowCanvas = document.createElement('canvas');
    shadowCanvas.width = 256;
    shadowCanvas.height = 256;
    const sCtx = shadowCanvas.getContext('2d');
    if (sCtx) {
      const grad = sCtx.createRadialGradient(128, 128, 12, 128, 128, 124);
      grad.addColorStop(0, 'rgba(15, 23, 42, 0.42)');
      grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
      sCtx.fillStyle = grad;
      sCtx.fillRect(0, 0, 256, 256);
    }
    const shadowTex = new THREE.CanvasTexture(shadowCanvas);
    const contactPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(1.1, 1.1),
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        depthWrite: false,
      }),
    );
    contactPlane.rotation.x = -Math.PI / 2;
    contactPlane.position.y = 0.015;
    scene.add(contactPlane);

    const linenMat = new THREE.MeshStandardMaterial({
      color: '#E6DFD3',
      roughness: 0.92,
      metalness: 0.02,
    });
    const woodMat = new THREE.MeshStandardMaterial({
      color: '#B48A5A',
      roughness: 0.55,
      metalness: 0.05,
    });
    const brassMat = new THREE.MeshStandardMaterial({
      color: '#9A8453',
      roughness: 0.25,
      metalness: 0.85,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: '#2B2118',
      roughness: 0.28,
      metalness: 0.15,
    });

    const texCanvas = document.createElement('canvas');
    texCanvas.width = 512;
    texCanvas.height = 512;
    renderSeamlessTextileCanvas(texCanvas, textile, 4, 4, false);
    const fabricTexture = new THREE.CanvasTexture(texCanvas);
    fabricTexture.colorSpace = THREE.SRGBColorSpace;
    fabricTexture.wrapS = THREE.RepeatWrapping;
    fabricTexture.wrapT = THREE.RepeatWrapping;
    fabricTexture.repeat.set(2, 2);
    fabricTexture.anisotropy = renderer.capabilities.getMaxAnisotropy();

    const garmentMat = new THREE.MeshPhysicalMaterial({
      map: fabricTexture,
      roughness: activeSwatch.roughness,
      metalness: 0.02,
      sheen: activeSwatch.sheen,
      sheenRoughness: 0.65,
      sheenColor: new THREE.Color('#FFFFFF'),
      side: THREE.DoubleSide,
    });

    const avatarGroup = new THREE.Group();
    const garmentGroup = new THREE.Group();
    const seamLinesGroup = new THREE.Group();

    scene.add(avatarGroup);
    scene.add(garmentGroup);
    scene.add(seamLinesGroup);

    sceneRefs.current = {
      renderer,
      scene,
      camera,
      controls,
      garmentMat,
      trimMat,
      linenMat,
      woodMat,
      brassMat,
      fabricTexture,
      seamLinesGroup,
      avatarGroup,
      garmentGroup,
      keyLight,
      fillLight,
      rimLight,
      drapableSurfaces: [],
    };

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    let frameId = 0;
    let disposed = false;
    const clock = new THREE.Clock();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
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

    function updateScene(dt: number, elapsed: number) {
      if (presetTriggerRef.current.active) {
        _targetPos.copy(presetTriggerRef.current.pos);
        _targetLook.copy(presetTriggerRef.current.look);
        camera.position.x = THREE.MathUtils.damp(camera.position.x, _targetPos.x, 7, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _targetPos.y, 7, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _targetPos.z, 7, dt);
        controls.target.x = THREE.MathUtils.damp(controls.target.x, _targetLook.x, 7, dt);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, _targetLook.y, 7, dt);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, _targetLook.z, 7, dt);
        if (camera.position.distanceTo(_targetPos) < 0.01) {
          presetTriggerRef.current.active = false;
        }
      }

      controls.update();

      const stiffness = swatchRef.current.drapeStiffness;
      const amp = simRunningRef.current
        ? windRef.current * (1.15 - stiffness * 0.7) * 0.045
        : 0;

      for (const surf of sceneRefs.current.drapableSurfaces) {
        const posAttr = surf.mesh.geometry.attributes.position as THREE.BufferAttribute;
        if (!posAttr) continue;
        const arr = posAttr.array as Float32Array;
        const base = surf.basePos;
        const topY = surf.minY + surf.height;

        for (let i = 0; i < posAttr.count; i++) {
          const bx = base[i * 3];
          const by = base[i * 3 + 1];
          const bz = base[i * 3 + 2];
          const hemFactor = THREE.MathUtils.clamp((topY - by) / Math.max(0.05, surf.height), 0, 1);
          const angle = Math.atan2(bz, bx);
          const pleat = Math.sin(angle * 6) * 0.01 * hemFactor * (1.2 - stiffness * 0.5);
          const wave =
            amp > 0
              ? Math.sin(elapsed * 2.4 + angle * 3 + by * 4) * amp * hemFactor * hemFactor
              : 0;
          const radialScale = 1 + (pleat + wave) * 2.0;
          arr[i * 3] = bx * radialScale;
          arr[i * 3 + 1] = by;
          arr[i * 3 + 2] = bz * radialScale + wave * 0.35;
        }
        posAttr.needsUpdate = true;
        surf.mesh.geometry.computeVertexNormals();
      }
    }

    function tick() {
      if (disposed) return;
      const dt = Math.min(0.05, clock.getDelta());
      const elapsed = clock.getElapsedTime();
      updateScene(dt, elapsed);
      renderer.render(scene, camera);
      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    function requestRender() {
      // Render loop updates continuously
    }
    sceneRefs.current.requestRender = requestRender;
    tick();

    const handleResize = () => {
      if (!container) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', handleResize);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);
      disposeGroupChildren(avatarGroup);
      disposeGroupChildren(garmentGroup);
      disposeGroupChildren(seamLinesGroup);
      controls.dispose();
      fabricTexture.dispose();
      shadowTex.dispose();
      garmentMat.dispose();
      trimMat.dispose();
      linenMat.dispose();
      woodMat.dispose();
      brassMat.dispose();
      floorMat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Rebuild Multi-Category Mannequin / Display Form
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs.avatarGroup || !refs.linenMat || !refs.woodMat || !refs.brassMat) return;

    disposeGroupChildren(refs.avatarGroup);

    if (mannequinType === 'accessory') {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.72, 28), refs.woodMat);
      base.position.y = 0.36;
      base.castShadow = true;
      base.receiveShadow = true;
      refs.avatarGroup.add(base);

      const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.06, 0.34), refs.linenMat);
      plinth.position.y = 0.75;
      plinth.castShadow = true;
      refs.avatarGroup.add(plinth);
      return;
    }

    const scaleFactor = mannequinType === 'child' ? 0.76 : 1;
    const standGroup = new THREE.Group();
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.022, 0.85, 16),
      refs.brassMat,
    );
    pole.position.y = 0.44;
    pole.castShadow = true;
    standGroup.add(pole);

    for (let i = 0; i < 3; i++) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.025, 0.36), refs.brassMat);
      const angle = (i * Math.PI * 2) / 3;
      leg.position.set(Math.sin(angle) * 0.16, 0.04, Math.cos(angle) * 0.16);
      leg.rotation.y = angle;
      leg.rotation.x = 0.16;
      leg.castShadow = true;
      standGroup.add(leg);
    }

    const torsoProfile =
      mannequinType === 'men'
        ? [
            new THREE.Vector2(0.01, 0.72),
            new THREE.Vector2(0.17, 0.76),
            new THREE.Vector2(0.165, 0.94),
            new THREE.Vector2(0.155, 1.12),
            new THREE.Vector2(0.195, 1.34),
            new THREE.Vector2(0.195, 1.46),
            new THREE.Vector2(0.075, 1.54),
            new THREE.Vector2(0.068, 1.62),
            new THREE.Vector2(0.001, 1.63),
          ]
        : [
            new THREE.Vector2(0.01, 0.72),
            new THREE.Vector2(0.18, 0.76),
            new THREE.Vector2(0.16, 0.92),
            new THREE.Vector2(0.135, 1.06),
            new THREE.Vector2(0.178, 1.28),
            new THREE.Vector2(0.165, 1.42),
            new THREE.Vector2(0.068, 1.5),
            new THREE.Vector2(0.062, 1.58),
            new THREE.Vector2(0.001, 1.59),
          ];

    const torsoGeo = new THREE.LatheGeometry(torsoProfile, 32);
    const torsoMesh = new THREE.Mesh(torsoGeo, refs.linenMat);
    torsoMesh.scale.set(mannequinType === 'men' ? 1.1 : 1.06, 1, 0.82);
    torsoMesh.castShadow = true;
    torsoMesh.receiveShadow = true;
    standGroup.add(torsoMesh);

    const neckFinial = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.055, 0.06, 20),
      refs.woodMat,
    );
    neckFinial.position.y = mannequinType === 'men' ? 1.65 : 1.61;
    standGroup.add(neckFinial);

    standGroup.scale.setScalar(scaleFactor);
    refs.avatarGroup.add(standGroup);
  }, [mannequinType]);

  // Dynamically Rebuild 3D Garment Meshes from Live Patterns / Flats or Selected Category Silhouette
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs.garmentGroup || !refs.seamLinesGroup || !refs.garmentMat || !refs.trimMat) return;

    disposeGroupChildren(refs.garmentGroup);
    disposeGroupChildren(refs.seamLinesGroup);
    refs.drapableSurfaces = [];

    const addPanel = (
      geo: THREE.BufferGeometry,
      opts?: {
        pos?: [number, number, number];
        rot?: [number, number, number];
        scale?: [number, number, number];
        drapable?: boolean;
      },
    ) => {
      const mesh = new THREE.Mesh(geo, refs.garmentMat!);
      if (opts?.pos) mesh.position.set(...opts.pos);
      if (opts?.rot) mesh.rotation.set(...opts.rot);
      if (opts?.scale) mesh.scale.set(...opts.scale);
      mesh.castShadow = true;
      refs.garmentGroup!.add(mesh);

      const edges = new THREE.EdgesGeometry(geo, 28);
      const line = new THREE.LineSegments(
        edges,
        new THREE.LineBasicMaterial({ color: '#2563EB', transparent: true, opacity: 0.65 }),
      );
      line.position.copy(mesh.position);
      line.rotation.copy(mesh.rotation);
      line.scale.copy(mesh.scale);
      refs.seamLinesGroup!.add(line);

      if (opts?.drapable) {
        const arr = geo.attributes.position.array as Float32Array;
        const basePos = new Float32Array(arr.length);
        basePos.set(arr);
        geo.computeBoundingBox();
        const minY = geo.boundingBox?.min.y ?? 0.5;
        const maxY = geo.boundingBox?.max.y ?? 1.2;
        refs.drapableSurfaces.push({
          mesh,
          basePos,
          minY,
          height: Math.max(0.1, maxY - minY),
        });
      }
    };

    const renderPolygonIntoZone = (
      poly: { x: number; y: number }[],
      zone: PatternPlacementZone,
      mirroredPair: boolean,
    ) => {
      if (zone === 'front') {
        if (mirroredPair) {
          addPanel(
            buildCurvedPanelGeometryFromPolygon(poly, {
              yTop: 1.48,
              yBottom: 0.78,
              rTop: 0.19,
              rBottom: 0.215,
              thetaStart: 0.02,
              thetaEnd: Math.PI * 0.48,
            }),
            { scale: [1.08, 1, 0.86], drapable: true },
          );
          addPanel(
            buildCurvedPanelGeometryFromPolygon(poly, {
              yTop: 1.48,
              yBottom: 0.78,
              rTop: 0.19,
              rBottom: 0.215,
              thetaStart: -0.02,
              thetaEnd: -Math.PI * 0.48,
            }),
            { scale: [1.08, 1, 0.86], drapable: true },
          );
        } else {
          addPanel(
            buildCurvedPanelGeometryFromPolygon(poly, {
              yTop: 1.48,
              yBottom: 0.78,
              rTop: 0.195,
              rBottom: 0.22,
              thetaStart: -Math.PI * 0.46,
              thetaEnd: Math.PI * 0.46,
            }),
            { scale: [1.08, 1, 0.86], drapable: true },
          );
        }
      } else if (zone === 'back') {
        if (mirroredPair) {
          addPanel(
            buildCurvedPanelGeometryFromPolygon(poly, {
              yTop: 1.48,
              yBottom: 0.78,
              rTop: 0.188,
              rBottom: 0.212,
              thetaStart: Math.PI - 0.02,
              thetaEnd: Math.PI * 0.52,
            }),
            { scale: [1.08, 1, 0.86], drapable: true },
          );
          addPanel(
            buildCurvedPanelGeometryFromPolygon(poly, {
              yTop: 1.48,
              yBottom: 0.78,
              rTop: 0.188,
              rBottom: 0.212,
              thetaStart: Math.PI + 0.02,
              thetaEnd: Math.PI * 1.48,
            }),
            { scale: [1.08, 1, 0.86], drapable: true },
          );
        } else {
          addPanel(
            buildCurvedPanelGeometryFromPolygon(poly, {
              yTop: 1.48,
              yBottom: 0.78,
              rTop: 0.19,
              rBottom: 0.215,
              thetaStart: Math.PI * 0.54,
              thetaEnd: Math.PI * 1.46,
            }),
            { scale: [1.08, 1, 0.86], drapable: true },
          );
        }
      } else if (zone === 'sleeve') {
        const makeSleeve = (side: -1 | 1) => {
          const geo = buildCurvedPanelGeometryFromPolygon(poly, {
            yTop: 0.28,
            yBottom: -0.28,
            rTop: 0.072,
            rBottom: 0.052,
            thetaStart: -Math.PI * 0.95,
            thetaEnd: Math.PI * 0.95,
          });
          addPanel(geo, {
            pos: [side * 0.255, 1.15, 0.01],
            rot: [0, 0, side * 0.22],
          });
        };
        makeSleeve(-1);
        if (mirroredPair) makeSleeve(1);
      } else if (zone === 'collar' || zone === 'hood') {
        const isHood = zone === 'hood';
        addPanel(
          buildCurvedPanelGeometryFromPolygon(poly, {
            yTop: isHood ? 1.72 : 1.56,
            yBottom: 1.45,
            rTop: isHood ? 0.145 : 0.095,
            rBottom: isHood ? 0.135 : 0.118,
            thetaStart: Math.PI * 0.2,
            thetaEnd: Math.PI * 1.8,
          }),
        );
      } else if (zone === 'skirt') {
        addPanel(
          buildCurvedPanelGeometryFromPolygon(poly, {
            yTop: 1.04,
            yBottom: 0.48,
            rTop: 0.15,
            rBottom: 0.27,
            thetaStart: -Math.PI * 0.92,
            thetaEnd: Math.PI * 0.92,
          }),
          { scale: [1.1, 1, 0.88], drapable: true },
        );
      } else if (zone === 'trouser') {
        const makeLeg = (side: -1 | 1) => {
          addPanel(
            buildCurvedPanelGeometryFromPolygon(poly, {
              yTop: 0.98,
              yBottom: 0.22,
              rTop: 0.105,
              rBottom: 0.09,
              thetaStart: -Math.PI * 0.95,
              thetaEnd: Math.PI * 0.95,
            }),
            { pos: [side * 0.108, 0, 0], drapable: true },
          );
        };
        makeLeg(-1);
        if (mirroredPair) makeLeg(1);
      } else if (zone === 'accessory') {
        addPanel(
          buildCurvedPanelGeometryFromPolygon(poly, {
            yTop: 1.24,
            yBottom: 0.8,
            rTop: 0.15,
            rBottom: 0.16,
            thetaStart: -Math.PI * 0.48,
            thetaEnd: Math.PI * 0.48,
          }),
          { drapable: false },
        );
        addPanel(
          buildCurvedPanelGeometryFromPolygon(poly, {
            yTop: 1.24,
            yBottom: 0.8,
            rTop: 0.15,
            rBottom: 0.16,
            thetaStart: Math.PI * 0.52,
            thetaEnd: Math.PI * 1.48,
          }),
          { drapable: false },
        );
      } else {
        addPanel(
          buildCurvedPanelGeometryFromPolygon(poly, {
            yTop: 1.42,
            yBottom: 0.9,
            rTop: 0.2,
            rBottom: 0.21,
            thetaStart: -Math.PI * 0.35,
            thetaEnd: Math.PI * 0.35,
          }),
          { scale: [1.08, 1, 0.88], drapable: true },
        );
      }
    };

    if (studio3d.silhouette === 'custom-from-patterns') {
      const validPatterns: PatternPiece[] = project.patterns.filter((p) => p.points.length >= 3);
      if (validPatterns.length > 0) {
        for (const piece of validPatterns) {
          const pts = computeGradedPoints(piece, project.gradingRules, project.baseSize).map(
            (pt) => ({ x: pt.xMm, y: pt.yMm }),
          );
          renderPolygonIntoZone(
            pts,
            piece.placementZone ?? 'custom',
            piece.cutQuantity >= 2 || piece.mirrorOnFold,
          );
        }
        return;
      }

      // Fallback: drape closed Garment Studio paths if Pattern Studio is still empty
      const validPaths = project.garmentPaths.filter((p) => p.nodes.length >= 3);
      for (const path of validPaths) {
        const pts = path.nodes.map((n) => ({ x: n.x, y: n.y }));
        renderPolygonIntoZone(pts, inferZoneFromPath(path), path.mirrored);
      }
      return;
    }

    // Preset Multi-Category Silhouettes
    if (studio3d.silhouette === 'accessory-tote') {
      const bodyGeo = new THREE.BoxGeometry(0.36, 0.38, 0.14, 12, 12, 6);
      addPanel(bodyGeo, { pos: [0, 0.99, 0] });
      const strapGeo = new THREE.TorusGeometry(0.11, 0.012, 10, 28, Math.PI);
      addPanel(strapGeo, { pos: [0, 1.18, 0.06] });
      addPanel(strapGeo.clone(), { pos: [0, 1.18, -0.06] });
      return;
    }

    if (studio3d.silhouette === 'trousers-bottom') {
      const waistGeo = new THREE.CylinderGeometry(0.16, 0.18, 0.22, 28, 6, true);
      addPanel(waistGeo, { pos: [0, 0.92, 0], scale: [1.1, 1, 0.86] });
      const legGeo = new THREE.CylinderGeometry(0.088, 0.075, 0.68, 24, 14, true);
      addPanel(legGeo, { pos: [-0.1, 0.49, 0], drapable: true });
      addPanel(legGeo.clone(), { pos: [0.1, 0.49, 0], drapable: true });
      return;
    }

    if (studio3d.silhouette === 'pleated-dress' || studio3d.silhouette === 'traditional-drape') {
      const bodiceGeo = new THREE.CylinderGeometry(0.18, 0.142, 0.42, 32, 10, true);
      addPanel(bodiceGeo, { pos: [0, 1.24, 0], scale: [1.08, 1, 0.85] });
      const skirtGeo = new THREE.CylinderGeometry(0.142, 0.34, 0.66, 44, 18, true);
      addPanel(skirtGeo, { pos: [0, 0.7, 0], scale: [1.1, 1, 0.9], drapable: true });
      if (studio3d.silhouette === 'traditional-drape') {
        const sashGeo = new THREE.PlaneGeometry(0.24, 0.95, 10, 18);
        addPanel(sashGeo, {
          pos: [0.06, 1.05, 0.18],
          rot: [0.06, 0.12, -0.42],
          drapable: true,
        });
      }
      return;
    }

    // Tailored Coat / Vest / Men's Suit / Streetwear Hoodie
    const isVest = studio3d.silhouette === 'structured-vest';
    const isHoodie = studio3d.silhouette === 'hoodie-streetwear';
    const bodiceGeo = new THREE.CylinderGeometry(
      isHoodie ? 0.21 : 0.185,
      isHoodie ? 0.2 : 0.148,
      0.44,
      32,
      12,
      true,
    );
    addPanel(bodiceGeo, { pos: [0, 1.23, 0], scale: [1.12, 1, 0.88] });

    const skirtGeo = new THREE.CylinderGeometry(
      isHoodie ? 0.2 : 0.148,
      isVest ? 0.175 : isHoodie ? 0.19 : 0.255,
      isVest ? 0.22 : isHoodie ? 0.26 : 0.54,
      40,
      18,
      true,
    );
    addPanel(skirtGeo, {
      pos: [0, isVest || isHoodie ? 0.89 : 0.74, 0],
      scale: [1.12, 1, 0.88],
      drapable: true,
    });

    if (!isVest) {
      const sleeveGeo = new THREE.CylinderGeometry(
        isHoodie ? 0.085 : 0.068,
        isHoodie ? 0.06 : 0.05,
        0.56,
        20,
        10,
        true,
      );
      addPanel(sleeveGeo, { pos: [-0.26, 1.15, 0.01], rot: [0, 0, -0.22] });
      addPanel(sleeveGeo.clone(), { pos: [0.26, 1.15, 0.01], rot: [0, 0, 0.22] });
    }

    if (isHoodie) {
      const hoodGeo = new THREE.SphereGeometry(0.145, 24, 16, 0, Math.PI * 1.6, 0, Math.PI * 0.65);
      addPanel(hoodGeo, { pos: [0, 1.56, -0.02], rot: [0, Math.PI * 0.2, 0] });
    } else {
      const collarGeo = new THREE.CylinderGeometry(
        0.095,
        0.115,
        0.09,
        24,
        1,
        true,
        Math.PI * 0.2,
        Math.PI * 1.6,
      );
      addPanel(collarGeo, { pos: [0, 1.46, 0], rot: [0, Math.PI, 0] });

      const buttonGeo = new THREE.CylinderGeometry(0.014, 0.014, 0.008, 16);
      for (let b = 0; b < 3; b++) {
        const btn = new THREE.Mesh(buttonGeo, refs.trimMat);
        btn.rotation.x = Math.PI / 2;
        btn.position.set(0.015, 1.15 - b * 0.12, 0.144);
        refs.garmentGroup.add(btn);
      }
    }
  }, [
    project.patterns,
    project.garmentPaths,
    project.gradingRules,
    project.baseSize,
    studio3d.silhouette,
    mannequinType,
    measurements,
  ]);

  // Sync Textile Texture, PBR Swatch, Body Proportions, Seam Visibility & Lighting
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs.garmentMat || !refs.fabricTexture) return;

    const texCanvas = refs.fabricTexture.image as HTMLCanvasElement;
    renderSeamlessTextileCanvas(texCanvas, textile, 4, 4, false);
    refs.fabricTexture.needsUpdate = true;

    refs.garmentMat.roughness = activeSwatch.roughness;
    refs.garmentMat.sheen = activeSwatch.sheen;
    refs.garmentMat.needsUpdate = true;

    if (refs.seamLinesGroup) {
      refs.seamLinesGroup.visible = studio3d.showSeamLines;
    }
    if (refs.avatarGroup) {
      refs.avatarGroup.visible = studio3d.showAvatarMesh;
    }

    const chestScale = THREE.MathUtils.clamp(measurements.chestMm / 920, 0.65, 1.35);
    const heightScale = THREE.MathUtils.clamp(measurements.backLengthMm / 415, 0.65, 1.35);
    if (refs.avatarGroup && refs.garmentGroup && refs.seamLinesGroup) {
      if (mannequinType !== 'accessory') {
        refs.avatarGroup.scale.set(chestScale, heightScale, chestScale);
        refs.garmentGroup.scale.set(chestScale, heightScale, chestScale);
        refs.seamLinesGroup.scale.set(chestScale, heightScale, chestScale);
      } else {
        refs.avatarGroup.scale.set(1, 1, 1);
        refs.garmentGroup.scale.set(1, 1, 1);
        refs.seamLinesGroup.scale.set(1, 1, 1);
      }
    }

    if (refs.keyLight && refs.fillLight && refs.rimLight && refs.scene) {
      if (studio3d.lightingPreset === 'runway') {
        refs.keyLight.intensity = 2.3;
        refs.keyLight.color.set('#FFFFFF');
        refs.fillLight.intensity = 0.45;
        refs.rimLight.intensity = 1.65;
        refs.scene.background = new THREE.Color('#1E2430');
        refs.scene.fog = new THREE.Fog('#1E2430', 6, 16);
      } else if (studio3d.lightingPreset === 'studio') {
        refs.keyLight.intensity = 1.4;
        refs.keyLight.color.set('#FFFBEB');
        refs.fillLight.intensity = 1.1;
        refs.rimLight.intensity = 0.8;
        refs.scene.background = new THREE.Color('#F1F5F9');
        refs.scene.fog = new THREE.Fog('#F1F5F9', 6, 16);
      } else {
        refs.keyLight.intensity = 1.85;
        refs.keyLight.color.set('#FFF7ED');
        refs.fillLight.intensity = 0.85;
        refs.rimLight.intensity = 1.1;
        refs.scene.background = new THREE.Color('#E8ECF1');
        refs.scene.fog = new THREE.Fog('#E8ECF1', 6, 16);
      }
    }
  }, [textile, activeSwatch, studio3d, measurements, mannequinType]);

  function applyCameraPreset(preset: CameraPreset) {
    setCameraPreset(preset);
    if (preset === 'front') {
      presetTriggerRef.current.pos.set(0, 1.25, 2.55);
      presetTriggerRef.current.look.set(0, 1.05, 0);
    } else if (preset === 'back') {
      presetTriggerRef.current.pos.set(0, 1.25, -2.55);
      presetTriggerRef.current.look.set(0, 1.05, 0);
    } else if (preset === 'detail') {
      presetTriggerRef.current.pos.set(0.55, 1.35, 1.25);
      presetTriggerRef.current.look.set(0, 1.22, 0);
    } else {
      presetTriggerRef.current.pos.set(1.55, 1.45, 2.35);
      presetTriggerRef.current.look.set(0, 1.1, 0);
    }
    presetTriggerRef.current.active = true;
  }

  function handleRenderSnapshot() {
    const { renderer, scene, camera } = sceneRefs.current;
    if (!renderer || !scene || !camera) return;
    renderer.render(scene, camera);
    renderer.domElement.toBlob((blob) => {
      if (blob) {
        triggerDownload(
          `${project.projectName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-3d-render.png`,
          blob,
          'image/png',
        );
      }
    }, 'image/png');
  }

  function update3D(patch: Partial<Garment3DSettings>) {
    onUpdate((prev) => ({
      ...prev,
      studio3d: { ...prev.studio3d, ...patch },
    }));
  }

  return (
    <div className="relative h-full min-h-[680px] w-full overflow-hidden bg-[#E8ECF1] dark:bg-[#080A10]">
      <div ref={mountRef} className="w-full h-full min-h-[680px]" />

      {/* Top-Left Minimal Spec Header */}
      <div className="pointer-events-none absolute top-4 left-4 z-10 flex flex-col gap-1.5">
        <div className="bg-white/95 dark:bg-[#171C28]/80 dark:backdrop-blur-xl border border-slate-200 dark:border-white/15 px-3.5 py-2 rounded-md shadow-xs">
          <div className="text-xs font-semibold text-slate-900 dark:text-[#F5F5F7]">
            3D Garment Simulation · {activeSwatch.name}
          </div>
          <div className="text-[11px] font-mono text-slate-500 dark:text-[#A5A9B5] tabular-nums">
            {activeSwatch.weightGsm} GSM · Stiffness {activeSwatch.drapeStiffness} · Chest{' '}
            {measurements.chestMm}mm ·{' '}
            {studio3d.silhouette === 'custom-from-patterns'
              ? `${project.patterns.length} Patterns / ${project.garmentPaths.length} Flats`
              : studio3d.silhouette}
          </div>
        </div>
        {studio3d.silhouette === 'custom-from-patterns' && !hasCustomDesignData && (
          <div className="bg-white/95 dark:bg-[#171C28]/85 dark:backdrop-blur-xl border border-amber-300 dark:border-[#C8A96B]/50 px-3.5 py-2 rounded-md shadow-xs text-[11px] text-slate-700 dark:text-[#F5F5F7] max-w-sm">
            Blank Canvas Ready — Draft vector shapes in Garment Studio or plot millimeter blocks in Pattern Studio to drape your original creation onto this dress form.
          </div>
        )}
      </div>

      {/* Top-Right Garment Source & Mannequin Selector */}
      <div className="absolute top-4 right-4 z-10 flex flex-wrap items-center gap-2 bg-white/95 dark:bg-[#171C28]/80 dark:backdrop-blur-xl border border-slate-200 dark:border-white/15 px-3 py-2 rounded-md shadow-xs">
        <label className="text-[11px] font-medium text-slate-500">Garment Mesh:</label>
        <select
          value={studio3d.silhouette}
          onChange={(e) =>
            update3D({ silhouette: e.target.value as Garment3DSettings['silhouette'] })
          }
          className="px-2 py-1 text-xs font-medium rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
        >
          <option value="custom-from-patterns">Live From 2D Patterns &amp; Flats</option>
          <option value="tailored-coat">Tailored Coat / Blazer</option>
          <option value="structured-vest">Structured Vest</option>
          <option value="pleated-dress">Pleated Dress / Gown</option>
          <option value="mens-suit">Men's Tailored Jacket</option>
          <option value="hoodie-streetwear">Streetwear Hoodie</option>
          <option value="trousers-bottom">Tailored Trousers</option>
          <option value="traditional-drape">Traditional Drape / Fusion</option>
          <option value="accessory-tote">Structured Bag / Accessory</option>
        </select>

        <label className="text-[11px] font-medium text-slate-500 ml-1">Form:</label>
        <select
          value={mannequinType}
          onChange={(e) => update3D({ mannequinType: e.target.value as MannequinType })}
          className="px-2 py-1 text-xs font-medium rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
        >
          <option value="women">Women's Form</option>
          <option value="men">Men's Form</option>
          <option value="child">Children's Form</option>
          <option value="accessory">Accessory Pedestal</option>
        </select>
      </div>

      {webglError && (
        <div className="absolute inset-0 flex items-center justify-center bg-slate-100 dark:bg-slate-900 p-6">
          <div className="max-w-md bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg p-5 text-center">
            <div className="text-sm font-semibold text-slate-900 dark:text-white mb-1">
              3D Viewport Notice
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300">{webglError}</p>
          </div>
        </div>
      )}

      {/* Collapsible Bottom Control Dock */}
      <div className="absolute bottom-5 left-1/2 -translate-x-1/2 z-10 w-[min(940px,94vw)] flex flex-col items-center">
        <button
          onClick={() => setDockCollapsed((c) => !c)}
          className="mb-1.5 flex items-center gap-1.5 px-3 py-1 text-[11px] font-medium bg-white/95 dark:bg-[#171C28]/85 dark:backdrop-blur-xl border border-slate-200 dark:border-white/15 rounded-md shadow-xs text-slate-700 dark:text-[#F5F5F7] hover:bg-slate-50 dark:hover:border-[#8C9EFF]/50"
        >
          {dockCollapsed ? (
            <>
              <ChevronUp className="w-3.5 h-3.5" />
              Show Controls
            </>
          ) : (
            <>
              <ChevronDown className="w-3.5 h-3.5" />
              Hide Controls
            </>
          )}
        </button>

        {!dockCollapsed && (
          <div className="w-full bg-white/95 dark:bg-[#171C28]/85 dark:backdrop-blur-xl border border-slate-200 dark:border-white/15 rounded-lg shadow-sm px-4 py-3 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <button
                onClick={() =>
                  update3D({ simulationRunning: !studio3d.simulationRunning })
                }
                className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  studio3d.simulationRunning
                    ? 'bg-blue-600 text-white hover:bg-blue-700'
                    : 'bg-slate-900 dark:bg-slate-700 text-white hover:bg-slate-800'
                }`}
              >
                {studio3d.simulationRunning ? (
                  <>
                    <Pause className="w-3.5 h-3.5" />
                    Cloth Sim Active
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5" />
                    Static Preview
                  </>
                )}
              </button>

              <div className="flex items-center gap-1.5 text-xs">
                <span className="text-slate-500 whitespace-nowrap">Drape Motion</span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={studio3d.windIntensity}
                  onChange={(e) =>
                    update3D({ windIntensity: Number(e.target.value) })
                  }
                  className="w-20"
                />
              </div>
            </div>

            <div className="flex items-center gap-3 text-xs">
              <label className="flex items-center gap-1.5 cursor-pointer text-slate-700 dark:text-slate-200 whitespace-nowrap">
                <input
                  type="checkbox"
                  checked={studio3d.showSeamLines}
                  onChange={(e) => update3D({ showSeamLines: e.target.checked })}
                />
                Seam Lines
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer text-slate-700 dark:text-slate-200 whitespace-nowrap">
                <input
                  type="checkbox"
                  checked={studio3d.showAvatarMesh}
                  onChange={(e) => update3D({ showAvatarMesh: e.target.checked })}
                />
                Dress Form
              </label>
            </div>

            <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-md">
              {(
                [
                  ['front', 'Front'],
                  ['three-quarter', '3/4'],
                  ['back', 'Back'],
                  ['detail', 'Detail'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  onClick={() => applyCameraPreset(id)}
                  className={`px-2.5 py-1 text-xs font-medium rounded whitespace-nowrap ${
                    cameraPreset === id
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1">
                <Sun className="w-3.5 h-3.5 text-slate-500" />
                <select
                  value={studio3d.lightingPreset}
                  onChange={(e) =>
                    update3D({
                      lightingPreset: e.target.value as Garment3DSettings['lightingPreset'],
                    })
                  }
                  className="px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                >
                  <option value="atelier">Atelier Daylight</option>
                  <option value="studio">Soft Studio</option>
                  <option value="runway">Runway Spot</option>
                </select>
              </div>
              <button
                onClick={handleRenderSnapshot}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-slate-900 dark:bg-blue-600 text-white rounded-md hover:bg-slate-800 whitespace-nowrap"
              >
                <Camera className="w-3.5 h-3.5" />
                Render PNG
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
