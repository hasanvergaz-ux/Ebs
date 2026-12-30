import * as THREE from 'three';
import {
  buildSculptedAxorDashboard,
  buildSculptedAxorSteeringWheel,
  dashFrontZ,
  dashTopY,
} from './axorInteriorSculpt';
import {
  createCurvedFrontBar,
  createLoftedGeometry,
  createRoundedBoxGeometry,
  makeRoundedRectRingXZ,
} from './geometryUtils';
import type { TruckMaterials } from './materials';
import type { TextureBundle } from './textures';
import type { AmbientColorMode, DriveMode, InteriorStyle } from './types';

export interface AxorInteriorHandles {
  group: THREE.Group;
  driverSeatGroup: THREE.Group;
  steeringColumnPivot: THREE.Group;
  steeringWheelPivot: THREE.Group;
  gearStickPivot: THREE.Group;
  handbrakeLeverPivot: THREE.Group;
  throttlePedalPivot: THREE.Group;
  brakePedalPivot: THREE.Group;
  clutchPedalPivot: THREE.Group;
  speedNeedlePivot: THREE.Group;
  rpmNeedlePivot: THREE.Group;
  turnSignalIndicatorMatL: THREE.MeshStandardMaterial;
  turnSignalIndicatorMatR: THREE.MeshStandardMaterial;
  parkBrakeIndicatorMat: THREE.MeshStandardMaterial;
  highBeamIndicatorMat: THREE.MeshStandardMaterial;
  carPlayScreenMesh: THREE.Mesh;
  autoSelectorHitTarget: THREE.Mesh;
  fridgeHitTarget: THREE.Mesh;
  sunVisorHitTargets: THREE.Mesh[];
  readingLampHitTargets: THREE.Mesh[];
  domeLampHitTargets: THREE.Mesh[];
  hazardBtnHitTarget: THREE.Mesh;
  volumeKnobHitTarget: THREE.Mesh;
  rgbPointLight: THREE.PointLight;
  rgbCeilingLight: THREE.PointLight;
  setInteriorStyle: (style: InteriorStyle) => void;
  setDriveMode: (mode: DriveMode) => void;
  setAmbientColor: (mode: AmbientColorMode) => void;
  setFootwellColor: (mode: AmbientColorMode) => void;
  setExteriorRgbSuppressed: (suppressed: boolean) => void;
  setSunVisorsDown: (down: boolean) => void;
  setReadingLightsOn: (on: boolean) => void;
  setDomeLightOn: (on: boolean) => void;
  setFridgeOpen: (open: boolean) => void;
  setVolumeVisual: (volume01: number, muted: boolean) => void;
  updateSwingingPhysics: (
    dt: number,
    timeSec: number,
    accelLong: number,
    accelLat: number,
    speedMs: number,
    rpm: number,
    cabPitch: number,
    cabRoll: number
  ) => void;
  updateCabinEffects: (timeSec: number, isMusicPlaying: boolean, musicGain?: number) => void;
  updateCabinRealism: (
    dt: number,
    timeSec: number,
    state: {
      speedKmh: number;
      gear: number;
      headlights: boolean;
      highBeams: boolean;
      wipers: boolean;
      signal: 'off' | 'left' | 'right' | 'hazard';
      blinkOn: boolean;
      skipScreens?: boolean;
    }
  ) => void;
  dispose: () => void;
}

function buildAccordionBoot(
  bottomR: number,
  topR: number,
  height: number,
  ribs: number,
  mat: THREE.Material,
  ribDepth = 0.012
): THREE.Mesh {
  const pts: THREE.Vector2[] = [];
  const segs = ribs * 2;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const baseR = THREE.MathUtils.lerp(bottomR, topR, t);
    const wave = i % 2 === 0 ? ribDepth : -ribDepth * 0.9;
    pts.push(new THREE.Vector2(Math.max(0.014, baseR + wave), t * height));
  }
  const geo = new THREE.LatheGeometry(pts, 28);
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, mat);
}

function buildPleatedCurtain(mat: THREE.Material): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(0.32, 1.48, 22, 6);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const gather = 0.62 + 0.38 * Math.pow((y + 0.15) / 0.85, 2);
    pos.setX(i, x * gather);
    pos.setZ(i, Math.sin(x * 48) * 0.03 * gather);
  }
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, mat);
}

/** Sculpted proud high-contrast round louvered corner air vent mounted clearly on the Axor dashboard curve */
function buildRoundAirVent(radius: number, mats: TruckMaterials): THREE.Group {
  const g = new THREE.Group();
  // Molded matte-black housing barrel extending solidly back into dashboard
  const collar = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 1.14, radius * 1.2, 0.14, 36),
    mats.darkPlastic
  );
  collar.rotation.x = Math.PI / 2;
  collar.position.z = 0.062;
  g.add(collar);

  // Thick proud outer bezel flange ring cleanly framing the vent against the dark dash skin
  const outerFlange = new THREE.Mesh(
    new THREE.TorusGeometry(radius * 1.07, radius * 0.115, 14, 36),
    mats.seamDark
  );
  outerFlange.position.z = -0.008;
  g.add(outerFlange);

  // High-contrast satin-aluminum rotating outer ring so vent silhouette pops crisply from every angle
  const bezel = new THREE.Mesh(
    new THREE.TorusGeometry(radius * 0.96, radius * 0.11, 14, 36),
    mats.satinMetal
  );
  bezel.position.z = -0.014;
  g.add(bezel);

  // Deep pitch-black recessed circular air-duct cavity backing
  const back = new THREE.Mesh(new THREE.CircleGeometry(radius * 0.9, 32), mats.seamDark);
  back.rotation.y = Math.PI;
  back.position.z = -0.002;
  g.add(back);

  // Bright satin directional horizontal louvers strictly inside the bezel ring
  const innerLimit = radius * 0.78;
  for (let i = -1.5; i <= 1.5; i += 1) {
    const ly = i * (radius * 0.31);
    const halfW = Math.sqrt(Math.max(0.0001, innerLimit * innerLimit - ly * ly));
    const slat = new THREE.Mesh(
      new THREE.BoxGeometry(halfW * 2, 0.0065, 0.014),
      mats.satinMetal
    );
    slat.position.set(0, ly, -0.011);
    slat.rotation.x = 0.22;
    g.add(slat);
  }

  // Central dark vertical guide vane + bright chrome directional thumb tab
  const vRib = new THREE.Mesh(
    new THREE.BoxGeometry(0.007, innerLimit * 1.92, 0.015),
    mats.darkPlastic
  );
  vRib.position.z = -0.014;
  g.add(vRib);

  const thumb = new THREE.Mesh(
    createRoundedBoxGeometry(0.018, 0.013, 0.012, 0.004, 0.002, 1),
    mats.chrome
  );
  thumb.position.z = -0.022;
  g.add(thumb);
  return g;
}

function buildAirVentUnit(
  width: number,
  height: number,
  mats: TruckMaterials
): THREE.Group {
  const g = new THREE.Group();
  // Deep solid recessed vent tunnel box extending straight back into the console housing
  const housing = new THREE.Mesh(
    createRoundedBoxGeometry(width, height, 0.08, 0.01, 0.004, 2),
    mats.seamDark
  );
  housing.position.z = 0.025;
  g.add(housing);
  // Crisp thin outer bezel framing the louvers
  const rim = new THREE.Mesh(
    createRoundedBoxGeometry(width + 0.012, height + 0.012, 0.016, 0.012, 0.004, 2),
    mats.dashDark
  );
  rim.position.z = -0.005;
  g.add(rim);
  const cavity = new THREE.Mesh(
    new THREE.PlaneGeometry(width - 0.01, height - 0.01),
    mats.seamDark
  );
  cavity.rotation.y = Math.PI;
  cavity.position.z = -0.014;
  g.add(cavity);
  for (let i = 0; i < 4; i++) {
    const ly = -height * 0.3 + (i / 3) * height * 0.6;
    const louver = new THREE.Mesh(
      new THREE.BoxGeometry(width * 0.88, 0.007, 0.014),
      mats.dashTrimGrey
    );
    louver.position.set(0, ly, -0.018);
    louver.rotation.x = 0.16;
    g.add(louver);
  }
  const thumb = new THREE.Mesh(
    new THREE.BoxGeometry(0.016, 0.015, 0.014),
    mats.satinMetal
  );
  thumb.position.set(0, 0, -0.022);
  g.add(thumb);
  return g;
}

/** Taller, plumper ("pofuduk") Axor air-suspended comfort seat with smooth rounded bolsters */
function buildAxorSeat(
  mats: TruckMaterials,
  isDriver: boolean
): {
  group: THREE.Group;
  backFaceMatTargets: THREE.Mesh[];
  cushionTopTargets: THREE.Mesh[];
  bolsterTargets: THREE.Mesh[];
} {
  const g = new THREE.Group();
  const backFaceMatTargets: THREE.Mesh[] = [];
  const cushionTopTargets: THREE.Mesh[] = [];
  const bolsterTargets: THREE.Mesh[] = [];

  const pedestal = new THREE.Mesh(
    createRoundedBoxGeometry(0.5, 0.13, 0.5, 0.032, 0.014, 2),
    mats.darkPlastic
  );
  pedestal.position.set(0, 0.065, 0);
  g.add(pedestal);

  // Air suspension accordion bellows rising from thicker lower pedestal
  const bellows = buildAccordionBoot(0.215, 0.19, 0.275, 7, mats.rubberBoot);
  bellows.position.set(0, 0.095, 0);
  g.add(bellows);

  const outerSide = isDriver ? 1 : -1;
  const ctrlBox = new THREE.Mesh(
    createRoundedBoxGeometry(0.068, 0.095, 0.26, 0.014, 0.007, 2),
    mats.darkPlastic
  );
  ctrlBox.position.set(outerSide * 0.285, 0.355, 0.07);
  g.add(ctrlBox);

  // Thickened plump deep thigh-supporting seat base cushion
  const cushion = new THREE.Mesh(
    createRoundedBoxGeometry(0.58, 0.235, 0.58, 0.08, 0.044, 4),
    mats.dashDark
  );
  cushion.position.set(0, 0.415, 0.045);
  cushion.castShadow = true;
  cushion.receiveShadow = true;
  bolsterTargets.push(cushion);
  g.add(cushion);

  // Soft pillowy quilted/ribbed cushion insert sitting flush on top
  const cTop = new THREE.Mesh(
    createRoundedBoxGeometry(0.45, 0.068, 0.5, 0.045, 0.02, 3),
    mats.factoryFabric
  );
  cTop.position.set(0, 0.515, 0.055);
  cushionTopTargets.push(cTop);
  g.add(cTop);

  // Fat beveled lateral thigh bolsters
  [-0.255, 0.255].forEach((sx) => {
    const b = new THREE.Mesh(new THREE.CapsuleGeometry(0.072, 0.41, 10, 18), mats.dashDark);
    b.rotation.x = Math.PI / 2;
    b.position.set(sx, 0.47, 0.045);
    bolsterTargets.push(b);
    g.add(b);
  });

  // Rounded front thigh-extension bolster roll
  const frontRoll = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.062, 0.4, 10, 16),
    mats.dashDark
  );
  frontRoll.rotation.z = Math.PI / 2;
  frontRoll.position.set(0, 0.46, 0.32);
  bolsterTargets.push(frontRoll);
  g.add(frontRoll);

  // Tall plush sculpted backrest
  const backGroup = new THREE.Group();
  backGroup.position.set(0, 0.47, -0.2);
  backGroup.rotation.x = -0.14;
  g.add(backGroup);

  const backMain = new THREE.Mesh(
    createRoundedBoxGeometry(0.56, 0.8, 0.175, 0.08, 0.044, 4),
    mats.dashDark
  );
  backMain.position.set(0, 0.39, 0);
  backMain.castShadow = true;
  backMain.receiveShadow = true;
  bolsterTargets.push(backMain);
  backGroup.add(backMain);

  // Generous lumbar & rib-hugging side bolsters
  [-0.248, 0.248].forEach((sx) => {
    const sb = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.58, 10, 18), mats.dashDark);
    sb.position.set(sx, 0.36, 0.045);
    bolsterTargets.push(sb);
    backGroup.add(sb);
  });

  // Plump ribbed backrest center insert (two soft horizontal pillow sections)
  const backFace = new THREE.Mesh(
    createRoundedBoxGeometry(0.42, 0.72, 0.055, 0.042, 0.02, 3),
    mats.factoryFabric
  );
  backFace.position.set(0, 0.39, 0.082);
  backFaceMatTargets.push(backFace);
  backGroup.add(backFace);

  // Extra lower lumbar cushion puff
  const lumbarPuff = new THREE.Mesh(
    createRoundedBoxGeometry(0.39, 0.22, 0.055, 0.04, 0.02, 3),
    mats.factoryFabric
  );
  lumbarPuff.position.set(0, 0.2, 0.098);
  backFaceMatTargets.push(lumbarPuff);
  backGroup.add(lumbarPuff);

  // Tall plump rounded Actros L headrest dome
  const head = new THREE.Mesh(
    createRoundedBoxGeometry(0.36, 0.3, 0.16, 0.095, 0.042, 4),
    mats.dashDark
  );
  head.position.set(0, 0.87, 0.015);
  head.castShadow = true;
  bolsterTargets.push(head);
  backGroup.add(head);

  const headPad = new THREE.Mesh(
    createRoundedBoxGeometry(0.28, 0.21, 0.045, 0.04, 0.018, 3),
    mats.factoryFabric
  );
  headPad.position.set(0, 0.865, 0.09);
  backFaceMatTargets.push(headPad);
  backGroup.add(headPad);

  // Integrated shoulder seatbelt strap + glowing red buckle
  const strap = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.92, 0.014), mats.seatbeltBlack);
  strap.position.set(outerSide * 0.23, 0.45, 0.105);
  strap.rotation.z = outerSide * 0.08;
  backGroup.add(strap);

  const buckleBase = new THREE.Mesh(
    createRoundedBoxGeometry(0.054, 0.1, 0.044, 0.01, 0.006, 2),
    mats.darkPlastic
  );
  buckleBase.position.set(-outerSide * 0.285, 0.43, -0.01);
  g.add(buckleBase);

  const buckleRed = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.026, 0.026), mats.redButton);
  buckleRed.position.set(-outerSide * 0.285, 0.486, -0.01);
  g.add(buckleRed);

  // Dual fat padded folding armrests
  [-0.315, 0.315].forEach((ax) => {
    const armrest = new THREE.Mesh(
      createRoundedBoxGeometry(0.096, 0.086, 0.41, 0.034, 0.018, 3),
      mats.dashDark
    );
    armrest.position.set(ax, 0.67, 0.13);
    armrest.castShadow = true;
    g.add(armrest);
  });

  return { group: g, backFaceMatTargets, cushionTopTargets, bolsterTargets };
}

/**
 * Tall, cleanly spaced sculpted accordion shifter boot (4 distinct separated folds with satin valley rings).
 */
function buildSpacedShifterBoot(mats: TruckMaterials): THREE.Group {
  const g = new THREE.Group();
  const pts: THREE.Vector2[] = [];
  const totalH = 0.118;
  const rBase = 0.056;
  const rTop = 0.019;
  const folds = 4;
  pts.push(new THREE.Vector2(rBase, 0.0));
  for (let i = 0; i < folds; i++) {
    const t0 = i / folds;
    const t1 = (i + 1) / folds;
    const y0 = t0 * totalH;
    const y1 = t1 * totalH;
    const baseR0 = THREE.MathUtils.lerp(rBase, rTop, t0);
    const baseR1 = THREE.MathUtils.lerp(rBase, rTop, t1);
    const midR = (baseR0 + baseR1) * 0.5;
    // Wide sculpted outer ridge + crisp spaced flat concave valley between folds
    const peakOut = THREE.MathUtils.lerp(0.013, 0.0085, (t0 + t1) * 0.5);
    const valleyIn = THREE.MathUtils.lerp(0.01, 0.006, t1);
    pts.push(new THREE.Vector2(baseR0 + peakOut * 0.35, y0 + (y1 - y0) * 0.14));
    pts.push(new THREE.Vector2(midR + peakOut, y0 + (y1 - y0) * 0.38));
    pts.push(new THREE.Vector2(midR + peakOut * 0.88, y0 + (y1 - y0) * 0.52));
    pts.push(new THREE.Vector2(baseR1 - valleyIn, y0 + (y1 - y0) * 0.82));
    pts.push(new THREE.Vector2(baseR1 - valleyIn * 0.72, y1));
  }
  pts.push(new THREE.Vector2(rTop, totalH));
  const geo = new THREE.LatheGeometry(pts, 32);
  geo.computeVertexNormals();
  const bootMesh = new THREE.Mesh(geo, mats.rubberBoot);
  bootMesh.castShadow = true;
  bootMesh.receiveShadow = true;
  g.add(bootMesh);

  // Subtle recessed dark-gloss trim bands inside the spaced valleys so every fold reads crisply
  for (let i = 1; i < folds; i++) {
    const t = i / folds;
    const vr = THREE.MathUtils.lerp(rBase, rTop, t) - THREE.MathUtils.lerp(0.0085, 0.005, t);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(vr, 0.0022, 8, 28),
      mats.seamDark
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = t * totalH - 0.002;
    g.add(ring);
  }
  return g;
}

export function buildAxorInterior(
  mats: TruckMaterials,
  textures: TextureBundle,
  _isSoftwareGl = false
): AxorInteriorHandles {
  const group = new THREE.Group();
  group.name = 'AxorInterior';

  // === 0. ENCLOSED TALL HIGH-ROOF L-CAB LINING (sculpted lofted shell strictly inset inside roofCap!) ===
  // Uses the exact rounded contour of exterior roofCap inset >= 86mm on every face & corner
  // so zero interior carpet/upholstery can ever poke through the white exterior roof.
  const innerRoofRings = [
    makeRoundedRectRingXZ(1.12, 0.34, 2.37, 3.0, 0.25, 0.085, 0.02, 7),
    makeRoundedRectRingXZ(1.105, 0.355, 2.35, 3.24, 0.27, 0.08, 0.016, 7),
    makeRoundedRectRingXZ(1.07, 0.38, 2.28, 3.455, 0.29, 0.065, 0.01, 7),
  ];
  const innerRoofLiner = new THREE.Mesh(
    createLoftedGeometry(innerRoofRings, true, false, true),
    mats.redVelvet
  );
  innerRoofLiner.receiveShadow = true;
  group.add(innerRoofLiner);

  // Flat planar-UV velvet/carpet ceiling inlay seated flush below innerRoofLiner top
  // so fabric weave texture reads identically to the floor carpet across the entire ceiling!
  const ceilW = 1.02;
  const ceilBack = 0.42;
  const ceilFront = 2.22;
  const ceilR = 0.26;
  const ceilShape = new THREE.Shape();
  ceilShape.moveTo(-ceilW + ceilR, ceilBack);
  ceilShape.lineTo(ceilW - ceilR, ceilBack);
  ceilShape.quadraticCurveTo(ceilW, ceilBack, ceilW, ceilBack + ceilR);
  ceilShape.lineTo(ceilW, ceilFront - ceilR);
  ceilShape.quadraticCurveTo(ceilW, ceilFront, ceilW - ceilR, ceilFront);
  ceilShape.lineTo(-ceilW + ceilR, ceilFront);
  ceilShape.quadraticCurveTo(-ceilW, ceilFront, -ceilW, ceilFront - ceilR);
  ceilShape.lineTo(-ceilW, ceilBack + ceilR);
  ceilShape.quadraticCurveTo(-ceilW, ceilBack, -ceilW + ceilR, ceilBack);
  const ceilGeo = new THREE.ShapeGeometry(ceilShape, 10);
  // Rotate so shape (X, Y) maps to world (X, Z) with normal facing straight down (-Y) into the cab
  ceilGeo.rotateX(Math.PI / 2);
  // Scale planar UVs to match floor carpet weave density cleanly
  const cUv = ceilGeo.attributes.uv;
  for (let i = 0; i < cUv.count; i++) {
    cUv.setXY(i, cUv.getX(i) * 0.5, cUv.getY(i) * 0.5);
  }
  const ceiling = new THREE.Mesh(ceilGeo, mats.redVelvet);
  ceiling.position.y = 3.436;
  ceiling.receiveShadow = true;
  group.add(ceiling);

  const pillarMeshes: THREE.Mesh[] = [];
  const headlinerMeshes: THREE.Mesh[] = [innerRoofLiner, ceiling];

  // Lower rear cabin wall trimmed strictly below the rounded roof taper (top y = 3.04)
  const rearWall = new THREE.Mesh(
    new THREE.BoxGeometry(2.16, 1.68, 0.05),
    mats.pillarLightGrey
  );
  rearWall.position.set(0, 2.2, 0.345);
  pillarMeshes.push(rearWall);
  group.add(rearWall);

  // Upper rear carpet accent panel strictly inside the rounded innerRoofLiner back curve
  const rearUpper = new THREE.Mesh(
    createRoundedBoxGeometry(1.78, 0.44, 0.04, 0.14, 0.012, 2),
    mats.redVelvet
  );
  rearUpper.position.set(0, 3.22, 0.382);
  headlinerMeshes.push(rearUpper);
  group.add(rearUpper);

  // Solid full-width interior front firewall bulkhead sealing behind pedals & under entire dash
  const frontFirewall = new THREE.Mesh(
    createRoundedBoxGeometry(2.34, 0.96, 0.07, 0.02, 0.008, 1),
    mats.darkPlastic
  );
  frontFirewall.position.set(0, 1.84, 2.575);
  frontFirewall.receiveShadow = true;
  group.add(frontFirewall);

  [-1, 1].forEach((side) => {
    // Sleeper quarter panel trimmed cleanly inside sleeperSide & below rounded roof base
    const qPanel = new THREE.Mesh(
      new THREE.BoxGeometry(0.045, 1.68, 0.86),
      mats.pillarLightGrey
    );
    qPanel.position.set(side * 1.125, 2.2, 0.82);
    pillarMeshes.push(qPanel);
    group.add(qPanel);

    const bTrim = new THREE.Mesh(
      createRoundedBoxGeometry(0.085, 1.7, 0.14, 0.02, 0.008, 2),
      mats.pillarLightGrey
    );
    bTrim.position.set(side * 1.11, 2.23, 1.24);
    pillarMeshes.push(bTrim);
    group.add(bTrim);

    const aTrim = new THREE.Mesh(
      createRoundedBoxGeometry(0.068, 0.96, 0.072, 0.016, 0.006, 2),
      mats.pillarLightGrey
    );
    aTrim.position.set(side * 1.095, 2.64, 2.41);
    aTrim.rotation.x = -0.25;
    pillarMeshes.push(aTrim);
    group.add(aTrim);

    // Carpet-lined inner cant-rail header beam tucked safely inside roofCap (zero exterior protrusion!)
    const upperDoorHeader = new THREE.Mesh(
      createRoundedBoxGeometry(0.09, 0.42, 1.56, 0.04, 0.012, 2),
      mats.redVelvet
    );
    upperDoorHeader.position.set(side * 1.06, 3.21, 1.34);
    headlinerMeshes.push(upperDoorHeader);
    group.add(upperDoorHeader);
  });

  // === 1. FLOOR CARPET & ENGINE TUNNEL (solid thick plush slab + tailored standard footwell mats) ===
  const floorMatMesh = new THREE.Mesh(
    new THREE.BoxGeometry(2.28, 0.026, 2.3),
    mats.redVelvet
  );
  floorMatMesh.position.set(0, 1.389, 1.43);
  floorMatMesh.receiveShadow = true;
  group.add(floorMatMesh);

  const tunnelMesh = new THREE.Mesh(
    createRoundedBoxGeometry(0.7, 0.165, 1.44, 0.06, 0.032, 3),
    mats.redVelvet
  );
  tunnelMesh.position.set(0, 1.452, 1.78);
  tunnelMesh.receiveShadow = true;
  group.add(tunnelMesh);

  // Soft tailored dark-charcoal plush floor mats with piping border (visible on standard factory package!)
  const standardFloorMatsGroup = new THREE.Group();
  standardFloorMatsGroup.visible = false;
  [0.64, -0.64].forEach((mx) => {
    const padRim = new THREE.Mesh(
      createRoundedBoxGeometry(0.62, 0.016, 0.72, 0.05, 0.008, 2),
      mats.seamDark
    );
    padRim.position.set(mx, 1.404, 2.02);
    padRim.receiveShadow = true;
    const padPlush = new THREE.Mesh(
      createRoundedBoxGeometry(0.56, 0.018, 0.66, 0.04, 0.008, 2),
      mats.standardPlushCarpet
    );
    padPlush.position.set(mx, 1.408, 2.02);
    padPlush.receiveShadow = true;
    standardFloorMatsGroup.add(padRim, padPlush);
  });
  group.add(standardFloorMatsGroup);

  // Local sleeper bedding materials (cleaned up in dispose)
  const pillowMat = new THREE.MeshStandardMaterial({
    color: 0xe6e9ef,
    roughness: 0.9,
    metalness: 0.02,
  });
  const accentPillowMat = new THREE.MeshStandardMaterial({
    color: 0x7c202c,
    roughness: 0.85,
    metalness: 0.02,
  });
  const duvetMat = new THREE.MeshStandardMaterial({
    color: 0x2a2f3a,
    roughness: 0.88,
    metalness: 0.02,
  });
  const duvetFoldMat = new THREE.MeshStandardMaterial({
    color: 0x6b2029,
    roughness: 0.86,
    metalness: 0.02,
  });

  // Molded lower center floor organizer tray (eşya gözü) seated cleanly behind console tower
  const trayGroup = new THREE.Group();
  trayGroup.position.set(-0.12, 1.545, 1.66);
  group.add(trayGroup);

  trayGroup.add(
    new THREE.Mesh(createRoundedBoxGeometry(0.44, 0.032, 0.3, 0.035, 0.008, 2), mats.seamDark)
  );
  const trayBackWall = new THREE.Mesh(
    createRoundedBoxGeometry(0.44, 0.072, 0.028, 0.014, 0.006, 2),
    mats.dashTrimGrey
  );
  trayBackWall.position.set(0, 0.028, -0.136);
  trayGroup.add(trayBackWall);
  [-0.206, 0.206].forEach((tx) => {
    const wall = new THREE.Mesh(
      createRoundedBoxGeometry(0.028, 0.072, 0.3, 0.014, 0.006, 2),
      mats.dashTrimGrey
    );
    wall.position.set(tx, 0.028, 0);
    trayGroup.add(wall);
  });
  [-0.08, 0.08].forEach((rx) => {
    const rib = new THREE.Mesh(
      createRoundedBoxGeometry(0.018, 0.056, 0.265, 0.008, 0.004, 1),
      mats.dashDark
    );
    rib.position.set(rx, 0.02, 0.006);
    trayGroup.add(rib);
  });

  // === 2. CONTINUOUS WRAP-AROUND LOFTED AXOR DASHBOARD ===
  const sculptedDash = buildSculptedAxorDashboard(mats);
  group.add(sculptedDash.dashBody);
  group.add(sculptedDash.velvetTopOverlay);
  group.add(sculptedDash.kneeBolsterMesh);
  group.add(sculptedDash.cockpitSpearMesh);

  // Slim door-to-dash corner seal trims tucked cleanly inside narrowed dash ends (zero clipping into closed doors!)
  const dashSideWings: THREE.Mesh[] = [];
  [-1, 1].forEach((side) => {
    const wing = new THREE.Mesh(
      createRoundedBoxGeometry(0.036, 0.3, 0.16, 0.01, 0.004, 2),
      mats.tabaDark
    );
    wing.position.set(side * 1.044, 2.09, 2.43);
    wing.rotation.y = side > 0 ? 0.12 : -0.12;
    dashSideWings.push(wing);
    group.add(wing);
  });

  // Cleanly aligned lower center console stack sitting strictly BELOW centerConsole (zero clipping!)
  const consoleTowerGroup = new THREE.Group();
  consoleTowerGroup.position.set(-0.16, 1.69, 2.085);
  consoleTowerGroup.rotation.y = -0.14;
  group.add(consoleTowerGroup);

  // Main housing (world y = 1.5375 .. 1.8425, safely below centerConsole bottom y = 1.855)
  const towerCore = new THREE.Mesh(
    createRoundedBoxGeometry(0.36, 0.305, 0.28, 0.032, 0.014, 3),
    mats.dashDark
  );
  towerCore.position.set(0, 0, 0.01);
  towerCore.castShadow = true;
  towerCore.receiveShadow = true;
  consoleTowerGroup.add(towerCore);

  // Recessed shadow-gap collar tucked cleanly up beneath the radio/HVAC fascia
  const towerNeck = new THREE.Mesh(
    createRoundedBoxGeometry(0.325, 0.032, 0.22, 0.018, 0.008, 2),
    mats.seamDark
  );
  towerNeck.position.set(0, 0.158, 0.03);
  consoleTowerGroup.add(towerNeck);

  // Grounded plinth wrapping flush onto the engine tunnel carpet (y = 1.53)
  const towerPlinth = new THREE.Mesh(
    createRoundedBoxGeometry(0.382, 0.034, 0.298, 0.02, 0.008, 2),
    mats.seamDark
  );
  towerPlinth.position.set(0, -0.145, 0.006);
  towerPlinth.receiveShadow = true;
  consoleTowerGroup.add(towerPlinth);

  // Slim sculpted side cheek accents matching upper console bezel lines
  const towerCheeks: THREE.Mesh[] = [];
  [-0.174, 0.174].forEach((sx) => {
    const cheek = new THREE.Mesh(
      createRoundedBoxGeometry(0.018, 0.245, 0.25, 0.008, 0.004, 2),
      mats.dashTrimGrey
    );
    cheek.position.set(sx, -0.004, 0.006);
    towerCheeks.push(cheek);
    consoleTowerGroup.add(cheek);
  });

  // Top satin-aluminum divider trim strip separating upper HVAC/radio from lower storage stack
  const towerTrimBar = new THREE.Mesh(
    createRoundedBoxGeometry(0.32, 0.011, 0.018, 0.005, 0.003, 1),
    mats.satinMetal
  );
  towerTrimBar.position.set(0, 0.132, -0.132);
  consoleTowerGroup.add(towerTrimBar);

  // Framed recessed open storage cubby with non-slip liner and soft amber pocket accent
  const cubbyBezel = new THREE.Mesh(
    createRoundedBoxGeometry(0.296, 0.108, 0.024, 0.016, 0.006, 2),
    mats.dashTrimGrey
  );
  cubbyBezel.position.set(0, 0.056, -0.128);
  consoleTowerGroup.add(cubbyBezel);

  const cubbyRecess = new THREE.Mesh(
    createRoundedBoxGeometry(0.268, 0.082, 0.072, 0.012, 0.006, 2),
    mats.seamDark
  );
  cubbyRecess.position.set(0, 0.056, -0.106);
  consoleTowerGroup.add(cubbyRecess);

  const cubbyMat = new THREE.Mesh(
    createRoundedBoxGeometry(0.252, 0.008, 0.064, 0.004, 0.002, 1),
    mats.darkPlastic
  );
  cubbyMat.position.set(0, 0.02, -0.106);
  consoleTowerGroup.add(cubbyMat);

  const cubbyGlow = new THREE.Mesh(
    new THREE.BoxGeometry(0.21, 0.004, 0.008),
    new THREE.MeshBasicMaterial({ color: 0xf59e0b, toneMapped: false })
  );
  cubbyGlow.position.set(0, 0.091, -0.126);
  consoleTowerGroup.add(cubbyGlow);

  // Lower utility strip: twin 12V/24V sockets + twin backlit USB-C ports
  const utilityPlate = new THREE.Mesh(
    createRoundedBoxGeometry(0.296, 0.084, 0.018, 0.012, 0.005, 2),
    mats.seamDark
  );
  utilityPlate.position.set(0, -0.056, -0.129);
  consoleTowerGroup.add(utilityPlate);

  [-0.088, 0.088].forEach((sx) => {
    const socketCollar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.017, 0.018, 0.018, 20),
      mats.satinMetal
    );
    socketCollar.rotation.x = Math.PI / 2;
    socketCollar.position.set(sx, -0.056, -0.136);
    const socketWell = new THREE.Mesh(
      new THREE.CylinderGeometry(0.011, 0.011, 0.02, 16),
      mats.darkPlastic
    );
    socketWell.rotation.x = Math.PI / 2;
    socketWell.position.set(sx, -0.056, -0.137);
    consoleTowerGroup.add(socketCollar, socketWell);
  });

  const usbGlowMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, toneMapped: false });
  [-0.022, 0.022].forEach((ux) => {
    const usbHousing = new THREE.Mesh(
      createRoundedBoxGeometry(0.026, 0.014, 0.012, 0.004, 0.002, 1),
      mats.darkPlastic
    );
    usbHousing.position.set(ux, -0.044, -0.138);
    const usbSlot = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.004, 0.004), usbGlowMat);
    usbSlot.position.set(ux, -0.044, -0.1445);
    consoleTowerGroup.add(usbHousing, usbSlot);
  });

  const auxLabel = new THREE.Mesh(
    createRoundedBoxGeometry(0.068, 0.016, 0.008, 0.003, 0.001, 1),
    mats.dashTrimGrey
  );
  auxLabel.position.set(0, -0.072, -0.138);
  consoleTowerGroup.add(auxLabel);

  // Low molded bridge spine joining console tower base seamlessly back to the floor organizer tray
  const tunnelBridge = new THREE.Mesh(
    createRoundedBoxGeometry(0.3, 0.052, 0.24, 0.022, 0.01, 2),
    mats.dashDark
  );
  tunnelBridge.position.set(-0.14, 1.545, 1.88);
  tunnelBridge.receiveShadow = true;
  group.add(tunnelBridge);

  // Molded curved passenger mid-level open shelf cleanly to the passenger side of the console tower
  const shelfGroup = new THREE.Group();
  shelfGroup.position.set(-0.66, 1.84, 2.24);
  shelfGroup.rotation.y = -0.1;
  group.add(shelfGroup);
  const shelfBody = new THREE.Mesh(
    createRoundedBoxGeometry(0.56, 0.095, 0.22, 0.04, 0.016, 2),
    mats.tabaDark
  );
  shelfGroup.add(shelfBody);
  const shelfPocket = new THREE.Mesh(
    createRoundedBoxGeometry(0.48, 0.036, 0.15, 0.025, 0.007, 1),
    mats.seamDark
  );
  shelfPocket.position.set(0, 0.04, -0.01);
  shelfGroup.add(shelfPocket);
  [-0.1, 0.1].forEach((dx) => {
    const div = new THREE.Mesh(
      createRoundedBoxGeometry(0.02, 0.08, 0.14, 0.008, 0.004, 1),
      mats.tabaCognac
    );
    div.position.set(dx, 0.042, -0.02);
    shelfGroup.add(div);
  });

  // Sculpted upper passenger tray with twin recessed circular cup holders
  const cupTray = new THREE.Mesh(
    createRoundedBoxGeometry(0.56, 0.028, 0.28, 0.04, 0.01, 2),
    mats.tabaDark
  );
  cupTray.position.set(-0.42, 2.275, 2.38);
  group.add(cupTray);
  [-0.36, -0.25].forEach((cx) => {
    const cupRim = new THREE.Mesh(
      new THREE.TorusGeometry(0.04, 0.007, 10, 22),
      mats.tabaAccentTrim
    );
    cupRim.rotation.x = Math.PI / 2;
    cupRim.position.set(cx, 2.292, 2.28);
    group.add(cupRim);
    const cupHole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.036, 0.034, 0.03, 18),
      mats.seamDark
    );
    cupHole.position.set(cx, 2.28, 2.28);
    group.add(cupHole);
  });

  // Optional Blue Velvet Plush Mat (for 'blue_plush' style)
  const dashVelvetMat = new THREE.Mesh(
    createRoundedBoxGeometry(1.06, 0.022, 0.34, 0.04, 0.008, 2),
    mats.blueVelvet
  );
  dashVelvetMat.position.set(-0.5, 2.285, 2.36);
  dashVelvetMat.visible = false;
  group.add(dashVelvetMat);

  // === 3. RECESSED SILVER-FRAMED VDO INSTRUMENT CLUSTER (flush dual-screen line with CarPlay, clear sightline!) ===
  const binnacle = new THREE.Group();
  binnacle.position.set(0.58, 2.24, 2.12);
  group.add(binnacle);

  sculptedDash.clusterSilverBezel.position.set(0, 0.012, 0.004);
  binnacle.add(sculptedDash.clusterSilverBezel);

  const clusterBack = new THREE.Mesh(
    createRoundedBoxGeometry(0.53, 0.23, 0.02, 0.032, 0.006, 2),
    mats.seamDark
  );
  clusterBack.position.set(0, 0.014, 0.022);
  binnacle.add(clusterBack);

  // Speedometer dial (LEFT from driver eye = +X) + satin chrome bezel ring
  const spdDial = new THREE.Mesh(
    new THREE.CircleGeometry(0.082, 36),
    new THREE.MeshStandardMaterial({
      map: textures.speedometerDial,
      emissive: 0xffffff,
      emissiveMap: textures.speedometerDial,
      emissiveIntensity: 0.5,
      roughness: 0.3,
    })
  );
  spdDial.rotation.y = Math.PI;
  spdDial.position.set(0.148, 0.024, 0.006);
  const spdRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.083, 0.005, 10, 36),
    mats.satinMetal
  );
  spdRing.position.set(0.148, 0.024, 0.004);
  binnacle.add(spdDial, spdRing);

  const speedNeedlePivot = new THREE.Group();
  speedNeedlePivot.position.set(0.148, 0.024, 0.002);
  const spdNeedle = new THREE.Mesh(
    new THREE.BoxGeometry(0.006, 0.068, 0.004),
    mats.needleOrange
  );
  spdNeedle.position.y = 0.027;
  speedNeedlePivot.add(spdNeedle);
  const spdCap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.012, 0.012, 0.008, 16),
    mats.darkPlastic
  );
  spdCap.rotation.x = Math.PI / 2;
  speedNeedlePivot.add(spdCap);
  binnacle.add(speedNeedlePivot);

  // Tachometer dial (RIGHT from driver eye = -X) + satin chrome bezel ring
  const rpmDial = new THREE.Mesh(
    new THREE.CircleGeometry(0.082, 36),
    new THREE.MeshStandardMaterial({
      map: textures.tachometerDial,
      emissive: 0xffffff,
      emissiveMap: textures.tachometerDial,
      emissiveIntensity: 0.5,
      roughness: 0.3,
    })
  );
  rpmDial.rotation.y = Math.PI;
  rpmDial.position.set(-0.148, 0.024, 0.006);
  const rpmRing = spdRing.clone();
  rpmRing.position.x = -0.148;
  binnacle.add(rpmDial, rpmRing);

  const rpmNeedlePivot = new THREE.Group();
  rpmNeedlePivot.position.set(-0.148, 0.024, 0.002);
  const rpmNeedle = new THREE.Mesh(
    new THREE.BoxGeometry(0.006, 0.068, 0.004),
    mats.needleOrange
  );
  rpmNeedle.position.y = 0.027;
  rpmNeedlePivot.add(rpmNeedle);
  rpmNeedlePivot.add(spdCap.clone());
  binnacle.add(rpmNeedlePivot);

  // Central Monochrome LCD Multi-Info Display
  const lcdScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.122, 0.08),
    new THREE.MeshStandardMaterial({
      map: textures.lcdTexture,
      emissive: 0xb8cddb,
      emissiveMap: textures.lcdTexture,
      emissiveIntensity: 0.68,
      roughness: 0.22,
    })
  );
  lcdScreen.rotation.y = Math.PI;
  lcdScreen.position.set(0, 0.056, 0.006);
  binnacle.add(lcdScreen);

  const subDial = new THREE.Mesh(
    new THREE.PlaneGeometry(0.124, 0.05),
    new THREE.MeshStandardMaterial({
      map: textures.subGaugesDial,
      emissive: 0xffffff,
      emissiveMap: textures.subGaugesDial,
      emissiveIntensity: 0.44,
      roughness: 0.32,
    })
  );
  subDial.rotation.y = Math.PI;
  subDial.position.set(0, -0.018, 0.006);
  binnacle.add(subDial);

  const turnSignalIndicatorMatL = new THREE.MeshStandardMaterial({
    color: 0x166534,
    emissive: 0x22c55e,
    emissiveIntensity: 0,
  });
  const turnSignalIndicatorMatR = new THREE.MeshStandardMaterial({
    color: 0x166534,
    emissive: 0x22c55e,
    emissiveIntensity: 0,
  });
  const parkBrakeIndicatorMat = new THREE.MeshStandardMaterial({
    color: 0x7f1d1d,
    emissive: 0xef4444,
    emissiveIntensity: 1.5,
  });
  const highBeamIndicatorMat = new THREE.MeshStandardMaterial({
    color: 0x1e3a8a,
    emissive: 0x3b82f6,
    emissiveIntensity: 0,
  });

  const makeLamp = (x: number, m: THREE.Material) => {
    const l = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.012, 0.006), m);
    l.position.set(x, -0.062, 0.004);
    binnacle.add(l);
  };
  makeLamp(0.085, turnSignalIndicatorMatL);
  makeLamp(0.028, parkBrakeIndicatorMat);
  makeLamp(-0.028, highBeamIndicatorMat);
  makeLamp(-0.085, turnSignalIndicatorMatR);

  // === 4. ALIGNED DRIVER-CURVED SWITCH WING (solid backing pod seated deep into dashBody!) ===
  const switchWing = new THREE.Group();
  switchWing.position.set(0.14, 2.04, dashFrontZ(0.14) - 0.026);
  switchWing.rotation.y = -0.18;
  group.add(switchWing);

  const switchPod = new THREE.Mesh(
    createRoundedBoxGeometry(0.278, 0.244, 0.3, 0.022, 0.008, 2),
    mats.dashDark
  );
  switchPod.position.set(0, 0, 0.148);
  switchWing.add(switchPod);

  const switchFrame = new THREE.Mesh(
    createRoundedBoxGeometry(0.282, 0.25, 0.036, 0.022, 0.008, 2),
    mats.seamDark
  );
  switchWing.add(switchFrame);

  const switchFace = new THREE.Mesh(
    new THREE.PlaneGeometry(0.252, 0.205),
    new THREE.MeshStandardMaterial({
      map: textures.switchPanel,
      roughness: 0.38,
      emissive: 0x20242c,
      emissiveIntensity: 0.26,
    })
  );
  switchFace.position.set(0, 0.0, -0.02);
  switchFace.rotation.y = Math.PI;
  switchWing.add(switchFace);

  // Physical tiltable backlit cockpit switches (headlight, wiper, reading lamp, hazard)
  const swHeadlightGlowMat = new THREE.MeshBasicMaterial({ color: 0x334155, toneMapped: false });
  const swWiperGlowMat = new THREE.MeshBasicMaterial({ color: 0x334155, toneMapped: false });
  const swReadingGlowMat = new THREE.MeshBasicMaterial({ color: 0x334155, toneMapped: false });
  const swHazardGlowMat = new THREE.MeshBasicMaterial({ color: 0x991b1b, toneMapped: false });

  const makeBacklitSwitch = (ky: number, glowMat: THREE.MeshBasicMaterial): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(0.016, ky, -0.022);
    const cap = new THREE.Mesh(
      createRoundedBoxGeometry(0.032, 0.044, 0.022, 0.005, 0.003, 1),
      mats.darkPlastic
    );
    cap.position.z = -0.008;
    const ledBar = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.006, 0.005), glowMat);
    ledBar.position.set(0, 0.012, -0.02);
    pivot.add(cap, ledBar);
    switchWing.add(pivot);
    return pivot;
  };
  const swHeadlightPivot = makeBacklitSwitch(0.06, swHeadlightGlowMat);
  const swWiperPivot = makeBacklitSwitch(0.0, swWiperGlowMat);
  const swReadingPivot = makeBacklitSwitch(-0.058, swReadingGlowMat);

  const hazardBtn = new THREE.Mesh(
    createRoundedBoxGeometry(0.032, 0.048, 0.022, 0.006, 0.003, 1),
    mats.redButton
  );
  hazardBtn.position.set(-0.042, 0.048, -0.029);
  const hazardTriangle = new THREE.Mesh(
    new THREE.ConeGeometry(0.009, 0.015, 3),
    swHazardGlowMat
  );
  hazardTriangle.position.set(-0.042, 0.049, -0.041);
  switchWing.add(hazardBtn, hazardTriangle);
  const hazardBtnHitTarget = hazardBtn;

  // === 5. ALIGNED CENTER HVAC, TWIN LOUVER VENTS, "NOT AUS" & RADIO (solid backing pod seated deep into dashBody!) ===
  const centerConsole = new THREE.Group();
  centerConsole.position.set(-0.19, 2.01, dashFrontZ(-0.19) - 0.026);
  centerConsole.rotation.y = -0.14;
  group.add(centerConsole);

  // Solid molded deep housing pod filling 100% behind the vents, HVAC & radio with ZERO air gap
  const consolePod = new THREE.Mesh(
    createRoundedBoxGeometry(0.358, 0.304, 0.32, 0.022, 0.008, 2),
    mats.dashDark
  );
  consolePod.position.set(0, 0, 0.158);
  centerConsole.add(consolePod);

  const consoleFrame = new THREE.Mesh(
    createRoundedBoxGeometry(0.362, 0.31, 0.032, 0.022, 0.008, 2),
    mats.seamDark
  );
  centerConsole.add(consoleFrame);

  const ventL = buildAirVentUnit(0.152, 0.078, mats);
  ventL.position.set(0.084, 0.092, -0.014);
  const ventR = buildAirVentUnit(0.152, 0.078, mats);
  ventR.position.set(-0.084, 0.092, -0.014);
  centerConsole.add(ventL, ventR);

  const hvacFace = new THREE.Mesh(
    new THREE.PlaneGeometry(0.322, 0.096),
    new THREE.MeshStandardMaterial({
      map: textures.centerHvacPanel,
      roughness: 0.42,
      emissive: 0x22262d,
      emissiveIntensity: 0.24,
    })
  );
  hvacFace.position.set(0, -0.014, -0.017);
  hvacFace.rotation.y = Math.PI;
  centerConsole.add(hvacFace);

  const notAusBtn = new THREE.Mesh(
    createRoundedBoxGeometry(0.03, 0.042, 0.02, 0.006, 0.003, 1),
    mats.redButton
  );
  notAusBtn.position.set(0.118, -0.014, -0.024);
  centerConsole.add(notAusBtn);

  // Tactile 3D rotary HVAC climate dials (Temp, Fan Speed, Airflow) + crisp backlit temp display
  const hvacLcdCanvas = document.createElement('canvas');
  hvacLcdCanvas.width = 256;
  hvacLcdCanvas.height = 64;
  const hvacLcdCtx = hvacLcdCanvas.getContext('2d');
  if (hvacLcdCtx) {
    hvacLcdCtx.fillStyle = '#07161e';
    hvacLcdCtx.fillRect(0, 0, 256, 64);
    hvacLcdCtx.strokeStyle = '#38bdf8';
    hvacLcdCtx.lineWidth = 3;
    hvacLcdCtx.strokeRect(2, 2, 252, 60);
    hvacLcdCtx.fillStyle = '#38bdf8';
    hvacLcdCtx.font = 'bold 28px monospace';
    hvacLcdCtx.textAlign = 'left';
    hvacLcdCtx.textBaseline = 'middle';
    hvacLcdCtx.fillText('22°C', 14, 33);
    hvacLcdCtx.fillStyle = '#f8fafc';
    hvacLcdCtx.font = 'bold 18px monospace';
    hvacLcdCtx.textAlign = 'center';
    hvacLcdCtx.fillText('A/C', 132, 22);
    // Fan speed bars
    for (let i = 0; i < 5; i++) {
      hvacLcdCtx.fillStyle = i < 3 ? '#38bdf8' : '#1e3a4a';
      hvacLcdCtx.fillRect(102 + i * 12, 36, 9, 14);
    }
    hvacLcdCtx.fillStyle = '#fbbf24';
    hvacLcdCtx.font = 'bold 17px monospace';
    hvacLcdCtx.textAlign = 'right';
    hvacLcdCtx.fillText('AUTO', 242, 33);
  }
  const hvacLcdTex = new THREE.CanvasTexture(hvacLcdCanvas);
  hvacLcdTex.colorSpace = THREE.SRGBColorSpace;
  const hvacLcdMat = new THREE.MeshBasicMaterial({ map: hvacLcdTex, toneMapped: false });
  const hvacLcdMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.028), hvacLcdMat);
  hvacLcdMesh.position.set(-0.02, 0.018, -0.0195);
  hvacLcdMesh.rotation.y = Math.PI;
  centerConsole.add(hvacLcdMesh);

  [-0.088, -0.02, 0.048].forEach((rx, idx) => {
    const ringMat = new THREE.MeshBasicMaterial({
      color: idx === 0 ? 0xff4d2e : idx === 1 ? 0x38bdf8 : 0xfbbf24,
      toneMapped: false,
    });
    const dialHalo = new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.0022, 8, 24), ringMat);
    dialHalo.position.set(rx, -0.024, -0.02);
    const dialKnob = new THREE.Mesh(
      new THREE.CylinderGeometry(0.016, 0.018, 0.02, 20),
      mats.darkPlastic
    );
    dialKnob.rotation.x = Math.PI / 2;
    dialKnob.position.set(rx, -0.024, -0.028);
    const dialCap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.011, 0.011, 0.022, 16),
      mats.satinMetal
    );
    dialCap.rotation.x = Math.PI / 2;
    dialCap.position.set(rx, -0.024, -0.029);
    const tick = new THREE.Mesh(new THREE.BoxGeometry(0.0035, 0.012, 0.005), ringMat);
    tick.position.set(rx, -0.017, -0.04);
    centerConsole.add(dialHalo, dialKnob, dialCap, tick);
  });

  // Full-width sculpted windshield defrost vents tucked flush at base of windshield
  [-0.46, 0, 0.46].forEach((vx) => {
    const defrostFrame = new THREE.Mesh(
      createRoundedBoxGeometry(0.36, 0.016, 0.048, 0.006, 0.003, 1),
      mats.seamDark
    );
    defrostFrame.position.set(vx, 2.275, 2.465);
    group.add(defrostFrame);
    for (let s = -2; s <= 2; s++) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.018, 0.003), mats.darkPlastic);
      slat.position.set(vx, 2.276, 2.465 + s * 0.0075);
      group.add(slat);
    }
  });

  const radioFace = new THREE.Mesh(
    new THREE.PlaneGeometry(0.312, 0.072),
    new THREE.MeshStandardMaterial({
      map: textures.radioTachograph,
      roughness: 0.32,
      emissive: 0x164234,
      emissiveIntensity: 0.52,
    })
  );
  radioFace.position.set(0, -0.106, -0.017);
  radioFace.rotation.y = Math.PI;
  centerConsole.add(radioFace);

  // === 6. SYMMETRIC LEFT & RIGHT CORNER ROUND AIR VENTS (clearly proud, high-contrast, zero door clipping!) ===
  const dashTangentYaw = (x: number): number => {
    const dz = dashFrontZ(x + 0.02) - dashFrontZ(x - 0.02);
    return Math.atan2(-dz, 0.04);
  };
  const roundVentLeft = buildRoundAirVent(0.058, mats);
  roundVentLeft.position.set(0.92, 2.1, dashFrontZ(0.92) - 0.028);
  roundVentLeft.rotation.y = dashTangentYaw(0.92) + 0.08;
  group.add(roundVentLeft);

  const roundVentRight = buildRoundAirVent(0.058, mats);
  roundVentRight.position.set(-0.92, 2.1, dashFrontZ(-0.92) - 0.028);
  roundVentRight.rotation.y = dashTangentYaw(-0.92) - 0.08;
  group.add(roundVentRight);

  const rotarySwitch = new THREE.Mesh(
    new THREE.CylinderGeometry(0.026, 0.03, 0.024, 22),
    mats.dashTrimGrey
  );
  rotarySwitch.rotation.x = Math.PI / 2;
  rotarySwitch.position.set(0.785, 2.015, dashFrontZ(0.785) - 0.022);
  const rotaryPointer = new THREE.Mesh(
    new THREE.BoxGeometry(0.009, 0.038, 0.014),
    mats.darkPlastic
  );
  rotaryPointer.position.set(0.785, 2.015, dashFrontZ(0.785) - 0.036);
  group.add(rotarySwitch, rotaryPointer);

  // === 7. CLASSIC ADJUSTABLE 4-SPOKE AXOR STEERING WHEEL & COLUMN ===
  const steeringColumnPivot = new THREE.Group();
  steeringColumnPivot.position.set(0.58, 2.23, 1.92);
  steeringColumnPivot.rotation.x = 0.36;
  group.add(steeringColumnPivot);

  const colShroud = new THREE.Mesh(
    createRoundedBoxGeometry(0.15, 0.14, 0.32, 0.04, 0.016, 2),
    mats.dashDark
  );
  colShroud.position.set(0, 0, 0.17);
  steeringColumnPivot.add(colShroud);

  // Articulated left turn-signal stalk (moves up/down smoothly when signaling!)
  const leftStalkPivot = new THREE.Group();
  leftStalkPivot.position.set(0.06, -0.012, 0.095);
  const leftStalk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.016, 0.018, 0.18, 12),
    mats.darkPlastic
  );
  leftStalk.rotation.z = Math.PI / 2;
  leftStalk.position.set(0.09, 0, 0);
  const stalkTip = new THREE.Mesh(
    new THREE.CylinderGeometry(0.021, 0.021, 0.028, 14),
    mats.stalkOrangeTip
  );
  stalkTip.rotation.z = Math.PI / 2;
  stalkTip.position.set(0.182, 0, 0);
  leftStalkPivot.add(leftStalk, stalkTip);
  steeringColumnPivot.add(leftStalkPivot);

  // Articulated right wiper/retarder stalk (clicks when wipers turn on!)
  const rightStalkPivot = new THREE.Group();
  rightStalkPivot.position.set(-0.06, -0.005, 0.1);
  const rightStalk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.015, 0.017, 0.16, 12),
    mats.darkPlastic
  );
  rightStalk.rotation.z = Math.PI / 2;
  rightStalk.position.set(-0.085, 0, 0);
  const rightStalkTip = new THREE.Mesh(
    new THREE.CylinderGeometry(0.019, 0.019, 0.022, 12),
    mats.satinMetal
  );
  rightStalkTip.rotation.z = Math.PI / 2;
  rightStalkTip.position.set(-0.165, 0, 0);
  rightStalkPivot.add(rightStalk, rightStalkTip);
  steeringColumnPivot.add(rightStalkPivot);

  const keyFob = new THREE.Mesh(
    createRoundedBoxGeometry(0.024, 0.072, 0.009, 0.008, 0.002, 1),
    mats.stalkOrangeTip
  );
  keyFob.position.set(-0.088, -0.105, 0.15);
  steeringColumnPivot.add(keyFob);

  const steeringWheelPivot = new THREE.Group();
  const steeringWheelBuilt = buildSculptedAxorSteeringWheel(mats, textures);
  steeringWheelPivot.add(steeringWheelBuilt.group);
  steeringColumnPivot.add(steeringWheelPivot);

  // Authentic Mercedes-Benz Axor wide, solid, diagonal enclosed steering column housing box
  // descending diagonally forward from the column shroud base down to the cab floor/firewall seam,
  // positioned cleanly CENTERED between LEFT brake pedal (+X) and RIGHT gas pedal (-X)!
  const colBoxTopPt = new THREE.Vector3(0.58, 2.135, 2.14);
  const colBoxBotPt = new THREE.Vector3(0.58, 1.395, 2.54);
  const colBoxVec = new THREE.Vector3().subVectors(colBoxBotPt, colBoxTopPt);
  const colBoxLen = colBoxVec.length();
  const colBoxQuat = new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    colBoxVec.clone().normalize()
  );

  // Main thicker wide beveled diagonal column enclosure box (width 0.212m: x ∈ [0.474, 0.686], clear of both pedals!)
  const colHousingBox = new THREE.Mesh(
    createRoundedBoxGeometry(0.212, colBoxLen + 0.045, 0.185, 0.032, 0.014, 3),
    mats.dashDark
  );
  colHousingBox.position.copy(colBoxTopPt).addScaledVector(colBoxVec, 0.5);
  colHousingBox.quaternion.copy(colBoxQuat);
  colHousingBox.castShadow = true;
  colHousingBox.receiveShadow = true;
  group.add(colHousingBox);

  // Recessed darker lower boot fairing collar framing the diagonal box into the column shroud
  const colUpperCollar = new THREE.Mesh(
    createRoundedBoxGeometry(0.228, 0.098, 0.205, 0.026, 0.012, 2),
    mats.seamDark
  );
  colUpperCollar.position.copy(colBoxTopPt).addScaledVector(colBoxVec, 0.07);
  colUpperCollar.quaternion.copy(colBoxQuat);
  group.add(colUpperCollar);

  // Molded subtle side trim cheek ribs running down the thicker diagonal housing box
  [-0.104, 0.104].forEach((sx) => {
    const rib = new THREE.Mesh(
      createRoundedBoxGeometry(0.018, colBoxLen * 0.86, 0.058, 0.008, 0.004, 1),
      mats.dashTrimGrey
    );
    rib.position.copy(colBoxTopPt).addScaledVector(colBoxVec, 0.5);
    rib.position.x += sx;
    rib.quaternion.copy(colBoxQuat);
    group.add(rib);
  });

  // Flat heavy rubber floor base plate sealing the thicker diagonal box completely onto the floor mat & firewall
  const colFloorPlate = new THREE.Mesh(
    createRoundedBoxGeometry(0.258, 0.05, 0.26, 0.024, 0.009, 2),
    mats.rubberBoot
  );
  colFloorPlate.position.set(0.58, 1.412, 2.495);
  colFloorPlate.receiveShadow = true;
  group.add(colFloorPlate);

  // === 8. AUTOMATIC PEDALS (NO clutch! LEFT = brake, RIGHT = gas, column box centered between them!) ===
  const buildPedal = (px: number, w: number, h: number, padTiltX: number): THREE.Group => {
    const p = new THREE.Group();
    p.position.set(px, 1.72, 2.42);
    const armLen = 0.215;
    const armAngle = 0.68;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.018, armLen, 0.018), mats.chassisBlack);
    arm.position.set(0, -armLen * 0.5 * Math.cos(armAngle), -armLen * 0.5 * Math.sin(armAngle));
    arm.rotation.x = armAngle;
    p.add(arm);

    const padGroup = new THREE.Group();
    padGroup.position.set(
      0,
      -armLen * Math.cos(armAngle) - 0.005,
      -armLen * Math.sin(armAngle) - 0.01
    );
    padGroup.rotation.x = padTiltX;
    const pad = new THREE.Mesh(
      createRoundedBoxGeometry(w, h, 0.02, 0.008, 0.004, 1),
      mats.darkPlastic
    );
    padGroup.add(pad);
    // Crisp anti-slip rubber grip ribs facing the driver's shoe sole (-Z local)
    for (let r = -1; r <= 1; r++) {
      const rib = new THREE.Mesh(
        new THREE.BoxGeometry(w - 0.016, 0.007, 0.006),
        mats.seamDark
      );
      rib.position.set(0, r * h * 0.25, -0.012);
      padGroup.add(rib);
    }
    p.add(padGroup);
    return p;
  };
  // Automatic transmission: keep empty clutch pivot handle for interface compatibility
  const clutchPedalPivot = new THREE.Group();
  const brakePedalPivot = buildPedal(0.755, 0.104, 0.09, 1.0); // LEFT of column box (+X)
  const throttlePedalPivot = buildPedal(0.41, 0.058, 0.145, 1.08); // RIGHT of column box (-X)
  group.add(brakePedalPivot, throttlePedalPivot);

  // === 9. AUTOMATIC R / N / D BOOTED SELECTOR POD (dedicated sculpted pedestal clear of tower & switches) ===
  const hbBase = new THREE.Mesh(
    createRoundedBoxGeometry(0.072, 0.064, 0.1, 0.016, 0.008, 2),
    mats.darkPlastic
  );
  hbBase.position.set(0.28, 1.9, dashFrontZ(0.28) - 0.042);
  group.add(hbBase);
  const handbrakeLeverPivot = new THREE.Group();
  handbrakeLeverPivot.position.set(0.28, 1.9, dashFrontZ(0.28) - 0.042);
  const hbRod = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.022, 0.085), mats.darkPlastic);
  hbRod.position.set(0, 0.018, -0.045);
  const hbTip = new THREE.Mesh(
    createRoundedBoxGeometry(0.04, 0.042, 0.028, 0.008, 0.004, 1),
    mats.redButton
  );
  hbTip.position.set(0, 0.018, -0.088);
  handbrakeLeverPivot.add(hbRod, hbTip);
  group.add(handbrakeLeverPivot);

  // Dedicated standalone automatic selector pedestal seated flush on tunnel carpet (y = 1.53),
  // cleanly separated beside consoleTowerGroup and well below/forward of switchWing & handbrake
  const autoConsoleGroup = new THREE.Group();
  autoConsoleGroup.position.set(0.155, 1.71, 1.93);
  autoConsoleGroup.rotation.y = -0.14;
  group.add(autoConsoleGroup);

  // Grounded tapered pedestal column (world y = 1.53 .. 1.69)
  const autoPedestal = new THREE.Mesh(
    createRoundedBoxGeometry(0.142, 0.165, 0.21, 0.022, 0.008, 2),
    mats.dashDark
  );
  autoPedestal.position.set(0, -0.098, 0.022);
  autoPedestal.castShadow = true;
  autoPedestal.receiveShadow = true;
  autoConsoleGroup.add(autoPedestal);

  const autoBaseFlange = new THREE.Mesh(
    createRoundedBoxGeometry(0.162, 0.026, 0.23, 0.018, 0.006, 2),
    mats.seamDark
  );
  autoBaseFlange.position.set(0, -0.168, 0.02);
  autoBaseFlange.receiveShadow = true;
  autoConsoleGroup.add(autoBaseFlange);

  // SINGLE unified solid sculpted housing behind shifter & connecting flush ("sıfıra sıfır")
  // straight from engine tunnel carpet (y=1.53) up into switchWing, centerConsole & dashboard underside!
  const autoUnifiedShroud = new THREE.Mesh(
    createRoundedBoxGeometry(0.326, 0.485, 0.215, 0.022, 0.009, 2),
    mats.dashDark
  );
  autoUnifiedShroud.position.set(-0.075, 0.062, 0.175);
  autoUnifiedShroud.castShadow = true;
  autoUnifiedShroud.receiveShadow = true;
  autoConsoleGroup.add(autoUnifiedShroud);

  // Sculpted upper selector deck housing (world y = 1.678 .. 1.756)
  const autoConsoleBody = new THREE.Mesh(
    createRoundedBoxGeometry(0.164, 0.078, 0.236, 0.02, 0.009, 3),
    mats.dashDark
  );
  autoConsoleBody.position.set(0, 0.007, 0.016);
  autoConsoleBody.receiveShadow = true;
  autoConsoleGroup.add(autoConsoleBody);

  // Brushed perimeter trim bezel framing the selector top plate
  const autoTopBezel = new THREE.Mesh(
    createRoundedBoxGeometry(0.148, 0.014, 0.196, 0.014, 0.005, 2),
    mats.satinMetal
  );
  autoTopBezel.position.set(0, 0.044, 0.008);
  autoConsoleGroup.add(autoTopBezel);

  const autoTopInlay = new THREE.Mesh(
    createRoundedBoxGeometry(0.138, 0.012, 0.184, 0.012, 0.004, 2),
    mats.seamDark
  );
  autoTopInlay.position.set(0, 0.048, 0.008);
  autoConsoleGroup.add(autoTopInlay);

  // Illuminated R / N / D plate texture facing driver upward
  const plateCanvas = document.createElement('canvas');
  plateCanvas.width = 128;
  plateCanvas.height = 256;
  const plateCtx = plateCanvas.getContext('2d');
  if (plateCtx) {
    plateCtx.fillStyle = '#0f1218';
    plateCtx.fillRect(0, 0, 128, 256);
    plateCtx.strokeStyle = 'rgba(255,255,255,0.18)';
    plateCtx.lineWidth = 4;
    plateCtx.strokeRect(4, 4, 120, 248);
    plateCtx.font = 'bold 42px "Plus Jakarta Sans", system-ui, sans-serif';
    plateCtx.textAlign = 'center';
    plateCtx.textBaseline = 'middle';
    plateCtx.fillStyle = '#f87171';
    plateCtx.fillText('R', 44, 52);
    plateCtx.fillStyle = '#fbbf24';
    plateCtx.fillText('N', 44, 128);
    plateCtx.fillStyle = '#34d399';
    plateCtx.fillText('D', 44, 204);
  }
  const autoPlateTex = new THREE.CanvasTexture(plateCanvas);
  autoPlateTex.colorSpace = THREE.SRGBColorSpace;
  const autoPlateMat = new THREE.MeshStandardMaterial({
    map: autoPlateTex,
    emissive: 0xffffff,
    emissiveMap: autoPlateTex,
    emissiveIntensity: 0.45,
    roughness: 0.28,
    metalness: 0.15,
  });
  const autoPlateMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.05, 0.105), autoPlateMat);
  autoPlateMesh.rotation.x = -Math.PI / 2;
  autoPlateMesh.position.set(0.044, 0.0565, -0.005);
  autoConsoleGroup.add(autoPlateMesh);

  // Active R / N / D glowing indicator dots beside each letter
  const ledMatR = new THREE.MeshStandardMaterial({
    color: 0x5c1a1a,
    emissive: 0xef4444,
    emissiveIntensity: 0.1,
    roughness: 0.2,
  });
  const ledMatN = new THREE.MeshStandardMaterial({
    color: 0x5c4614,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.1,
    roughness: 0.2,
  });
  const ledMatD = new THREE.MeshStandardMaterial({
    color: 0x104731,
    emissive: 0x10b981,
    emissiveIntensity: 2.2,
    roughness: 0.2,
  });
  const makeLed = (lz: number, m: THREE.Material) => {
    const dot = new THREE.Mesh(new THREE.BoxGeometry(0.011, 0.004, 0.014), m);
    dot.position.set(0.056, 0.057, lz);
    autoConsoleGroup.add(dot);
  };
  makeLed(-0.036, ledMatR);
  makeLed(-0.005, ledMatN);
  makeLed(0.026, ledMatD);

  // Sculpted spaced rubber accordion boot (aralıklı körük) for the automatic N-D-R lever
  const bootBaseRing = new THREE.Mesh(
    new THREE.CylinderGeometry(0.056, 0.06, 0.014, 28),
    mats.satinMetal
  );
  bootBaseRing.position.set(-0.022, 0.056, -0.005);
  autoConsoleGroup.add(bootBaseRing);

  const autoBoot = buildSpacedShifterBoot(mats);
  autoBoot.position.set(-0.022, 0.058, -0.005);
  autoConsoleGroup.add(autoBoot);

  const autoCollar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.02, 0.023, 0.015, 22),
    mats.satinMetal
  );
  autoCollar.position.set(-0.022, 0.176, -0.005);
  autoConsoleGroup.add(autoCollar);

  const gearStickPivot = new THREE.Group();
  gearStickPivot.position.set(-0.022, 0.106, -0.005);
  const autoShaft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.009, 0.011, 0.125, 14),
    mats.chrome
  );
  autoShaft.position.set(0, 0.062, 0);
  gearStickPivot.add(autoShaft);

  // Simple classic rounded automatic pear knob (LatheGeometry)
  const knobPts: THREE.Vector2[] = [
    new THREE.Vector2(0.01, 0.0),
    new THREE.Vector2(0.016, 0.012),
    new THREE.Vector2(0.024, 0.032),
    new THREE.Vector2(0.025, 0.048),
    new THREE.Vector2(0.02, 0.062),
    new THREE.Vector2(0.011, 0.068),
    new THREE.Vector2(0.0, 0.07),
  ];
  const knobBody = new THREE.Mesh(
    new THREE.LatheGeometry(knobPts, 24),
    mats.steeringLeather
  );
  knobBody.position.set(0, 0.118, 0);
  gearStickPivot.add(knobBody);
  const knobCap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.012, 0.013, 0.005, 16),
    mats.satinMetal
  );
  knobCap.position.set(0, 0.188, 0);
  gearStickPivot.add(knobCap);
  autoConsoleGroup.add(gearStickPivot);

  // Invisible generous click target covering selector knob & bezel to cycle D -> N -> R
  const autoSelectorHitTarget = new THREE.Mesh(
    new THREE.BoxGeometry(0.16, 0.22, 0.18),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  autoSelectorHitTarget.name = 'AutoGearSelector';
  autoSelectorHitTarget.position.set(0, 0.11, -0.005);
  autoConsoleGroup.add(autoSelectorHitTarget);

  const setDriveMode = (mode: DriveMode) => {
    ledMatR.emissiveIntensity = mode === 'R' ? 2.4 : 0.08;
    ledMatN.emissiveIntensity = mode === 'N' ? 2.4 : 0.08;
    ledMatD.emissiveIntensity = mode === 'D' ? 2.4 : 0.08;
  };
  setDriveMode('D');

  // === 10. THICKENED PLUSH ("POFUDUK") COMFORT SEATS (pulled back to z=1.48, clear of dash & bunk!) ===
  const driverSeat = buildAxorSeat(mats, true);
  driverSeat.group.position.set(0.58, 1.4, 1.48);
  group.add(driverSeat.group);

  const passengerSeat = buildAxorSeat(mats, false);
  passengerSeat.group.position.set(-0.58, 1.4, 1.48);
  group.add(passengerSeat.group);

  // === 11. COMPACT REAR SLEEPER BUNK FLUSH TO REAR WALL (front z=1.00, clear of seats!) ===
  const bunkBase = new THREE.Mesh(
    createRoundedBoxGeometry(2.22, 0.5, 0.66, 0.036, 0.014, 2),
    mats.dashDark
  );
  bunkBase.position.set(0, 1.64, 0.65);
  bunkBase.castShadow = true;
  bunkBase.receiveShadow = true;
  group.add(bunkBase);

  // Dual wide under-bunk fridge/storage drawers with satin handles
  const drawerFaces: THREE.Mesh[] = [];
  [-0.56, 0.56].forEach((dx) => {
    const drawerFace = new THREE.Mesh(
      createRoundedBoxGeometry(0.66, 0.34, 0.024, 0.014, 0.006, 2),
      mats.darkPlastic
    );
    drawerFace.position.set(dx, 1.64, 0.985);
    drawerFaces.push(drawerFace);
    group.add(drawerFace);
    const pullHandle = new THREE.Mesh(
      createRoundedBoxGeometry(0.24, 0.024, 0.02, 0.008, 0.004, 1),
      mats.satinMetal
    );
    pullHandle.position.set(dx, 1.76, 1.0);
    group.add(pullHandle);
  });

  // Working pull-out under-bunk MINI FRIDGE drawer with cool interior light & cold drinks!
  const fridgeDrawerPivot = new THREE.Group();
  fridgeDrawerPivot.position.set(0, 1.64, 0.985);
  group.add(fridgeDrawerPivot);

  const centerFridge = new THREE.Mesh(
    createRoundedBoxGeometry(0.4, 0.36, 0.026, 0.014, 0.006, 2),
    mats.seamDark
  );
  fridgeDrawerPivot.add(centerFridge);

  const fridgeHandle = new THREE.Mesh(
    createRoundedBoxGeometry(0.22, 0.022, 0.026, 0.008, 0.004, 1),
    mats.satinMetal
  );
  fridgeHandle.position.set(0, 0.12, 0.022);
  fridgeDrawerPivot.add(fridgeHandle);

  // Digital cool blue temperature readout on fridge front ("4°C")
  const fridgeTempCanvas = document.createElement('canvas');
  fridgeTempCanvas.width = 128;
  fridgeTempCanvas.height = 64;
  const ftCtx = fridgeTempCanvas.getContext('2d');
  if (ftCtx) {
    ftCtx.fillStyle = '#061522';
    ftCtx.fillRect(0, 0, 128, 64);
    ftCtx.fillStyle = '#38bdf8';
    ftCtx.font = 'bold 40px monospace';
    ftCtx.textAlign = 'center';
    ftCtx.textBaseline = 'middle';
    ftCtx.fillText('4°C', 64, 34);
  }
  const fridgeTempTex = new THREE.CanvasTexture(fridgeTempCanvas);
  fridgeTempTex.colorSpace = THREE.SRGBColorSpace;
  const fridgeTempMat = new THREE.MeshBasicMaterial({ map: fridgeTempTex, toneMapped: false });
  const fridgeTempMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.088, 0.042), fridgeTempMat);
  fridgeTempMesh.position.set(0, 0.04, 0.015);
  fridgeDrawerPivot.add(fridgeTempMesh);

  // Pull-out insulated tub extending backward inside bunk when closed (outer solid shell + bright inner liner)
  const fridgeOuterMat = new THREE.MeshStandardMaterial({
    color: 0x161b22,
    roughness: 0.72,
    metalness: 0.12,
    side: THREE.DoubleSide,
  });
  const fridgeOuterWalls: [number, number, number, number, number, number][] = [
    [0.39, 0.018, 0.38, 0, -0.155, -0.19], // bottom
    [0.018, 0.3, 0.38, -0.186, -0.01, -0.19], // left
    [0.018, 0.3, 0.38, 0.186, -0.01, -0.19], // right
    [0.39, 0.3, 0.018, 0, -0.01, -0.376], // back
  ];
  fridgeOuterWalls.forEach(([bw, bh, bd, bx, by, bz]) => {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), fridgeOuterMat);
    wall.position.set(bx, by, bz);
    fridgeDrawerPivot.add(wall);
  });

  const fridgeTubMat = new THREE.MeshStandardMaterial({
    color: 0xdbeafe,
    roughness: 0.32,
    metalness: 0.08,
    side: THREE.BackSide,
  });
  const fridgeTub = new THREE.Mesh(new THREE.BoxGeometry(0.354, 0.278, 0.354), fridgeTubMat);
  fridgeTub.position.set(0, -0.01, -0.19);
  fridgeDrawerPivot.add(fridgeTub);

  const fridgeLight = new THREE.PointLight(0x60c8ff, 0, 0.9, 1.4);
  fridgeLight.visible = false;
  fridgeLight.position.set(0, 0.09, -0.18);
  fridgeDrawerPivot.add(fridgeLight);

  // Cold water bottles & soda cans nestled inside fridge drawer
  const bottleMat = new THREE.MeshStandardMaterial({ color: 0xbae6fd, roughness: 0.16, metalness: 0.05 });
  const bottleCapMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.35 });
  const sodaRedMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.24, metalness: 0.65 });
  const sodaGreenMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.24, metalness: 0.65 });
  [-0.1, -0.02].forEach((bx) => {
    const bBody = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.15, 14), bottleMat);
    bBody.position.set(bx, -0.06, -0.14);
    const bCap = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.022, 10), bottleCapMat);
    bCap.position.set(bx, 0.022, -0.14);
    fridgeDrawerPivot.add(bBody, bCap);
  });
  const can1 = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.11, 14), sodaRedMat);
  can1.position.set(0.06, -0.08, -0.13);
  const can2 = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.11, 14), sodaGreenMat);
  can2.position.set(0.11, -0.08, -0.2);
  fridgeDrawerPivot.add(can1, can2);

  const fridgeHitTarget = centerFridge;

  // Thick plush pillow-top sleeper mattress (front edge z=1.00)
  const mattressMesh = new THREE.Mesh(
    createRoundedBoxGeometry(2.2, 0.22, 0.68, 0.068, 0.036, 4),
    mats.mattress
  );
  mattressMesh.position.set(0, 2.0, 0.66);
  mattressMesh.receiveShadow = true;
  group.add(mattressMesh);

  // Three plump clearly visible pillows arranged along headboard (shifted clear of right-side FOR-X subwoofer!)
  [
    { x: 0.72, w: 0.52, r: -0.1, mat: pillowMat },
    { x: -0.34, w: 0.46, r: 0.08, mat: pillowMat },
  ].forEach((cfg) => {
    const pillow = new THREE.Mesh(
      createRoundedBoxGeometry(cfg.w, 0.16, 0.35, 0.072, 0.038, 4),
      cfg.mat
    );
    pillow.position.set(cfg.x, 2.2, 0.49);
    pillow.rotation.x = 0.32;
    pillow.rotation.y = cfg.r;
    group.add(pillow);
  });

  const centerPillow = new THREE.Mesh(
    createRoundedBoxGeometry(0.46, 0.15, 0.31, 0.07, 0.038, 4),
    accentPillowMat
  );
  centerPillow.position.set(0.18, 2.19, 0.49);
  centerPillow.rotation.x = 0.28;
  group.add(centerPillow);

  // Folded thick comforter/duvet shifted slightly left so right-side FOR-X subwoofer sits flush on mattress
  const duvetBody = new THREE.Mesh(
    createRoundedBoxGeometry(1.38, 0.095, 0.48, 0.055, 0.028, 3),
    duvetMat
  );
  duvetBody.position.set(0.24, 2.135, 0.74);
  group.add(duvetBody);

  const duvetEdge = new THREE.Mesh(
    createRoundedBoxGeometry(1.38, 0.075, 0.12, 0.036, 0.018, 3),
    duvetFoldMat
  );
  duvetEdge.position.set(0.24, 2.15, 0.54);
  group.add(duvetEdge);

  // === FOR-X PORTED 12" SUBWOOFER BOX ON RIGHT SIDE OF SLEEPER BED (angled diagonally toward driver seat!) ===
  const forxBoxBasePos = new THREE.Vector3(-0.78, 2.33, 0.69);
  const forxBoxGroup = new THREE.Group();
  forxBoxGroup.name = 'ForXSubwooferBox';
  forxBoxGroup.position.copy(forxBoxBasePos);
  forxBoxGroup.rotation.order = 'YXZ';
  forxBoxGroup.rotation.y = 0.96; // Aimed right at the driver's seat so you see it clearly!
  group.add(forxBoxGroup);

  const forxCarpetMat = new THREE.MeshStandardMaterial({
    color: 0x15171c,
    roughness: 0.94,
    metalness: 0.04,
  });
  const forxPortRedMat = new THREE.MeshBasicMaterial({
    color: 0x2a080c,
    toneMapped: false,
  });
  const forxHaloMat = new THREE.MeshBasicMaterial({
    color: 0x3b0a10,
    toneMapped: false,
  });
  const forxLedBarMat = new THREE.MeshBasicMaterial({
    color: 0x331015,
    toneMapped: false,
  });

  // High-res FOR-X circular subwoofer dust cap logo texture
  const forxCapCanvas = document.createElement('canvas');
  forxCapCanvas.width = 256;
  forxCapCanvas.height = 256;
  const fcCtx = forxCapCanvas.getContext('2d');
  if (fcCtx) {
    const grad = fcCtx.createRadialGradient(128, 118, 12, 128, 128, 124);
    grad.addColorStop(0, '#22252d');
    grad.addColorStop(0.65, '#0b0c10');
    grad.addColorStop(1, '#040507');
    fcCtx.fillStyle = grad;
    fcCtx.beginPath();
    fcCtx.arc(128, 128, 126, 0, Math.PI * 2);
    fcCtx.fill();
    fcCtx.strokeStyle = '#ff1c24';
    fcCtx.lineWidth = 8;
    fcCtx.beginPath();
    fcCtx.arc(128, 128, 112, 0, Math.PI * 2);
    fcCtx.stroke();
    fcCtx.fillStyle = '#ff1c24';
    fcCtx.fillRect(50, 90, 156, 7);
    fcCtx.fillRect(50, 159, 156, 7);
    fcCtx.font = 'italic 900 58px "Barlow Condensed", "Plus Jakarta Sans", system-ui, sans-serif';
    fcCtx.textAlign = 'center';
    fcCtx.textBaseline = 'middle';
    fcCtx.fillStyle = '#ffffff';
    fcCtx.fillText('FOR-X', 128, 127);
    fcCtx.font = 'bold 18px sans-serif';
    fcCtx.fillStyle = '#fca5a5';
    fcCtx.fillText('X-SERIES BASS', 128, 188);
  }
  const forxCapTex = new THREE.CanvasTexture(forxCapCanvas);
  forxCapTex.colorSpace = THREE.SRGBColorSpace;
  const forxCapMat = new THREE.MeshBasicMaterial({ map: forxCapTex, toneMapped: false });

  // Top metallic "FOR-X" badge plate texture
  const forxBadgeCanvas = document.createElement('canvas');
  forxBadgeCanvas.width = 512;
  forxBadgeCanvas.height = 128;
  const fbCtx = forxBadgeCanvas.getContext('2d');
  if (fbCtx) {
    fbCtx.fillStyle = '#090b0f';
    fbCtx.fillRect(0, 0, 512, 128);
    fbCtx.strokeStyle = '#ff1c24';
    fbCtx.lineWidth = 6;
    fbCtx.strokeRect(5, 5, 502, 118);
    fbCtx.font = 'italic 900 84px "Barlow Condensed", "Plus Jakarta Sans", system-ui, sans-serif';
    fbCtx.textAlign = 'center';
    fbCtx.textBaseline = 'middle';
    fbCtx.fillStyle = '#ffffff';
    fbCtx.fillText('FOR-X', 256, 56);
    fbCtx.font = 'bold 20px sans-serif';
    fbCtx.fillStyle = '#ff3b42';
    fbCtx.fillText('COMPETITION SUBWOOFER', 256, 102);
  }
  const forxBadgeTex = new THREE.CanvasTexture(forxBadgeCanvas);
  forxBadgeTex.colorSpace = THREE.SRGBColorSpace;
  const forxBadgeMat = new THREE.MeshBasicMaterial({ map: forxBadgeTex, toneMapped: false });

  const forxW = 0.44;
  const forxH = 0.44;
  const forxD = 0.34;
  const forxBox = new THREE.Mesh(
    createRoundedBoxGeometry(forxW, forxH, forxD, 0.022, 0.01, 2),
    forxCarpetMat
  );
  forxBox.receiveShadow = true;
  forxBoxGroup.add(forxBox);

  // Protective brushed metal corner bumpers
  [-1, 1].forEach((cx) => {
    [-1, 1].forEach((cy) => {
      const bumper = new THREE.Mesh(
        new THREE.BoxGeometry(0.036, 0.036, forxD + 0.008),
        mats.satinMetal
      );
      bumper.position.set(cx * (forxW * 0.5 - 0.008), cy * (forxH * 0.5 - 0.008), 0);
      forxBoxGroup.add(bumper);
    });
  });

  // Top front "FOR-X" backlit badge plate
  const forxBadge = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.056), forxBadgeMat);
  forxBadge.position.set(0, forxH * 0.5 - 0.036, forxD * 0.5 + 0.004);
  forxBoxGroup.add(forxBadge);

  // Recessed round 12" woofer assembly facing forward (+Z)
  const fxOuterR = 0.145;
  const fxY = 0.018;
  const fxZ = forxD * 0.5;
  const fxBaffle = new THREE.Mesh(
    new THREE.CircleGeometry(fxOuterR * 1.02, 36),
    mats.seamDark
  );
  fxBaffle.position.set(0, fxY, fxZ + 0.001);
  forxBoxGroup.add(fxBaffle);

  const fxRim = new THREE.Mesh(
    new THREE.TorusGeometry(fxOuterR, 0.014, 12, 38),
    mats.chrome
  );
  fxRim.position.set(0, fxY, fxZ + 0.009);
  forxBoxGroup.add(fxRim);

  const fxHalo = new THREE.Mesh(
    new THREE.TorusGeometry(fxOuterR * 0.87, 0.008, 10, 34),
    forxHaloMat
  );
  fxHalo.position.set(0, fxY, fxZ + 0.013);
  forxBoxGroup.add(fxHalo);

  const fxSurround = new THREE.Mesh(
    new THREE.TorusGeometry(fxOuterR * 0.76, 0.022, 12, 32),
    mats.rubberBoot
  );
  fxSurround.position.set(0, fxY, fxZ + 0.01);
  forxBoxGroup.add(fxSurround);

  const forxConeGroup = new THREE.Group();
  forxConeGroup.position.set(0, fxY, fxZ + 0.004);
  forxBoxGroup.add(forxConeGroup);

  const fxCone = new THREE.Mesh(
    new THREE.CylinderGeometry(fxOuterR * 0.72, fxOuterR * 0.34, 0.052, 32),
    mats.darkPlastic
  );
  fxCone.rotation.x = Math.PI / 2;
  fxCone.position.z = -0.014;
  forxConeGroup.add(fxCone);

  const fxDustCap = new THREE.Mesh(
    new THREE.CylinderGeometry(fxOuterR * 0.42, fxOuterR * 0.44, 0.014, 30),
    mats.seamDark
  );
  fxDustCap.rotation.x = Math.PI / 2;
  fxDustCap.position.z = 0.008;
  forxConeGroup.add(fxDustCap);

  const fxLogoFace = new THREE.Mesh(
    new THREE.CircleGeometry(fxOuterR * 0.4, 30),
    forxCapMat
  );
  fxLogoFace.position.z = 0.016;
  forxConeGroup.add(fxLogoFace);

  // Flared bass reflex slot port underneath woofer
  const portSlot = new THREE.Mesh(
    createRoundedBoxGeometry(0.32, 0.052, 0.04, 0.01, 0.004, 1),
    mats.seamDark
  );
  portSlot.position.set(0, -forxH * 0.5 + 0.046, fxZ - 0.008);
  forxBoxGroup.add(portSlot);

  const portGlow = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.024, 0.006), forxPortRedMat);
  portGlow.position.set(0, -forxH * 0.5 + 0.046, fxZ - 0.002);
  forxBoxGroup.add(portGlow);

  // Glowing side accent power status strip on FOR-X enclosure
  const forxPowerStrip = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.008, 0.008), forxLedBarMat);
  forxPowerStrip.position.set(0, -forxH * 0.5 + 0.088, fxZ + 0.003);
  forxBoxGroup.add(forxPowerStrip);

  // === 12. PLEATED SLEEPER CURTAINS & A-PILLAR GRAB HANDLES ===
  [-1, 1].forEach((side) => {
    const curtain = buildPleatedCurtain(mats.curtainBlack);
    curtain.position.set(side * 1.07, 2.66, 1.1);
    curtain.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
    group.add(curtain);

    // Brushed aluminum overhead curtain rail + chrome glider rings above each sleeper curtain
    const railBar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.008, 0.008, 1.48, 10),
      mats.satinMetal
    );
    railBar.rotation.x = Math.PI / 2;
    railBar.position.set(side * 1.065, 3.35, 1.12);
    group.add(railBar);
    for (let r = 0; r < 6; r++) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.015, 0.003, 8, 14),
        mats.chrome
      );
      ring.rotation.y = Math.PI / 2;
      ring.position.set(side * 1.065, 3.337, 0.56 + r * 0.22);
      group.add(ring);
    }

    const grabCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 1.07, 2.4, 2.42),
      new THREE.Vector3(side * 1.045, 2.62, 2.405),
      new THREE.Vector3(side * 1.07, 2.84, 2.43),
    ]);
    group.add(
      new THREE.Mesh(new THREE.TubeGeometry(grabCurve, 12, 0.018, 10, false), mats.darkPlastic)
    );
  });

  // === 14. REDESIGNED HIGH-ROOF MULTI-DOOR OVERHEAD STORAGE LOCKERS & LIGHT SWITCHES ===
  // Rounded curved-corner housing inset safely inside roofCap & innerRoofLiner with back face flush at z=1.80
  const overhead = new THREE.Mesh(
    createRoundedBoxGeometry(2.04, 0.33, 0.48, 0.08, 0.022, 3),
    mats.redVelvet
  );
  overhead.position.set(0, 3.265, 2.04);
  overhead.castShadow = true;
  overhead.receiveShadow = true;
  group.add(overhead);

  // Horizontal brushed-aluminum molding framing lower shelf & brow
  const ohTrimBar = new THREE.Mesh(
    createRoundedBoxGeometry(1.96, 0.013, 0.018, 0.005, 0.003, 1),
    mats.satinMetal
  );
  ohTrimBar.position.set(0, 3.125, 1.806);
  group.add(ohTrimBar);

  const ohTopTrimBar = new THREE.Mesh(
    createRoundedBoxGeometry(1.96, 0.01, 0.016, 0.004, 0.002, 1),
    mats.chrome
  );
  ohTopTrimBar.position.set(0, 3.41, 1.808);
  group.add(ohTopTrimBar);

  // Three crisp sculpted overhead storage locker doors (Left XXL, Center Upper, Right XXL)
  const overheadLockerDoors: THREE.Mesh[] = [];
  [
    { x: 0.67, y: 3.27, w: 0.58, h: 0.215 },
    { x: -0.67, y: 3.27, w: 0.58, h: 0.215 },
    { x: 0.0, y: 3.315, w: 0.62, h: 0.125 },
  ].forEach((cfg) => {
    const frame = new THREE.Mesh(
      createRoundedBoxGeometry(cfg.w + 0.036, cfg.h + 0.03, 0.022, 0.016, 0.006, 2),
      mats.seamDark
    );
    frame.position.set(cfg.x, cfg.y, 1.806);
    const door = new THREE.Mesh(
      createRoundedBoxGeometry(cfg.w, cfg.h, 0.026, 0.014, 0.006, 2),
      mats.dashDark
    );
    door.position.set(cfg.x, cfg.y, 1.799);
    overheadLockerDoors.push(door);
    const handle = new THREE.Mesh(
      createRoundedBoxGeometry(cfg.w > 0.65 ? 0.12 : 0.11, 0.018, 0.016, 0.005, 0.003, 1),
      mats.satinMetal
    );
    handle.position.set(cfg.x, cfg.y - cfg.h * 0.5 + 0.026, 1.782);
    group.add(frame, door, handle);
  });

  // Lower center Digital Tachograph housing
  const tachoBox = new THREE.Mesh(
    createRoundedBoxGeometry(0.36, 0.105, 0.042, 0.012, 0.005, 1),
    mats.seamDark
  );
  tachoBox.position.set(-0.08, 3.182, 1.805);
  group.add(tachoBox);

  // Live backlit Digital Tachograph screen facing cabin (-Z)
  const tachoCanvas = document.createElement('canvas');
  tachoCanvas.width = 256;
  tachoCanvas.height = 64;
  const tachoCtx = tachoCanvas.getContext('2d');
  const tachoTex = new THREE.CanvasTexture(tachoCanvas);
  tachoTex.colorSpace = THREE.SRGBColorSpace;
  const drawTacho = (speedKmh: number) => {
    if (!tachoCtx) return;
    tachoCtx.fillStyle = '#071b16';
    tachoCtx.fillRect(0, 0, 256, 64);
    tachoCtx.strokeStyle = '#34d399';
    tachoCtx.lineWidth = 3;
    tachoCtx.strokeRect(2, 2, 252, 60);
    const now = new Date();
    const clk = `${now.getHours().toString().padStart(2, '0')}:${now
      .getMinutes()
      .toString()
      .padStart(2, '0')}`;
    tachoCtx.fillStyle = '#6ee7b7';
    tachoCtx.font = 'bold 26px monospace';
    tachoCtx.textAlign = 'left';
    tachoCtx.textBaseline = 'middle';
    tachoCtx.fillText(clk, 14, 24);
    tachoCtx.font = 'bold 14px monospace';
    tachoCtx.fillStyle = '#a7f3d0';
    tachoCtx.fillText('TAKOGRAF • KART 1', 14, 48);
    tachoCtx.textAlign = 'right';
    tachoCtx.fillStyle = '#34d399';
    tachoCtx.font = 'bold 28px monospace';
    tachoCtx.fillText(`${Math.round(speedKmh)} km/h`, 242, 32);
    tachoTex.needsUpdate = true;
  };
  drawTacho(0);
  const tachoScreenMat = new THREE.MeshBasicMaterial({ map: tachoTex, toneMapped: false });
  const tachoScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.315, 0.072), tachoScreenMat);
  tachoScreen.rotation.y = Math.PI;
  tachoScreen.position.set(-0.08, 3.182, 1.781);
  group.add(tachoScreen);

  // Dedicated Overhead Ceiling Light Toggle Switch Panel right beside tachograph!
  const ohLightPanel = new THREE.Mesh(
    createRoundedBoxGeometry(0.22, 0.105, 0.04, 0.012, 0.005, 1),
    mats.seamDark
  );
  ohLightPanel.position.set(0.23, 3.182, 1.805);
  group.add(ohLightPanel);

  const domeLampHitTargets: THREE.Mesh[] = [];
  const readingLampHitTargets: THREE.Mesh[] = [];

  const domeBtnGlowMat = new THREE.MeshBasicMaterial({ color: 0xfde68a, toneMapped: false });
  const readBtnGlowMat = new THREE.MeshBasicMaterial({ color: 0x334155, toneMapped: false });

  const makeOverheadSwitch = (
    sx: number,
    label: string,
    glowMat: THREE.MeshBasicMaterial,
    targetList: THREE.Mesh[]
  ): THREE.CanvasTexture => {
    const cv = document.createElement('canvas');
    cv.width = 128;
    cv.height = 64;
    const ctx = cv.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#11161f';
      ctx.fillRect(0, 0, 128, 64);
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 3;
      ctx.strokeRect(2, 2, 124, 60);
      ctx.fillStyle = '#e2e8f0';
      ctx.font = 'bold 20px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, 64, 42);
    }
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    const btn = new THREE.Mesh(
      createRoundedBoxGeometry(0.098, 0.068, 0.022, 0.008, 0.004, 1),
      mats.darkPlastic
    );
    btn.position.set(sx, 3.182, 1.78);
    const face = new THREE.Mesh(
      new THREE.PlaneGeometry(0.088, 0.056),
      new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })
    );
    face.rotation.y = Math.PI;
    face.position.set(sx, 3.182, 1.767);
    const led = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.009, 0.006), glowMat);
    led.position.set(sx, 3.204, 1.766);
    targetList.push(btn);
    group.add(btn, face, led);
    return tex;
  };
  const ohDomeSwTex = makeOverheadSwitch(0.28, 'TAVAN', domeBtnGlowMat, domeLampHitTargets);
  const ohReadSwTex = makeOverheadSwitch(0.18, 'OKUMA', readBtnGlowMat, readingLampHitTargets);

  // Main raised center ceiling dome lamp (clickable!)
  const domeLampMat = mats.interiorDomeGlow.clone();
  const domeLamp = new THREE.Mesh(
    createRoundedBoxGeometry(0.28, 0.028, 0.13, 0.012, 0.005, 1),
    domeLampMat
  );
  domeLamp.position.set(0, 3.418, 1.56);
  domeLampHitTargets.push(domeLamp);
  group.add(domeLamp);

  // Twin overhead articulated warm READING LAMPS (clickable, cleanly behind raised overhead console!)
  const readingLensMat = new THREE.MeshBasicMaterial({ color: 0x3b3528, toneMapped: false });
  const readingSpotL = new THREE.SpotLight(0xffe0a8, 0, 2.8, Math.PI * 0.3, 0.55, 1.2);
  readingSpotL.visible = false;
  readingSpotL.position.set(0.42, 3.38, 1.56);
  readingSpotL.target.position.set(0.56, 2.05, 1.72);
  group.add(readingSpotL, readingSpotL.target);
  const readingSpotR = new THREE.SpotLight(0xffe0a8, 0, 2.8, Math.PI * 0.3, 0.55, 1.2);
  readingSpotR.visible = false;
  readingSpotR.position.set(-0.42, 3.38, 1.56);
  readingSpotR.target.position.set(-0.56, 2.05, 1.72);
  group.add(readingSpotR, readingSpotR.target);

  [0.42, -0.42].forEach((lx) => {
    const bezel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.044, 0.048, 0.024, 20),
      mats.satinMetal
    );
    bezel.position.set(lx, 3.415, 1.56);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.032, 18), readingLensMat);
    lens.rotation.x = Math.PI / 2;
    lens.position.set(lx, 3.401, 1.56);
    readingLampHitTargets.push(bezel);
    group.add(bezel, lens);
  });

  // Articulated left & right interior SUN VISORS mounted cleanly below raised overhead brow
  const sunVisorPivots: THREE.Group[] = [];
  const sunVisorHitTargets: THREE.Mesh[] = [];
  [0.54, -0.54].forEach((vx) => {
    const visorPivot = new THREE.Group();
    visorPivot.position.set(vx, 3.04, 2.24);
    group.add(visorPivot);

    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.62, 10), mats.darkPlastic);
    rod.rotation.z = Math.PI / 2;
    visorPivot.add(rod);

    const visorPad = new THREE.Mesh(
      createRoundedBoxGeometry(0.68, 0.026, 0.21, 0.012, 0.006, 2),
      mats.pillarLightGrey
    );
    visorPad.position.set(0, -0.012, -0.105);
    visorPivot.add(visorPad);

    const vanityMirror = new THREE.Mesh(
      new THREE.PlaneGeometry(0.18, 0.09),
      mats.mirrorGlass
    );
    vanityMirror.rotation.x = Math.PI / 2;
    vanityMirror.position.set(0, -0.0265, -0.11);
    visorPivot.add(vanityMirror);

    sunVisorPivots.push(visorPivot);
    sunVisorHitTargets.push(visorPad);
  });

  // Interior dark rubber windshield gasket seal (cam fitili) curved strictly behind the glass & inside A-pillars
  const wsInnerGasketGroup = new THREE.Group();
  wsInnerGasketGroup.position.set(0, 2.61, 2.51);
  wsInnerGasketGroup.rotation.x = -0.25;
  group.add(wsInnerGasketGroup);

  const gasketTop = new THREE.Mesh(
    createCurvedFrontBar(2.12, 0.032, 0.028, -0.024, 0.09, 1.18, 22),
    mats.rubberBoot
  );
  gasketTop.position.y = 0.42;
  const gasketBot = new THREE.Mesh(
    createCurvedFrontBar(2.12, 0.032, 0.028, -0.024, 0.09, 1.18, 22),
    mats.rubberBoot
  );
  gasketBot.position.y = -0.42;
  wsInnerGasketGroup.add(gasketTop, gasketBot);
  [-1.055, 1.055].forEach((gx) => {
    const gasketSide = new THREE.Mesh(
      new THREE.BoxGeometry(0.026, 0.85, 0.024),
      mats.rubberBoot
    );
    gasketSide.position.set(gx, 0, -0.014);
    wsInnerGasketGroup.add(gasketSide);
  });

  // (Dashboard smartphone holder removed per user request)

  // === DASHBOARD ROTARY POTENTIOMETER VOLUME KNOB (right beside dual-screen CarPlay above center vents!) ===
  const volX = -0.15;
  const volY = dashTopY(volX) + 0.042;
  const volZ = dashFrontZ(volX) - 0.018;
  const volGroup = new THREE.Group();
  volGroup.name = 'CarPlayVolumeKnob';
  volGroup.position.set(volX, volY, volZ);
  volGroup.rotation.order = 'YXZ';
  volGroup.rotation.y = Math.PI - 0.18;
  volGroup.rotation.x = -0.52;
  group.add(volGroup);

  const volBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.048, 0.054, 0.028, 32),
    mats.seamDark
  );
  volBase.rotation.x = Math.PI / 2;
  volGroup.add(volBase);

  const volBezelRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.044, 0.0032, 10, 32),
    mats.satinMetal
  );
  volBezelRing.position.z = 0.015;
  volGroup.add(volBezelRing);

  // 12 discrete un-tonemapped LED volume arc ticks around the dial (270° sweep)
  const volLedMats: THREE.MeshBasicMaterial[] = [];
  for (let i = 0; i < 12; i++) {
    const frac = i / 11;
    const ang = THREE.MathUtils.degToRad(225 - frac * 270);
    const ledMat = new THREE.MeshBasicMaterial({ color: 0x1e293b, toneMapped: false });
    volLedMats.push(ledMat);
    const led = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.011, 0.004), ledMat);
    led.position.set(Math.cos(ang) * 0.038, Math.sin(ang) * 0.038, 0.0155);
    led.rotation.z = ang - Math.PI / 2;
    volGroup.add(led);
  }

  // Rotating brushed-metal knurled potentiometer dial + crisp white notch pointer
  const volumeKnobPivot = new THREE.Group();
  volumeKnobPivot.position.z = 0.024;
  volGroup.add(volumeKnobPivot);

  const knobBarrel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.026, 0.029, 0.024, 28),
    mats.satinMetal
  );
  knobBarrel.rotation.x = Math.PI / 2;
  volumeKnobPivot.add(knobBarrel);

  const volKnobCap = new THREE.Mesh(
    new THREE.CircleGeometry(0.025, 28),
    mats.darkPlastic
  );
  volKnobCap.position.z = 0.013;
  volumeKnobPivot.add(volKnobCap);

  const pointerBarMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, toneMapped: false });
  const pointerBar = new THREE.Mesh(new THREE.BoxGeometry(0.0045, 0.018, 0.005), pointerBarMat);
  pointerBar.position.set(0, 0.013, 0.0145);
  volumeKnobPivot.add(pointerBar);

  // Crisp live "VOL 80%" matte readout plate tucked right under the knob
  const volLabelCanvas = document.createElement('canvas');
  volLabelCanvas.width = 128;
  volLabelCanvas.height = 40;
  const volLabelCtx = volLabelCanvas.getContext('2d');
  const volLabelTex = new THREE.CanvasTexture(volLabelCanvas);
  volLabelTex.colorSpace = THREE.SRGBColorSpace;
  const drawVolLabel = (volume01: number, muted: boolean) => {
    if (!volLabelCtx) return;
    volLabelCtx.fillStyle = '#090e16';
    volLabelCtx.fillRect(0, 0, 128, 40);
    volLabelCtx.fillStyle = muted ? '#ef4444' : '#e2e8f0';
    volLabelCtx.font = 'bold 22px monospace';
    volLabelCtx.textAlign = 'center';
    volLabelCtx.textBaseline = 'middle';
    volLabelCtx.fillText(muted ? 'SESSİZ' : `VOL ${Math.round(volume01 * 100)}%`, 64, 21);
    volLabelTex.needsUpdate = true;
  };
  drawVolLabel(0.8, false);
  const volLabelMat = new THREE.MeshBasicMaterial({ map: volLabelTex, toneMapped: false });
  const volLabelMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.088, 0.026), volLabelMat);
  volLabelMesh.position.set(0, -0.056, 0.015);
  volGroup.add(volLabelMesh);

  // Generous invisible cylinder collider so scrolling/clicking the knob feels effortless
  const volumeKnobHitTarget = new THREE.Mesh(
    new THREE.CylinderGeometry(0.068, 0.068, 0.075, 20),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  volumeKnobHitTarget.rotation.x = Math.PI / 2;
  volumeKnobHitTarget.position.z = 0.018;
  volGroup.add(volumeKnobHitTarget);

  const setVolumeVisual = (volume01: number, muted: boolean) => {
    const v = THREE.MathUtils.clamp(volume01, 0, 1);
    const activeCount = muted ? 0 : Math.round(v * 12);
    volumeKnobPivot.rotation.z = THREE.MathUtils.degToRad(135 - v * 270);
    pointerBarMat.color.setHex(muted ? 0xef4444 : v > 0.8 ? 0xf59e0b : 0x38bdf8);
    for (let i = 0; i < volLedMats.length; i++) {
      if (muted) {
        volLedMats[i].color.setHex(0x2a1414);
      } else if (i < activeCount) {
        volLedMats[i].color.setHex(i >= 10 ? 0xff3b30 : i >= 7 ? 0xfbbf24 : 0x00e5ff);
      } else {
        volLedMats[i].color.setHex(0x1e293b);
      }
    }
    drawVolLabel(v, muted);
  };
  setVolumeVisual(0.8, false);

  // === 15. TURKISH MOD CONTOUR-LOCKED DECOR PACK (NEVER BLOCKS SWITCHES!) ===
  const turkishModGroup = new THREE.Group();
  turkishModGroup.name = 'TurkishModDecor';
  group.add(turkishModGroup);

  // Contour-locked white braided piping + curved hanging white tassel ribbon!
  turkishModGroup.add(sculptedDash.whitePipingMesh);
  turkishModGroup.add(sculptedDash.tasselRibbon);

  // Crisp white LED accent strips flanking the lower center floor organizer tray cleanly
  [-0.255, 0.255].forEach((lx) => {
    const strip = new THREE.Mesh(
      new THREE.BoxGeometry(0.016, 0.012, 0.34),
      mats.whitePipingLed
    );
    strip.position.set(-0.12 + lx, 1.542, 1.66);
    turkishModGroup.add(strip);
  });

  // Redundant floor telligentConsole removed — replaced by automatic R/N/D selector beside handbrake!

  // Upper rust-brown valance curtain w/ white scalloped edge & dangling orange pom-poms (subdivided for live sway!)
  const valanceFrontGeo = new THREE.PlaneGeometry(2.16, 0.27, 24, 6);
  const valanceFront = new THREE.Mesh(valanceFrontGeo, mats.valanceCurtainMat);
  valanceFront.position.set(0, 2.86, 2.38);
  valanceFront.rotation.y = Math.PI;
  turkishModGroup.add(valanceFront);

  const valanceSideRGeo = new THREE.PlaneGeometry(0.95, 0.21, 14, 5);
  const valanceSideR = new THREE.Mesh(valanceSideRGeo, mats.valanceCurtainMat);
  valanceSideR.position.set(-1.08, 2.86, 1.9);
  valanceSideR.rotation.y = Math.PI / 2;
  turkishModGroup.add(valanceSideR);

  // NOTE: Passenger side window diamond mesh curtain intentionally removed per user request for clear glass view!

  // Mirrored interior windshield decals ("BARON" hollow white + cursive crimson "Maşallah")
  const artvinPlane = new THREE.Mesh(new THREE.PlaneGeometry(1.18, 0.19), mats.artvinDecalMat);
  artvinPlane.position.set(0.06, 2.45, 2.49);
  artvinPlane.rotation.y = Math.PI;
  artvinPlane.rotation.x = 0.24;
  turkishModGroup.add(artvinPlane);

  const masallahPlane = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.14), mats.masallahDecalMat);
  masallahPlane.position.set(-0.08, 2.74, 2.42);
  masallahPlane.rotation.y = Math.PI;
  masallahPlane.rotation.x = 0.24;
  turkishModGroup.add(masallahPlane);

  // === 16. CENTRAL REARVIEW MIRROR (Live Reflector + Hanging 3D Areon X Air Freshener!) ===
  const centerMirrorMount = new THREE.Group();
  centerMirrorMount.position.set(0.14, 2.93, 2.34);
  group.add(centerMirrorMount);

  const mirrorBase = new THREE.Mesh(
    createRoundedBoxGeometry(0.068, 0.044, 0.055, 0.012, 0.004, 1),
    mats.darkPlastic
  );
  mirrorBase.position.set(0, 0.075, 0.055);
  centerMirrorMount.add(mirrorBase);

  const mirrorStem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0085, 0.01, 0.11, 10),
    mats.darkPlastic
  );
  mirrorStem.position.set(0, 0.032, 0.026);
  mirrorStem.rotation.x = 0.62;
  centerMirrorMount.add(mirrorStem);

  const mirrorHousing = new THREE.Mesh(
    createRoundedBoxGeometry(0.26, 0.078, 0.028, 0.018, 0.008, 2),
    mats.darkPlastic
  );
  mirrorHousing.rotation.y = -0.18;
  centerMirrorMount.add(mirrorHousing);

  const mirrorGeo = new THREE.PlaneGeometry(0.236, 0.058);
  const mirrorFace = new THREE.Mesh(mirrorGeo, mats.mirrorGlass);
  mirrorFace.rotation.y = Math.PI - 0.18;
  mirrorFace.position.set(-0.004, 0, -0.016);
  centerMirrorMount.add(mirrorFace);

  // Two-stage pendulum pivot for realistic hanging Areon X air freshener!
  const areonCordPivot = new THREE.Group();
  areonCordPivot.position.set(0, -0.028, 0.0);
  centerMirrorMount.add(areonCordPivot);

  const cordLen = 0.125;
  const areonCord = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0022, 0.0022, cordLen, 8),
    mats.seatbeltBlack
  );
  areonCord.position.y = -cordLen / 2;
  areonCordPivot.add(areonCord);

  const areonTagPivot = new THREE.Group();
  areonTagPivot.position.y = -cordLen;
  areonCordPivot.add(areonTagPivot);

  // Thick glossy 3D beveled tag backing + dual-sided crisp AREON X graphic planes
  const areonBacking = new THREE.Mesh(
    createRoundedBoxGeometry(0.082, 0.104, 0.008, 0.016, 0.002, 2),
    mats.darkPlastic
  );
  areonBacking.position.y = -0.052;
  areonTagPivot.add(areonBacking);

  const areonFront = new THREE.Mesh(new THREE.PlaneGeometry(0.084, 0.106), mats.areonXMat);
  areonFront.rotation.y = Math.PI;
  areonFront.position.set(0, -0.052, -0.0052);
  areonTagPivot.add(areonFront);

  const areonBack = new THREE.Mesh(new THREE.PlaneGeometry(0.084, 0.106), mats.areonXMat);
  areonBack.position.set(0, -0.052, 0.0052);
  areonTagPivot.add(areonBack);

  // === 17. CLICKABLE 3D CARPLAY JOINED FLUSH LEFT WITH GAUGE CLUSTER (FLAT UNOBSTRUCTED DUAL-SCREEN COCKPIT!) ===
  const carPlayMount = new THREE.Group();
  carPlayMount.name = 'CarPlayTablet';
  // Left edge meets binnacle inner bezel (x = 0.300, z = 2.099) dead flush;
  // gentle driver angle (-0.10 rad) keeps the ENTIRE screen proud in front of the recessed dashboard;
  // top edge matches binnacle top (y = 2.375 vs 2.376 — never taller than the cluster!)
  carPlayMount.position.set(0.132, 2.285, 2.096);
  carPlayMount.rotation.order = 'YXZ';
  carPlayMount.rotation.y = -0.1;
  carPlayMount.rotation.x = 0.0;
  group.add(carPlayMount);

  // Solid molded dual-screen backing pod sealing straight back into recessed dashBody (zero gap!)
  const cpSurroundPod = new THREE.Mesh(
    createRoundedBoxGeometry(0.348, 0.184, 0.165, 0.02, 0.008, 2),
    mats.dashDark
  );
  cpSurroundPod.position.set(0, -0.002, 0.088);
  carPlayMount.add(cpSurroundPod);

  // Flat level vertical plinth skirt bridging neatly between switchWing top (2.165) and CarPlay bottom (2.195)
  const cpLowerSkirt = new THREE.Mesh(
    createRoundedBoxGeometry(0.346, 0.11, 0.16, 0.014, 0.005, 2),
    mats.seamDark
  );
  cpLowerSkirt.position.set(0, -0.095, 0.085);
  carPlayMount.add(cpLowerSkirt);

  const cpOuterRim = new THREE.Mesh(
    createRoundedBoxGeometry(0.344, 0.18, 0.026, 0.018, 0.006, 2),
    mats.satinMetal
  );
  cpOuterRim.position.set(0, 0.0, 0.0);
  carPlayMount.add(cpOuterRim);

  const cpBezel = new THREE.Mesh(
    createRoundedBoxGeometry(0.332, 0.168, 0.026, 0.014, 0.005, 2),
    mats.seamDark
  );
  cpBezel.position.set(0, 0.0, -0.004);
  carPlayMount.add(cpBezel);

  // Glare-free CarPlay OLED display facing driver (-Z), 100% unobstructed from every cabin angle!
  const carPlayScreenMat = new THREE.MeshBasicMaterial({
    map: textures.carPlayTexture,
    toneMapped: false,
  });
  const carPlayScreenMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.308, 0.148),
    carPlayScreenMat
  );
  carPlayScreenMesh.name = 'CarPlayScreenInteractive';
  carPlayScreenMesh.rotation.y = Math.PI;
  carPlayScreenMesh.position.set(0, 0, -0.0185);
  carPlayMount.add(carPlayScreenMesh);

  // GPS Navigation screen intentionally removed per user request for cleaner cockpit!

  // === 19. CEILING-SUSPENDED CIRCULAR RGB NEON SPEAKER SYSTEM (Tavana Asılı Yuvarlak Hoparlörler!) ===
  const speakerCabinetMat = new THREE.MeshStandardMaterial({
    color: 0x15181e,
    roughness: 0.72,
    metalness: 0.24,
  });
  const speakerConeMat = new THREE.MeshStandardMaterial({
    color: 0x20242c,
    roughness: 0.38,
    metalness: 0.5,
  });
  const speakerSurroundMat = new THREE.MeshStandardMaterial({
    color: 0x0b0d10,
    roughness: 0.62,
    metalness: 0.12,
  });
  const speakerDustCapMat = new THREE.MeshStandardMaterial({
    color: 0x333944,
    roughness: 0.24,
    metalness: 0.82,
  });
  const rgbLedStripMat = new THREE.MeshBasicMaterial({
    map: textures.rgbChaseTexture,
    color: 0xffffff,
    toneMapped: false,
  });
  const wooferHaloMats: THREE.MeshBasicMaterial[] = [];
  const wooferCones: THREE.Group[] = [];
  const wooferSpinners: THREE.Group[] = [];

  // Circular upright "PİONNER" hub logo cap texture for all 4 overhead sleeper-bed speakers
  const ceilingCapCanvas = document.createElement('canvas');
  ceilingCapCanvas.width = 256;
  ceilingCapCanvas.height = 256;
  const ccCtx = ceilingCapCanvas.getContext('2d');
  if (ccCtx) {
    const grad = ccCtx.createRadialGradient(128, 120, 12, 128, 128, 124);
    grad.addColorStop(0, '#1f2430');
    grad.addColorStop(0.7, '#0d1016');
    grad.addColorStop(1, '#06080c');
    ccCtx.fillStyle = grad;
    ccCtx.beginPath();
    ccCtx.arc(128, 128, 126, 0, Math.PI * 2);
    ccCtx.fill();
    ccCtx.strokeStyle = '#ff1838';
    ccCtx.lineWidth = 7;
    ccCtx.beginPath();
    ccCtx.arc(128, 128, 108, 0, Math.PI * 2);
    ccCtx.stroke();
    ccCtx.fillStyle = '#f8fafc';
    ccCtx.font = 'bold 52px "Barlow Condensed", "Plus Jakarta Sans", system-ui, sans-serif';
    ccCtx.textAlign = 'center';
    ccCtx.textBaseline = 'middle';
    ccCtx.fillText('PİONNER', 128, 124);
    ccCtx.fillStyle = '#ff1838';
    ccCtx.fillRect(54, 158, 148, 8);
  }
  const ceilingPionnerCapTex = new THREE.CanvasTexture(ceilingCapCanvas);
  ceilingPionnerCapTex.colorSpace = THREE.SRGBColorSpace;
  const ceilingPionnerCapMat = new THREE.MeshBasicMaterial({
    map: ceilingPionnerCapTex,
    toneMapped: false,
    side: THREE.DoubleSide,
  });

  // Overhead dark brushed steel mounting truss suspended cleanly beneath raised ceiling (y=3.43)
  const trussY = 3.34;
  const trussZ = 0.8;
  const ceilingTruss = new THREE.Mesh(
    new THREE.CylinderGeometry(0.02, 0.02, 1.96, 12),
    mats.chassisBlack
  );
  ceilingTruss.rotation.z = Math.PI / 2;
  ceilingTruss.position.set(0, trussY, trussZ);
  group.add(ceilingTruss);
  [-0.92, 0, 0.92].forEach((bx) => {
    const hanger = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.1, 0.042), mats.chassisBlack);
    hanger.position.set(bx, trussY + 0.05, trussZ);
    group.add(hanger);
  });

  // Helper to build a BIG round hanging speaker pod with spinning metallic turbine hub!
  const addCeilingRoundPod = (
    px: number,
    py: number,
    pz: number,
    outerR: number,
    depth: number,
    yaw: number,
    pitch: number,
    phase: number,
    spinDir: 1 | -1
  ) => {
    const podGroup = new THREE.Group();
    podGroup.position.set(px, py, pz);
    podGroup.rotation.order = 'YXZ';
    podGroup.rotation.y = yaw;
    podGroup.rotation.x = pitch;
    group.add(podGroup);

    // Steel suspension stem bolted neatly from top of barrel straight UP to the truss bar
    const stemBottom = py + outerR * 0.85;
    const stemLen = Math.max(0.03, trussY - stemBottom);
    const stem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.014, 0.016, stemLen, 10),
      mats.chassisBlack
    );
    stem.position.set(px, stemBottom + stemLen * 0.5, pz);
    group.add(stem);

    // Rounded circular barrel housing facing +Z
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(outerR, outerR * 0.88, depth, 36),
      speakerCabinetMat
    );
    body.rotation.x = Math.PI / 2;
    podGroup.add(body);

    // Gloss chrome outer trim bezel ring
    const chromeRim = new THREE.Mesh(
      new THREE.TorusGeometry(outerR * 0.99, outerR * 0.052, 12, 38),
      mats.chrome
    );
    chromeRim.position.z = depth * 0.49;
    podGroup.add(chromeRim);

    // Flowing RGB chasing LED ring encircling the circular speaker mouth!
    const rgbChaseRing = new THREE.Mesh(
      new THREE.TorusGeometry(outerR * 0.87, outerR * 0.048, 12, 36),
      rgbLedStripMat
    );
    rgbChaseRing.position.z = depth * 0.51;
    podGroup.add(rgbChaseRing);

    // Animated solid hue inner halo ring (un-tonemapped for pure electric neon!)
    const haloMat = new THREE.MeshBasicMaterial({
      color: 0xff0022,
      toneMapped: false,
    });
    wooferHaloMats.push(haloMat);
    const haloRing = new THREE.Mesh(
      new THREE.TorusGeometry(outerR * 0.77, outerR * 0.036, 10, 32),
      haloMat
    );
    haloRing.position.z = depth * 0.515;
    podGroup.add(haloRing);

    // Rubber woofer surround + recessed cone + SPINNING metallic 3-blade hub!
    const surround = new THREE.Mesh(
      new THREE.TorusGeometry(outerR * 0.67, outerR * 0.082, 10, 32),
      speakerSurroundMat
    );
    surround.position.z = depth * 0.49;
    podGroup.add(surround);

    const coneGroup = new THREE.Group();
    coneGroup.position.z = depth * 0.45;
    coneGroup.userData.phase = phase;
    coneGroup.userData.baseZ = depth * 0.45;

    const cone = new THREE.Mesh(
      new THREE.CylinderGeometry(outerR * 0.64, outerR * 0.22, depth * 0.26, 32),
      speakerConeMat
    );
    cone.rotation.x = Math.PI / 2;
    cone.position.z = -depth * 0.08;
    coneGroup.add(cone);

    // Spinning center hub assembly (dust cap + 3 chrome turbine vanes + glowing center cap)
    const spinnerGroup = new THREE.Group();
    spinnerGroup.userData.spinDir = spinDir;

    const dustCap = new THREE.Mesh(
      new THREE.SphereGeometry(outerR * 0.26, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
      speakerDustCapMat
    );
    dustCap.rotation.x = Math.PI / 2;
    dustCap.scale.set(1, 0.62, 1);
    dustCap.position.z = depth * 0.008;
    spinnerGroup.add(dustCap);

    for (let b = 0; b < 3; b++) {
      const fin = new THREE.Mesh(
        new THREE.BoxGeometry(outerR * 0.54, outerR * 0.065, outerR * 0.025),
        mats.chrome
      );
      const ang = (b * Math.PI * 2) / 3;
      fin.rotation.z = ang;
      fin.position.set(
        Math.cos(ang) * outerR * 0.24,
        Math.sin(ang) * outerR * 0.24,
        depth * 0.085
      );
      spinnerGroup.add(fin);
    }

    wooferSpinners.push(spinnerGroup);
    coneGroup.add(spinnerGroup);

    // Upright crisp "PİONNER" center hub cap positioned PROUD in front of dustCap & turbine fins!
    const dustCapFrontZ = depth * 0.008 + outerR * 0.26 * 0.62;
    const hubZ = Math.max(depth * 0.115, dustCapFrontZ + 0.008);
    const hubRim = new THREE.Mesh(
      new THREE.CylinderGeometry(outerR * 0.345, outerR * 0.365, 0.015, 28),
      mats.chrome
    );
    hubRim.rotation.x = Math.PI / 2;
    hubRim.position.z = hubZ;
    coneGroup.add(hubRim);

    const hubLogoFace = new THREE.Mesh(
      new THREE.CircleGeometry(outerR * 0.332, 28),
      ceilingPionnerCapMat
    );
    hubLogoFace.position.z = hubZ + 0.0095;
    coneGroup.add(hubLogoFace);

    wooferCones.push(coneGroup);
    podGroup.add(coneGroup);

    // Back mounting dome cap
    const backCap = new THREE.Mesh(
      new THREE.SphereGeometry(outerR * 0.87, 22, 12, 0, Math.PI * 2, 0, Math.PI * 0.5),
      speakerCabinetMat
    );
    backCap.rotation.x = -Math.PI / 2;
    backCap.scale.set(1, 0.42, 1);
    backCap.position.z = -depth * 0.49;
    podGroup.add(backCap);
  };

  // 4 BIG circular hanging RGB speaker pods raised cleanly beneath tall ceiling (y=3.43)
  addCeilingRoundPod(0.76, 3.08, trussZ, 0.225, 0.21, -0.32, 0.18, 0.0, 1);
  addCeilingRoundPod(-0.76, 3.08, trussZ, 0.225, 0.21, 0.32, 0.18, 0.0, -1);
  addCeilingRoundPod(0.34, 3.13, trussZ, 0.165, 0.17, -0.16, 0.22, 0.25, -1);
  addCeilingRoundPod(-0.34, 3.13, trussZ, 0.165, 0.17, 0.16, 0.22, 0.25, 1);

  // === 20. REAR WALL CENTER RED RGB NEON "F ÇAKIR" SIGN (Mounted flush on rear wall z=0.338) ===
  const aCakirGroup = new THREE.Group();
  aCakirGroup.name = 'FCakirNeonSign';
  aCakirGroup.position.set(0, 2.48, 0.375);
  group.add(aCakirGroup);

  const signBack = new THREE.Mesh(
    createRoundedBoxGeometry(1.16, 0.31, 0.028, 0.036, 0.008, 2),
    new THREE.MeshStandardMaterial({
      color: 0x0b0b0e,
      roughness: 0.22,
      metalness: 0.35,
    })
  );
  aCakirGroup.add(signBack);

  const aCakirNeonMat = new THREE.MeshStandardMaterial({
    map: textures.aCakirNeonMap,
    emissive: 0xff1a2e,
    emissiveMap: textures.aCakirNeonMap,
    emissiveIntensity: 2.05,
    transparent: true,
    roughness: 0.12,
    metalness: 0.05,
  });
  const signFace = new THREE.Mesh(new THREE.PlaneGeometry(1.12, 0.28), aCakirNeonMat);
  signFace.position.set(0, 0, 0.019);
  aCakirGroup.add(signFace);

  const signTrimMat = new THREE.MeshStandardMaterial({
    color: 0xff1428,
    emissive: 0xff1428,
    emissiveIntensity: 2.1,
    roughness: 0.2,
  });
  [-0.16, 0.16].forEach((ty) => {
    const trimBar = new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.011, 0.014), signTrimMat);
    trimBar.position.set(0, ty, 0.012);
    aCakirGroup.add(trimBar);
  });

  // === 21. HIGHLY SATURATED RGB INTERIOR AMBIENT LIGHTING (rear sleeper bed + ceiling + independent footwell LEDs!) ===
  const ambientCoveMat = new THREE.MeshBasicMaterial({
    color: 0xff000e,
    toneMapped: false,
  });

  // Vivid recessed neon LED cove strips flanking raised ceiling rails, dash brow & rear bunk headboard (inset clear of corners!)
  [-1.01, 1.01].forEach((lx) => {
    const railStrip = new THREE.Mesh(
      new THREE.BoxGeometry(0.032, 0.028, 1.5),
      ambientCoveMat
    );
    railStrip.position.set(lx, 3.402, 1.32);
    group.add(railStrip);
  });
  const bunkCoveStrip = new THREE.Mesh(
    new THREE.BoxGeometry(1.96, 0.032, 0.026),
    ambientCoveMat
  );
  bunkCoveStrip.position.set(0, 2.155, 0.388);
  group.add(bunkCoveStrip);
  // Subtle front upper-cab & lower dash ambient LED piping lines (reads clearly as real LED strips through windshield from outside!)
  const frontHeaderLed = new THREE.Mesh(
    new THREE.BoxGeometry(1.78, 0.022, 0.02),
    ambientCoveMat
  );
  frontHeaderLed.position.set(0, 3.045, 2.24);
  group.add(frontHeaderLed);
  const dashBrowLed = new THREE.Mesh(
    new THREE.BoxGeometry(0.46, 0.012, 0.012),
    ambientCoveMat
  );
  dashBrowLed.position.set(-0.64, 2.105, dashFrontZ(-0.64) - 0.012);
  dashBrowLed.rotation.y = -0.06;
  group.add(dashBrowLed);

  // Original vibrant RGB ambient lights inside cab shell (gated off automatically on exterior views for zero bleed!)
  const rgbPointLight = new THREE.PointLight(0xff000e, 0, 2.2, 2.0);
  rgbPointLight.visible = false;
  rgbPointLight.position.set(0, 2.58, 0.96);
  group.add(rgbPointLight);

  const rgbCeilingLight = new THREE.PointLight(0xff000e, 0, 2.0, 2.0);
  rgbCeilingLight.visible = false;
  rgbCeilingLight.position.set(0, 3.1, 1.56);
  group.add(rgbCeilingLight);

  // === INDEPENDENT FOOTWELL (AYAK ALTI) UNDER-DASH LED BARS & FOCUSED DOWNWARD SPOTLIGHTS ===
  const footwellLedMat = new THREE.MeshBasicMaterial({
    color: 0xff000e,
    toneMapped: false,
  });

  // Driver (+X) & passenger (-X) LED bars tucked neatly under the lower dashboard knee bolster
  [0.62, -0.58].forEach((fx) => {
    const barHousing = new THREE.Mesh(
      createRoundedBoxGeometry(0.42, 0.024, 0.036, 0.006, 0.003, 1),
      mats.seamDark
    );
    barHousing.position.set(fx, 1.815, 2.2);
    group.add(barHousing);

    const ledStrip = new THREE.Mesh(
      new THREE.BoxGeometry(0.38, 0.014, 0.026),
      footwellLedMat
    );
    ledStrip.position.set(fx, 1.8, 2.198);
    group.add(ledStrip);
  });

  // Focused downward SpotLights covering pedals & floor mats with original rich brightness
  const footwellLightL = new THREE.SpotLight(0xff000e, 0, 1.1, Math.PI * 0.34, 0.65, 2.0);
  footwellLightL.visible = false;
  footwellLightL.position.set(0.62, 1.79, 2.18);
  footwellLightL.target.position.set(0.58, 1.38, 1.96);
  group.add(footwellLightL, footwellLightL.target);

  const footwellLightR = new THREE.SpotLight(0xff000e, 0, 1.1, Math.PI * 0.34, 0.65, 2.0);
  footwellLightR.visible = false;
  footwellLightR.position.set(-0.58, 1.79, 2.18);
  footwellLightR.target.position.set(-0.54, 1.38, 1.96);
  group.add(footwellLightR, footwellLightR.target);

  // === CURVED CIRCULAR "PİONNER" ARC RIBBON TEXTURE FOR A-PILLAR SPEAKERS ===
  const pionnerCanvas = document.createElement('canvas');
  pionnerCanvas.width = 512;
  pionnerCanvas.height = 512;
  const pCtx = pionnerCanvas.getContext('2d');
  if (pCtx) {
    pCtx.clearRect(0, 0, 512, 512);
    const cx = 256;
    const cy = 256;
    const rInner = 186;
    const rOuter = 244;
    const rMid = (rInner + rOuter) * 0.5;
    const halfSpan = 1.12; // ~128° curved ribbon around upper rim (10 to 2 o'clock)
    const aStart = -Math.PI / 2 - halfSpan;
    const aEnd = -Math.PI / 2 + halfSpan;

    // Glossy dark curved ribbon backing with crisp white outer border & crimson inner accent
    pCtx.beginPath();
    pCtx.arc(cx, cy, rOuter, aStart, aEnd, false);
    pCtx.arc(cx, cy, rInner, aEnd, aStart, true);
    pCtx.closePath();
    pCtx.fillStyle = '#07090e';
    pCtx.fill();
    pCtx.lineWidth = 5;
    pCtx.strokeStyle = 'rgba(255,255,255,0.68)';
    pCtx.stroke();

    pCtx.beginPath();
    pCtx.arc(cx, cy, rInner + 8, aStart + 0.06, aEnd - 0.06, false);
    pCtx.lineWidth = 6;
    pCtx.strokeStyle = '#ff1838';
    pCtx.stroke();

    // Bold radially rotated upright letters spelling "PİONNER" around the curved circular arc!
    const chars = ['P', 'İ', 'O', 'N', 'N', 'E', 'R'];
    const letterStep = 0.268;
    const startAng = -((chars.length - 1) * letterStep) / 2;
    pCtx.font = 'bold 48px "Barlow Condensed", "Plus Jakarta Sans", system-ui, sans-serif';
    pCtx.textAlign = 'center';
    pCtx.textBaseline = 'middle';
    pCtx.fillStyle = '#ffffff';
    chars.forEach((ch, idx) => {
      const ang = startAng + idx * letterStep;
      pCtx.save();
      pCtx.translate(cx, cy);
      pCtx.rotate(ang);
      pCtx.fillText(ch, 0, -(rMid + 4));
      pCtx.restore();
    });
  }
  const pionnerTex = new THREE.CanvasTexture(pionnerCanvas);
  pionnerTex.colorSpace = THREE.SRGBColorSpace;
  const pionnerBadgeMat = new THREE.MeshBasicMaterial({
    map: pionnerTex,
    alphaTest: 0.3,
    transparent: false,
    depthWrite: true,
    side: THREE.DoubleSide,
    toneMapped: false,
  });

  const addPillarPionnerSpeaker = (side: 1 | -1) => {
    const outerR = 0.056;
    const depth = 0.078;
    // Direct-mounted flush onto A-pillar (aTrim inner face) — zero mounting iron bars!
    const px = side * 1.032;
    const py = 2.52;
    const pz = 2.392;
    const rotY = side > 0 ? Math.PI + 0.56 : Math.PI - 0.56;

    // Subtle matte base flange tucked flush directly behind pod rear dome onto A-pillar trim
    const pillarFlange = new THREE.Mesh(
      createRoundedBoxGeometry(0.024, 0.122, 0.072, 0.01, 0.004, 2),
      mats.darkPlastic
    );
    pillarFlange.position.set(side * 1.062, py, 2.416);
    pillarFlange.rotation.x = -0.25;
    group.add(pillarFlange);

    const podGroup = new THREE.Group();
    podGroup.position.set(px, py, pz);
    podGroup.rotation.order = 'YXZ';
    podGroup.rotation.y = rotY;
    podGroup.rotation.x = -0.06;
    group.add(podGroup);

    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(outerR, outerR * 0.86, depth, 32),
      speakerCabinetMat
    );
    body.rotation.x = Math.PI / 2;
    podGroup.add(body);

    const chromeRim = new THREE.Mesh(
      new THREE.TorusGeometry(outerR * 0.98, outerR * 0.055, 10, 32),
      mats.chrome
    );
    chromeRim.position.z = depth * 0.49;
    podGroup.add(chromeRim);

    const rgbChaseRing = new THREE.Mesh(
      new THREE.TorusGeometry(outerR * 0.86, outerR * 0.05, 10, 32),
      rgbLedStripMat
    );
    rgbChaseRing.position.z = depth * 0.51;
    podGroup.add(rgbChaseRing);

    const haloMat = new THREE.MeshBasicMaterial({
      color: 0x0026ff,
      toneMapped: false,
    });
    wooferHaloMats.push(haloMat);
    const haloRing = new THREE.Mesh(
      new THREE.TorusGeometry(outerR * 0.76, outerR * 0.038, 10, 28),
      haloMat
    );
    haloRing.position.z = depth * 0.515;
    podGroup.add(haloRing);

    const surround = new THREE.Mesh(
      new THREE.TorusGeometry(outerR * 0.66, outerR * 0.085, 8, 28),
      speakerSurroundMat
    );
    surround.position.z = depth * 0.49;
    podGroup.add(surround);

    const coneGroup = new THREE.Group();
    coneGroup.position.z = depth * 0.45;
    coneGroup.userData.phase = 0.0;
    coneGroup.userData.baseZ = depth * 0.45;

    const cone = new THREE.Mesh(
      new THREE.CylinderGeometry(outerR * 0.62, outerR * 0.22, depth * 0.26, 26),
      speakerConeMat
    );
    cone.rotation.x = Math.PI / 2;
    cone.position.z = -depth * 0.08;
    coneGroup.add(cone);

    const spinnerGroup = new THREE.Group();
    spinnerGroup.userData.spinDir = side;

    const dustCap = new THREE.Mesh(
      new THREE.SphereGeometry(outerR * 0.26, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
      speakerDustCapMat
    );
    dustCap.rotation.x = Math.PI / 2;
    dustCap.scale.set(1, 0.6, 1);
    dustCap.position.z = depth * 0.01;
    spinnerGroup.add(dustCap);

    for (let b = 0; b < 3; b++) {
      const fin = new THREE.Mesh(
        new THREE.BoxGeometry(outerR * 0.36, outerR * 0.06, outerR * 0.032),
        mats.chrome
      );
      const ang = (b * Math.PI * 2) / 3;
      fin.rotation.z = ang;
      fin.position.set(
        Math.cos(ang) * outerR * 0.16,
        Math.sin(ang) * outerR * 0.16,
        depth * 0.09
      );
      spinnerGroup.add(fin);
    }
    wooferSpinners.push(spinnerGroup);
    coneGroup.add(spinnerGroup);
    wooferCones.push(coneGroup);
    podGroup.add(coneGroup);

    const backCap = new THREE.Mesh(
      new THREE.SphereGeometry(outerR * 0.85, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.5),
      speakerCabinetMat
    );
    backCap.rotation.x = -Math.PI / 2;
    backCap.scale.set(1, 0.42, 1);
    backCap.position.z = -depth * 0.49;
    podGroup.add(backCap);

    // Sculpted solid curved arc ribbon housing matching exact canvas band radii — text sits cleanly PROUD in front!
    const arcBackShape = new THREE.Shape();
    const arcRInner = outerR * 0.945;
    const arcROuter = outerR * 1.24;
    const arcHalf = 1.14;
    arcBackShape.absarc(0, 0, arcROuter, Math.PI / 2 - arcHalf, Math.PI / 2 + arcHalf, false);
    arcBackShape.absarc(0, 0, arcRInner, Math.PI / 2 + arcHalf, Math.PI / 2 - arcHalf, true);
    arcBackShape.closePath();
    const arcRimBack = new THREE.Mesh(
      new THREE.ExtrudeGeometry(arcBackShape, {
        depth: 0.01,
        bevelEnabled: false,
        curveSegments: 32,
      }),
      mats.darkPlastic
    );
    arcRimBack.position.z = depth * 0.45;
    podGroup.add(arcRimBack);

    const badgePlaneSize = outerR * 2.6;
    const badgeFace = new THREE.Mesh(
      new THREE.PlaneGeometry(badgePlaneSize, badgePlaneSize),
      pionnerBadgeMat
    );
    badgeFace.position.z = depth * 0.45 + 0.0125;
    podGroup.add(badgeFace);
  };

  // Mirror-symmetric custom car-audio A-pillar speaker pods — clear of dash, vents, valance & doors!
  addPillarPionnerSpeaker(1);
  addPillarPionnerSpeaker(-1);

  let ambientMode: AmbientColorMode = 'auto';
  let footwellMode: AmbientColorMode = 'red';
  let exteriorRgbSuppressed = true; // default true until camera enters cab (zero exterior RGB leak!)

  // Pure, deeply saturated electric RGB hex values
  const AMBIENT_HEX: Record<Exclude<AmbientColorMode, 'auto' | 'off'>, number> = {
    red: 0xff000e,
    blue: 0x0026ff,
    purple: 0x8000ff,
    cyan: 0x00e5ff,
    green: 0x00ff19,
    amber: 0xff5000,
    white: 0xf4f7fb,
  };

  const setAmbientColor = (mode: AmbientColorMode) => {
    ambientMode = mode;
    if (mode === 'off') {
      rgbPointLight.visible = false;
      rgbCeilingLight.visible = false;
      rgbPointLight.intensity = 0;
      rgbCeilingLight.intensity = 0;
      ambientCoveMat.color.setHex(0x1f242c);
      return;
    }
    rgbPointLight.visible = true;
    rgbCeilingLight.visible = true;
    if (mode !== 'auto') {
      const hex = AMBIENT_HEX[mode];
      ambientCoveMat.color.setHex(hex);
      rgbPointLight.color.setHex(hex);
      rgbCeilingLight.color.setHex(hex);
      rgbPointLight.intensity = mode === 'white' ? 2.1 : 6.2;
      rgbCeilingLight.intensity = mode === 'white' ? 1.8 : 5.4;
    }
  };

  const setFootwellColor = (mode: AmbientColorMode) => {
    footwellMode = mode;
    if (mode === 'off') {
      footwellLightL.visible = false;
      footwellLightR.visible = false;
      footwellLightL.intensity = 0;
      footwellLightR.intensity = 0;
      footwellLedMat.color.setHex(0x1f242c);
      return;
    }
    footwellLightL.visible = true;
    footwellLightR.visible = true;
    if (mode !== 'auto') {
      const hex = AMBIENT_HEX[mode];
      footwellLedMat.color.setHex(hex);
      footwellLightL.color.setHex(hex);
      footwellLightR.color.setHex(hex);
      const baseInt = mode === 'white' ? 3.8 : 6.8;
      footwellLightL.intensity = baseInt;
      footwellLightR.intensity = baseInt;
    }
  };

  // Exterior materials now physically ignore all interior PointLights & short-range SpotLights
  // in GLSL (blockInteriorLights), so interior RGB lights stay visibly ON from outside with 0% exterior leak!
  const setExteriorRgbSuppressed = (suppressed: boolean) => {
    exteriorRgbSuppressed = suppressed;
  };
  setAmbientColor(ambientMode);
  setFootwellColor(footwellMode);

  // Reusable color scratch objects for RGB chase animation (zero GC)
  const _haloColor = new THREE.Color();
  const _ambientColor = new THREE.Color();
  const _footwellColor = new THREE.Color();

  // Reusable local forward axis scratch vector for FOR-X diagonal forward/back vibration
  const _forxFwdLocal = new THREE.Vector3(Math.sin(0.96), 0, Math.cos(0.96));

  const updateCabinEffects = (timeSec: number, isMusicPlaying: boolean, musicGain = 1) => {
    const activeGain = isMusicPlaying ? THREE.MathUtils.clamp(musicGain, 0, 1) : 0;
    const rawBeat = Math.pow(Math.max(0, Math.sin(timeSec * 10.2)), 4);
    const bassKick = activeGain > 0.02 ? rawBeat * activeGain : 0;

    // Keep chasing RGB neon LED strips, halos & neon signs visibly ON inside the cab from ALL views!
    const chaseSpeed = activeGain > 0.05 ? 0.28 + activeGain * 0.48 : 0.22;
    textures.rgbChaseTexture.offset.x = (timeSec * chaseSpeed) % 1;
    if (ambientMode === 'off') {
      rgbLedStripMat.color.setHex(0x282d36);
    } else if (activeGain > 0.05) {
      const lvl = 0.88 + Math.sin(timeSec * 8.5) * 0.12 * activeGain;
      rgbLedStripMat.color.setRGB(lvl, lvl, lvl);
    } else {
      rgbLedStripMat.color.setHex(0xffffff);
    }

    // FOR-X subwoofer cone & box move cleanly forward/back ONLY when music is playing!
    if (activeGain > 0.02) {
      forxConeGroup.position.z = forxD * 0.5 + 0.004 + bassKick * 0.032;
      const boxPulse = Math.sin(timeSec * 20.4) * 0.005 * activeGain + bassKick * 0.011;
      forxBoxGroup.position.copy(forxBoxBasePos).addScaledVector(_forxFwdLocal, boxPulse);
      const glowLvl = 0.45 + bassKick * 0.55;
      forxHaloMat.color.setRGB(1.0 * glowLvl, 0.08 * glowLvl, 0.12 * glowLvl);
      forxPortRedMat.color.setRGB(0.95 * glowLvl, 0.06 * glowLvl, 0.1 * glowLvl);
      forxLedBarMat.color.setRGB(1.0, 0.14 + bassKick * 0.25, 0.18);
    } else {
      forxConeGroup.position.z = forxD * 0.5 + 0.004;
      forxBoxGroup.position.copy(forxBoxBasePos);
      forxHaloMat.color.setHex(0x3b0a10);
      forxPortRedMat.color.setHex(0x2a080c);
      forxLedBarMat.color.setHex(0x331015);
    }

    // Cycle glowing subwoofer halo ring colors smoothly (or sync to chosen ambient color)
    for (let i = 0; i < wooferHaloMats.length; i++) {
      if (ambientMode === 'off') {
        wooferHaloMats[i].color.setHex(0x1a1e24);
        continue;
      }
      if (ambientMode === 'auto') {
        const hue = (timeSec * (activeGain > 0.05 ? 0.28 : 0.12) + i * 0.25) % 1;
        _haloColor.setHSL(hue, 1.0, 0.5);
      } else {
        _haloColor.setHex(AMBIENT_HEX[ambientMode]);
      }
      if (activeGain > 0.05) {
        const boost = 0.82 + Math.max(0, Math.sin(timeSec * 9.5 + i)) * 0.18 * activeGain;
        wooferHaloMats[i].color.copy(_haloColor).multiplyScalar(boost);
      } else {
        wooferHaloMats[i].color.copy(_haloColor);
      }
    }

    // Bass excursion pulse scaled live by spatial volume + spinning center turbine hubs!
    for (let i = 0; i < wooferCones.length; i++) {
      const cone = wooferCones[i];
      const ph = Number(cone.userData.phase ?? 0);
      const baseZ = Number(cone.userData.baseZ ?? 0.08);
      const kick =
        activeGain > 0.02
          ? Math.pow(Math.max(0, Math.sin(timeSec * 9.2 + ph * Math.PI * 2)), 3) *
            0.015 *
            activeGain
          : 0;
      cone.position.z = baseZ + kick;
    }
    const spinSpeed = 1.4 + activeGain * 4.6;
    for (let i = 0; i < wooferSpinners.length; i++) {
      const spinner = wooferSpinners[i];
      const dir = Number(spinner.userData.spinDir ?? 1);
      spinner.rotation.z = timeSec * spinSpeed * dir;
    }

    // Red RGB neon "F ÇAKIR" gentle crimson breathing pulse
    const breath = 1.88 + Math.sin(timeSec * (isMusicPlaying ? 6.4 : 2.1)) * 0.28;
    aCakirNeonMat.emissiveIntensity = breath;
    signTrimMat.emissiveIntensity = breath * 0.92;

    // Original vibrant RGB ambient glow inside the cab — visible from ALL angles, blocked on exterior surfaces!
    if (ambientMode === 'auto') {
      const rgbHue = (timeSec * 0.065) % 1;
      _ambientColor.setHSL(rgbHue, 1.0, 0.5);
      ambientCoveMat.color.copy(_ambientColor);
      rgbPointLight.color.copy(_ambientColor);
      rgbCeilingLight.color.copy(_ambientColor);
      const pulse = isMusicPlaying ? 1.0 * Math.sin(timeSec * 7.5) + bassKick * 1.2 : 0.35 * Math.sin(timeSec * 1.8);
      rgbPointLight.intensity = 6.2 + pulse;
      rgbCeilingLight.intensity = 5.4 + pulse * 0.8;
    } else if (ambientMode !== 'off') {
      const pulse = isMusicPlaying ? 1.0 * Math.sin(timeSec * 7.5) + bassKick * 1.2 : 0;
      const base = ambientMode === 'white' ? 2.1 : 6.2;
      rgbPointLight.intensity = base + pulse;
      rgbCeilingLight.intensity = (ambientMode === 'white' ? 1.8 : 5.4) + pulse * 0.8;
    }

    // Independent focused footwell (ayak altı) LED color & pulse — visible from ALL angles!
    if (footwellMode === 'auto') {
      const fwHue = (timeSec * 0.09 + 0.33) % 1;
      _footwellColor.setHSL(fwHue, 1.0, 0.5);
      footwellLedMat.color.copy(_footwellColor);
      footwellLightL.color.copy(_footwellColor);
      footwellLightR.color.copy(_footwellColor);
      const fwPulse = isMusicPlaying ? 1.1 * Math.sin(timeSec * 8.0) + bassKick * 1.2 : 0.35 * Math.sin(timeSec * 1.8);
      footwellLightL.intensity = 6.8 + fwPulse;
      footwellLightR.intensity = 6.8 + fwPulse;
    } else if (footwellMode !== 'off') {
      const fwPulse = isMusicPlaying ? 1.0 * Math.sin(timeSec * 8.0) + bassKick * 1.2 : 0;
      const base = footwellMode === 'white' ? 3.8 : 6.8;
      footwellLightL.intensity = base + fwPulse;
      footwellLightR.intensity = base + fwPulse;
    }
  };

  // === CABIN REALISM INTERACTIVE STATE (visors, reading lamps, fridge, live stalks & screens) ===
  let sunVisorsDown = false;
  let readingLightsOn = false;
  let fridgeOpen = false;
  let visorAngle = 0;
  let fridgeSlide = 0;
  let lastRealismScreenSec = -1;

  const setSunVisorsDown = (down: boolean) => {
    sunVisorsDown = down;
  };
  const setReadingLightsOn = (on: boolean) => {
    readingLightsOn = on;
    readingLensMat.color.setHex(on ? 0xffe8b6 : 0x3b3528);
    readingSpotL.visible = on;
    readingSpotR.visible = on;
    readingSpotL.intensity = on ? 7.2 : 0;
    readingSpotR.intensity = on ? 7.2 : 0;
    swReadingGlowMat.color.setHex(on ? 0xfbbf24 : 0x334155);
    readBtnGlowMat.color.setHex(on ? 0xfbbf24 : 0x334155);
  };
  const setDomeLightOn = (on: boolean) => {
    domeLampMat.emissiveIntensity = on ? 1.85 : 0.04;
    domeLampMat.color.setHex(on ? 0xfff3cf : 0x454b57);
    domeBtnGlowMat.color.setHex(on ? 0xfde68a : 0x334155);
  };
  const setFridgeOpen = (open: boolean) => {
    fridgeOpen = open;
    fridgeLight.visible = open;
    fridgeLight.intensity = open ? 4.2 : 0;
  };

  const updateCabinRealism = (
    dt: number,
    timeSec: number,
    state: {
      speedKmh: number;
      gear: number;
      headlights: boolean;
      highBeams: boolean;
      wipers: boolean;
      signal: 'off' | 'left' | 'right' | 'hazard';
      blinkOn: boolean;
      skipScreens?: boolean;
    }
  ) => {
    // Articulated sun visors swing smoothly down toward windshield
    const targetVisor = sunVisorsDown ? 1.38 : 0.0;
    visorAngle = THREE.MathUtils.damp(visorAngle, targetVisor, 7, dt);
    sunVisorPivots.forEach((vp) => {
      vp.rotation.x = visorAngle;
    });

    // Sliding under-bunk mini fridge drawer smoothly extends toward cabin floor
    const targetFridge = fridgeOpen ? 0.34 : 0.0;
    fridgeSlide = THREE.MathUtils.damp(fridgeSlide, targetFridge, 6.5, dt);
    fridgeDrawerPivot.position.z = 0.985 + fridgeSlide;

    // Animated steering column stalks (turn signal up/down, wiper click)
    const targetSignalZ =
      state.signal === 'left' ? -0.18 : state.signal === 'right' ? 0.18 : 0.0;
    leftStalkPivot.rotation.z = THREE.MathUtils.damp(
      leftStalkPivot.rotation.z,
      targetSignalZ,
      14,
      dt
    );
    const targetWiperZ = state.wipers ? -0.16 : 0.0;
    rightStalkPivot.rotation.z = THREE.MathUtils.damp(
      rightStalkPivot.rotation.z,
      targetWiperZ,
      14,
      dt
    );

    // Backlit physical cockpit rocker switches rock slightly & glow accurately
    swHeadlightPivot.rotation.x = THREE.MathUtils.damp(
      swHeadlightPivot.rotation.x,
      state.headlights ? 0.16 : -0.12,
      16,
      dt
    );
    swHeadlightGlowMat.color.setHex(
      !state.headlights ? 0x334155 : state.highBeams ? 0x3b82f6 : 0x22c55e
    );

    swWiperPivot.rotation.x = THREE.MathUtils.damp(
      swWiperPivot.rotation.x,
      state.wipers ? 0.16 : -0.12,
      16,
      dt
    );
    swWiperGlowMat.color.setHex(state.wipers ? 0x38bdf8 : 0x334155);

    swReadingPivot.rotation.x = THREE.MathUtils.damp(
      swReadingPivot.rotation.x,
      readingLightsOn ? 0.16 : -0.12,
      16,
      dt
    );

    swHazardGlowMat.color.setHex(
      state.signal === 'hazard' && state.blinkOn ? 0xff2222 : 0x991b1b
    );

    // Refresh live tachograph display at ~2 Hz only while inside the cab
    if (!state.skipScreens && timeSec - lastRealismScreenSec > 0.5) {
      lastRealismScreenSec = timeSec;
      drawTacho(state.speedKmh);
    }
  };

  // === CAPTURE REST VERTEX BUFFERS FOR LIVE CLOTH & TASSEL PHYSICS ===
  interface SwayBuffer {
    geo: THREE.BufferGeometry;
    rest: Float32Array;
    weight: Float32Array;
    phase: Float32Array;
    amp: number;
    axis: 'xz' | 'negXZ' | 'zx'; // match local mesh Y-rotation so all hanging items sway in identical world direction!
  }

  const createSwayBuffer = (
    geo: THREE.BufferGeometry,
    amp: number,
    axis: 'xz' | 'negXZ' | 'zx',
    mode: 'tassel' | 'valance'
  ): SwayBuffer => {
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const uv = geo.attributes.uv as THREE.BufferAttribute;
    const rest = new Float32Array(pos.array as Float32Array);
    const weight = new Float32Array(pos.count);
    const phase = new Float32Array(pos.count);
    for (let i = 0; i < pos.count; i++) {
      const v = uv.getY(i);
      const u = uv.getX(i);
      // Pin the top edge (v=1 -> weight=0) tightly, let bottom tips swing freely (v=0 -> weight=1)!
      weight[i] =
        mode === 'tassel'
          ? v < 0.5
            ? 1.0
            : 0.0
          : Math.pow(THREE.MathUtils.clamp((0.88 - v) / 0.88, 0, 1), 1.65);
      phase[i] = u * 18.0 + (i % 7) * 0.45;
    }
    return { geo, rest, weight, phase, amp, axis };
  };

  const swayBuffers: SwayBuffer[] = [
    createSwayBuffer(sculptedDash.tasselRibbon.geometry, 0.048, 'xz', 'tassel'),
    createSwayBuffer(valanceFrontGeo, 0.072, 'negXZ', 'valance'),
    createSwayBuffer(valanceSideRGeo, 0.068, 'zx', 'valance'),
  ];

  // Damped spring-pendulum physics states (Areon X + Dashboard Tassels + Valance Curtains)
  let axAngleZ = 0,
    axVelZ = 0,
    axAngleX = 0,
    axVelX = 0,
    axTwistY = 0,
    axTwistVel = 0;
  let tsX = 0,
    tsVelX = 0,
    tsZ = 0,
    tsVelZ = 0;
  let vlX = 0,
    vlVelX = 0,
    vlZ = 0,
    vlVelZ = 0;

  const updateSwingingPhysics = (
    dt: number,
    timeSec: number,
    accelLong: number,
    accelLat: number,
    speedMs: number,
    rpm: number,
    cabPitch: number,
    cabRoll: number
  ) => {
    const stepDt = Math.min(dt, 0.04);
    const absSpeed = Math.abs(speedMs);
    // Subtle engine idle tremor + road bump excitement scaled by speed & RPM
    const idleVib = 0.002 + THREE.MathUtils.clamp((rpm - 600) / 2200, 0, 1) * 0.004;
    const roadJitter =
      Math.min(absSpeed / 18, 1) * (Math.sin(timeSec * 11.3) * 0.06 + Math.cos(timeSec * 7.1) * 0.05);
    // Persistent gentle breeze/cab drift so hanging items feel genuinely alive even when parked
    const ambientX = Math.sin(timeSec * 1.45) * 0.028 + Math.sin(timeSec * 3.1) * 0.008;
    const ambientZ = Math.cos(timeSec * 1.15) * 0.018;

    // Force targets in cab-local coordinates:
    // Driver faces +Z, left is +X. Braking (accelLong < 0) swings hanging bottom forward (+Z)!
    // Turning left (accelLat > 0) flings hanging bottom right (-X)!
    const forceLat = THREE.MathUtils.clamp(-accelLat * 0.085 - cabRoll * 1.6, -0.78, 0.78);
    const forceLong = THREE.MathUtils.clamp(-accelLong * 0.082 + cabPitch * 1.6, -0.68, 0.68);

    // 1. Areon X hanging mirror pendant (lively low-damping pendulum + inertia twist!)
    const kAx = 22.0;
    const cAx = 1.65;
    axVelZ += ((forceLat * 1.25 + roadJitter * 0.9 + ambientX - axAngleZ) * kAx - cAx * axVelZ) * stepDt;
    axVelX +=
      ((forceLong * 1.25 + Math.sin(timeSec * 9.4) * idleVib * 10 + ambientZ - axAngleX) * kAx -
        cAx * axVelX) *
      stepDt;
    axAngleZ = THREE.MathUtils.clamp(axAngleZ + axVelZ * stepDt, -0.82, 0.82);
    axAngleX = THREE.MathUtils.clamp(axAngleX + axVelX * stepDt, -0.68, 0.68);

    // Gentle aerodynamic / cornering twist around hanging cord
    const twistTarget = forceLat * 1.9 + Math.sin(timeSec * 0.72) * 0.36;
    axTwistVel += ((twistTarget - axTwistY) * 3.8 - 1.15 * axTwistVel) * stepDt;
    axTwistY += axTwistVel * stepDt;

    areonCordPivot.rotation.z = axAngleZ;
    areonCordPivot.rotation.x = axAngleX;
    areonTagPivot.rotation.y = axTwistY;
    areonTagPivot.rotation.z = -axAngleZ * 0.25 + Math.sin(timeSec * 5.2) * 0.025;

    // 2. Dashboard white hanging tassels (faster crisp fringe spring!)
    const kTs = 34.0;
    const cTs = 2.6;
    tsVelX +=
      ((forceLat * 0.9 + Math.sin(timeSec * 14.5) * idleVib * 8 + ambientX * 0.7 - tsX) * kTs -
        cTs * tsVelX) *
      stepDt;
    tsVelZ +=
      ((forceLong * 0.95 + roadJitter * 0.7 + ambientZ * 0.6 - tsZ) * kTs - cTs * tsVelZ) * stepDt;
    tsX = THREE.MathUtils.clamp(tsX + tsVelX * stepDt, -0.65, 0.65);
    tsZ = THREE.MathUtils.clamp(tsZ + tsVelZ * stepDt, -0.58, 0.58);

    // 3. Upper rust-brown valance curtain & dangling orange pom-poms (heavier slower swing!)
    const kVl = 17.5;
    const cVl = 1.95;
    vlVelX += ((forceLat * 1.1 + roadJitter * 0.65 + ambientX * 1.0 - vlX) * kVl - cVl * vlVelX) * stepDt;
    vlVelZ += ((forceLong * 1.05 + ambientZ * 0.9 - vlZ) * kVl - cVl * vlVelZ) * stepDt;
    vlX = THREE.MathUtils.clamp(vlX + vlVelX * stepDt, -0.7, 0.7);
    vlZ = THREE.MathUtils.clamp(vlZ + vlVelZ * stepDt, -0.6, 0.6);

    // Deform hanging vertex buffers in-place (zero allocations per frame!)
    for (let s = 0; s < swayBuffers.length; s++) {
      const sb = swayBuffers[s];
      const posAttr = sb.geo.attributes.position as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      const sx = s === 0 ? tsX : vlX;
      const sz = s === 0 ? tsZ : vlZ;
      for (let i = 0; i < sb.weight.length; i++) {
        const w = sb.weight[i];
        if (w <= 0.0001) continue;
        const idx = i * 3;
        const ripple =
          Math.sin(timeSec * (s === 0 ? 5.6 : 3.2) + sb.phase[i]) * (0.005 + Math.abs(sx) * 0.018);
        const dxW = (sx * sb.amp + ripple) * w;
        const dzW = (sz * sb.amp + ripple * 0.6) * w;
        if (sb.axis === 'xz') {
          arr[idx] = sb.rest[idx] + dxW;
          arr[idx + 1] = sb.rest[idx + 1] + Math.min(Math.abs(dxW) + Math.abs(dzW), sb.amp) * 0.14;
          arr[idx + 2] = sb.rest[idx + 2] + dzW;
        } else if (sb.axis === 'negXZ') {
          // valanceFront is rotated PI around Y: local X -> -world X, local Z -> -world Z
          arr[idx] = sb.rest[idx] - dxW;
          arr[idx + 1] = sb.rest[idx + 1] + Math.min(Math.abs(dxW) + Math.abs(dzW), sb.amp) * 0.14;
          arr[idx + 2] = sb.rest[idx + 2] - dzW;
        } else {
          // valanceSideR is rotated +PI/2 around Y: local X -> -world Z, local Z -> +world X
          arr[idx] = sb.rest[idx] - dzW;
          arr[idx + 1] = sb.rest[idx + 1] + Math.min(Math.abs(dxW) + Math.abs(dzW), sb.amp) * 0.14;
          arr[idx + 2] = sb.rest[idx + 2] + dxW;
        }
      }
      posAttr.needsUpdate = true;
    }
  };

  const setInteriorStyle = (style: InteriorStyle) => {
    const isTurkish = style === 'turkish_mod';
    const isTaba = style === 'tan_quilted';
    turkishModGroup.visible = isTurkish;
    trayGroup.visible = isTurkish;

    // Dash wrap-around lower body, knee bolster, console tower, tunnel bridge, side wings & sleeper bunk base
    const trimBaseMat = isTaba ? mats.tabaDark : mats.dashDark;
    sculptedDash.dashBody.material = trimBaseMat;
    sculptedDash.kneeBolsterMesh.material = trimBaseMat;
    towerCore.material = trimBaseMat;
    tunnelBridge.material = trimBaseMat;
    shelfBody.material = trimBaseMat;
    cupTray.material = trimBaseMat;
    autoConsoleBody.material = trimBaseMat;
    autoPedestal.material = trimBaseMat;
    autoUnifiedShroud.material = trimBaseMat;
    overheadLockerDoors.forEach((d) => (d.material = trimBaseMat));
    dashSideWings.forEach((w) => (w.material = trimBaseMat));
    bunkBase.material = trimBaseMat;

    // Warm cream-beige pillars for Taba Deri, classic light grey for others
    pillarMeshes.forEach(
      (m) => (m.material = isTaba ? mats.pillarWarmBeige : mats.pillarLightGrey)
    );

    // Match ceiling, rear upper wall, door headers & overhead locker upholstery directly to active floor carpet!
    const carpetHeadlinerMat =
      style === 'turkish_mod'
        ? mats.redVelvet
        : style === 'tan_quilted'
          ? mats.tabaCarpet
          : style === 'blue_plush'
            ? mats.blueVelvet
            : mats.standardPlushCarpet;
    overhead.material = carpetHeadlinerMat;
    headlinerMeshes.forEach((m) => (m.material = carpetHeadlinerMat));

    // Accent trim spear & console side bolsters
    sculptedDash.cockpitSpearMesh.material = isTaba ? mats.tabaAccentTrim : mats.satinMetal;
    const cheekMat = isTaba ? mats.tabaCognac : isTurkish ? mats.dashDark : mats.dashTrimGrey;
    towerCheeks.forEach((c) => (c.material = cheekMat));
    cubbyBezel.material = cheekMat;
    drawerFaces.forEach((d) => (d.material = isTaba ? mats.tabaCognac : mats.darkPlastic));

    // Steering wheel hub + subtle thumb indent trim
    steeringWheelBuilt.hubTargets.forEach((m) => (m.material = trimBaseMat));
    steeringWheelBuilt.spokeTrimTargets.forEach((m) => (m.material = mats.seamDark));

    // Bedding harmony matching interior palette
    duvetMat.color.setHex(isTaba ? 0x4b2f1e : 0x2a2f3a);
    duvetFoldMat.color.setHex(isTaba ? 0xa56232 : 0x6b2029);
    pillowMat.color.setHex(isTaba ? 0xede2cf : 0xe6e9ef);
    accentPillowMat.color.setHex(isTaba ? 0xa56232 : 0x7c202c);

    standardFloorMatsGroup.visible = !isTurkish && !isTaba && style !== 'blue_plush';

    if (style === 'turkish_mod') {
      floorMatMesh.material = mats.redVelvet;
      tunnelMesh.material = mats.redVelvet;
      sculptedDash.velvetTopOverlay.visible = true;
      sculptedDash.velvetTopOverlay.material = mats.redVelvet;
      dashVelvetMat.visible = false;
      sculptedDash.clusterSilverBezel.material = mats.clusterSilverFrame;
      steeringWheelBuilt.rimTargets.forEach((m) => (m.material = mats.redVelvet));
      [...driverSeat.bolsterTargets, ...passengerSeat.bolsterTargets].forEach(
        (m) => (m.material = mats.dashDark)
      );
      [...driverSeat.backFaceMatTargets, ...passengerSeat.backFaceMatTargets].forEach(
        (m) => (m.material = mats.redVelvet)
      );
      [...driverSeat.cushionTopTargets, ...passengerSeat.cushionTopTargets].forEach(
        (m) => (m.material = mats.redVelvet)
      );
    } else if (style === 'tan_quilted') {
      floorMatMesh.material = mats.tabaCarpet;
      tunnelMesh.material = mats.tabaCarpet;
      sculptedDash.velvetTopOverlay.visible = true;
      sculptedDash.velvetTopOverlay.material = mats.tabaSuedeTop;
      dashVelvetMat.visible = false;
      sculptedDash.clusterSilverBezel.material = mats.tabaAccentTrim;
      steeringWheelBuilt.rimTargets.forEach((m) => (m.material = mats.tabaCognac));
      [...driverSeat.bolsterTargets, ...passengerSeat.bolsterTargets].forEach(
        (m) => (m.material = mats.tabaCognac)
      );
      [...driverSeat.backFaceMatTargets, ...passengerSeat.backFaceMatTargets].forEach(
        (m) => (m.material = mats.tanSeatBack)
      );
      [...driverSeat.cushionTopTargets, ...passengerSeat.cushionTopTargets].forEach(
        (m) => (m.material = mats.tanSeatCushion)
      );
    } else if (style === 'blue_plush') {
      floorMatMesh.material = mats.blueVelvet;
      tunnelMesh.material = mats.blueVelvet;
      sculptedDash.velvetTopOverlay.visible = false;
      dashVelvetMat.visible = true;
      sculptedDash.clusterSilverBezel.material = mats.dashDark;
      steeringWheelBuilt.rimTargets.forEach((m) => (m.material = mats.steeringLeather));
      [...driverSeat.bolsterTargets, ...passengerSeat.bolsterTargets].forEach(
        (m) => (m.material = mats.tanLeather)
      );
      [...driverSeat.backFaceMatTargets, ...passengerSeat.backFaceMatTargets].forEach(
        (m) => (m.material = mats.tanSeatBack)
      );
      [...driverSeat.cushionTopTargets, ...passengerSeat.cushionTopTargets].forEach(
        (m) => (m.material = mats.tanSeatCushion)
      );
    } else {
      floorMatMesh.material = mats.standardPlushCarpet;
      tunnelMesh.material = mats.standardPlushCarpet;
      sculptedDash.velvetTopOverlay.visible = false;
      dashVelvetMat.visible = false;
      sculptedDash.clusterSilverBezel.material = mats.dashDark;
      steeringWheelBuilt.rimTargets.forEach((m) => (m.material = mats.steeringLeather));
      [...driverSeat.bolsterTargets, ...passengerSeat.bolsterTargets].forEach(
        (m) => (m.material = mats.dashDark)
      );
      [...driverSeat.backFaceMatTargets, ...passengerSeat.backFaceMatTargets].forEach(
        (m) => (m.material = mats.factoryFabric)
      );
      [...driverSeat.cushionTopTargets, ...passengerSeat.cushionTopTargets].forEach(
        (m) => (m.material = mats.factoryFabric)
      );
    }
  };

  setInteriorStyle('turkish_mod');

  return {
    group,
    driverSeatGroup: driverSeat.group,
    steeringColumnPivot,
    steeringWheelPivot,
    gearStickPivot,
    handbrakeLeverPivot,
    throttlePedalPivot,
    brakePedalPivot,
    clutchPedalPivot,
    speedNeedlePivot,
    rpmNeedlePivot,
    turnSignalIndicatorMatL,
    turnSignalIndicatorMatR,
    parkBrakeIndicatorMat,
    highBeamIndicatorMat,
    carPlayScreenMesh,
    autoSelectorHitTarget,
    fridgeHitTarget,
    sunVisorHitTargets,
    readingLampHitTargets,
    domeLampHitTargets,
    hazardBtnHitTarget,
    volumeKnobHitTarget,
    rgbPointLight,
    rgbCeilingLight,
    setInteriorStyle,
    setDriveMode,
    setAmbientColor,
    setFootwellColor,
    setExteriorRgbSuppressed,
    setSunVisorsDown,
    setReadingLightsOn,
    setDomeLightOn,
    setFridgeOpen,
    setVolumeVisual,
    updateSwingingPhysics,
    updateCabinEffects,
    updateCabinRealism,
    dispose: () => {
      domeLampMat.dispose();
      domeBtnGlowMat.dispose();
      readBtnGlowMat.dispose();
      ohDomeSwTex.dispose();
      ohReadSwTex.dispose();
      volLabelTex.dispose();
      volLabelMat.dispose();
      pointerBarMat.dispose();
      volLedMats.forEach((m) => m.dispose());
      (volumeKnobHitTarget.material as THREE.Material).dispose();
      hvacLcdTex.dispose();
      hvacLcdMat.dispose();
      fridgeTempTex.dispose();
      fridgeTempMat.dispose();
      fridgeOuterMat.dispose();
      fridgeTubMat.dispose();
      bottleMat.dispose();
      bottleCapMat.dispose();
      sodaRedMat.dispose();
      sodaGreenMat.dispose();
      tachoTex.dispose();
      tachoScreenMat.dispose();
      forxCarpetMat.dispose();
      forxPortRedMat.dispose();
      forxHaloMat.dispose();
      forxLedBarMat.dispose();
      forxCapTex.dispose();
      forxCapMat.dispose();
      forxBadgeTex.dispose();
      forxBadgeMat.dispose();
      ceilingPionnerCapTex.dispose();
      ceilingPionnerCapMat.dispose();
      readingLensMat.dispose();
      swHeadlightGlowMat.dispose();
      swWiperGlowMat.dispose();
      swReadingGlowMat.dispose();
      swHazardGlowMat.dispose();
      pillowMat.dispose();
      accentPillowMat.dispose();
      duvetMat.dispose();
      duvetFoldMat.dispose();
      autoPlateTex.dispose();
      autoPlateMat.dispose();
      ledMatR.dispose();
      ledMatN.dispose();
      ledMatD.dispose();
      (autoSelectorHitTarget.material as THREE.Material).dispose();
      ambientCoveMat.dispose();
      footwellLedMat.dispose();
      pionnerTex.dispose();
      pionnerBadgeMat.dispose();
      carPlayScreenMat.dispose();
      speakerCabinetMat.dispose();
      speakerConeMat.dispose();
      speakerSurroundMat.dispose();
      speakerDustCapMat.dispose();
      rgbLedStripMat.dispose();
      aCakirNeonMat.dispose();
      signTrimMat.dispose();
      (signBack.material as THREE.Material).dispose();
      wooferHaloMats.forEach((m) => m.dispose());
      turnSignalIndicatorMatL.dispose();
      turnSignalIndicatorMatR.dispose();
      parkBrakeIndicatorMat.dispose();
      highBeamIndicatorMat.dispose();
      group.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          (obj as THREE.Mesh).geometry.dispose();
        }
      });
    },
  };
}
