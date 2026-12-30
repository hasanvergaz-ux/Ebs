import * as THREE from 'three';
import type { TextureBundle } from './textures';

export interface TruckMaterials {
  cabWhite: THREE.MeshPhysicalMaterial;
  cabWhiteMatteTrim: THREE.MeshStandardMaterial;
  seamDark: THREE.MeshStandardMaterial;
  interiorBezelDark: THREE.MeshStandardMaterial;
  chassisBlack: THREE.MeshStandardMaterial;
  darkPlastic: THREE.MeshStandardMaterial;
  stepAluminum: THREE.MeshStandardMaterial;
  chrome: THREE.MeshPhysicalMaterial;
  satinMetal: THREE.MeshStandardMaterial;
  mirrorGlass: THREE.MeshPhysicalMaterial;
  windowGlass: THREE.MeshPhysicalMaterial;
  clearLensGlass: THREE.MeshPhysicalMaterial;
  sunVisorAcrylic: THREE.MeshPhysicalMaterial;
  greenSunStrip: THREE.MeshBasicMaterial;
  grilleMesh: THREE.MeshStandardMaterial;
  tireRubberTread: THREE.MeshStandardMaterial;
  tireRubberSide: THREE.MeshStandardMaterial;
  rimSteelWhite: THREE.MeshPhysicalMaterial;
  rimSteelDark: THREE.MeshStandardMaterial;
  hubBlack: THREE.MeshStandardMaterial;
  brakeDiscSteel: THREE.MeshStandardMaterial;
  fenderBlack: THREE.MeshStandardMaterial;
  headlightGlass: THREE.MeshStandardMaterial;
  headlightProjector: THREE.MeshPhysicalMaterial;
  headlightHighBeam: THREE.MeshStandardMaterial;
  headlightDrl: THREE.MeshStandardMaterial;
  fogLightGlass: THREE.MeshStandardMaterial;
  taillightGlass: THREE.MeshStandardMaterial;
  markerAmber: THREE.MeshStandardMaterial;
  signalLeft: THREE.MeshStandardMaterial;
  signalRight: THREE.MeshStandardMaterial;
  brakeGlow: THREE.MeshStandardMaterial;
  reverseGlow: THREE.MeshStandardMaterial;
  coilRed: THREE.MeshStandardMaterial;
  coilYellow: THREE.MeshStandardMaterial;
  coilBlack: THREE.MeshStandardMaterial;
  fifthWheelIron: THREE.MeshStandardMaterial;
  fuelTankAluminum: THREE.MeshStandardMaterial;
  // Interior materials
  dashDark: THREE.MeshStandardMaterial;
  dashTrimGrey: THREE.MeshStandardMaterial;
  pillarLightGrey: THREE.MeshStandardMaterial;
  headlinerDark: THREE.MeshStandardMaterial;
  steeringLeather: THREE.MeshStandardMaterial;
  rubberBoot: THREE.MeshStandardMaterial;
  stalkOrangeTip: THREE.MeshStandardMaterial;
  redButton: THREE.MeshStandardMaterial;
  tanLeather: THREE.MeshStandardMaterial;
  creamQuilted: THREE.MeshStandardMaterial;
  tanSeatBack: THREE.MeshStandardMaterial;
  tanSeatCushion: THREE.MeshStandardMaterial;
  blueVelvet: THREE.MeshStandardMaterial;
  factoryFabric: THREE.MeshStandardMaterial;
  mattress: THREE.MeshStandardMaterial;
  curtainBlack: THREE.MeshStandardMaterial;
  seatbeltBlack: THREE.MeshStandardMaterial;
  needleOrange: THREE.MeshStandardMaterial;
  interiorDomeGlow: THREE.MeshStandardMaterial;
  // Turkish Mod ETS 2 Axor interior materials
  redVelvet: THREE.MeshStandardMaterial;
  clusterSilverFrame: THREE.MeshStandardMaterial;
  whitePipingLed: THREE.MeshStandardMaterial;
  tasselFringeMat: THREE.MeshStandardMaterial;
  valanceCurtainMat: THREE.MeshStandardMaterial;
  meshCurtainMat: THREE.MeshStandardMaterial;
  artvinDecalMat: THREE.MeshBasicMaterial;
  masallahDecalMat: THREE.MeshBasicMaterial;
  shifterBadgeMat: THREE.MeshStandardMaterial;
  areonXMat: THREE.MeshStandardMaterial;
  // Taba (Cognac / Saddle Tan) luxury interior materials
  tabaDark: THREE.MeshStandardMaterial;
  tabaCognac: THREE.MeshStandardMaterial;
  tabaSuedeTop: THREE.MeshStandardMaterial;
  tabaCarpet: THREE.MeshStandardMaterial;
  tabaAccentTrim: THREE.MeshStandardMaterial;
  pillarWarmBeige: THREE.MeshStandardMaterial;
  standardPlushCarpet: THREE.MeshStandardMaterial;
  dispose: () => void;
}

const _customLightsFragmentBegin = THREE.ShaderChunk.lights_fragment_begin
  .replace(
    'getPointLightInfo( pointLight, geometryPosition, directLight );',
    'directLight.color = vec3( 0.0 ); directLight.direction = vec3( 0.0, 1.0, 0.0 ); directLight.visible = false;'
  )
  .replace(
    'getSpotLightInfo( spotLight, geometryPosition, directLight );',
    'if ( spotLight.distance > 10.0 ) { getSpotLightInfo( spotLight, geometryPosition, directLight ); } else { directLight.color = vec3( 0.0 ); directLight.direction = vec3( 0.0, 1.0, 0.0 ); directLight.visible = false; }'
  );

/**
 * Excludes all interior cabin PointLights & short-range (<10m) interior SpotLights
 * from illuminating exterior surfaces (0% RGB leak through walls/roof/floor),
 * while preserving exterior headlights (distance=62m), sun, fill, hemisphere & IBL!
 */
export function blockInteriorLights<
  T extends THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial,
>(mat: T): T {
  mat.customProgramCacheKey = () => 'ext_block_int_lights_v1';
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <lights_fragment_begin>',
      _customLightsFragmentBegin
    );
  };
  return mat;
}

export function createTruckMaterials(
  textures: TextureBundle,
  isSoftwareGl: boolean
): TruckMaterials {
  const all: THREE.Material[] = [];
  const t = <T extends THREE.Material>(m: T): T => {
    if (!m.transparent && m.side === THREE.FrontSide) {
      m.side = THREE.DoubleSide;
      m.shadowSide = THREE.FrontSide;
    }
    all.push(m);
    return m;
  };
  const ext = <T extends THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial>(m: T): T => {
    blockInteriorLights(m);
    if (!m.transparent && m.side === THREE.FrontSide) {
      m.side = THREE.DoubleSide;
      m.shadowSide = THREE.FrontSide;
    }
    all.push(m);
    return m;
  };

  // Mercedes Arctic White clearcoat automotive lacquer (calibrated for real sky IBL reflection!)
  const cabWhite = ext(
    new THREE.MeshPhysicalMaterial({
      color: 0xeff2f4,
      roughness: 0.28,
      metalness: 0.06,
      clearcoat: 1.0,
      clearcoatRoughness: 0.07,
      envMapIntensity: 1.15,
    })
  );

  const cabWhiteMatteTrim = ext(
    new THREE.MeshStandardMaterial({
      color: 0xd9dfe5,
      roughness: 0.48,
      metalness: 0.06,
    })
  );

  // Dark recessed body panel seam line material (door gaps, lid gaps, bumper seams)
  const seamDark = ext(
    new THREE.MeshStandardMaterial({
      color: 0x16191e,
      roughness: 0.9,
      metalness: 0.1,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -4,
    })
  );

  // Clean interior bezel/frame dark slate material (no polygonOffset bleed over screens or buttons!)
  const interiorBezelDark = t(
    new THREE.MeshStandardMaterial({
      color: 0x1c2028,
      roughness: 0.82,
      metalness: 0.08,
    })
  );

  // Satin powder-coated graphite steel chassis frame
  const chassisBlack = ext(
    new THREE.MeshStandardMaterial({
      color: 0x22262c,
      bumpMap: textures.dashGrainBump,
      bumpScale: 0.004,
      roughness: 0.56,
      metalness: 0.52,
    })
  );

  // Textured stippled automotive exterior black plastic
  const darkPlastic = ext(
    new THREE.MeshStandardMaterial({
      color: 0x1c2026,
      bumpMap: textures.dashGrainBump,
      bumpScale: 0.008,
      roughness: 0.78,
      metalness: 0.06,
    })
  );

  const stepAluminum = ext(
    new THREE.MeshStandardMaterial({
      color: 0xb8c0c8,
      bumpMap: textures.dashGrainBump,
      bumpScale: 0.005,
      roughness: 0.36,
      metalness: 0.86,
    })
  );

  const chrome = ext(
    new THREE.MeshPhysicalMaterial({
      color: 0xf0f4f8,
      roughness: 0.06,
      metalness: 0.98,
      envMapIntensity: 1.4,
    })
  );

  const satinMetal = ext(
    new THREE.MeshStandardMaterial({
      color: 0x9ca4ad,
      roughness: 0.36,
      metalness: 0.84,
    })
  );

  const mirrorGlass = ext(
    new THREE.MeshPhysicalMaterial({
      color: 0xe6eff5,
      roughness: 0.02,
      metalness: 1.0,
      envMapIntensity: 1.5,
    })
  );

  // Subtle green-tinted automotive safety glass with crisp sky reflection Fresnel
  const windowGlass = ext(
    new THREE.MeshPhysicalMaterial({
      color: 0x8ea8b0,
      roughness: 0.04,
      metalness: 0.14,
      transparent: true,
      opacity: isSoftwareGl ? 0.28 : 0.26,
      clearcoat: 1.0,
      clearcoatRoughness: 0.03,
      envMapIntensity: 1.6,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );

  // Outer clear headlight cover lens glass (sits strictly proud of deep chrome optics!)
  const clearLensGlass = ext(
    new THREE.MeshPhysicalMaterial({
      color: 0xf4f9ff,
      roughness: 0.04,
      metalness: 0.06,
      transparent: true,
      opacity: 0.2,
      clearcoat: 1.0,
      clearcoatRoughness: 0.02,
      envMapIntensity: 1.75,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );

  const sunVisorAcrylic = ext(
    new THREE.MeshPhysicalMaterial({
      color: 0x0d1520,
      roughness: 0.1,
      metalness: 0.18,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      transparent: true,
      opacity: 0.9,
      envMapIntensity: 1.4,
      side: THREE.DoubleSide,
    })
  );

  const greenSunStrip = t(
    new THREE.MeshBasicMaterial({
      color: 0x1a6856,
      transparent: true,
      opacity: 0.44,
      depthWrite: false,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    })
  );

  const grilleMesh = ext(
    new THREE.MeshStandardMaterial({
      map: textures.grilleMesh,
      bumpMap: textures.grilleMeshBump,
      bumpScale: 0.008,
      roughness: 0.76,
      metalness: 0.16,
    })
  );

  const tireRubberTread = ext(
    new THREE.MeshStandardMaterial({
      map: textures.tireTread,
      bumpMap: textures.tireTreadBump,
      bumpScale: 0.014,
      roughness: 0.9,
      metalness: 0.03,
    })
  );

  const tireRubberSide = ext(
    new THREE.MeshStandardMaterial({
      map: textures.tireSidewall,
      bumpMap: textures.dashGrainBump,
      bumpScale: 0.008,
      roughness: 0.8,
      metalness: 0.03,
    })
  );

  const rimSteelWhite = ext(
    new THREE.MeshPhysicalMaterial({
      color: 0xcad0d8,
      roughness: 0.2,
      metalness: 0.92,
      envMapIntensity: 1.3,
    })
  );

  const rimSteelDark = ext(
    new THREE.MeshStandardMaterial({
      color: 0x383e46,
      roughness: 0.42,
      metalness: 0.82,
    })
  );

  const hubBlack = ext(
    new THREE.MeshStandardMaterial({
      color: 0x191d23,
      roughness: 0.48,
      metalness: 0.58,
    })
  );

  const brakeDiscSteel = ext(
    new THREE.MeshStandardMaterial({
      color: 0x565c64,
      roughness: 0.48,
      metalness: 0.88,
    })
  );

  const fenderBlack = ext(
    new THREE.MeshStandardMaterial({
      color: 0x1d2127,
      bumpMap: textures.fenderRibBump,
      bumpScale: 0.008,
      roughness: 0.68,
      metalness: 0.08,
    })
  );

  const headlightGlass = ext(
    new THREE.MeshStandardMaterial({
      map: textures.headlightLens,
      bumpMap: textures.headlightBump,
      bumpScale: 0.005,
      roughness: 0.16,
      metalness: 0.72,
      emissive: 0xfff0c8,
      emissiveIntensity: 0.04,
    })
  );

  // Glossy bi-xenon / LED projector eye lens
  const headlightProjector = ext(
    new THREE.MeshPhysicalMaterial({
      color: 0x202b3c,
      roughness: 0.04,
      metalness: 0.12,
      clearcoat: 1.0,
      clearcoatRoughness: 0.02,
      emissive: 0xeaf4ff,
      emissiveIntensity: 0.05,
      envMapIntensity: 1.6,
    })
  );

  // Inner parabolic halogen high-beam emitter bulb
  const headlightHighBeam = ext(
    new THREE.MeshStandardMaterial({
      color: 0xe8edf2,
      roughness: 0.18,
      metalness: 0.85,
      emissive: 0xffe8b0,
      emissiveIntensity: 0.04,
    })
  );

  // Frosted crisp cool-white LED DRL / position light guide bar
  const headlightDrl = ext(
    new THREE.MeshStandardMaterial({
      color: 0xeff6ff,
      roughness: 0.2,
      metalness: 0.05,
      emissive: 0xdbeeff,
      emissiveIntensity: 0.35,
    })
  );

  const fogLightGlass = ext(
    new THREE.MeshStandardMaterial({
      color: 0xeaf0f6,
      roughness: 0.1,
      metalness: 0.78,
      emissive: 0xfff1c4,
      emissiveIntensity: 0.04,
    })
  );

  const taillightGlass = ext(
    new THREE.MeshStandardMaterial({
      map: textures.taillightLens,
      roughness: 0.18,
      metalness: 0.22,
      emissive: 0x991b1b,
      emissiveIntensity: 0.12,
    })
  );

  const markerAmber = ext(
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      roughness: 0.24,
      metalness: 0.1,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.35,
    })
  );

  const signalLeft = ext(
    new THREE.MeshStandardMaterial({
      color: 0xd97706,
      roughness: 0.24,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.0,
    })
  );

  const signalRight = ext(
    new THREE.MeshStandardMaterial({
      color: 0xd97706,
      roughness: 0.24,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.0,
    })
  );

  const brakeGlow = ext(
    new THREE.MeshStandardMaterial({
      color: 0x7f1d1d,
      roughness: 0.24,
      emissive: 0xef4444,
      emissiveIntensity: 0.15,
    })
  );

  const reverseGlow = ext(
    new THREE.MeshStandardMaterial({
      color: 0xd8dde3,
      roughness: 0.24,
      emissive: 0xffffff,
      emissiveIntensity: 0.0,
    })
  );

  const coilRed = ext(
    new THREE.MeshStandardMaterial({
      color: 0xb91c1c,
      roughness: 0.44,
      metalness: 0.06,
    })
  );

  const coilYellow = ext(
    new THREE.MeshStandardMaterial({
      color: 0xd97706,
      roughness: 0.44,
      metalness: 0.06,
    })
  );

  const coilBlack = ext(
    new THREE.MeshStandardMaterial({
      color: 0x16181d,
      roughness: 0.6,
      metalness: 0.08,
    })
  );

  const fifthWheelIron = ext(
    new THREE.MeshStandardMaterial({
      color: 0x262b32,
      bumpMap: textures.dashGrainBump,
      bumpScale: 0.01,
      roughness: 0.58,
      metalness: 0.76,
    })
  );

  const fuelTankAluminum = ext(
    new THREE.MeshStandardMaterial({
      color: 0x3b424c,
      roughness: 0.38,
      metalness: 0.74,
    })
  );

  // === INTERIOR WITH MICRO-GRAIN BUMP MAPS ===
  const dashDark = t(
    new THREE.MeshStandardMaterial({
      color: 0x2a2f36,
      bumpMap: textures.dashGrainBump,
      bumpScale: 0.008,
      roughness: 0.74,
      metalness: 0.06,
    })
  );

  const dashTrimGrey = t(
    new THREE.MeshStandardMaterial({
      color: 0x5c6470,
      bumpMap: textures.dashGrainBump,
      bumpScale: 0.006,
      roughness: 0.62,
      metalness: 0.12,
    })
  );

  const pillarLightGrey = t(
    new THREE.MeshStandardMaterial({
      color: 0x767e88,
      bumpMap: textures.dashGrainBump,
      bumpScale: 0.005,
      roughness: 0.78,
      metalness: 0.04,
    })
  );

  const headlinerDark = t(
    new THREE.MeshStandardMaterial({
      color: 0x24282e,
      bumpMap: textures.dashGrainBump,
      bumpScale: 0.008,
      roughness: 0.92,
      metalness: 0.02,
    })
  );

  const steeringLeather = t(
    new THREE.MeshStandardMaterial({
      color: 0x202328,
      bumpMap: textures.leatherGrainBump,
      bumpScale: 0.007,
      roughness: 0.52,
      metalness: 0.08,
    })
  );

  const rubberBoot = t(
    new THREE.MeshStandardMaterial({
      color: 0x2b303a,
      bumpMap: textures.dashGrainBump,
      bumpScale: 0.006,
      roughness: 0.56,
      metalness: 0.08,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -2,
    })
  );

  const stalkOrangeTip = t(
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      roughness: 0.34,
      emissive: 0xd97706,
      emissiveIntensity: 0.25,
    })
  );

  const redButton = t(
    new THREE.MeshStandardMaterial({
      color: 0xc81e1e,
      roughness: 0.34,
      emissive: 0x991b1b,
      emissiveIntensity: 0.15,
    })
  );

  const tanLeather = t(
    new THREE.MeshStandardMaterial({
      color: 0xb06b39,
      bumpMap: textures.leatherGrainBump,
      bumpScale: 0.009,
      roughness: 0.5,
      metalness: 0.04,
    })
  );

  const creamQuilted = t(
    new THREE.MeshStandardMaterial({
      map: textures.quiltedBeige,
      bumpMap: textures.quiltedBeigeBump,
      bumpScale: 0.02,
      roughness: 0.72,
      metalness: 0.02,
    })
  );

  const tanSeatBack = t(
    new THREE.MeshStandardMaterial({
      map: textures.tanSeatBack,
      bumpMap: textures.leatherGrainBump,
      bumpScale: 0.007,
      roughness: 0.54,
      metalness: 0.03,
    })
  );

  const tanSeatCushion = t(
    new THREE.MeshStandardMaterial({
      map: textures.tanSeatCushion,
      bumpMap: textures.quiltedBeigeBump,
      bumpScale: 0.012,
      roughness: 0.54,
      metalness: 0.03,
    })
  );

  const blueVelvet = t(
    new THREE.MeshStandardMaterial({
      map: textures.blueVelvetMat,
      bumpMap: textures.blueVelvetBump,
      bumpScale: 0.005,
      roughness: 0.95,
      metalness: 0.02,
    })
  );

  const factoryFabric = t(
    new THREE.MeshStandardMaterial({
      map: textures.factorySeatFabric,
      bumpMap: textures.dashGrainBump,
      bumpScale: 0.01,
      roughness: 0.88,
      metalness: 0.02,
    })
  );

  const mattress = t(
    new THREE.MeshStandardMaterial({
      map: textures.mattressFabric,
      bumpMap: textures.quiltedBeigeBump,
      bumpScale: 0.016,
      roughness: 0.92,
      metalness: 0.02,
    })
  );

  const curtainBlack = t(
    new THREE.MeshStandardMaterial({
      color: 0x1a1d22,
      bumpMap: textures.dashGrainBump,
      bumpScale: 0.01,
      roughness: 0.9,
      metalness: 0.02,
      side: THREE.DoubleSide,
    })
  );

  const seatbeltBlack = t(
    new THREE.MeshStandardMaterial({
      color: 0x202329,
      roughness: 0.72,
      metalness: 0.05,
      side: THREE.DoubleSide,
    })
  );

  const needleOrange = t(
    new THREE.MeshStandardMaterial({
      color: 0xf97316,
      emissive: 0xea580c,
      emissiveIntensity: 1.0,
      roughness: 0.25,
    })
  );

  const interiorDomeGlow = t(
    new THREE.MeshStandardMaterial({
      color: 0xfff5db,
      emissive: 0xffd996,
      emissiveIntensity: 0.0,
      roughness: 0.28,
    })
  );

  // === TURKISH MOD AXOR INTERIOR (matching Mercedes-Benz-Axor-3_919fb48a.jpg 1:1!) ===
  const redVelvet = t(
    new THREE.MeshStandardMaterial({
      map: textures.redVelvetMap,
      bumpMap: textures.redVelvetBump,
      bumpScale: 0.006,
      roughness: 0.93,
      metalness: 0.04,
      emissive: 0x260503,
      emissiveIntensity: 0.16,
    })
  );

  const clusterSilverFrame = t(
    new THREE.MeshStandardMaterial({
      color: 0xc2c8d0,
      roughness: 0.42,
      metalness: 0.36,
    })
  );

  const whitePipingLed = t(
    new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      emissive: 0xeef4ff,
      emissiveIntensity: 0.95,
      roughness: 0.25,
    })
  );

  const tasselFringeMat = t(
    new THREE.MeshStandardMaterial({
      map: textures.dashTasselFringe,
      transparent: true,
      alphaTest: 0.15,
      roughness: 0.85,
      side: THREE.DoubleSide,
    })
  );

  const valanceCurtainMat = t(
    new THREE.MeshStandardMaterial({
      map: textures.upperValanceCurtain,
      transparent: true,
      alphaTest: 0.12,
      roughness: 0.9,
      side: THREE.DoubleSide,
    })
  );

  const meshCurtainMat = t(
    new THREE.MeshStandardMaterial({
      map: textures.meshSideCurtain,
      transparent: true,
      alphaTest: 0.2,
      roughness: 0.85,
      side: THREE.DoubleSide,
    })
  );

  const artvinDecalMat = t(
    new THREE.MeshBasicMaterial({
      map: textures.artvinDecal,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );

  const masallahDecalMat = t(
    new THREE.MeshBasicMaterial({
      map: textures.masallahDecal,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );

  const shifterBadgeMat = t(
    new THREE.MeshStandardMaterial({
      map: textures.shifterBadge,
      emissive: 0x34d399,
      emissiveMap: textures.shifterBadge,
      emissiveIntensity: 0.65,
      roughness: 0.3,
    })
  );

  const areonXMat = t(
    new THREE.MeshStandardMaterial({
      map: textures.areonXMap,
      transparent: true,
      alphaTest: 0.15,
      roughness: 0.24,
      metalness: 0.22,
      side: THREE.DoubleSide,
    })
  );

  // === TABA (COGNAC / SADDLE TAN) LUXURY INTERIOR MATERIALS ===
  const tabaDark = t(
    new THREE.MeshStandardMaterial({
      color: 0x3a261a,
      bumpMap: textures.dashGrainBump,
      bumpScale: 0.008,
      roughness: 0.72,
      metalness: 0.05,
    })
  );

  const tabaCognac = t(
    new THREE.MeshStandardMaterial({
      color: 0xb86f38,
      bumpMap: textures.leatherGrainBump,
      bumpScale: 0.011,
      roughness: 0.46,
      metalness: 0.04,
    })
  );

  const tabaSuedeTop = t(
    new THREE.MeshStandardMaterial({
      color: 0x8f5328,
      bumpMap: textures.leatherGrainBump,
      bumpScale: 0.014,
      roughness: 0.84,
      metalness: 0.02,
    })
  );

  const tabaCarpet = t(
    new THREE.MeshStandardMaterial({
      color: 0x5c3620,
      bumpMap: textures.dashGrainBump,
      bumpScale: 0.006,
      roughness: 0.95,
      metalness: 0.01,
    })
  );

  const tabaAccentTrim = t(
    new THREE.MeshStandardMaterial({
      color: 0xcbb08e,
      roughness: 0.32,
      metalness: 0.72,
    })
  );

  const pillarWarmBeige = t(
    new THREE.MeshStandardMaterial({
      color: 0xbaaa93,
      bumpMap: textures.dashGrainBump,
      bumpScale: 0.005,
      roughness: 0.8,
      metalness: 0.03,
    })
  );

  const standardPlushCarpet = t(
    new THREE.MeshStandardMaterial({
      map: textures.standardCarpetMap,
      bumpMap: textures.standardCarpetBump,
      bumpScale: 0.024,
      roughness: 0.98,
      metalness: 0.01,
    })
  );

  return {
    cabWhite,
    cabWhiteMatteTrim,
    seamDark,
    interiorBezelDark,
    chassisBlack,
    darkPlastic,
    stepAluminum,
    chrome,
    satinMetal,
    mirrorGlass,
    windowGlass,
    clearLensGlass,
    sunVisorAcrylic,
    greenSunStrip,
    grilleMesh,
    tireRubberTread,
    tireRubberSide,
    rimSteelWhite,
    rimSteelDark,
    hubBlack,
    brakeDiscSteel,
    fenderBlack,
    headlightGlass,
    headlightProjector,
    headlightHighBeam,
    headlightDrl,
    fogLightGlass,
    taillightGlass,
    markerAmber,
    signalLeft,
    signalRight,
    brakeGlow,
    reverseGlow,
    coilRed,
    coilYellow,
    coilBlack,
    fifthWheelIron,
    fuelTankAluminum,
    dashDark,
    dashTrimGrey,
    pillarLightGrey,
    headlinerDark,
    steeringLeather,
    rubberBoot,
    stalkOrangeTip,
    redButton,
    tanLeather,
    creamQuilted,
    tanSeatBack,
    tanSeatCushion,
    blueVelvet,
    factoryFabric,
    mattress,
    curtainBlack,
    seatbeltBlack,
    needleOrange,
    interiorDomeGlow,
    redVelvet,
    clusterSilverFrame,
    whitePipingLed,
    tasselFringeMat,
    valanceCurtainMat,
    meshCurtainMat,
    artvinDecalMat,
    masallahDecalMat,
    shifterBadgeMat,
    areonXMat,
    tabaDark,
    tabaCognac,
    tabaSuedeTop,
    tabaCarpet,
    tabaAccentTrim,
    pillarWarmBeige,
    standardPlushCarpet,
    dispose: () => {
      all.forEach((m) => m.dispose());
    },
  };
}
