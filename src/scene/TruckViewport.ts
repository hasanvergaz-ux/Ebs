import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { TruckAudioEngine } from './audio';
import { buildAxorExterior, type AxorExteriorHandles } from './buildAxorExterior';
import { buildAxorInterior, type AxorInteriorHandles } from './buildAxorInterior';
import { buildTestTrack, type TestTrackHandles } from './buildTestTrack';
import { createSkyEnvironment, type SkyEnvironmentHandles } from './environment';
import { createTruckMaterials, type TruckMaterials } from './materials';
import { projectMeshQuadToCssMatrix3d } from './screenProjection';
import {
  createTruckTextures,
  drawCarPlayScreen,
  drawLcdScreen,
  type TextureBundle,
} from './textures';
import {
  createInitialPhysicsState,
  stepTruckPhysics,
  type TruckPhysicsState,
} from './truckPhysics';
import type {
  AmbientColorMode,
  CameraMode,
  DriveMode,
  DrivingInput,
  InteriorStyle,
  LightingMode,
  SeatConfig,
  SignalMode,
  TruckTelemetry,
} from './types';

const SEAT_STORAGE_KEY = 'axor_seat_config_v7';
export const DEFAULT_SEAT_CONFIG: SeatConfig = {
  foreAft: 0.0,
  height: 0.05,
  pitchDeg: -7,
  wheelHeight: 0,
  wheelDepth: 0,
};

function loadSeatConfig(): SeatConfig {
  try {
    const raw = window.localStorage.getItem(SEAT_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SEAT_CONFIG };
    const parsed = JSON.parse(raw) as Partial<SeatConfig>;
    return {
      foreAft: THREE.MathUtils.clamp(Number(parsed.foreAft ?? 0.0), -0.18, 0.2),
      height: THREE.MathUtils.clamp(Number(parsed.height ?? 0.05), -0.14, 0.16),
      pitchDeg: THREE.MathUtils.clamp(Number(parsed.pitchDeg ?? -7), -22, 14),
      wheelHeight: THREE.MathUtils.clamp(Number(parsed.wheelHeight ?? 0), -0.1, 0.1),
      wheelDepth: THREE.MathUtils.clamp(Number(parsed.wheelDepth ?? 0), -0.1, 0.1),
    };
  } catch {
    return { ...DEFAULT_SEAT_CONFIG };
  }
}

// Reusable scratch math objects (zero GC inside animation loop)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _euler = new THREE.Euler(0, 0, 0, 'YXZ');

const IDLE_DRIVING_INPUT: DrivingInput = {
  forward: false,
  backward: false,
  left: false,
  right: false,
  handbrake: false,
  steeringWheelDeg: null,
  throttleAnalog: null,
  brakeAnalog: null,
  walkMoveX: null,
  walkMoveY: null,
};

interface WalkKeyframe {
  t: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  roll?: number;
  doorOpen?: boolean;
}

interface WalkAnimState {
  elapsed: number;
  duration: number;
  frames: WalkKeyframe[];
  triggered: Set<number>;
  endMode: CameraMode;
  bobAmp: number;
  bobFreq: number;
}

function shortestAngleLerp(a: number, b: number, t: number): number {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

export interface TruckViewportCallbacks {
  onTelemetry: (data: TruckTelemetry) => void;
  onWebglError?: () => void;
  onOpenCarPlay?: () => void;
  onSpatialVolume?: (effectiveVol: number, masterVol: number, muted: boolean) => void;
}

const DOOR_AMBIENT_HEX: Record<Exclude<AmbientColorMode, 'auto' | 'off'>, number> = {
  red: 0xff000e,
  blue: 0x0026ff,
  purple: 0x8000ff,
  cyan: 0x00e5ff,
  green: 0x00ff19,
  amber: 0xff5000,
  white: 0xf4f7fb,
};

export class TruckViewport {
  private container: HTMLElement;
  private callbacks: TruckViewportCallbacks;
  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private skyEnv: SkyEnvironmentHandles;
  private envRT: THREE.WebGLRenderTarget | null = null;

  private textures: TextureBundle;
  private mats: TruckMaterials;
  private exterior: AxorExteriorHandles;
  private interior: AxorInteriorHandles;
  private track: TestTrackHandles;
  private audio: TruckAudioEngine;

  // Lighting rig
  private sunLight: THREE.DirectionalLight;
  private fillLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private fog: THREE.Fog;

  // Simulation state
  private physics: TruckPhysicsState;
  private input: DrivingInput = {
    forward: false,
    backward: false,
    left: false,
    right: false,
    handbrake: false,
    steeringWheelDeg: null,
    throttleAnalog: null,
    brakeAnalog: null,
    walkMoveX: null,
    walkMoveY: null,
  };

  private cameraMode: CameraMode = 'orbit';
  private lightingMode: LightingMode = 'day';
  private interiorStyle: InteriorStyle = 'turkish_mod';
  private ambientColor: AmbientColorMode = 'auto';
  private footwellColor: AmbientColorMode = 'red';
  private signalMode: SignalMode = 'off';
  private headlights = false;
  private highBeams = false;
  private wipers = false;
  private sideSkirts = true;
  private doorsOpen = false;
  private sunVisorsDown = false;
  private readingLightsOn = false;
  private domeLightOn = true;
  private fridgeOpen = false;
  private grilleStrobeOn = false;
  private doorAngle = 0;
  private walkPos = new THREE.Vector3(0.06, 2.66, 1.54);
  private walkBobPhase = 0;
  private walkBobAmp = 0;
  private walkAnim: WalkAnimState | null = null;
  private isMusicPlaying = false;
  private musicVolume = 0.8;
  private musicMuted = false;
  private lastEmittedEffectiveVol = -1;
  private lastEmittedMasterVol = -1;
  private lastEmittedMuted = false;
  private lastSpatialEmitTime = 0;
  private readonly _spkWorld = new THREE.Vector3();
  private readonly _doorHaloColor = new THREE.Color();
  private carPlayOverlayEl: HTMLElement | null = null;
  private carPlayOverlayActive = false;

  // Animation timers
  private wiperPhase = 0;
  private blinkTimer = 0;
  private blinkOn = false;
  private lastLcdUpdate = 0;
  private lastTelemetryTime = 0;
  private cameraTransitionActive = false;
  private cameraTargetPos = new THREE.Vector3();
  private cameraTargetLook = new THREE.Vector3();
  private prevTruckX = 0;
  private prevTruckZ = 0;
  private sunOffsetX = 14;
  private sunOffsetY = 22;
  private sunOffsetZ = 16;
  private prevSpeedMs = 0;
  private prevHeading = 0;

  // Interior free-look yaw/pitch offsets, pinch-zoom FOV & saved seat/steering adjustment
  private isDraggingInside = false;
  private interiorYaw = 0;
  private interiorPitch = 0;
  private interiorFov = 78;
  private seatConfig: SeatConfig = loadSeatConfig();
  private lastPointerX = 0;
  private lastPointerY = 0;
  private downPointerX = 0;
  private downPointerY = 0;
  private activePointers = new Map<number, { x: number; y: number }>();
  private lastPinchDist: number | null = null;
  private isDraggingVolumeKnob = false;
  private volDragPointerId: number | null = null;
  private volDragStartY = 0;
  private volDragStartVal = 0.8;
  private volDragMoved = false;
  private raycaster = new THREE.Raycaster();
  private pointerNdc = new THREE.Vector2();

  // Loop management
  private frameId = 0;
  private frameCounter = 0;
  private lastFrameTime = performance.now();
  private disposed = false;
  private shadowDirty = true;
  private lastShadowUpdateMs = 0;
  private lastShadowX = 0;
  private lastShadowZ = 0;
  private lastShadowWiperMs = 0;
  private lastShadowDoorAngle = -1;
  private lastShadowHeave = 0;
  private lastLcdKey = '';
  private lastCarPlayMask = '';
  private lastGrilleStrobeOff = false;
  private lastTelemetryKey = '';
  private cachedSeatKey = '';
  private cachedSeatConfig: SeatConfig | null = null;

  constructor(container: HTMLElement, callbacks: TruckViewportCallbacks) {
    this.container = container;
    this.callbacks = callbacks;

    // Detect software WebGL (SwiftShader, llvmpipe, etc.) strictly for rendering cost
    this.isSoftwareGl = (() => {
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

    const width = Math.max(container.clientWidth, 1);
    const height = Math.max(container.clientHeight, 1);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 1.25)
    );
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.needsUpdate = true;
    this.renderer.domElement.style.touchAction = 'none';
    container.appendChild(this.renderer.domElement);

    // WebGL context loss/restore safety
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.handleContextRestored);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xc5d2df);
    this.fog = new THREE.Fog(0xc5d2df, 105, 480);
    this.scene.fog = this.fog;

    // Real procedural GLSL sky dome with clouds, solar glow & horizon haze
    this.skyEnv = createSkyEnvironment();
    this.scene.add(this.skyEnv.skyDome);

    // Tighter near/far ratio for sharp Z-buffer stability while safely enclosing the sky dome
    this.camera = new THREE.PerspectiveCamera(42, width / height, 0.28, 1200);
    this.camera.position.set(5.6, 2.35, 6.4);

    // OrbitControls
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.07;
    this.controls.target.set(0, 1.82, 0.55);
    this.controls.maxPolarAngle = Math.PI * 0.492;
    this.controls.minDistance = 2.0;
    this.controls.maxDistance = 32;
    this.controls.addEventListener('start', () => {
      this.cameraTransitionActive = false;
    });
    this.controls.update();

    // === 3-POINT + HEMISPHERE LIGHTING RIG ===
    this.hemiLight = new THREE.HemisphereLight(0xdceeff, 0x5c5b57, 0.85);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff1dc, 2.1);
    this.sunLight.position.set(14, 22, 16);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 58;
    const d = 9.5;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0008;
    this.sunLight.shadow.normalBias = 0.035;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.fillLight = new THREE.DirectionalLight(0xbcd8f8, 0.78);
    this.fillLight.position.set(-12, 9, -12);
    this.scene.add(this.fillLight);

    // === PROCEDURAL ASSETS, TRUCK & TEST TRACK ===
    const maxAniso = Math.min(this.renderer.capabilities.getMaxAnisotropy(), 4);
    this.textures = createTruckTextures(maxAniso);
    this.mats = createTruckMaterials(this.textures, this.isSoftwareGl);

    this.track = buildTestTrack(this.textures);
    this.scene.add(this.track.group);

    this.exterior = buildAxorExterior(this.mats, this.textures, this.isSoftwareGl);
    this.interior = buildAxorInterior(this.mats, this.textures, this.isSoftwareGl);
    this.syncDoorCardMaterials(this.interiorStyle);
    this.applySeatToMesh();
    // Ensure zero shadows ever cast or fall inside the cabin across buttons, CarPlay, dash & trim
    this.interior.group.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        obj.castShadow = false;
        obj.receiveShadow = false;
      }
    });
    [
      ...this.exterior.doorCardPanels,
      ...this.exterior.doorCardInserts,
      ...this.exterior.doorArmrests,
    ].forEach((m) => {
      m.castShadow = false;
      m.receiveShadow = false;
    });
    // Attach interior strictly inside the floating air-suspended cab!
    this.exterior.cabGroup.add(this.interior.group);
    this.scene.add(this.exterior.root);

    this.audio = new TruckAudioEngine();
    this.physics = createInitialPhysicsState();

    // Apply initial lighting mode cleanly
    this.setLightingMode('day');

    // Pre-warm shaders once on GPU devices
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Event listeners
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    this.renderer.domElement.addEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.addEventListener('wheel', this.handleWheel, { passive: false });
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    window.addEventListener('pointercancel', this.handlePointerUp);

    this.emitTelemetry();
    this.startLoop();
  }

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
    this.callbacks.onWebglError?.();
  };

  private handleContextRestored = (): void => {
    this.shadowDirty = true;
    this.renderer.shadowMap.needsUpdate = true;
  };

  private handleResize = (): void => {
    if (this.disposed) return;
    const width = Math.max(this.container.clientWidth, 1);
    const height = Math.max(this.container.clientHeight, 1);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    if (e.repeat && (e.code === 'KeyC' || e.code === 'KeyL' || e.code === 'KeyH' || e.code === 'Space' || e.code === 'KeyO' || e.code === 'KeyJ')) {
      return;
    }
    switch (e.code) {
      case 'KeyW':
      case 'ArrowUp':
        this.input.forward = true;
        break;
      case 'KeyS':
      case 'ArrowDown':
        this.input.backward = true;
        break;
      case 'KeyA':
      case 'ArrowLeft':
        this.input.left = true;
        break;
      case 'KeyD':
      case 'ArrowRight':
        this.input.right = true;
        break;
      case 'Space':
        e.preventDefault();
        this.toggleParkingBrake();
        break;
      case 'KeyC':
        this.cycleCameraMode();
        break;
      case 'KeyL':
        this.toggleHeadlights();
        break;
      case 'KeyH':
        this.triggerHorn();
        break;
      case 'KeyO':
        this.toggleDoors();
        break;
      case 'KeyQ':
        this.setSignalMode(this.signalMode === 'left' ? 'off' : 'left');
        break;
      case 'KeyE':
        this.setSignalMode(this.signalMode === 'right' ? 'off' : 'right');
        break;
      case 'KeyF':
        this.setSignalMode(this.signalMode === 'hazard' ? 'off' : 'hazard');
        break;
      case 'KeyP':
        this.toggleWipers();
        break;
      case 'Digit1':
        this.setDriveMode('R');
        break;
      case 'Digit2':
        this.setDriveMode('N');
        break;
      case 'Digit3':
        this.setDriveMode('D');
        break;
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    switch (e.code) {
      case 'KeyW':
      case 'ArrowUp':
        this.input.forward = false;
        break;
      case 'KeyS':
      case 'ArrowDown':
        this.input.backward = false;
        break;
      case 'KeyA':
      case 'ArrowLeft':
        this.input.left = false;
        break;
      case 'KeyD':
      case 'ArrowRight':
        this.input.right = false;
        break;
    }
  };

  private isFreeLookMode(): boolean {
    return (
      this.cameraMode === 'interior' ||
      this.cameraMode === 'walk' ||
      this.cameraMode === 'bed' ||
      this.cameraMode === 'ground'
    );
  }

  private hitTestScreen(
    clientX: number,
    clientY: number
  ):
    | 'carplay'
    | 'volumeknob'
    | 'gearselector'
    | 'fridge'
    | 'visor'
    | 'readinglamp'
    | 'domelamp'
    | 'hazard'
    | null {
    if (
      this.cameraMode !== 'interior' &&
      this.cameraMode !== 'cabinDetail' &&
      this.cameraMode !== 'walk' &&
      this.cameraMode !== 'bed'
    ) {
      return null;
    }
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;
    this.pointerNdc.set(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1
    );
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    if (this.raycaster.intersectObject(this.interior.volumeKnobHitTarget, false).length > 0) {
      return 'volumeknob';
    }
    if (this.raycaster.intersectObject(this.interior.carPlayScreenMesh, false).length > 0) {
      return 'carplay';
    }
    if (this.raycaster.intersectObject(this.interior.autoSelectorHitTarget, false).length > 0) {
      return 'gearselector';
    }
    if (this.raycaster.intersectObject(this.interior.hazardBtnHitTarget, false).length > 0) {
      return 'hazard';
    }
    if (this.raycaster.intersectObject(this.interior.fridgeHitTarget, false).length > 0) {
      return 'fridge';
    }
    if (this.raycaster.intersectObjects(this.interior.sunVisorHitTargets, false).length > 0) {
      return 'visor';
    }
    if (this.raycaster.intersectObjects(this.interior.readingLampHitTargets, false).length > 0) {
      return 'readinglamp';
    }
    if (this.raycaster.intersectObjects(this.interior.domeLampHitTargets, false).length > 0) {
      return 'domelamp';
    }
    return null;
  }

  private getPinchDistance(): number | null {
    if (this.activePointers.size < 2) return null;
    const pts = Array.from(this.activePointers.values());
    return Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
  }

  private setInteriorFov(nextFov: number): void {
    const clamped = THREE.MathUtils.clamp(nextFov, 32, 92);
    if (Math.abs(clamped - this.interiorFov) < 0.01) return;
    this.interiorFov = clamped;
    if (this.isFreeLookMode()) {
      this.camera.fov = clamped;
      this.camera.updateProjectionMatrix();
    }
  }

  private computeSpatialFactor(): number {
    if (
      this.cameraMode === 'interior' ||
      this.cameraMode === 'walk' ||
      this.cameraMode === 'cabinDetail'
    ) {
      return 1.0;
    }
    if (this.cameraMode === 'bed') {
      return 0.88;
    }
    this._spkWorld.set(0, 2.2, 1.75);
    this.exterior.cabGroup.localToWorld(this._spkWorld);
    const dist = this.camera.position.distanceTo(this._spkWorld);
    const doorOpenFactor = THREE.MathUtils.clamp(this.doorAngle / 0.92, 0, 1);
    const nearGain = THREE.MathUtils.lerp(0.3, 0.88, doorOpenFactor);
    const falloffScale = THREE.MathUtils.lerp(4.0, 9.5, doorOpenFactor);
    const maxDist = THREE.MathUtils.lerp(16, 30, doorOpenFactor);
    if (dist >= maxDist) return 0;
    const raw = nearGain / (1 + Math.pow(dist / falloffScale, 1.45));
    return THREE.MathUtils.clamp(raw * (1 - Math.pow(dist / maxDist, 3)), 0, 1);
  }

  private pushSpatialVolume(nowMs: number, force = false): number {
    const spatialFactor = this.computeSpatialFactor();
    const effectiveGain = this.musicMuted ? 0 : this.musicVolume * spatialFactor;
    const effectiveVol = Math.round(effectiveGain * 100);
    const masterVol = Math.round(this.musicVolume * 100);
    const changed =
      Math.abs(effectiveVol - this.lastEmittedEffectiveVol) >= 1 ||
      masterVol !== this.lastEmittedMasterVol ||
      this.musicMuted !== this.lastEmittedMuted;
    if (force || (changed && nowMs - this.lastSpatialEmitTime >= 110)) {
      this.lastEmittedEffectiveVol = effectiveVol;
      this.lastEmittedMasterVol = masterVol;
      this.lastEmittedMuted = this.musicMuted;
      this.lastSpatialEmitTime = nowMs;
      this.callbacks.onSpatialVolume?.(effectiveVol, masterVol, this.musicMuted);
    }
    return effectiveGain;
  }

  private handleWheel = (e: WheelEvent): void => {
    if (!this.isFreeLookMode()) return;
    if (
      this.cameraMode === 'interior' ||
      this.cameraMode === 'walk' ||
      this.cameraMode === 'bed' ||
      this.cameraMode === 'cabinDetail'
    ) {
      const rect = this.renderer.domElement.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        this.pointerNdc.set(
          ((e.clientX - rect.left) / rect.width) * 2 - 1,
          -((e.clientY - rect.top) / rect.height) * 2 + 1
        );
        this.raycaster.setFromCamera(this.pointerNdc, this.camera);
        if (this.raycaster.intersectObject(this.interior.volumeKnobHitTarget, false).length > 0) {
          e.preventDefault();
          const step = e.deltaY < 0 ? 0.05 : -0.05;
          const next = THREE.MathUtils.clamp(
            Math.round((this.musicVolume + step) * 100) / 100,
            0,
            1
          );
          this.musicVolume = next;
          if (step > 0 && this.musicMuted) {
            this.musicMuted = false;
          }
          this.interior.setVolumeVisual(this.musicVolume, this.musicMuted);
          this.pushSpatialVolume(performance.now(), true);
          return;
        }
      }
    }
    e.preventDefault();
    this.setInteriorFov(this.interiorFov + e.deltaY * 0.045);
  };

  private handlePointerDown = (e: PointerEvent): void => {
    this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.activePointers.size === 1) {
      this.downPointerX = e.clientX;
      this.downPointerY = e.clientY;
    }
    if (this.isFreeLookMode()) {
      if (this.activePointers.size >= 2) {
        this.lastPinchDist = this.getPinchDistance();
        this.isDraggingInside = false;
        this.isDraggingVolumeKnob = false;
        this.volDragPointerId = null;
      } else {
        this.lastPinchDist = null;
        if (this.hitTestScreen(e.clientX, e.clientY) === 'volumeknob') {
          this.isDraggingVolumeKnob = true;
          this.volDragPointerId = e.pointerId;
          this.volDragStartY = e.clientY;
          this.volDragStartVal = this.musicVolume;
          this.volDragMoved = false;
          this.isDraggingInside = false;
          try {
            this.renderer.domElement.setPointerCapture(e.pointerId);
          } catch {
            // Ignore pointer capture errors
          }
          return;
        }
        this.isDraggingInside = true;
        this.lastPointerX = e.clientX;
        this.lastPointerY = e.clientY;
      }
    }
  };

  private handlePointerMove = (e: PointerEvent): void => {
    if (this.activePointers.has(e.pointerId)) {
      this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }

    // Touch/mouse vertical drag on dashboard rotary volume knob
    if (this.isDraggingVolumeKnob && e.pointerId === this.volDragPointerId) {
      e.preventDefault();
      const dy = this.volDragStartY - e.clientY;
      if (Math.abs(dy) >= 6) {
        this.volDragMoved = true;
      }
      if (this.volDragMoved) {
        const next = THREE.MathUtils.clamp(
          Math.round((this.volDragStartVal + dy / 140) * 100) / 100,
          0,
          1
        );
        this.musicVolume = next;
        if (next > 0 && this.musicMuted) {
          this.musicMuted = false;
        }
        this.interior.setVolumeVisual(this.musicVolume, this.musicMuted);
        this.pushSpatialVolume(performance.now(), true);
      }
      return;
    }

    // Two-finger pinch-to-zoom inside cab or while walking!
    if (this.isFreeLookMode() && this.activePointers.size >= 2) {
      const dist = this.getPinchDistance();
      if (dist !== null && this.lastPinchDist !== null) {
        const delta = dist - this.lastPinchDist;
        this.setInteriorFov(this.interiorFov - delta * 0.16);
      }
      this.lastPinchDist = dist;
      return;
    }

    if (!this.isDraggingInside) {
      const hit = this.hitTestScreen(e.clientX, e.clientY);
      this.renderer.domElement.style.cursor =
        hit === 'volumeknob' ? 'ns-resize' : hit ? 'pointer' : '';
      return;
    }
    if (!this.isFreeLookMode() || this.walkAnim) return;
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    const zoomScale = this.interiorFov / 78;
    const yawLimit = this.cameraMode === 'interior' ? 2.2 : Math.PI * 10;
    this.interiorYaw =
      this.cameraMode === 'interior'
        ? THREE.MathUtils.clamp(this.interiorYaw - dx * 0.0045 * zoomScale, -yawLimit, yawLimit)
        : this.interiorYaw - dx * 0.0048 * zoomScale;
    this.interiorPitch = THREE.MathUtils.clamp(
      this.interiorPitch - dy * 0.0038 * zoomScale,
      -0.88,
      0.72
    );
  };

  private handlePointerUp = (e: PointerEvent): void => {
    const wasPinching = this.activePointers.size >= 2;
    this.activePointers.delete(e.pointerId);

    if (this.isDraggingVolumeKnob && e.pointerId === this.volDragPointerId) {
      const wasMoved = this.volDragMoved;
      this.isDraggingVolumeKnob = false;
      this.volDragPointerId = null;
      this.volDragMoved = false;
      try {
        this.renderer.domElement.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore already released capture
      }
      if (!wasMoved) {
        this.toggleMusicMute();
      }
      return;
    }

    if (this.isFreeLookMode() && this.activePointers.size === 1) {
      const remaining = Array.from(this.activePointers.values())[0];
      this.lastPinchDist = null;
      this.isDraggingInside = true;
      this.lastPointerX = remaining.x;
      this.lastPointerY = remaining.y;
      return;
    }

    if (this.activePointers.size === 0) {
      this.lastPinchDist = null;
      if (!wasPinching) {
        const moved = Math.hypot(e.clientX - this.downPointerX, e.clientY - this.downPointerY);
        if (moved < 8) {
          const hit = this.hitTestScreen(e.clientX, e.clientY);
          if (hit === 'volumeknob') {
            this.toggleMusicMute();
          } else if (hit === 'carplay') {
            this.callbacks.onOpenCarPlay?.();
          } else if (hit === 'gearselector') {
            const next: DriveMode =
              this.physics.driveMode === 'D'
                ? 'N'
                : this.physics.driveMode === 'N'
                  ? 'R'
                  : 'D';
            this.setDriveMode(next);
          } else if (hit === 'hazard') {
            this.setSignalMode(this.signalMode === 'hazard' ? 'off' : 'hazard');
          } else if (hit === 'fridge') {
            this.toggleFridge();
          } else if (hit === 'visor') {
            this.toggleSunVisors();
          } else if (hit === 'readinglamp') {
            this.toggleReadingLights();
          } else if (hit === 'domelamp') {
            this.toggleDomeLight();
          }
        }
      }
      this.isDraggingInside = false;
    }
  };

  // === PUBLIC INTERACTIVE CONTROLS ===
  public setDrivingInput(partial: Partial<DrivingInput>): void {
    Object.assign(this.input, partial);
  }

  private startWalkAnim(
    frames: WalkKeyframe[],
    endMode: CameraMode,
    bobAmp = 0.026,
    bobFreq = 8.5
  ): void {
    this.controls.enabled = false;
    this.cameraTransitionActive = false;
    this.interiorFov = 78;
    this.camera.fov = this.interiorFov;
    this.camera.near = 0.14;
    this.camera.far = 1200;
    this.camera.updateProjectionMatrix();
    this.walkAnim = {
      elapsed: 0,
      duration: frames[frames.length - 1].t,
      frames,
      triggered: new Set(),
      endMode,
      bobAmp,
      bobFreq,
    };
    this.cameraMode = endMode;
    this.emitTelemetry();
  }

  private getCurrentCabEye(): WalkKeyframe {
    if (this.cameraMode === 'walk' || this.cameraMode === 'bed' || this.cameraMode === 'ground') {
      return {
        t: 0,
        x: this.walkPos.x,
        y: this.walkPos.y,
        z: this.walkPos.z,
        yaw: this.interiorYaw,
        pitch: this.interiorPitch,
      };
    }
    return {
      t: 0,
      x: 0.58,
      y: 2.5 + this.seatConfig.height,
      z: 1.42 + this.seatConfig.foreAft,
      yaw: this.cameraMode === 'interior' ? this.interiorYaw : -0.14,
      pitch: this.cameraMode === 'interior' ? this.interiorPitch : -0.08,
    };
  }

  public startCabinWalk(): void {
    const start = this.getCurrentCabEye();
    if (this.cameraMode === 'ground') {
      this.enterTruck(true);
      return;
    }
    const targetYaw = this.cameraMode === 'bed' ? 0.0 : Math.PI * 0.88;
    this.startWalkAnim(
      [
        start,
        { t: 0.52, x: 0.14, y: 2.66, z: 1.44, yaw: targetYaw * 0.6, pitch: -0.04, roll: 0.015 },
        { t: 0.95, x: 0.04, y: 2.66, z: 1.54, yaw: targetYaw, pitch: -0.04, roll: 0 },
      ],
      'walk',
      0.025,
      9.0
    );
  }

  public sitOnBed(): void {
    if (this.cameraMode === 'ground') {
      this.enterTruck(false, true);
      return;
    }
    const start = this.getCurrentCabEye();
    this.startWalkAnim(
      [
        start,
        { t: 0.5, x: 0.1, y: 2.66, z: 1.38, yaw: Math.PI * 0.95, pitch: -0.08, roll: 0.02 },
        { t: 1.05, x: 0.0, y: 2.62, z: 1.04, yaw: Math.PI, pitch: -0.12, roll: -0.01 },
        { t: 1.52, x: 0.0, y: 2.48, z: 0.86, yaw: 0.0, pitch: -0.05, roll: 0.02 },
        { t: 1.85, x: 0.0, y: 2.38, z: 0.8, yaw: 0.0, pitch: -0.02, roll: -0.01 },
        { t: 2.08, x: 0.0, y: 2.42, z: 0.8, yaw: 0.0, pitch: -0.02, roll: 0 },
      ],
      'bed',
      0.024,
      8.0
    );
  }

  public returnToDriverSeat(): void {
    if (this.cameraMode === 'ground') {
      this.enterTruck(false, false);
      return;
    }
    const start = this.getCurrentCabEye();
    const eyeY = 2.5 + this.seatConfig.height;
    const eyeZ = 1.42 + this.seatConfig.foreAft;
    this.startWalkAnim(
      [
        start,
        { t: 0.48, x: 0.12, y: 2.65, z: 1.28, yaw: 0.0, pitch: -0.04, roll: -0.015 },
        { t: 0.96, x: 0.44, y: 2.6, z: 1.38, yaw: -0.1, pitch: -0.02, roll: 0.015 },
        { t: 1.32, x: 0.58, y: eyeY, z: eyeZ, yaw: -0.14, pitch: 0.0, roll: 0 },
      ],
      'interior',
      0.02,
      8.0
    );
  }

  public exitTruck(): void {
    if (!this.physics.parkingBrake) {
      this.physics.parkingBrake = true;
      this.audio.playAirBrakeHiss();
    }
    const start: WalkKeyframe = { ...this.getCurrentCabEye(), doorOpen: true };
    this.startWalkAnim(
      [
        start,
        // Turn and step out once left door swings wide open
        { t: 0.48, x: 0.56, y: 2.54, z: 1.44, yaw: Math.PI / 2, pitch: -0.04 },
        { t: 0.88, x: 0.92, y: 2.58, z: 1.46, yaw: Math.PI / 2 + 0.08, pitch: -0.1, roll: 0.02 },
        // Step cleanly behind the swung-open door edge (door swings out to z ≈ 1.90 at 64°)
        { t: 1.32, x: 1.36, y: 2.48, z: 1.44, yaw: Math.PI / 2 + 0.14, pitch: -0.18, roll: 0.03 },
        { t: 1.78, x: 1.78, y: 2.02, z: 1.38, yaw: Math.PI / 2 + 0.22, pitch: -0.16, roll: -0.02 },
        {
          t: 2.38,
          x: 2.58,
          y: 1.72,
          z: 1.34,
          yaw: -Math.PI / 2 - 0.18,
          pitch: 0.05,
          roll: 0,
          doorOpen: false,
        },
      ],
      'ground',
      0.03,
      9.0
    );
  }

  public enterTruck(toWalk = false, toBed = false): void {
    const start: WalkKeyframe =
      this.cameraMode === 'ground'
        ? { ...this.getCurrentCabEye(), doorOpen: true }
        : { t: 0, x: 2.58, y: 1.72, z: 1.34, yaw: -Math.PI / 2, pitch: 0.04, doorOpen: true };
    const eyeY = 2.5 + this.seatConfig.height;
    const eyeZ = 1.42 + this.seatConfig.foreAft;
    const frames: WalkKeyframe[] = [
      start,
      // Approach clear doorway behind the open door edge (z ≈ 1.38..1.46, clear of door at z ≥ 1.90)
      { t: 0.52, x: 1.94, y: 1.74, z: 1.38, yaw: -Math.PI / 2, pitch: 0.08 },
      { t: 1.02, x: 1.56, y: 2.18, z: 1.42, yaw: -Math.PI / 2 - 0.08, pitch: 0.12, roll: -0.02 },
      { t: 1.48, x: 1.18, y: 2.56, z: 1.46, yaw: -Math.PI / 2 - 0.12, pitch: 0.02, roll: 0.02 },
      {
        t: 2.02,
        x: toWalk || toBed ? 0.12 : 0.58,
        y: toWalk || toBed ? 2.66 : eyeY,
        z: toWalk || toBed ? 1.5 : eyeZ,
        yaw: toWalk ? Math.PI * 0.85 : -0.14,
        pitch: -0.02,
        roll: 0,
        doorOpen: false,
      },
    ];
    if (toBed) {
      frames.push(
        { t: 2.55, x: 0.0, y: 2.62, z: 1.04, yaw: Math.PI, pitch: -0.1 },
        { t: 3.12, x: 0.0, y: 2.42, z: 0.8, yaw: 0.0, pitch: -0.02, roll: 0 }
      );
    }
    this.startWalkAnim(frames, toBed ? 'bed' : toWalk ? 'walk' : 'interior', 0.03, 9.0);
  }

  public setCameraMode(mode: CameraMode): void {
    if (mode === 'walk') {
      this.startCabinWalk();
      return;
    }
    if (mode === 'bed') {
      this.sitOnBed();
      return;
    }
    if (mode === 'ground') {
      this.exitTruck();
      return;
    }
    this.walkAnim = null;
    this.cameraMode = mode;
    this.controls.enabled = mode !== 'interior' && mode !== 'chase';
    this.cameraTransitionActive = true;

    if (mode === 'interior') {
      this.interiorYaw = -0.14;
      this.interiorPitch = 0;
      this.interiorFov = 78;
      this.camera.fov = this.interiorFov;
      this.camera.near = 0.14;
      this.camera.far = 1200;
      this.camera.updateProjectionMatrix();
    } else if (mode === 'cabinDetail') {
      this.camera.fov = 60;
      this.camera.near = 0.14;
      this.camera.far = 1200;
      this.camera.updateProjectionMatrix();
      this.controls.minDistance = 0.2;
      this.controls.maxDistance = 4.0;
      this.cameraTargetPos.set(-0.72, 2.54, 1.24);
      this.cameraTargetLook.set(0.28, 2.08, 2.02);
    } else {
      this.camera.fov = 42;
      this.camera.near = 0.28;
      this.camera.far = 1200;
      this.camera.updateProjectionMatrix();
      this.controls.minDistance = 2.0;
      this.controls.maxDistance = 32;
      if (mode === 'orbit') {
        this.cameraTargetPos.set(5.6, 2.35, 6.4);
        this.cameraTargetLook.set(0, 1.82, 0.55);
      } else if (mode === 'front') {
        this.cameraTargetPos.set(2.3, 1.65, 6.1);
        this.cameraTargetLook.set(0, 1.6, 2.35);
      } else if (mode === 'rear') {
        this.cameraTargetPos.set(-4.6, 2.45, -5.6);
        this.cameraTargetLook.set(0, 1.45, -0.6);
      }
    }

    const isInsideNow = this.isCameraInsideCab();
    if (!isInsideNow) {
      this.shadowDirty = true;
    }
    this.interior.setExteriorRgbSuppressed(!isInsideNow);
    this.syncCabNeutralLight();
    this.emitTelemetry();
  }

  private isCameraInsideCab(): boolean {
    return (
      this.cameraMode === 'interior' ||
      this.cameraMode === 'cabinDetail' ||
      this.cameraMode === 'walk' ||
      this.cameraMode === 'bed'
    );
  }

  public cycleCameraMode(): void {
    const order: CameraMode[] = ['orbit', 'interior', 'cabinDetail', 'chase', 'front', 'rear'];
    const idx = (order.indexOf(this.cameraMode) + 1) % order.length;
    this.setCameraMode(order[idx]);
  }

  public setLightingMode(mode: LightingMode): void {
    this.lightingMode = mode;
    this.shadowDirty = true;
    const { sunPos, fogColor } = this.skyEnv.applyMode(mode);
    if (this.scene.background instanceof THREE.Color) {
      this.scene.background.setHex(fogColor);
    } else {
      this.scene.background = new THREE.Color(fogColor);
    }
    this.fog.color.setHex(fogColor);

    // Bake realistic outdoor environment map from our procedural sky dome so chrome & paint reflect real sky!
    if (this.envRT) {
      this.envRT.dispose();
    }
    this.envRT = this.skyEnv.bakeEnvMap(this.renderer, mode);
    this.scene.environment = this.envRT.texture;

    this.sunOffsetX = sunPos.x;
    this.sunOffsetY = sunPos.y;
    this.sunOffsetZ = sunPos.z;
    if (mode === 'day') {
      this.fog.near = 105;
      this.fog.far = 480;
      this.sunLight.color.setHex(0xfff2de);
      this.sunLight.intensity = 2.25;
      this.sunLight.position.set(this.physics.x + sunPos.x, sunPos.y, this.physics.z + sunPos.z);
      this.sunLight.target.position.set(this.physics.x, 1.0, this.physics.z);
      this.sunLight.target.updateMatrixWorld();
      this.fillLight.color.setHex(0xbcd8f8);
      this.fillLight.intensity = 0.78;
      this.hemiLight.color.setHex(0xd6e9ff);
      this.hemiLight.groundColor.setHex(0x4b4f54);
      this.hemiLight.intensity = 0.86;
      this.renderer.toneMappingExposure = 1.04;
      this.exterior.roofSignMat.emissiveIntensity = 0.95;
      this.mats.interiorDomeGlow.emissiveIntensity = 0.0;
    } else if (mode === 'sunset') {
      this.fog.near = 85;
      this.fog.far = 410;
      this.sunLight.color.setHex(0xffb46e);
      this.sunLight.intensity = 2.35;
      this.sunLight.position.set(this.physics.x + sunPos.x, sunPos.y, this.physics.z + sunPos.z);
      this.sunLight.target.position.set(this.physics.x, 1.0, this.physics.z);
      this.sunLight.target.updateMatrixWorld();
      this.fillLight.color.setHex(0x889bc6);
      this.fillLight.intensity = 0.82;
      this.hemiLight.color.setHex(0xffcaa0);
      this.hemiLight.groundColor.setHex(0x3f3430);
      this.hemiLight.intensity = 0.74;
      this.renderer.toneMappingExposure = 1.06;
      this.exterior.roofSignMat.emissiveIntensity = 1.35;
      this.mats.interiorDomeGlow.emissiveIntensity = 0.55;
    } else {
      this.fog.near = 65;
      this.fog.far = 310;
      this.sunLight.color.setHex(0x9ab8e8);
      this.sunLight.intensity = 0.62;
      this.sunLight.position.set(this.physics.x + sunPos.x, sunPos.y, this.physics.z + sunPos.z);
      this.sunLight.target.position.set(this.physics.x, 1.0, this.physics.z);
      this.sunLight.target.updateMatrixWorld();
      this.fillLight.color.setHex(0x304568);
      this.fillLight.intensity = 0.48;
      this.hemiLight.color.setHex(0x2b3e5c);
      this.hemiLight.groundColor.setHex(0x11151b);
      this.hemiLight.intensity = 0.44;
      this.renderer.toneMappingExposure = 1.14;
      this.exterior.roofSignMat.emissiveIntensity = 1.85;
      this.mats.interiorDomeGlow.emissiveIntensity = 1.45;
      if (!this.headlights) {
        this.headlights = true;
      }
    }
    this.syncCabNeutralLight();
    this.syncLightMaterials();
    this.emitTelemetry();
  }

  private syncDoorCardMaterials(style: InteriorStyle): void {
    const isTaba = style === 'tan_quilted';
    const isTurkish = style === 'turkish_mod';
    const panelMat = isTaba ? this.mats.tabaDark : this.mats.dashDark;
    const insertMat = isTaba
      ? this.mats.tabaCognac
      : isTurkish
        ? this.mats.redVelvet
        : style === 'blue_plush'
          ? this.mats.tanLeather
          : this.mats.factoryFabric;
    const armMat = isTaba
      ? this.mats.tabaCognac
      : isTurkish
        ? this.mats.dashDark
        : this.mats.dashTrimGrey;
    this.exterior.doorCardPanels.forEach((m) => (m.material = panelMat));
    this.exterior.doorCardInserts.forEach((m) => (m.material = insertMat));
    this.exterior.doorArmrests.forEach((m) => (m.material = armMat));
  }

  public setInteriorStyle(style: InteriorStyle): void {
    this.interiorStyle = style;
    this.interior.setInteriorStyle(style);
    this.syncDoorCardMaterials(style);
    this.emitTelemetry();
  }

  public setDriveMode(mode: DriveMode): void {
    if (this.physics.driveMode === mode) return;
    this.physics.driveMode = mode;
    this.physics.gear = mode === 'R' ? -1 : mode === 'N' ? 0 : Math.max(1, this.physics.gear);
    this.interior.setDriveMode(mode);
    this.audio.playAirBrakeHiss();
    this.emitTelemetry();
  }

  private syncCabNeutralLight(): void {
    const inside = this.isCameraInsideCab();
    if (!this.domeLightOn || !inside) {
      this.exterior.cabInteriorPointLight.intensity = 0;
      this.exterior.cabInteriorPointLight.visible = false;
      return;
    }
    this.exterior.cabInteriorPointLight.visible = true;
    const rgbActive = this.ambientColor !== 'off';
    if (this.lightingMode === 'day') {
      this.exterior.cabInteriorPointLight.intensity = rgbActive ? 0.55 : 0.85;
    } else if (this.lightingMode === 'sunset') {
      this.exterior.cabInteriorPointLight.intensity = rgbActive ? 0.62 : 1.05;
    } else {
      this.exterior.cabInteriorPointLight.intensity = rgbActive ? 0.68 : 1.9;
    }
  }

  public setAmbientColor(mode: AmbientColorMode): void {
    this.ambientColor = mode;
    this.interior.setAmbientColor(mode);
    this.syncCabNeutralLight();
    this.emitTelemetry();
  }

  public setFootwellColor(mode: AmbientColorMode): void {
    this.footwellColor = mode;
    this.interior.setFootwellColor(mode);
    this.emitTelemetry();
  }

  public setMusicVolume(vol01: number): void {
    this.musicVolume = THREE.MathUtils.clamp(vol01, 0, 1);
    if (this.musicVolume > 0 && this.musicMuted) {
      this.musicMuted = false;
    }
    this.interior.setVolumeVisual(this.musicVolume, this.musicMuted);
    this.pushSpatialVolume(performance.now(), true);
  }

  public toggleMusicMute(): void {
    this.musicMuted = !this.musicMuted;
    this.interior.setVolumeVisual(this.musicVolume, this.musicMuted);
    this.pushSpatialVolume(performance.now(), true);
  }

  public setCarPlayTrack(title: string | null): void {
    this.isMusicPlaying = Boolean(title);
    if (title) {
      // Paint backing CarPlay display solid black while live video sits on it
      // so zero green/colored dock icons peek around the borders or behind cutouts!
      this.textures.carPlayCtx.fillStyle = '#05070a';
      this.textures.carPlayCtx.fillRect(
        0,
        0,
        this.textures.carPlayCanvas.width,
        this.textures.carPlayCanvas.height
      );
    } else {
      drawCarPlayScreen(
        this.textures.carPlayCtx,
        this.textures.carPlayCanvas.width,
        this.textures.carPlayCanvas.height,
        null
      );
    }
    this.textures.carPlayTexture.needsUpdate = true;
    this.pushSpatialVolume(performance.now(), true);
  }

  public setCarPlayOverlayElement(el: HTMLElement | null): void {
    if (this.carPlayOverlayEl && this.carPlayOverlayEl !== el) {
      this.carPlayOverlayEl.style.transform = 'none';
      this.carPlayOverlayEl.style.maskImage = 'none';
      this.carPlayOverlayEl.style.webkitMaskImage = 'none';
    }
    this.lastCarPlayMask = '';
    this.carPlayOverlayEl = el;
    if (el && !this.carPlayOverlayActive) {
      el.style.opacity = '0';
      el.style.visibility = 'hidden';
    }
  }

  public setCarPlayOverlayActive(active: boolean): void {
    this.carPlayOverlayActive = active;
    if (!active) {
      this.lastCarPlayMask = '';
    }
    if (this.carPlayOverlayEl && !active) {
      this.carPlayOverlayEl.style.transform = 'none';
      this.carPlayOverlayEl.style.maskImage = 'none';
      this.carPlayOverlayEl.style.webkitMaskImage = 'none';
      this.carPlayOverlayEl.style.opacity = '0';
      this.carPlayOverlayEl.style.visibility = 'hidden';
    }
  }

  public toggleSideSkirts(): void {
    this.sideSkirts = !this.sideSkirts;
    this.exterior.sideSkirtsGroup.visible = this.sideSkirts;
    this.emitTelemetry();
  }

  public toggleDoors(): void {
    this.doorsOpen = !this.doorsOpen;
    this.emitTelemetry();
  }

  public toggleSunVisors(): void {
    this.sunVisorsDown = !this.sunVisorsDown;
    this.interior.setSunVisorsDown(this.sunVisorsDown);
    this.emitTelemetry();
  }

  public toggleReadingLights(): void {
    this.readingLightsOn = !this.readingLightsOn;
    this.interior.setReadingLightsOn(this.readingLightsOn);
    this.emitTelemetry();
  }

  public toggleDomeLight(): void {
    this.domeLightOn = !this.domeLightOn;
    this.interior.setDomeLightOn(this.domeLightOn);
    this.syncCabNeutralLight();
  }

  public toggleFridge(): void {
    this.fridgeOpen = !this.fridgeOpen;
    this.interior.setFridgeOpen(this.fridgeOpen);
    this.emitTelemetry();
  }

  public toggleGrilleStrobe(): void {
    this.grilleStrobeOn = !this.grilleStrobeOn;
    this.emitTelemetry();
  }

  public toggleHeadlights(): void {
    if (!this.headlights) {
      this.headlights = true;
      this.highBeams = false;
    } else if (!this.highBeams) {
      this.highBeams = true;
    } else {
      this.headlights = false;
      this.highBeams = false;
    }
    this.syncLightMaterials();
    this.emitTelemetry();
  }

  public setSignalMode(mode: SignalMode): void {
    this.signalMode = mode;
    this.blinkTimer = 0;
    this.blinkOn = mode !== 'off';
    this.emitTelemetry();
  }

  public toggleWipers(): void {
    this.wipers = !this.wipers;
    this.emitTelemetry();
  }

  public toggleParkingBrake(): void {
    this.physics.parkingBrake = !this.physics.parkingBrake;
    this.audio.playAirBrakeHiss();
    this.emitTelemetry();
  }

  public toggleAudio(): void {
    this.audio.toggle();
    this.emitTelemetry();
  }

  public triggerHorn(): void {
    if (!this.audio.isEnabled()) {
      this.audio.enable();
    }
    this.audio.playHorn(true);
    this.emitTelemetry();
  }

  public setSeatConfig(partial: Partial<SeatConfig>): void {
    this.seatConfig = {
      foreAft: THREE.MathUtils.clamp(partial.foreAft ?? this.seatConfig.foreAft, -0.18, 0.2),
      height: THREE.MathUtils.clamp(partial.height ?? this.seatConfig.height, -0.14, 0.16),
      pitchDeg: THREE.MathUtils.clamp(partial.pitchDeg ?? this.seatConfig.pitchDeg, -22, 14),
      wheelHeight: THREE.MathUtils.clamp(
        partial.wheelHeight ?? this.seatConfig.wheelHeight,
        -0.1,
        0.1
      ),
      wheelDepth: THREE.MathUtils.clamp(
        partial.wheelDepth ?? this.seatConfig.wheelDepth,
        -0.1,
        0.1
      ),
    };
    this.applySeatToMesh();
    try {
      window.localStorage.setItem(SEAT_STORAGE_KEY, JSON.stringify(this.seatConfig));
    } catch {
      // Ignore storage quota errors
    }
    this.emitTelemetry();
  }

  public resetSeatConfig(): void {
    this.interiorYaw = -0.14;
    this.interiorPitch = 0;
    this.setInteriorFov(78);
    this.setSeatConfig({ ...DEFAULT_SEAT_CONFIG });
  }

  private applySeatToMesh(): void {
    this.interior.driverSeatGroup.position.set(
      0.58,
      1.4 + this.seatConfig.height,
      1.48 + this.seatConfig.foreAft
    );
    this.interior.steeringColumnPivot.position.set(
      0.58,
      2.23 + this.seatConfig.wheelHeight,
      1.92 + this.seatConfig.wheelDepth
    );
  }

  public resetTruck(): void {
    const keepPark = this.physics.parkingBrake;
    this.physics = createInitialPhysicsState();
    this.physics.parkingBrake = keepPark;
    this.interior.setDriveMode(this.physics.driveMode);
    this.prevTruckX = 0;
    this.prevTruckZ = 0;
    this.prevSpeedMs = 0;
    this.prevHeading = 0;
    this.setCameraMode(this.cameraMode);
    this.emitTelemetry();
  }

  private syncLightMaterials(): void {
    const spotInt = this.headlights ? (this.highBeams ? 115 : 58) : 0;
    this.exterior.headlightLeftSpot.visible = this.headlights;
    this.exterior.headlightRightSpot.visible = this.headlights;
    this.exterior.headlightLeftSpot.intensity = spotInt;
    this.exterior.headlightRightSpot.intensity = spotInt;
    this.mats.headlightGlass.emissiveIntensity = this.headlights
      ? this.highBeams
        ? 0.55
        : 0.3
      : 0.04;
    this.mats.headlightProjector.emissiveIntensity = this.headlights
      ? this.highBeams
        ? 2.8
        : 2.0
      : 0.05;
    this.mats.headlightHighBeam.emissiveIntensity = this.headlights
      ? this.highBeams
        ? 3.1
        : 0.55
      : 0.04;
    this.mats.headlightDrl.emissiveIntensity = this.headlights ? 1.85 : 0.48;
    this.mats.fogLightGlass.emissiveIntensity = this.headlights ? 1.25 : 0.04;
    this.mats.taillightGlass.emissiveIntensity = this.headlights ? 0.65 : 0.12;
    this.mats.markerAmber.emissiveIntensity = this.headlights ? 1.45 : 0.38;
    this.interior.highBeamIndicatorMat.emissiveIntensity = this.highBeams ? 2.0 : 0.0;
  }

  private emitTelemetry(force = false): void {
    const p = this.physics;
    const speedKmh = Math.abs(p.speedMs * 3.6);
    const steerDeg = THREE.MathUtils.radToDeg(p.steerAngle);
    const headingDeg = THREE.MathUtils.radToDeg(p.heading);
    const s = this.seatConfig;
    const seatKey = `${s.foreAft.toFixed(3)}|${s.height.toFixed(3)}|${s.pitchDeg.toFixed(1)}|${s.wheelHeight.toFixed(3)}|${s.wheelDepth.toFixed(3)}`;
    if (seatKey !== this.cachedSeatKey || !this.cachedSeatConfig) {
      this.cachedSeatKey = seatKey;
      this.cachedSeatConfig = { ...s };
    }
    const audioEnabled = this.audio.isEnabled();
    const key = [
      Math.round(speedKmh * 2),
      Math.round(p.rpm / 20),
      p.gear,
      p.driveMode,
      this.ambientColor,
      this.footwellColor,
      Math.round(steerDeg),
      Math.round(p.steeringWheelDeg),
      Math.round(p.throttle * 20),
      Math.round(p.brake * 20),
      p.parkingBrake ? 1 : 0,
      this.headlights ? 1 : 0,
      this.highBeams ? 1 : 0,
      this.wipers ? 1 : 0,
      this.signalMode,
      this.sideSkirts ? 1 : 0,
      this.interiorStyle,
      this.lightingMode,
      this.cameraMode,
      audioEnabled ? 1 : 0,
      this.doorsOpen ? 1 : 0,
      this.sunVisorsDown ? 1 : 0,
      this.readingLightsOn ? 1 : 0,
      this.fridgeOpen ? 1 : 0,
      this.grilleStrobeOn ? 1 : 0,
      Math.round(p.odometerKm * 10),
      Math.round(p.fuelPct),
      Math.round(p.coolantTempC),
      Math.round(p.airPressureBar * 10),
      seatKey,
      Math.round(p.x * 2),
      Math.round(p.z * 2),
      Math.round(headingDeg),
    ].join('|');

    if (!force && key === this.lastTelemetryKey) return;
    this.lastTelemetryKey = key;

    this.callbacks.onTelemetry({
      speedKmh,
      rpm: p.rpm,
      gear: p.gear,
      driveMode: p.driveMode,
      ambientColor: this.ambientColor,
      footwellColor: this.footwellColor,
      steeringDeg: steerDeg,
      steeringWheelDeg: p.steeringWheelDeg,
      throttle: p.throttle,
      brake: p.brake,
      parkingBrake: p.parkingBrake,
      headlights: this.headlights,
      highBeams: this.highBeams,
      wipers: this.wipers,
      signal: this.signalMode,
      sideSkirts: this.sideSkirts,
      interiorStyle: this.interiorStyle,
      lightingMode: this.lightingMode,
      cameraMode: this.cameraMode,
      audioEnabled,
      doorsOpen: this.doorsOpen,
      sunVisorsDown: this.sunVisorsDown,
      readingLightsOn: this.readingLightsOn,
      fridgeOpen: this.fridgeOpen,
      grilleStrobeOn: this.grilleStrobeOn,
      odometerKm: p.odometerKm,
      fuelPct: p.fuelPct,
      coolantTempC: p.coolantTempC,
      airPressureBar: p.airPressureBar,
      seatConfig: this.cachedSeatConfig,
      truckX: p.x,
      truckZ: p.z,
      headingDeg,
    });
  }

  private startLoop(): void {
    this.lastFrameTime = performance.now();
    const tick = () => {
      if (this.disposed) return;
      const now = performance.now();
      const dt = Math.min((now - this.lastFrameTime) / 1000, 0.05);
      this.lastFrameTime = now;

      this.frameCounter++;
      this.update(dt, now);
      if (this.shadowDirty && !this.isSoftwareGl && !this.isCameraInsideCab()) {
        this.renderer.shadowMap.needsUpdate = true;
        this.shadowDirty = false;
        this.lastShadowUpdateMs = now;
      }
      // Keep sky dome perfectly centered on the active camera so it never clips or drifts
      this.skyEnv.skyDome.position.copy(this.camera.position);
      this.renderer.render(this.scene, this.camera);

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };
    this.frameId = requestAnimationFrame(tick);
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (gl.isContextLost?.()) {
      this.frameId = window.setTimeout(cb, 250);
      return;
    }
    const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      if (gl.isContextLost?.()) {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 250);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private update(dt: number, now: number): void {
    const p = this.physics;
    const isOnFoot =
      this.cameraMode === 'walk' ||
      this.cameraMode === 'bed' ||
      this.cameraMode === 'ground' ||
      this.walkAnim !== null;
    stepTruckPhysics(p, isOnFoot ? IDLE_DRIVING_INPUT : this.input, dt);

    // Move truck root & keep shadow frustum centered on truck
    this.exterior.root.position.set(p.x, 0, p.z);
    this.exterior.root.rotation.y = p.heading;

    // Sprung chassis heave, pitch & roll over speed bumps
    this.exterior.chassisGroup.position.y = p.chassisHeaveY;
    this.exterior.chassisGroup.rotation.x = p.chassisPitch;
    this.exterior.chassisGroup.rotation.z = p.chassisRoll;

    // Signature floating air-suspended Axor cab pitch & roll!
    this.exterior.cabGroup.rotation.x = p.cabPitch;
    this.exterior.cabGroup.rotation.z = p.cabRoll;

    // Ground contact shadow follows truck position & heading (sits cleanly above road stripes!)
    this.track.contactShadowPlane.position.set(p.x, 0.038 + Math.max(0, p.chassisHeaveY * 0.25), p.z);
    this.track.contactShadowPlane.rotation.z = p.heading;

    // Gentle sky cloud drift (position is locked to camera directly before render)
    this.skyEnv.uniforms.uTime.value = now * 0.001;

    // Keep shadow-casting sun rig texel-snapped on the truck so shadows never drift, crawl or shimmer!
    const dx = p.x - this.prevTruckX;
    const dz = p.z - this.prevTruckZ;
    this.prevTruckX = p.x;
    this.prevTruckZ = p.z;
    const texelWorld = (9.5 * 2) / 1024;
    const snapX = Math.round(p.x / texelWorld) * texelWorld;
    const snapZ = Math.round(p.z / texelWorld) * texelWorld;
    this.sunLight.position.set(
      snapX + this.sunOffsetX,
      this.sunOffsetY,
      snapZ + this.sunOffsetZ
    );
    this.sunLight.target.position.set(snapX, 1.0, snapZ);
    this.sunLight.target.updateMatrixWorld();

    // Independent 4-wheel vertical travel (subtract chassis heave/pitch/roll contribution at each corner)
    const sinPitch = Math.sin(p.chassisPitch);
    const sinRoll = Math.sin(p.chassisRoll);
    const flLocalY = THREE.MathUtils.clamp(
      p.wheelOffsetY[0] - (p.chassisHeaveY + 1.04 * sinRoll - 1.45 * sinPitch),
      -0.22,
      0.28
    );
    const frLocalY = THREE.MathUtils.clamp(
      p.wheelOffsetY[1] - (p.chassisHeaveY + -1.04 * sinRoll - 1.45 * sinPitch),
      -0.22,
      0.28
    );
    const rlLocalY = THREE.MathUtils.clamp(
      p.wheelOffsetY[2] - (p.chassisHeaveY + 0.92 * sinRoll - -2.15 * sinPitch),
      -0.22,
      0.28
    );
    const rrLocalY = THREE.MathUtils.clamp(
      p.wheelOffsetY[3] - (p.chassisHeaveY + -0.92 * sinRoll - -2.15 * sinPitch),
      -0.22,
      0.28
    );
    this.exterior.wheelFLPivot.position.y = 0.52 + flLocalY;
    this.exterior.wheelFRPivot.position.y = 0.52 + frLocalY;
    this.exterior.wheelRLSpin.position.y = 0.52 + rlLocalY;
    this.exterior.wheelRRSpin.position.y = 0.52 + rrLocalY;

    // Wheel steering & spinning
    this.exterior.wheelFLPivot.rotation.y = p.steerAngle;
    this.exterior.wheelFRPivot.rotation.y = p.steerAngle;
    this.exterior.wheelFLSpin.rotation.x = p.wheelSpin;
    this.exterior.wheelFRSpin.rotation.x = p.wheelSpin;
    this.exterior.wheelRLSpin.rotation.x = p.wheelSpin;
    this.exterior.wheelRRSpin.rotation.x = p.wheelSpin;

    // Opening doors smooth damping (wide 64° swing for clean doorway entry/exit!)
    const targetDoorAngle = this.doorsOpen ? 1.12 : 0;
    this.doorAngle = THREE.MathUtils.damp(this.doorAngle, targetDoorAngle, 6.2, dt);
    this.exterior.doorLeftPivot.rotation.y = -this.doorAngle;
    this.exterior.doorRightPivot.rotation.y = this.doorAngle;

    // Animated 900-degree steering wheel (1:1 synced with touch wheel), pedals, gear shifter & parking brake lever inside cab!
    this.interior.steeringWheelPivot.rotation.z = THREE.MathUtils.degToRad(p.steeringWheelDeg);
    this.interior.throttlePedalPivot.rotation.x = -p.throttle * 0.28;
    this.interior.brakePedalPivot.rotation.x = -p.brake * 0.25;
    this.interior.clutchPedalPivot.rotation.x = -p.clutch * 0.3;
    this.interior.handbrakeLeverPivot.rotation.x = p.parkingBrake ? 0.42 : 0.0;

    // Smooth automatic R / N / D lever movement inside booted selector beside handbrake
    const targetStickX = p.driveMode === 'R' ? -0.24 : p.driveMode === 'D' ? 0.24 : 0.0;
    this.interior.gearStickPivot.rotation.x = THREE.MathUtils.damp(
      this.interior.gearStickPivot.rotation.x,
      targetStickX,
      12,
      dt
    );
    this.interior.gearStickPivot.rotation.z = 0;

    // Live 3D Instrument Cluster Needles (looking toward +Z, -2.356 rad = bottom-left, +2.356 rad = bottom-right)
    const speedRatio = THREE.MathUtils.clamp((Math.abs(p.speedMs) * 3.6) / 125, 0, 1);
    this.interior.speedNeedlePivot.rotation.z = -2.356 + speedRatio * 4.712;
    const rpmRatio = THREE.MathUtils.clamp(p.rpm / 3000, 0, 1);
    this.interior.rpmNeedlePivot.rotation.z = -2.356 + rpmRatio * 4.712;

    const isInside = this.isCameraInsideCab();
    // Dirty-check exterior shadow map updates aligned to shadow texels (zero blinking/stepping while moving, skipped inside cab)
    if (!isInside) {
      const moved =
        Math.abs(snapX - this.lastShadowX) > texelWorld * 0.5 ||
        Math.abs(snapZ - this.lastShadowZ) > texelWorld * 0.5;
      const doorMoved = Math.abs(this.doorAngle - this.lastShadowDoorAngle) > 0.005;
      const heaveMoved = Math.abs(p.chassisHeaveY - this.lastShadowHeave) > 0.006;
      const wiperTick = this.wipers && now - this.lastShadowWiperMs >= 45;
      if (moved || doorMoved || heaveMoved || wiperTick) {
        this.shadowDirty = true;
        this.lastShadowX = snapX;
        this.lastShadowZ = snapZ;
        this.lastShadowDoorAngle = this.doorAngle;
        this.lastShadowHeave = p.chassisHeaveY;
        if (wiperTick) this.lastShadowWiperMs = now;
      }
    }

    // Live pendulum & fringe physics for dashboard tassels, valance pom-poms, and Areon X mirror freshener
    // Only mutate vertex buffers when inside cab so exterior cameras stay locked at 60 FPS!
    const safeDt = Math.max(dt, 0.004);
    const accelLong = THREE.MathUtils.clamp((p.speedMs - this.prevSpeedMs) / safeDt, -14, 14);
    let dHead = p.heading - this.prevHeading;
    if (dHead > Math.PI) dHead -= Math.PI * 2;
    if (dHead < -Math.PI) dHead += Math.PI * 2;
    const yawRate = dHead / safeDt;
    const accelLat = THREE.MathUtils.clamp(p.speedMs * yawRate, -14, 14);
    this.prevSpeedMs = p.speedMs;
    this.prevHeading = p.heading;
    if (isInside) {
      this.interior.updateSwingingPhysics(
        dt,
        now * 0.001,
        accelLong,
        accelLat,
        p.speedMs,
        p.rpm,
        p.cabPitch,
        p.cabRoll
      );
    }
    const timeSec = now * 0.001;
    const effectiveGain = this.pushSpatialVolume(now);
    const activeDoorGain = this.isMusicPlaying ? effectiveGain : 0;
    this.interior.setExteriorRgbSuppressed(!isInside);
    this.interior.updateCabinEffects(timeSec, this.isMusicPlaying, effectiveGain);

    // Animate sealed red/blue grille & chin LED çakar plates at a realistic, not-too-fast tempo
    if (this.grilleStrobeOn) {
      this.lastGrilleStrobeOff = false;
      const phase = (timeSec * 0.85) % 1.0;
      const pulseCurve = (p: number, start: number, end: number): number => {
        if (p < start || p > end) return 0;
        const fade = 0.018;
        if (p < start + fade) return (p - start) / fade;
        if (p > end - fade) return (end - p) / fade;
        return 1;
      };
      const redLevel = Math.max(
        pulseCurve(phase, 0.02, 0.16),
        pulseCurve(phase, 0.22, 0.36)
      );
      const blueLevel = Math.max(
        pulseCurve(phase, 0.52, 0.66),
        pulseCurve(phase, 0.72, 0.86)
      );
      const nightBoost = this.lightingMode === 'night' ? 1.0 : 0.72;

      const redPlates = this.exterior.grilleStrobeRedPlateMats;
      for (let i = 0; i < redPlates.length; i++) {
        redPlates[i].color.setRGB(
          0.16 + redLevel * 0.84,
          0.02 + redLevel * 0.04,
          0.04 + redLevel * 0.05,
          THREE.SRGBColorSpace
        );
      }
      const redDiodes = this.exterior.grilleStrobeRedDiodeMats;
      for (let i = 0; i < redDiodes.length; i++) {
        redDiodes[i].color.setRGB(
          0.29 + redLevel * 0.71,
          0.04 + redLevel * 0.32,
          0.07 + redLevel * 0.28,
          THREE.SRGBColorSpace
        );
      }
      const redHalos = this.exterior.grilleStrobeRedHaloMats;
      const redOpacity = redLevel * 0.58 * nightBoost;
      for (let i = 0; i < redHalos.length; i++) {
        redHalos[i].opacity = redOpacity;
      }

      const bluePlates = this.exterior.grilleStrobeBluePlateMats;
      for (let i = 0; i < bluePlates.length; i++) {
        bluePlates[i].color.setRGB(
          0.02 + blueLevel * 0.04,
          0.08 + blueLevel * 0.34,
          0.19 + blueLevel * 0.81,
          THREE.SRGBColorSpace
        );
      }
      const blueDiodes = this.exterior.grilleStrobeBlueDiodeMats;
      for (let i = 0; i < blueDiodes.length; i++) {
        blueDiodes[i].color.setRGB(
          0.05 + blueLevel * 0.34,
          0.16 + blueLevel * 0.62,
          0.35 + blueLevel * 0.65,
          THREE.SRGBColorSpace
        );
      }
      const blueHalos = this.exterior.grilleStrobeBlueHaloMats;
      const blueOpacity = blueLevel * 0.58 * nightBoost;
      for (let i = 0; i < blueHalos.length; i++) {
        blueHalos[i].opacity = blueOpacity;
      }
    } else if (!this.lastGrilleStrobeOff) {
      this.lastGrilleStrobeOff = true;
      const redPlates = this.exterior.grilleStrobeRedPlateMats;
      for (let i = 0; i < redPlates.length; i++) redPlates[i].color.setHex(0x2a060a);
      const redDiodes = this.exterior.grilleStrobeRedDiodeMats;
      for (let i = 0; i < redDiodes.length; i++) redDiodes[i].color.setHex(0x4b0b12);
      const redHalos = this.exterior.grilleStrobeRedHaloMats;
      for (let i = 0; i < redHalos.length; i++) redHalos[i].opacity = 0;
      const bluePlates = this.exterior.grilleStrobeBluePlateMats;
      for (let i = 0; i < bluePlates.length; i++) bluePlates[i].color.setHex(0x061530);
      const blueDiodes = this.exterior.grilleStrobeBlueDiodeMats;
      for (let i = 0; i < blueDiodes.length; i++) blueDiodes[i].color.setHex(0x0d2858);
      const blueHalos = this.exterior.grilleStrobeBlueHaloMats;
      for (let i = 0; i < blueHalos.length; i++) blueHalos[i].opacity = 0;
    }
    this.exterior.doorRgbLedStripMat.color.setHex(
      this.ambientColor === 'off' ? 0x282d36 : 0xffffff
    );
    for (let i = 0; i < this.exterior.doorSpeakerHaloMats.length; i++) {
      const mat = this.exterior.doorSpeakerHaloMats[i];
      if (this.ambientColor === 'off') {
        mat.color.setHex(0x1a1e24);
      } else {
        if (this.ambientColor === 'auto') {
          const hue = (timeSec * 0.045 + i * 0.35 + 0.18) % 1;
          this._doorHaloColor.setHSL(hue, 1.0, 0.5);
        } else {
          this._doorHaloColor.setHex(DOOR_AMBIENT_HEX[this.ambientColor]);
        }
        mat.color.copy(this._doorHaloColor);
      }
    }
    for (let i = 0; i < this.exterior.doorSpeakerCones.length; i++) {
      const cone = this.exterior.doorSpeakerCones[i];
      const baseZ = Number(cone.userData.baseZ ?? -0.002);
      const ph = Number(cone.userData.phase ?? 0);
      const kick =
        activeDoorGain > 0.02
          ? Math.pow(Math.max(0, Math.sin(timeSec * 9.2 + ph * Math.PI * 2)), 3) *
            0.009 *
            activeDoorGain
          : 0;
      cone.position.z = baseZ + kick;
    }
    for (let i = 0; i < this.exterior.doorSpeakerSpinners.length; i++) {
      const spinner = this.exterior.doorSpeakerSpinners[i];
      const spinDir = Number(spinner.userData.spinDir ?? 1);
      const speed = activeDoorGain > 0.02 ? 2.2 + activeDoorGain * 4.8 : 0.35;
      spinner.rotation.z = timeSec * speed * spinDir;
    }
    this.interior.updateCabinRealism(dt, now * 0.001, {
      speedKmh: Math.abs(p.speedMs * 3.6),
      gear: p.gear,
      headlights: this.headlights,
      highBeams: this.highBeams,
      wipers: this.wipers,
      signal: this.signalMode,
      blinkOn: this.blinkOn,
      skipScreens: !isInside,
    });

    // Parking brake & brake light illumination
    this.interior.parkBrakeIndicatorMat.emissiveIntensity = p.parkingBrake ? 1.8 : 0.0;
    this.mats.brakeGlow.emissiveIntensity =
      p.brake > 0.15 || p.parkingBrake ? 2.2 : this.headlights ? 0.35 : 0.1;
    this.mats.reverseGlow.emissiveIntensity = p.gear === -1 ? 1.8 : 0.0;

    // Turn signals / hazard blinking
    if (this.signalMode !== 'off') {
      this.blinkTimer += dt;
      if (this.blinkTimer >= 0.48) {
        this.blinkTimer = 0;
        this.blinkOn = !this.blinkOn;
        this.audio.playBlinkClick(this.blinkOn);
      }
    } else {
      this.blinkOn = false;
    }
    const leftBlink = this.blinkOn && (this.signalMode === 'left' || this.signalMode === 'hazard');
    const rightBlink = this.blinkOn && (this.signalMode === 'right' || this.signalMode === 'hazard');
    this.mats.signalLeft.emissiveIntensity = leftBlink ? 2.4 : 0.0;
    this.mats.signalRight.emissiveIntensity = rightBlink ? 2.4 : 0.0;
    this.interior.turnSignalIndicatorMatL.emissiveIntensity = leftBlink ? 2.2 : 0.0;
    this.interior.turnSignalIndicatorMatR.emissiveIntensity = rightBlink ? 2.2 : 0.0;

    // Wipers neat low-profile sweep animation
    if (this.wipers) {
      this.wiperPhase += dt * 3.8;
      const sweep = (Math.sin(this.wiperPhase) * 0.5 + 0.5) * 0.95;
      this.exterior.wiperLeftPivot.rotation.z = -sweep;
      this.exterior.wiperRightPivot.rotation.z = -sweep;
    } else {
      this.exterior.wiperLeftPivot.rotation.z = THREE.MathUtils.damp(
        this.exterior.wiperLeftPivot.rotation.z,
        0,
        6,
        dt
      );
      this.exterior.wiperRightPivot.rotation.z = THREE.MathUtils.damp(
        this.exterior.wiperRightPivot.rotation.z,
        0,
        6,
        dt
      );
    }

    // Update audio engine RPM pitch
    this.audio.updateEngine(p.rpm, p.throttle);

    // Update live dashboard LCD texture only when inside cab & values changed (~5 Hz)
    if (isInside && now - this.lastLcdUpdate > 200) {
      const spdInt = Math.round(Math.abs(p.speedMs * 3.6));
      const rpmStep = Math.round(p.rpm / 50);
      const clockMin = Math.floor(Date.now() / 60000);
      const lcdKey = `${spdInt}|${p.gear}|${rpmStep}|${p.parkingBrake ? 1 : 0}|${this.headlights ? 1 : 0}|${this.highBeams ? 1 : 0}|${this.signalMode === 'hazard' ? 1 : 0}|${Math.round(p.fuelPct)}|${clockMin}`;
      if (lcdKey !== this.lastLcdKey) {
        this.lastLcdKey = lcdKey;
        this.lastLcdUpdate = now;
        drawLcdScreen(
          this.textures.lcdCtx,
          this.textures.lcdCanvas.width,
          this.textures.lcdCanvas.height,
          Math.abs(p.speedMs * 3.6),
          p.gear,
          p.rpm,
          p.odometerKm,
          p.fuelPct,
          p.coolantTempC,
          p.parkingBrake,
          p.airPressureBar,
          this.headlights,
          this.highBeams,
          this.signalMode === 'hazard'
        );
        this.textures.lcdTexture.needsUpdate = true;
      }
    }

    // Update camera choreography
    this.updateCamera(dt, dx, dz);

    // Zero-lag CSS matrix3d projection of live YouTube video directly onto the 3D CarPlay tablet glass!
    if (this.carPlayOverlayEl && this.carPlayOverlayActive) {
      const showOn3D =
        this.cameraMode === 'interior' ||
        this.cameraMode === 'cabinDetail' ||
        this.cameraMode === 'walk' ||
        this.cameraMode === 'bed';
      if (showOn3D) {
        this.camera.updateMatrixWorld();
        this.interior.carPlayScreenMesh.updateWorldMatrix(true, false);
        this.interior.steeringWheelPivot.updateWorldMatrix(true, false);
        this.interior.steeringColumnPivot.updateWorldMatrix(true, false);
        this.interior.gearStickPivot.updateWorldMatrix(true, false);
        const w = Math.max(this.container.clientWidth, 1);
        const h = Math.max(this.container.clientHeight, 1);
        const proj = projectMeshQuadToCssMatrix3d(
          this.interior.carPlayScreenMesh,
          0.308,
          0.148,
          480,
          245,
          this.camera,
          w,
          h,
          {
            steeringWheelPivot: this.interior.steeringWheelPivot,
            steeringColumnPivot: this.interior.steeringColumnPivot,
            gearStickPivot: this.interior.gearStickPivot,
          }
        );
        if (proj.visible) {
          this.carPlayOverlayEl.style.transform = proj.transform;
          this.carPlayOverlayEl.style.opacity = '1';
          this.carPlayOverlayEl.style.visibility = 'visible';
          if (proj.maskImage !== this.lastCarPlayMask) {
            this.lastCarPlayMask = proj.maskImage;
            const cssMask = proj.maskImage || 'none';
            this.carPlayOverlayEl.style.maskImage = cssMask;
            this.carPlayOverlayEl.style.webkitMaskImage = cssMask;
            this.carPlayOverlayEl.style.maskRepeat = 'no-repeat';
            this.carPlayOverlayEl.style.webkitMaskRepeat = 'no-repeat';
            this.carPlayOverlayEl.style.maskSize = '100% 100%';
            this.carPlayOverlayEl.style.webkitMaskSize = '100% 100%';
          }
        } else {
          this.carPlayOverlayEl.style.opacity = '0';
          this.carPlayOverlayEl.style.visibility = 'hidden';
        }
      } else {
        this.carPlayOverlayEl.style.opacity = '0';
        this.carPlayOverlayEl.style.visibility = 'hidden';
      }
    }

    // Push HUD telemetry snapshot (~10 Hz, dirty-checked)
    if (now - this.lastTelemetryTime > 100) {
      this.lastTelemetryTime = now;
      this.emitTelemetry();
    }
  }

  private updateCamera(dt: number, truckDx: number, truckDz: number): void {
    const p = this.physics;

    // Multi-stage animated walk / sit-on-bed / exit-truck / enter-truck choreography!
    if (this.walkAnim) {
      const anim = this.walkAnim;
      anim.elapsed = Math.min(anim.elapsed + dt, anim.duration);
      const frames = anim.frames;

      let segIdx = 0;
      for (let i = 0; i < frames.length - 1; i++) {
        if (anim.elapsed >= frames[i].t) segIdx = i;
      }
      const f0 = frames[segIdx];
      const f1 = frames[Math.min(segIdx + 1, frames.length - 1)];

      // Trigger door open/close events cleanly as keyframes are reached
      for (let i = 0; i < frames.length; i++) {
        if (frames[i].doorOpen !== undefined && anim.elapsed >= frames[i].t && !anim.triggered.has(i)) {
          anim.triggered.add(i);
          this.doorsOpen = Boolean(frames[i].doorOpen);
          this.emitTelemetry();
        }
      }

      const span = Math.max(f1.t - f0.t, 0.001);
      const rawU = THREE.MathUtils.clamp((anim.elapsed - f0.t) / span, 0, 1);
      const u = rawU * rawU * (3 - 2 * rawU); // smoothstep easing

      const lx = THREE.MathUtils.lerp(f0.x, f1.x, u);
      const ly = THREE.MathUtils.lerp(f0.y, f1.y, u);
      const lz = THREE.MathUtils.lerp(f0.z, f1.z, u);
      const yaw = shortestAngleLerp(f0.yaw, f1.yaw, u);
      const pitch = THREE.MathUtils.lerp(f0.pitch, f1.pitch, u);
      const roll = THREE.MathUtils.lerp(f0.roll ?? 0, f1.roll ?? 0, u);
      const env = Math.sin(Math.min(anim.elapsed / anim.duration, 1) * Math.PI);
      const stepBob = Math.sin(anim.elapsed * anim.bobFreq) * anim.bobAmp * env;
      const swayX = Math.cos(anim.elapsed * anim.bobFreq * 0.5) * anim.bobAmp * 0.4 * env;

      this.walkPos.set(lx, ly, lz);
      this.interiorYaw = yaw;
      this.interiorPitch = pitch;

      _v1.set(lx + swayX, ly + stepBob, lz);
      this.exterior.cabGroup.localToWorld(_v1);
      this.camera.position.copy(_v1);
      _euler.set(pitch, p.heading + Math.PI + yaw, roll, 'YXZ');
      this.camera.quaternion.setFromEuler(_euler);

      if (anim.elapsed >= anim.duration) {
        this.walkAnim = null;
        this.cameraMode = anim.endMode;
        this.walkBobAmp = 0;
        this.emitTelemetry();
      }
      return;
    }

    // Free walking inside cabin aisle ('walk'), sitting on sleeper bed ('bed'), or walking outside ('ground')!
    if (this.cameraMode === 'walk' || this.cameraMode === 'bed' || this.cameraMode === 'ground') {
      let moving = false;
      if (this.cameraMode === 'walk' || this.cameraMode === 'ground') {
        const analogX =
          this.input.walkMoveX !== null && this.input.walkMoveX !== undefined
            ? THREE.MathUtils.clamp(this.input.walkMoveX, -1, 1)
            : null;
        const analogY =
          this.input.walkMoveY !== null && this.input.walkMoveY !== undefined
            ? THREE.MathUtils.clamp(this.input.walkMoveY, -1, 1)
            : null;
        const moveFwd =
          analogY !== null ? analogY : (this.input.forward ? 1 : 0) - (this.input.backward ? 1 : 0);
        const moveSide =
          analogX !== null ? analogX : (this.input.right ? 1 : 0) - (this.input.left ? 1 : 0);
        const rawMag = Math.hypot(moveFwd, moveSide);
        if (rawMag > 0.04) {
          moving = true;
          const mag = Math.min(1, rawMag);
          const speed = (this.cameraMode === 'walk' ? 1.45 : 3.4) * mag;
          const fwdX = Math.sin(this.interiorYaw);
          const fwdZ = Math.cos(this.interiorYaw);
          const rgtX = -Math.cos(this.interiorYaw);
          const rgtZ = Math.sin(this.interiorYaw);
          const dirX = fwdX * moveFwd + rgtX * moveSide;
          const dirZ = fwdZ * moveFwd + rgtZ * moveSide;
          const len = Math.hypot(dirX, dirZ) || 1;
          this.walkPos.x += (dirX / len) * speed * dt;
          this.walkPos.z += (dirZ / len) * speed * dt;

          this.walkBobPhase += dt * (this.cameraMode === 'walk' ? 8.5 : 10.5);
        }
        if (this.cameraMode === 'walk') {
          this.resolveInteriorWalkCollision();
          this.walkPos.y = 2.66;
        } else {
          this.resolveGroundCollision();
          this.walkPos.y = 1.72;
        }
      }
      this.walkBobAmp = THREE.MathUtils.damp(this.walkBobAmp, moving ? 0.028 : 0.0, 10, dt);
      const bobY = Math.sin(this.walkBobPhase) * this.walkBobAmp;
      const swayRoll = Math.cos(this.walkBobPhase * 0.5) * this.walkBobAmp * 0.14;

      _v1.set(this.walkPos.x, this.walkPos.y + bobY, this.walkPos.z);
      if (this.cameraMode === 'ground') {
        this.exterior.root.localToWorld(_v1);
      } else {
        this.exterior.cabGroup.localToWorld(_v1);
      }
      this.camera.position.copy(_v1);
      _euler.set(this.interiorPitch, p.heading + Math.PI + this.interiorYaw, swayRoll, 'YXZ');
      this.camera.quaternion.setFromEuler(_euler);
      return;
    }

    if (this.cameraMode === 'interior') {
      // Clean rock-steady driver eye position (zero camera shake!)
      _v1.set(
        0.58,
        2.5 + this.seatConfig.height,
        1.42 + this.seatConfig.foreAft
      );
      this.exterior.cabGroup.localToWorld(_v1);
      this.camera.position.copy(_v1);

      // Truck faces +Z at heading=0; camera default forward is -Z, so add PI to yaw.
      _euler.set(
        THREE.MathUtils.degToRad(this.seatConfig.pitchDeg) +
          this.interiorPitch +
          p.cabPitch * 0.65,
        p.heading + Math.PI + this.interiorYaw,
        -p.cabRoll * 0.5,
        'YXZ'
      );
      this.camera.quaternion.setFromEuler(_euler);
      return;
    }

    if (this.cameraMode === 'chase') {
      const dist = 10.5 + Math.abs(p.speedMs) * 0.11;
      const desiredX = p.x - Math.sin(p.heading) * dist;
      const desiredZ = p.z - Math.cos(p.heading) * dist;
      _v1.set(desiredX, 4.1, desiredZ);
      this.camera.position.lerp(_v1, 1 - Math.exp(-5.5 * dt));
      _v2.set(p.x + Math.sin(p.heading) * 2.2, 2.1, p.z + Math.cos(p.heading) * 2.2);
      this.controls.target.lerp(_v2, 1 - Math.exp(-8.0 * dt));
      this.camera.lookAt(this.controls.target);
      return;
    }

    // Orbit / CabinDetail / Front / Rear follow truck translation smoothly while letting user orbit freely!
    if (this.cameraTransitionActive) {
      if (this.cameraMode === 'cabinDetail') {
        _v1.copy(this.cameraTargetPos);
        this.exterior.cabGroup.localToWorld(_v1);
        _v2.copy(this.cameraTargetLook);
        this.exterior.cabGroup.localToWorld(_v2);
      } else {
        _v1.copy(this.cameraTargetPos).applyAxisAngle(THREE.Object3D.DEFAULT_UP, p.heading).add(_v3.set(p.x, 0, p.z));
        _v2.copy(this.cameraTargetLook).applyAxisAngle(THREE.Object3D.DEFAULT_UP, p.heading).add(_v3.set(p.x, 0, p.z));
      }
      const lerpAlpha = 1 - Math.exp(-6.5 * dt);
      this.camera.position.lerp(_v1, lerpAlpha);
      this.controls.target.lerp(_v2, lerpAlpha);
      if (this.camera.position.distanceTo(_v1) < 0.04) {
        this.cameraTransitionActive = false;
      }
    } else if (truckDx !== 0 || truckDz !== 0) {
      this.camera.position.x += truckDx;
      this.camera.position.z += truckDz;
      this.controls.target.x += truckDx;
      this.controls.target.z += truckDz;
    }
    this.controls.update();
  }

  /** Push a 2D circle (px, pz, r) smoothly outside an axis-aligned box [minX, maxX] × [minZ, maxZ]. */
  private pushOutAABB(
    minX: number,
    maxX: number,
    minZ: number,
    maxZ: number,
    radius: number
  ): void {
    const px = this.walkPos.x;
    const pz = this.walkPos.z;
    const cx = THREE.MathUtils.clamp(px, minX, maxX);
    const cz = THREE.MathUtils.clamp(pz, minZ, maxZ);
    const dx = px - cx;
    const dz = pz - cz;
    const distSq = dx * dx + dz * dz;
    if (distSq >= radius * radius) return;

    if (distSq > 1e-8) {
      const dist = Math.sqrt(distSq);
      const push = radius - dist;
      this.walkPos.x += (dx / dist) * push;
      this.walkPos.z += (dz / dist) * push;
    } else {
      // Center lies inside box: eject out along nearest edge
      const penL = px - minX;
      const penR = maxX - px;
      const penB = pz - minZ;
      const penF = maxZ - pz;
      const m = Math.min(penL, penR, penB, penF);
      if (m === penL) this.walkPos.x = minX - radius;
      else if (m === penR) this.walkPos.x = maxX + radius;
      else if (m === penB) this.walkPos.z = minZ - radius;
      else this.walkPos.z = maxZ + radius;
    }
  }

  /** Push player smoothly away from a solid thick 2D line segment (used for dynamically swung open doors). */
  private pushOutSegment(
    ax: number,
    az: number,
    bx: number,
    bz: number,
    halfThick: number,
    radius: number
  ): void {
    const abx = bx - ax;
    const abz = bz - az;
    const abLenSq = abx * abx + abz * abz || 1;
    const t = THREE.MathUtils.clamp(
      ((this.walkPos.x - ax) * abx + (this.walkPos.z - az) * abz) / abLenSq,
      0,
      1
    );
    const cx = ax + abx * t;
    const cz = az + abz * t;
    const dx = this.walkPos.x - cx;
    const dz = this.walkPos.z - cz;
    const minDist = halfThick + radius;
    const distSq = dx * dx + dz * dz;
    if (distSq >= minDist * minDist) return;
    if (distSq > 1e-8) {
      const dist = Math.sqrt(distSq);
      const push = minDist - dist;
      this.walkPos.x += (dx / dist) * push;
      this.walkPos.z += (dz / dist) * push;
    } else {
      const nx = -abz / Math.sqrt(abLenSq);
      const nz = abx / Math.sqrt(abLenSq);
      this.walkPos.x += nx * minDist;
      this.walkPos.z += nz * minDist;
    }
  }

  /** Solid sliding collision for walking inside the cabin aisle around seats, dash, console, bunk & open fridge. */
  private resolveInteriorWalkCollision(): void {
    const r = 0.16;
    // Outer solid cabin walls, closed doors, rear bunk wall & front dash/firewall
    this.walkPos.x = THREE.MathUtils.clamp(this.walkPos.x, -1.04 + r, 1.04 - r);
    this.walkPos.z = THREE.MathUtils.clamp(this.walkPos.z, 1.0 + r, 2.02 - r);

    // Driver seat (follows user's live seat fore/aft slider!)
    const drvZ = 1.48 + this.seatConfig.foreAft;
    this.pushOutAABB(0.28, 0.9, drvZ - 0.34, drvZ + 0.34, r);
    // Passenger seat
    this.pushOutAABB(-0.9, -0.28, 1.48 - 0.34, 1.48 + 0.34, r);
    // Center console lower tower + automatic gear selector pedestal
    this.pushOutAABB(-0.36, 0.24, 1.84, 2.34, r);
    // Steering wheel rim obstacle
    this.pushOutAABB(0.32, 0.84, 1.82 + this.seatConfig.wheelDepth, 2.25, r * 0.85);
    // Open under-bunk fridge drawer protrudes straight into aisle when open!
    if (this.fridgeOpen) {
      this.pushOutAABB(-0.22, 0.22, 0.98, 1.38, r);
    }
  }

  /** Solid sliding collision for walking outside around cab, chassis, wheels, mirrors & dynamically open doors. */
  private resolveGroundCollision(): void {
    const r = 0.36;
    this.walkPos.x = THREE.MathUtils.clamp(this.walkPos.x, -42, 42);
    this.walkPos.z = THREE.MathUtils.clamp(this.walkPos.z, -42, 42);

    // Main Axor cab body & front bumper (solid box from rear sleeper flare to bumper nose)
    this.pushOutAABB(-1.26, 1.26, 0.22, 2.9, r);
    // Rear chassis, dual drive tires, fuel tank, battery box & mudguards
    this.pushOutAABB(-1.26, 1.26, -2.92, 0.24, r);
    // Side exterior mirror assemblies move dynamically WITH the doors!
    const mSin = Math.sin(this.doorAngle);
    const mCos = Math.cos(this.doorAngle);
    // Mirror head local offset from door pivot: (side * 0.404, 0.0)
    const mlX = 1.185 + 0.404 * mCos;
    const mlZ = 2.42 + 0.404 * mSin;
    this.pushOutAABB(mlX - 0.17, mlX + 0.17, mlZ - 0.18, mlZ + 0.18, r * 0.72);
    const mrX = -1.185 - 0.404 * mCos;
    const mrZ = 2.42 + 0.404 * mSin;
    this.pushOutAABB(mrX - 0.17, mrX + 0.17, mrZ - 0.18, mrZ + 0.18, r * 0.72);

    // Dynamically collide with the REAL swung-open left & right cab doors so you never walk through them!
    if (this.doorAngle > 0.06) {
      const len = 1.22;
      const sinA = Math.sin(this.doorAngle);
      const cosA = Math.cos(this.doorAngle);
      // Left (driver) door
      this.pushOutSegment(1.185, 2.42, 1.185 + len * sinA, 2.42 - len * cosA, 0.075, r);
      // Right (passenger) door
      this.pushOutSegment(-1.185, 2.42, -1.185 - len * sinA, 2.42 - len * cosA, 0.075, r);
    }
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);

    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    this.renderer.domElement.removeEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.removeEventListener('wheel', this.handleWheel);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.handleContextRestored);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    window.removeEventListener('pointercancel', this.handlePointerUp);

    this.controls.dispose();
    this.exterior.dispose();
    this.interior.dispose();
    this.track.dispose();
    this.mats.dispose();
    this.textures.dispose();
    this.skyEnv.dispose();
    this.envRT?.dispose();
    this.audio.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
