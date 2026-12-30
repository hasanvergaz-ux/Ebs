import * as THREE from 'three';
import {
  createCurvedFrontBar,
  createCurvedFrontPlane,
  createLoftedGeometry,
  createRoundedBoxGeometry,
  frontCurveZ,
  makeRoundedRectRingXZ,
} from './geometryUtils';
import type { TruckMaterials } from './materials';
import type { TextureBundle } from './textures';

export interface AxorExteriorHandles {
  root: THREE.Group;
  chassisGroup: THREE.Group;
  cabGroup: THREE.Group; // Floating air-suspended cab
  doorLeftPivot: THREE.Group;
  doorRightPivot: THREE.Group;
  doorCardPanels: THREE.Mesh[];
  doorCardInserts: THREE.Mesh[];
  doorArmrests: THREE.Mesh[];
  doorSpeakerCones: THREE.Group[];
  doorSpeakerSpinners: THREE.Group[];
  doorSpeakerHaloMats: THREE.MeshBasicMaterial[];
  doorRgbLedStripMat: THREE.MeshBasicMaterial;
  sideSkirtsGroup: THREE.Group;
  wheelFLPivot: THREE.Group;
  wheelFRPivot: THREE.Group;
  wheelFLSpin: THREE.Group;
  wheelFRSpin: THREE.Group;
  wheelRLSpin: THREE.Group;
  wheelRRSpin: THREE.Group;
  wiperLeftPivot: THREE.Group;
  wiperRightPivot: THREE.Group;
  headlightLeftSpot: THREE.SpotLight;
  headlightRightSpot: THREE.SpotLight;
  cabInteriorPointLight: THREE.PointLight;
  roofSignMat: THREE.MeshStandardMaterial;
  grilleStrobeRedDiodeMats: THREE.MeshBasicMaterial[];
  grilleStrobeRedPlateMats: THREE.MeshBasicMaterial[];
  grilleStrobeRedHaloMats: THREE.MeshBasicMaterial[];
  grilleStrobeBlueDiodeMats: THREE.MeshBasicMaterial[];
  grilleStrobeBluePlateMats: THREE.MeshBasicMaterial[];
  grilleStrobeBlueHaloMats: THREE.MeshBasicMaterial[];
  dispose: () => void;
}

/**
 * Crisp 3D beveled Mercedes-Benz 3-pointed star emblem facing +Z.
 */
export function buildMercedesStar(
  radius: number,
  depth: number,
  chromeMat: THREE.Material
): THREE.Group {
  const g = new THREE.Group();

  const ringShape = new THREE.Shape();
  ringShape.absarc(0, 0, radius, 0, Math.PI * 2, false);
  const ringHole = new THREE.Path();
  ringHole.absarc(0, 0, radius * 0.855, 0, Math.PI * 2, true);
  ringShape.holes.push(ringHole);

  const ringGeo = new THREE.ExtrudeGeometry(ringShape, {
    depth: depth * 0.9,
    bevelEnabled: true,
    bevelThickness: depth * 0.28,
    bevelSize: radius * 0.025,
    bevelSegments: 3,
    curveSegments: 42,
  });
  ringGeo.center();
  g.add(new THREE.Mesh(ringGeo, chromeMat));

  // Tapered beveled 3-pointed triangular rays with sharp center ridge
  const rayShape = new THREE.Shape();
  rayShape.moveTo(0, radius * 0.895);
  rayShape.lineTo(radius * 0.14, radius * 0.045);
  rayShape.lineTo(0, -radius * 0.055);
  rayShape.lineTo(-radius * 0.14, radius * 0.045);
  rayShape.closePath();

  const rayGeo = new THREE.ExtrudeGeometry(rayShape, {
    depth: depth * 0.72,
    bevelEnabled: true,
    bevelThickness: depth * 0.42,
    bevelSize: radius * 0.015,
    bevelSegments: 3,
  });
  rayGeo.translate(0, 0, -depth * 0.36);

  for (let i = 0; i < 3; i++) {
    const ray = new THREE.Mesh(rayGeo, chromeMat);
    ray.rotation.z = (i * Math.PI * 2) / 3;
    g.add(ray);
  }

  const cap = new THREE.Mesh(
    new THREE.SphereGeometry(radius * 0.088, 16, 12),
    chromeMat
  );
  cap.scale.set(1, 1, 0.52);
  cap.position.z = depth * 0.38;
  g.add(cap);

  return g;
}

/**
 * Continuous LatheGeometry commercial truck tire (315/80 R22.5) with realistic bulging sidewalls,
 * rim bead seat, and classic polished chrome Mercedes-Benz 10-hole truck rim with 3D star emblem!
 */
function buildWheel(
  mats: TruckMaterials,
  isFront: boolean,
  side: 1 | -1,
  showLogo = true
): THREE.Group {
  const g = new THREE.Group();
  const halfW = isFront ? 0.16 : 0.15;
  const outerR = 0.52;
  const rimR = 0.285;
  const rimMat = showLogo ? mats.chrome : mats.rimSteelDark;

  // Sculpted tire cross-section profile revolved around X axis
  const tireProfile: THREE.Vector2[] = [
    new THREE.Vector2(rimR, -halfW * 0.88),
    new THREE.Vector2(rimR + 0.035, -halfW * 0.94),
    new THREE.Vector2(rimR + 0.095, -halfW * 1.04), // bulging lower sidewall
    new THREE.Vector2(outerR - 0.055, -halfW * 1.02),
    new THREE.Vector2(outerR - 0.015, -halfW * 0.91), // rounded shoulder
    new THREE.Vector2(outerR, -halfW * 0.78),
    new THREE.Vector2(outerR, halfW * 0.78),
    new THREE.Vector2(outerR - 0.015, halfW * 0.91),
    new THREE.Vector2(outerR - 0.055, halfW * 1.02),
    new THREE.Vector2(rimR + 0.095, halfW * 1.04),
    new THREE.Vector2(rimR + 0.035, halfW * 0.94),
    new THREE.Vector2(rimR, halfW * 0.88),
  ];
  const tireSideGeo = new THREE.LatheGeometry(tireProfile, 48);
  tireSideGeo.rotateZ(Math.PI / 2);
  const tireMesh = new THREE.Mesh(tireSideGeo, mats.tireRubberSide);
  tireMesh.castShadow = true;
  tireMesh.receiveShadow = true;
  g.add(tireMesh);

  // Separate crisp high-detail tread wrap band flush on outer contact circumference
  const treadGeo = new THREE.CylinderGeometry(outerR + 0.006, outerR + 0.006, halfW * 1.62, 48, 1, true);
  treadGeo.rotateZ(Math.PI / 2);
  const treadMesh = new THREE.Mesh(treadGeo, mats.tireRubberTread);
  treadMesh.castShadow = true;
  treadMesh.receiveShadow = true;
  g.add(treadMesh);

  // Dark brake drum visible cleanly behind the pierced chrome wheel holes for crisp contrast
  const drum = new THREE.Mesh(
    new THREE.CylinderGeometry(0.19, 0.19, halfW * 0.68, 24),
    mats.hubBlack
  );
  drum.rotation.z = Math.PI / 2;
  drum.position.x = -side * (isFront ? 0.05 : 0.085);
  g.add(drum);

  // Classic polished chrome rolled outer rim lip & barrel
  const rimProfile: THREE.Vector2[] = [
    new THREE.Vector2(rimR - 0.018, -halfW * 0.84),
    new THREE.Vector2(rimR + 0.014, -halfW * 0.88),
    new THREE.Vector2(rimR + 0.02, -halfW * 0.8),
    new THREE.Vector2(rimR - 0.008, -halfW * 0.72),
    new THREE.Vector2(rimR - 0.018, 0),
    new THREE.Vector2(rimR - 0.008, halfW * 0.72),
    new THREE.Vector2(rimR + 0.02, halfW * 0.8),
    new THREE.Vector2(rimR + 0.014, halfW * 0.88),
    new THREE.Vector2(rimR - 0.018, halfW * 0.84),
  ];
  const rimGeo = new THREE.LatheGeometry(rimProfile, 44);
  rimGeo.rotateZ(Math.PI / 2);
  const rimMesh = new THREE.Mesh(rimGeo, rimMat);
  g.add(rimMesh);

  // Classic Mercedes-Benz 10-hole polished chrome wheel disc!
  const faceShape = new THREE.Shape();
  faceShape.absarc(0, 0, rimR - 0.006, 0, Math.PI * 2, false);
  const numHoles = 10;
  for (let i = 0; i < numHoles; i++) {
    const a = (i / numHoles) * Math.PI * 2;
    const hPath = new THREE.Path();
    const hx = Math.cos(a) * 0.222;
    const hy = Math.sin(a) * 0.222;
    hPath.absellipse(hx, hy, 0.028, 0.021, 0, Math.PI * 2, true, a + Math.PI / 2);
    faceShape.holes.push(hPath);
  }
  const faceGeo = new THREE.ExtrudeGeometry(faceShape, {
    depth: 0.024,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.006,
    bevelSegments: 2,
    curveSegments: 28,
  });
  faceGeo.rotateY(Math.PI / 2);
  faceGeo.translate(-0.012, 0, 0);
  const faceMesh = new THREE.Mesh(faceGeo, rimMat);
  faceMesh.position.x = isFront ? side * (halfW * 0.48) : -side * (halfW * 0.08);
  g.add(faceMesh);

  if (isFront) {
    // Classic convex chrome front steer dish dome
    const domeGeo = new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.086, 0.062),
        new THREE.Vector2(0.118, 0.056),
        new THREE.Vector2(0.15, 0.022),
        new THREE.Vector2(0.198, 0.0),
      ],
      32
    );
    domeGeo.rotateZ(side > 0 ? -Math.PI / 2 : Math.PI / 2);
    const dome = new THREE.Mesh(domeGeo, mats.chrome);
    dome.position.x = side * (halfW * 0.5);
    g.add(dome);

    // Classic glossy chrome bolt-protection ring
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.168, 0.015, 12, 36),
      mats.chrome
    );
    ring.rotation.y = Math.PI / 2;
    ring.position.x = side * (halfW * 0.58 + 0.018);
    g.add(ring);

    // Gloss dark Mercedes center hub medallion housing the 3D chrome star!
    const hub = new THREE.Mesh(
      new THREE.CylinderGeometry(0.092, 0.102, 0.082, 28),
      mats.hubBlack
    );
    hub.rotation.z = Math.PI / 2;
    hub.position.x = side * (halfW * 0.56 + 0.026);
    g.add(hub);

    // Chrome rim collar framing the center logo medallion
    const hubCollar = new THREE.Mesh(
      new THREE.TorusGeometry(0.088, 0.006, 10, 28),
      mats.chrome
    );
    hubCollar.rotation.y = Math.PI / 2;
    hubCollar.position.x = side * (halfW * 0.56 + 0.066);
    g.add(hubCollar);

    if (showLogo) {
      const star = buildMercedesStar(0.072, 0.014, mats.chrome);
      star.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
      star.position.x = side * (halfW * 0.56 + 0.072);
      g.add(star);
    }

    // 10 pointed chrome lug nut covers
    const lugGeo = new THREE.CylinderGeometry(0.012, 0.016, 0.038, 6);
    lugGeo.rotateZ(Math.PI / 2);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const lug = new THREE.Mesh(lugGeo, mats.chrome);
      lug.position.set(
        side * (halfW * 0.55 + 0.026),
        Math.sin(a) * 0.168,
        Math.cos(a) * 0.168
      );
      g.add(lug);
    }
  } else {
    // Classic deep-dish rear chrome axle hub & chrome Mercedes-Benz star logo cap!
    const hub = new THREE.Mesh(
      new THREE.CylinderGeometry(0.106, 0.122, 0.24, 28),
      showLogo ? mats.chrome : mats.hubBlack
    );
    hub.rotation.z = Math.PI / 2;
    hub.position.x = side * (halfW * 0.14);
    g.add(hub);

    const hubMedallion = new THREE.Mesh(
      new THREE.CylinderGeometry(0.088, 0.094, 0.032, 24),
      mats.hubBlack
    );
    hubMedallion.rotation.z = Math.PI / 2;
    hubMedallion.position.x = side * (halfW * 0.14 + 0.122);
    g.add(hubMedallion);

    if (showLogo) {
      const hubCollar = new THREE.Mesh(
        new THREE.TorusGeometry(0.084, 0.0055, 10, 28),
        mats.chrome
      );
      hubCollar.rotation.y = Math.PI / 2;
      hubCollar.position.x = side * (halfW * 0.14 + 0.138);
      g.add(hubCollar);

      const star = buildMercedesStar(0.068, 0.013, mats.chrome);
      star.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
      star.position.x = side * (halfW * 0.14 + 0.144);
      g.add(star);
    }

    // 10 chrome lug nuts around recessed flange
    const lugGeo = new THREE.CylinderGeometry(0.013, 0.016, 0.034, 6);
    lugGeo.rotateZ(Math.PI / 2);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const lug = new THREE.Mesh(lugGeo, rimMat);
      lug.position.set(
        side * (halfW * 0.02),
        Math.sin(a) * 0.168,
        Math.cos(a) * 0.168
      );
      g.add(lug);
    }
  }

  return g;
}

/**
 * Zero-flicker crystal multi-element Mercedes-Benz Axor headlight assembly.
 * Strictly layered Z-depths prevent any coplanar overlap or Z-fighting against the bumper or glass.
 */
function buildHeadlightAssembly(
  mats: TruckMaterials,
  isLeft: boolean
): THREE.Group {
  const g = new THREE.Group();
  const w = 0.44;
  const h = 0.225;
  const outerSign = isLeft ? 1 : -1;

  const makeRoundedRectShape = (rw: number, rh: number, r: number): THREE.Shape => {
    const s = new THREE.Shape();
    s.moveTo(-rw / 2, -rh / 2 + r);
    s.quadraticCurveTo(-rw / 2, -rh / 2, -rw / 2 + r, -rh / 2);
    s.lineTo(rw / 2 - r, -rh / 2);
    s.quadraticCurveTo(rw / 2, -rh / 2, rw / 2, -rh / 2 + r);
    s.lineTo(rw / 2, rh / 2 - r);
    s.quadraticCurveTo(rw / 2, rh / 2, rw / 2 - r, rh / 2);
    s.lineTo(-rw / 2 + r, rh / 2);
    s.quadraticCurveTo(-rw / 2, rh / 2, -rw / 2, rh / 2 - r);
    s.closePath();
    return s;
  };

  // 1. Sealed rear mounting bucket (tucks cleanly into bumper: z = -0.068 to +0.004)
  const backBox = new THREE.Mesh(
    createRoundedBoxGeometry(w - 0.006, h - 0.006, 0.072, 0.024, 0.006, 2),
    mats.darkPlastic
  );
  backBox.position.z = -0.032;
  g.add(backBox);

  // 2. Outer matte-black recessed surround collar (z = -0.058 to +0.042)
  const outerRimShape = makeRoundedRectShape(w, h, 0.026);
  const outerRimHole = new THREE.Path();
  const iw = w - 0.034;
  const ih = h - 0.034;
  outerRimHole.moveTo(-iw / 2, -ih / 2 + 0.018);
  outerRimHole.quadraticCurveTo(-iw / 2, -ih / 2, -iw / 2 + 0.018, -ih / 2);
  outerRimHole.lineTo(iw / 2 - 0.018, -ih / 2);
  outerRimHole.quadraticCurveTo(iw / 2, -ih / 2, iw / 2, -ih / 2 + 0.018);
  outerRimHole.lineTo(iw / 2, ih / 2 - 0.018);
  outerRimHole.quadraticCurveTo(iw / 2, ih / 2, iw / 2 - 0.018, ih / 2);
  outerRimHole.lineTo(-iw / 2 + 0.018, ih / 2);
  outerRimHole.quadraticCurveTo(-iw / 2, ih / 2, -iw / 2, ih / 2 - 0.018);
  outerRimHole.closePath();
  outerRimShape.holes.push(outerRimHole);

  const outerRimGeo = new THREE.ExtrudeGeometry(outerRimShape, {
    depth: 0.092,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.004,
    bevelSegments: 2,
  });
  outerRimGeo.translate(0, 0, -0.054); // spans -0.058 to +0.042
  g.add(new THREE.Mesh(outerRimGeo, mats.darkPlastic));

  // 3. Inner reflector backing plate (strictly proud of backBox: z = +0.009)
  const backPlate = new THREE.Mesh(
    new THREE.PlaneGeometry(iw - 0.004, ih - 0.004),
    mats.headlightGlass
  );
  backPlate.position.z = 0.009;
  g.add(backPlate);

  // 4. Inner brushed-chrome stepped accent bezel (z = +0.014 to +0.036)
  const chromeFrameShape = makeRoundedRectShape(iw - 0.006, ih - 0.006, 0.018);
  const cw = iw - 0.026;
  const ch = ih - 0.026;
  const chromeHole = new THREE.Path();
  chromeHole.moveTo(-cw / 2, -ch / 2 + 0.012);
  chromeHole.quadraticCurveTo(-cw / 2, -ch / 2, -cw / 2 + 0.012, -ch / 2);
  chromeHole.lineTo(cw / 2 - 0.012, -ch / 2);
  chromeHole.quadraticCurveTo(cw / 2, -ch / 2, cw / 2, -ch / 2 + 0.012);
  chromeHole.lineTo(cw / 2, ch / 2 - 0.012);
  chromeHole.quadraticCurveTo(cw / 2, ch / 2, cw / 2 - 0.012, ch / 2);
  chromeHole.lineTo(-cw / 2 + 0.012, ch / 2);
  chromeHole.quadraticCurveTo(-cw / 2, ch / 2, -cw / 2, ch / 2 - 0.012);
  chromeHole.closePath();
  chromeFrameShape.holes.push(chromeHole);

  const chromeGeo = new THREE.ExtrudeGeometry(chromeFrameShape, {
    depth: 0.018,
    bevelEnabled: true,
    bevelThickness: 0.002,
    bevelSize: 0.002,
    bevelSegments: 2,
  });
  chromeGeo.translate(0, 0, 0.016); // spans +0.014 to +0.036
  g.add(new THREE.Mesh(chromeGeo, mats.chrome));

  // 5. Divider fin separating outer turn-signal chamber from dual beam optics
  const divider = new THREE.Mesh(
    new THREE.BoxGeometry(0.011, ch + 0.002, 0.024),
    mats.darkPlastic
  );
  divider.position.set(outerSign * 0.118, 0, 0.022);
  g.add(divider);

  // 6. Outer corner amber turn-signal chamber with crisp horizontal prism ribs
  const sigX = outerSign * 0.158;
  const sigBack = new THREE.Mesh(
    new THREE.BoxGeometry(0.06, ch - 0.014, 0.006),
    mats.chrome
  );
  sigBack.position.set(sigX, 0.002, 0.012);
  g.add(sigBack);

  const sigLens = new THREE.Mesh(
    createRoundedBoxGeometry(0.056, ch - 0.016, 0.012, 0.008, 0.002, 1),
    isLeft ? mats.signalLeft : mats.signalRight
  );
  sigLens.position.set(sigX, 0.002, 0.021);
  g.add(sigLens);

  [-0.042, -0.014, 0.014, 0.042].forEach((ry) => {
    const rib = new THREE.Mesh(
      new THREE.BoxGeometry(0.054, 0.004, 0.004),
      mats.chrome
    );
    rib.position.set(sigX, ry + 0.002, 0.029);
    g.add(rib);
  });

  // 7. Main Bi-Xenon / LED Low-Beam Projector Unit
  const projX = outerSign * 0.036;
  const projY = 0.01;
  const projHousing = new THREE.Mesh(
    new THREE.CylinderGeometry(0.054, 0.062, 0.02, 28, 1, true),
    mats.chrome
  );
  projHousing.rotation.x = Math.PI / 2;
  projHousing.position.set(projX, projY, 0.02);
  g.add(projHousing);

  const projCup = new THREE.Mesh(
    new THREE.CircleGeometry(0.052, 28),
    mats.seamDark
  );
  projCup.position.set(projX, projY, 0.013);
  g.add(projCup);

  const projRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.045, 0.007, 10, 32),
    mats.chrome
  );
  projRing.position.set(projX, projY, 0.029);
  g.add(projRing);

  const projLens = new THREE.Mesh(
    new THREE.SphereGeometry(0.039, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.52),
    mats.headlightProjector
  );
  projLens.rotation.x = Math.PI / 2;
  projLens.scale.set(1, 1, 0.44);
  projLens.position.set(projX, projY, 0.021); // max z = +0.038, cleanly behind cover!
  g.add(projLens);

  // 8. Inner Parabolic Chrome High-Beam Bowl & Halogen Emitter
  const hbX = -outerSign * 0.098;
  const hbY = 0.01;
  const hbProfile = [
    new THREE.Vector2(0.012, 0.0),
    new THREE.Vector2(0.036, 0.008),
    new THREE.Vector2(0.054, 0.022),
  ];
  const hbBowlGeo = new THREE.LatheGeometry(hbProfile, 26);
  hbBowlGeo.rotateX(Math.PI / 2);
  const hbBowl = new THREE.Mesh(hbBowlGeo, mats.chrome);
  hbBowl.position.set(hbX, hbY, 0.011);
  g.add(hbBowl);

  const hbTrim = new THREE.Mesh(
    new THREE.TorusGeometry(0.053, 0.0055, 10, 28),
    mats.chrome
  );
  hbTrim.position.set(hbX, hbY, 0.031);
  g.add(hbTrim);

  const hbBulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.019, 14, 12),
    mats.headlightHighBeam
  );
  hbBulb.scale.set(1, 1, 0.72);
  hbBulb.position.set(hbX, hbY, 0.022);
  g.add(hbBulb);

  const hbCap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.008, 0.01, 0.008, 12),
    mats.darkPlastic
  );
  hbCap.rotation.x = Math.PI / 2;
  hbCap.position.set(hbX, hbY, 0.034);
  g.add(hbCap);

  // 9. Crisp Signature White LED DRL / Parking Light Guide (L-profile along bottom-inner edge)
  const drlBar = new THREE.Mesh(
    createRoundedBoxGeometry(0.268, 0.013, 0.008, 0.004, 0.002, 1),
    mats.headlightDrl
  );
  drlBar.position.set(-outerSign * 0.032, -0.068, 0.032);
  g.add(drlBar);

  const drlWing = new THREE.Mesh(
    createRoundedBoxGeometry(0.013, 0.054, 0.008, 0.004, 0.002, 1),
    mats.headlightDrl
  );
  drlWing.position.set(-outerSign * 0.168, -0.044, 0.032);
  drlWing.rotation.z = outerSign * 0.14;
  g.add(drlWing);

  // 10. Crystal Clear Outer Polycarbonate Cover Lens (strictly proud of EVERY internal mesh: z = +0.044..+0.050)
  const cover = new THREE.Mesh(
    createRoundedBoxGeometry(w - 0.02, h - 0.02, 0.006, 0.02, 0.002, 2),
    mats.clearLensGlass
  );
  cover.position.z = 0.047;
  cover.renderOrder = 12;
  g.add(cover);

  return g;
}

/**
 * Cleanly layered zero-flicker bumper fog lamp assembly.
 */
function buildFogLampAssembly(mats: TruckMaterials): THREE.Group {
  const g = new THREE.Group();
  const w = 0.27;
  const h = 0.12;

  const backBox = new THREE.Mesh(
    createRoundedBoxGeometry(w - 0.008, h - 0.008, 0.058, 0.02, 0.005, 2),
    mats.darkPlastic
  );
  backBox.position.z = -0.025; // spans -0.054 to +0.004
  g.add(backBox);

  const rimShape = new THREE.Shape();
  const r = 0.022;
  rimShape.moveTo(-w / 2, -h / 2 + r);
  rimShape.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
  rimShape.lineTo(w / 2 - r, -h / 2);
  rimShape.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
  rimShape.lineTo(w / 2, h / 2 - r);
  rimShape.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2);
  rimShape.lineTo(-w / 2 + r, h / 2);
  rimShape.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r);
  rimShape.closePath();

  const iw = w - 0.032;
  const ih = h - 0.03;
  const hole = new THREE.Path();
  hole.moveTo(-iw / 2, -ih / 2 + 0.014);
  hole.quadraticCurveTo(-iw / 2, -ih / 2, -iw / 2 + 0.014, -ih / 2);
  hole.lineTo(iw / 2 - 0.014, -ih / 2);
  hole.quadraticCurveTo(iw / 2, -ih / 2, iw / 2, -ih / 2 + 0.014);
  hole.lineTo(iw / 2, ih / 2 - 0.014);
  hole.quadraticCurveTo(iw / 2, ih / 2, iw / 2 - 0.014, ih / 2);
  hole.lineTo(-iw / 2 + 0.014, ih / 2);
  hole.quadraticCurveTo(-iw / 2, ih / 2, -iw / 2, ih / 2 - 0.014);
  hole.closePath();
  rimShape.holes.push(hole);

  const rimGeo = new THREE.ExtrudeGeometry(rimShape, {
    depth: 0.072,
    bevelEnabled: true,
    bevelThickness: 0.003,
    bevelSize: 0.003,
    bevelSegments: 2,
  });
  rimGeo.translate(0, 0, -0.044); // spans -0.047 to +0.031
  g.add(new THREE.Mesh(rimGeo, mats.darkPlastic));

  const reflectorBack = new THREE.Mesh(
    new THREE.PlaneGeometry(iw - 0.004, ih - 0.004),
    mats.chrome
  );
  reflectorBack.position.z = 0.009;
  g.add(reflectorBack);

  const fogCore = new THREE.Mesh(
    createRoundedBoxGeometry(0.11, 0.064, 0.012, 0.02, 0.003, 2),
    mats.fogLightGlass
  );
  fogCore.position.z = 0.019;
  g.add(fogCore);

  const fogLens = new THREE.Mesh(
    createRoundedBoxGeometry(iw - 0.006, ih - 0.006, 0.005, 0.014, 0.002, 1),
    mats.clearLensGlass
  );
  fogLens.position.z = 0.034;
  fogLens.renderOrder = 12;
  g.add(fogLens);

  return g;
}

/**
 * Curved compound-ribbed black rear fender mudguard over dual rear tires.
 */
function buildRearMudguard(mats: TruckMaterials, side: 1 | -1): THREE.Group {
  const g = new THREE.Group();
  const r = 0.605;
  const w = 0.69;

  const arcShape = new THREE.Shape();
  const a0 = -0.18;
  const a1 = Math.PI + 0.18;
  arcShape.absarc(0, 0, r + 0.036, a0, a1, false);
  arcShape.absarc(0, 0, r, a1, a0, true);
  arcShape.closePath();

  const geo = new THREE.ExtrudeGeometry(arcShape, {
    depth: w,
    bevelEnabled: true,
    bevelThickness: 0.014,
    bevelSize: 0.01,
    bevelSegments: 3,
    curveSegments: 36,
  });
  geo.rotateY(Math.PI / 2);
  geo.translate(-w / 2, 0, 0);
  const arch = new THREE.Mesh(geo, mats.fenderBlack);
  arch.castShadow = true;
  arch.receiveShadow = true;
  g.add(arch);

  // Molded outer valence rim
  const lipShape = new THREE.Shape();
  lipShape.absarc(0, 0, r + 0.036, a0, a1, false);
  lipShape.absarc(0, 0, r - 0.09, a1, a0, true);
  lipShape.closePath();
  const lipGeo = new THREE.ExtrudeGeometry(lipShape, {
    depth: 0.026,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.006,
    bevelSegments: 2,
    curveSegments: 36,
  });
  lipGeo.rotateY(Math.PI / 2);
  const lip = new THREE.Mesh(lipGeo, mats.fenderBlack);
  lip.position.x = side > 0 ? w / 2 - 0.015 : -w / 2 - 0.011;
  g.add(lip);

  // Top molded flat step bridge with ribs (exact look from images__16__55486088.jpeg!)
  const flatTop = new THREE.Mesh(
    createRoundedBoxGeometry(w - 0.01, 0.042, 0.62, 0.02, 0.01, 2),
    mats.fenderBlack
  );
  flatTop.position.set(0, r + 0.026, 0);
  g.add(flatTop);

  // Molded longitudinal grip strips on fender top
  for (let i = -3; i <= 3; i++) {
    const rib = new THREE.Mesh(
      new THREE.BoxGeometry(0.028, 0.018, 0.56),
      mats.darkPlastic
    );
    rib.position.set(i * 0.082, r + 0.052, 0);
    g.add(rib);
  }

  // Heavy rubber hanging mudflap with chrome trim strip
  const flap = new THREE.Mesh(
    createRoundedBoxGeometry(w - 0.05, 0.36, 0.024, 0.01, 0.004, 1),
    mats.darkPlastic
  );
  flap.position.set(0, -0.31, -r + 0.02);
  flap.castShadow = true;
  g.add(flap);

  return g;
}

/**
 * Coiled pneumatic/electrical suzie hose with proper molded 3D connector plugs & bend-relief boots
 * anchored solidly between the rear cab bulkhead socket and the catwalk dummy coupler stanchion!
 */
function buildSuzieCoil(
  mat: THREE.Material,
  mats: TruckMaterials,
  x: number,
  yCabSocket: number,
  zCabSocket: number,
  yDeckSocket: number,
  zDeckSocket: number
): THREE.Group {
  const g = new THREE.Group();

  // Smooth catenary coiled path starting & ending cleanly inside the rubber plug boots
  const pts: THREE.Vector3[] = [];
  const startLead = new THREE.Vector3(x, yCabSocket, zCabSocket - 0.04);
  const endLead = new THREE.Vector3(x, yDeckSocket + 0.05, zDeckSocket + 0.02);
  pts.push(new THREE.Vector3(x, yCabSocket, zCabSocket + 0.02));
  pts.push(startLead);

  const turns = 12;
  const steps = 120;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const angle = t * turns * Math.PI * 2;
    const env = Math.sin(t * Math.PI); // coil smoothly tapers into straight leads at both plugs!
    const r = 0.036 * env;
    const baseY = THREE.MathUtils.lerp(yCabSocket, yDeckSocket + 0.05, t);
    const sag = env * 0.42;
    const baseZ = THREE.MathUtils.lerp(zCabSocket - 0.04, zDeckSocket + 0.02, t);
    pts.push(
      new THREE.Vector3(
        x + Math.cos(angle) * r,
        baseY - sag + Math.sin(angle) * r * 0.7,
        baseZ
      )
    );
  }
  pts.push(endLead);
  pts.push(new THREE.Vector3(x, yDeckSocket - 0.015, zDeckSocket));

  const curve = new THREE.CatmullRomCurve3(pts);
  const coilMesh = new THREE.Mesh(
    new THREE.TubeGeometry(curve, 128, 0.0105, 7, false),
    mat
  );
  g.add(coilMesh);

  // Upper cab-wall connector plug + metal ferrule + colored boot
  const topPlug = new THREE.Mesh(
    createRoundedBoxGeometry(0.048, 0.048, 0.068, 0.012, 0.005, 1),
    mats.darkPlastic
  );
  topPlug.position.set(x, yCabSocket, zCabSocket + 0.01);
  const topCollar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.022, 0.025, 0.036, 14),
    mats.chrome
  );
  topCollar.rotation.x = Math.PI / 2;
  topCollar.position.set(x, yCabSocket, zCabSocket - 0.028);
  const topBoot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.014, 0.02, 0.04, 12),
    mat
  );
  topBoot.rotation.x = Math.PI / 2;
  topBoot.position.set(x, yCabSocket, zCabSocket - 0.056);
  g.add(topPlug, topCollar, topBoot);

  // Lower catwalk gladhand / electrical connector plug seated cleanly into dummy coupler socket
  const botPlug = new THREE.Mesh(
    createRoundedBoxGeometry(0.052, 0.054, 0.052, 0.012, 0.005, 1),
    mats.darkPlastic
  );
  botPlug.position.set(x, yDeckSocket + 0.012, zDeckSocket);
  const botCollar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.024, 0.024, 0.028, 14),
    mats.chrome
  );
  botCollar.position.set(x, yDeckSocket + 0.042, zDeckSocket + 0.006);
  const botBoot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.013, 0.02, 0.042, 12),
    mat
  );
  botBoot.position.set(x, yDeckSocket + 0.068, zDeckSocket + 0.012);
  g.add(botPlug, botCollar, botBoot);

  return g;
}

function createExteriorMirrorSurface(
  w: number,
  h: number,
  mats: TruckMaterials
): THREE.Mesh {
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), mats.mirrorGlass);
}

/**
 * Sculpted rounded twin-housing Mercedes Axor side mirror assembly.
 */
function buildSideMirror(
  mats: TruckMaterials,
  side: 1 | -1
): THREE.Group {
  const g = new THREE.Group();
  const armOut = side * 0.36;

  const armUpper = new THREE.Mesh(
    new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.32, 0.05),
        new THREE.Vector3(side * 0.25, 0.34, 0.14),
        new THREE.Vector3(armOut, 0.26, 0.2),
      ]),
      14,
      0.017,
      10,
      false
    ),
    mats.darkPlastic
  );
  const armLower = new THREE.Mesh(
    new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, -0.36, 0.04),
        new THREE.Vector3(side * 0.24, -0.35, 0.13),
        new THREE.Vector3(armOut, -0.29, 0.2),
      ]),
      14,
      0.017,
      10,
      false
    ),
    mats.darkPlastic
  );
  const armBrace = new THREE.Mesh(
    new THREE.CylinderGeometry(0.013, 0.013, 0.58, 8),
    mats.darkPlastic
  );
  armBrace.position.set(armOut, -0.01, 0.21);

  // Molded door-frame mounting plates seating upper & lower arms solidly against the door skin
  const mountUpper = new THREE.Mesh(
    createRoundedBoxGeometry(0.05, 0.095, 0.088, 0.014, 0.006, 2),
    mats.darkPlastic
  );
  mountUpper.position.set(-side * 0.005, 0.32, 0.05);
  const mountLower = new THREE.Mesh(
    createRoundedBoxGeometry(0.05, 0.095, 0.088, 0.014, 0.006, 2),
    mats.darkPlastic
  );
  mountLower.position.set(-side * 0.005, -0.36, 0.04);

  g.add(armUpper, armLower, armBrace, mountUpper, mountLower);

  // Sculpted main mirror shell angled inward toward the driver seat for authentic sightline
  const mainGroup = new THREE.Group();
  mainGroup.position.set(armOut, 0.075, 0.2);
  mainGroup.rotation.y = side > 0 ? 0.18 : -0.28;
  g.add(mainGroup);

  const mainHouse = new THREE.Mesh(
    createRoundedBoxGeometry(0.195, 0.42, 0.102, 0.036, 0.02, 3),
    mats.darkPlastic
  );
  mainGroup.add(mainHouse);

  const mainBezel = new THREE.Mesh(
    new THREE.PlaneGeometry(0.178, 0.394),
    mats.seamDark
  );
  mainBezel.position.set(0, 0, -0.0525);
  mainBezel.rotation.y = Math.PI;
  mainGroup.add(mainBezel);

  const mainGlass = createExteriorMirrorSurface(0.164, 0.376, mats);
  mainGlass.position.set(0, 0, -0.056);
  mainGlass.rotation.y = Math.PI;
  mainGroup.add(mainGlass);

  // Subtle turn-signal amber lens on outer side of main housing
  const mStrip = new THREE.Mesh(
    createRoundedBoxGeometry(0.018, 0.06, 0.035, 0.006, 0.003, 1),
    side > 0 ? mats.signalLeft : mats.signalRight
  );
  mStrip.position.set(side * 0.1, -0.02, 0);
  mainGroup.add(mStrip);

  // Lower wide-angle mirror housing spaced cleanly beneath the main housing
  const wideGroup = new THREE.Group();
  wideGroup.position.set(armOut, -0.265, 0.2);
  wideGroup.rotation.y = side > 0 ? 0.2 : -0.3;
  wideGroup.rotation.x = 0.06;
  g.add(wideGroup);

  const wideHouse = new THREE.Mesh(
    createRoundedBoxGeometry(0.188, 0.192, 0.095, 0.03, 0.016, 3),
    mats.darkPlastic
  );
  wideGroup.add(wideHouse);

  const wideBezel = new THREE.Mesh(
    new THREE.PlaneGeometry(0.17, 0.172),
    mats.seamDark
  );
  wideBezel.position.set(0, 0, -0.049);
  wideBezel.rotation.y = Math.PI;
  wideGroup.add(wideBezel);

  const wideGlass = createExteriorMirrorSurface(0.156, 0.156, mats);
  wideGlass.position.set(0, 0, -0.0525);
  wideGlass.rotation.y = Math.PI;
  wideGroup.add(wideGlass);

  return g;
}

/**
 * ETS 2–grade sculpted Mercedes-Benz Axor 1840 4x2 semi-truck tractor exterior.
 * Uses smooth lofted cross-sections, compound-curved front fascia, recessed 3D headlight chambers,
 * pierced 10-hole steel wheels, and dark recessed body panel seams.
 */
export function buildAxorExterior(
  mats: TruckMaterials,
  textures: TextureBundle,
  isSoftwareGl = false
): AxorExteriorHandles {
  const root = new THREE.Group();
  root.name = 'Axor1840Root';

  const chassisGroup = new THREE.Group();
  chassisGroup.name = 'AxorChassis';
  root.add(chassisGroup);

  // === CHASSIS FRAME RAILS (detailed C-channels with bolt flanges & cross-members) ===
  [-0.43, 0.43].forEach((rx) => {
    const web = new THREE.Mesh(
      createRoundedBoxGeometry(0.095, 0.28, 5.45, 0.015, 0.008, 1),
      mats.chassisBlack
    );
    web.position.set(rx, 0.84, -0.14);
    web.castShadow = true;
    web.receiveShadow = true;
    chassisGroup.add(web);

    // Top & bottom outward steel flanges
    [0.97, 0.71].forEach((fy) => {
      const fl = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 0.025, 5.42),
        mats.chassisBlack
      );
      fl.position.set(rx, fy, -0.14);
      chassisGroup.add(fl);
    });
  });

  [-2.78, -2.15, -1.35, -0.35, 0.68, 1.45, 2.42].forEach((cz) => {
    const cm = new THREE.Mesh(
      new THREE.BoxGeometry(0.96, 0.17, 0.11),
      mats.chassisBlack
    );
    cm.position.set(0, 0.84, cz);
    chassisGroup.add(cm);
  });

  // Rear differential axle housing, air springs & shock absorbers
  const axleTube = new THREE.Mesh(
    new THREE.CylinderGeometry(0.088, 0.088, 2.1, 18),
    mats.chassisBlack
  );
  axleTube.rotation.z = Math.PI / 2;
  axleTube.position.set(0, 0.52, -2.15);
  chassisGroup.add(axleTube);

  const diffBowl = new THREE.Mesh(
    new THREE.SphereGeometry(0.245, 22, 16),
    mats.chassisBlack
  );
  diffBowl.scale.set(1.0, 1.0, 1.28);
  diffBowl.position.set(0, 0.52, -2.15);
  chassisGroup.add(diffBowl);

  const driveShaft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.056, 0.056, 2.65, 16),
    mats.chassisBlack
  );
  driveShaft.rotation.x = Math.PI / 2 + 0.04;
  driveShaft.position.set(0, 0.63, -0.85);
  chassisGroup.add(driveShaft);

  // Rear air suspension bellows
  [-0.5, 0.5].forEach((bx) => {
    [-1.78, -2.52].forEach((bz) => {
      const bag = new THREE.Mesh(
        new THREE.CylinderGeometry(0.145, 0.135, 0.24, 18),
        mats.rubberBoot
      );
      bag.position.set(bx, 0.72, bz);
      chassisGroup.add(bag);
    });
  });

  // Engine sump, gearbox & front leaf spring packs
  const engineBlock = new THREE.Mesh(
    createRoundedBoxGeometry(0.76, 0.62, 1.42, 0.08, 0.02, 2),
    mats.chassisBlack
  );
  engineBlock.position.set(0, 0.92, 1.5);
  chassisGroup.add(engineBlock);

  const frontAxle = new THREE.Mesh(
    new THREE.BoxGeometry(2.06, 0.11, 0.11),
    mats.chassisBlack
  );
  frontAxle.position.set(0, 0.48, 1.45);
  chassisGroup.add(frontAxle);

  [-0.5, 0.5].forEach((sx) => {
    const spring = new THREE.Mesh(
      createRoundedBoxGeometry(0.09, 0.085, 1.48, 0.02, 0.008, 1),
      mats.chassisBlack
    );
    spring.position.set(sx, 0.59, 1.45);
    chassisGroup.add(spring);
  });

  // Exposed Chassis Equipment (Aluminum Fuel Tank, Battery Box, Air Reservoirs, Muffler)
  const fuelTank = new THREE.Mesh(
    createRoundedBoxGeometry(0.68, 0.66, 1.38, 0.08, 0.02, 3),
    mats.fuelTankAluminum
  );
  fuelTank.position.set(-0.82, 0.78, -0.25);
  fuelTank.castShadow = true;
  chassisGroup.add(fuelTank);

  [-0.66, 0.14].forEach((sz) => {
    const strap = new THREE.Mesh(
      createRoundedBoxGeometry(0.7, 0.68, 0.045, 0.08, 0.008, 2),
      mats.chassisBlack
    );
    strap.position.set(-0.82, 0.78, sz);
    chassisGroup.add(strap);
  });

  const fuelCap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.056, 0.056, 0.06, 16),
    mats.chrome
  );
  fuelCap.position.set(-0.98, 1.13, 0.22);
  chassisGroup.add(fuelCap);

  const batteryBox = new THREE.Mesh(
    createRoundedBoxGeometry(0.62, 0.42, 0.78, 0.04, 0.015, 2),
    mats.darkPlastic
  );
  batteryBox.position.set(0.8, 0.76, -0.78);
  chassisGroup.add(batteryBox);

  [0.6, 0.89].forEach((ay) => {
    const tank = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.135, 0.42, 10, 20),
      mats.chassisBlack
    );
    tank.rotation.x = Math.PI / 2;
    tank.position.set(0.84, ay, 0.08);
    chassisGroup.add(tank);
  });

  const muffler = new THREE.Mesh(
    new THREE.CylinderGeometry(0.125, 0.125, 0.85, 18),
    mats.satinMetal
  );
  muffler.rotation.x = Math.PI / 2;
  muffler.position.set(0.55, 0.56, 0.62);
  chassisGroup.add(muffler);

  // === LONG POLISHED CHROME TWIN-OUTLET SIDE-EXIT EXHAUST UNDER LEFT (+X) SKIRT ===
  const exhaustGroup = new THREE.Group();
  exhaustGroup.name = 'LeftChromeTwinExhaust';
  chassisGroup.add(exhaustGroup);

  // Lead-out pipe sweeping from muffler bottom-rear underneath the chassis rail out beneath the left skirt lip (y=0.44)
  const leadCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.56, 0.465, 0.56),
    new THREE.Vector3(0.76, 0.39, 0.47),
    new THREE.Vector3(1.06, 0.362, 0.38),
    new THREE.Vector3(1.215, 0.356, 0.24),
  ]);
  const leadPipe = new THREE.Mesh(
    new THREE.TubeGeometry(leadCurve, 20, 0.043, 14, false),
    mats.satinMetal
  );
  exhaustGroup.add(leadPipe);

  // Transition flange collar joining satin lead pipe into gleaming chrome main side runner
  const leadFlange = new THREE.Mesh(
    new THREE.CylinderGeometry(0.056, 0.056, 0.036, 18),
    mats.chrome
  );
  leadFlange.rotation.x = Math.PI / 2;
  leadFlange.position.set(1.215, 0.356, 0.24);
  exhaustGroup.add(leadFlange);

  // Long straight polished chrome side pipe running cleanly under the sharp left aero skirt (y=0.44 -> clear 4cm gap)
  const mainPipeLen = 1.12;
  const mainPipe = new THREE.Mesh(
    new THREE.CylinderGeometry(0.044, 0.044, mainPipeLen, 20),
    mats.chrome
  );
  mainPipe.rotation.x = Math.PI / 2;
  mainPipe.position.set(1.215, 0.356, 0.24 - mainPipeLen * 0.5); // z = 0.24 .. -0.88
  mainPipe.castShadow = true;
  exhaustGroup.add(mainPipe);

  // Satin brushed heat-shield sleeve wrapping the forward runner + 3 raised chrome clamping rings
  const heatShield = new THREE.Mesh(
    new THREE.CylinderGeometry(0.051, 0.051, 0.52, 20, 1, false),
    mats.satinMetal
  );
  heatShield.rotation.x = Math.PI / 2;
  heatShield.position.set(1.215, 0.356, -0.14);
  exhaustGroup.add(heatShield);

  [0.12, -0.14, -0.4].forEach((cz) => {
    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(0.056, 0.056, 0.024, 20),
      mats.chrome
    );
    band.rotation.x = Math.PI / 2;
    band.position.set(1.215, 0.356, cz);
    exhaustGroup.add(band);

    const clampLug = new THREE.Mesh(
      new THREE.BoxGeometry(0.024, 0.026, 0.028),
      mats.satinMetal
    );
    clampLug.position.set(1.215, 0.305, cz);
    exhaustGroup.add(clampLug);
  });

  // Heavy-duty steel hanger brackets anchoring the exhaust solidly up to the left chassis rail behind the skirt
  [-0.02, -0.72].forEach((hz) => {
    const arm = new THREE.Mesh(
      new THREE.BoxGeometry(0.72, 0.026, 0.036),
      mats.chassisBlack
    );
    arm.position.set(0.82, 0.405, hz);
    const drop = new THREE.Mesh(
      new THREE.BoxGeometry(0.03, 0.32, 0.036),
      mats.chassisBlack
    );
    drop.position.set(0.47, 0.56, hz);
    const saddle = new THREE.Mesh(
      new THREE.TorusGeometry(0.049, 0.0085, 8, 18),
      mats.darkPlastic
    );
    saddle.position.set(1.215, 0.356, hz);
    exhaustGroup.add(arm, drop, saddle);
  });

  // Polished chrome Y-splitter collector transitioning smoothly into twin parallel side-exit outlets
  const ySplitter = new THREE.Mesh(
    createRoundedBoxGeometry(0.112, 0.094, 0.24, 0.034, 0.018, 2),
    mats.chrome
  );
  ySplitter.position.set(1.218, 0.356, -0.96);
  ySplitter.castShadow = true;
  exhaustGroup.add(ySplitter);

  const rearCollar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.052, 0.052, 0.03, 18),
    mats.chrome
  );
  rearCollar.rotation.x = Math.PI / 2;
  rearCollar.position.set(1.215, 0.356, -0.86);
  exhaustGroup.add(rearCollar);

  // Build authentic hollow-bore slash-cut twin chrome tips angled cleanly outward (+X, slightly -Z)
  const buildSlashCutTip = (
    outerR: number,
    innerR: number,
    length: number,
    slash: number
  ): THREE.Group => {
    const tipGroup = new THREE.Group();
    const radialSegs = 22;

    // Open-ended outer chrome cylinder with diagonal slash cut on +Y end
    const outerGeo = new THREE.CylinderGeometry(outerR, outerR, length, radialSegs, 1, true);
    const oPos = outerGeo.attributes.position;
    for (let i = 0; i < oPos.count; i++) {
      if (oPos.getY(i) > 0) {
        const zLocal = oPos.getZ(i);
        oPos.setY(i, length * 0.5 + (zLocal / outerR) * slash * 0.5);
      }
    }
    outerGeo.computeVertexNormals();
    const outerMesh = new THREE.Mesh(outerGeo, mats.chrome);
    outerMesh.castShadow = true;
    tipGroup.add(outerMesh);

    // Rolled chrome exit lip ring connecting outer & inner walls along the slash plane
    const lipVerts: number[] = [];
    const lipIdx: number[] = [];
    for (let i = 0; i <= radialSegs; i++) {
      const a = (i / radialSegs) * Math.PI * 2;
      const ox = Math.sin(a) * outerR;
      const oz = Math.cos(a) * outerR;
      const oy = length * 0.5 + (oz / outerR) * slash * 0.5;
      const ix = Math.sin(a) * innerR;
      const iz = Math.cos(a) * innerR;
      const iy = length * 0.5 + (iz / outerR) * slash * 0.5 - 0.002;
      lipVerts.push(ox, oy, oz, ix, iy, iz);
      if (i < radialSegs) {
        const b = i * 2;
        lipIdx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
      }
    }
    const lipGeo = new THREE.BufferGeometry();
    lipGeo.setAttribute('position', new THREE.Float32BufferAttribute(lipVerts, 3));
    lipGeo.setIndex(lipIdx);
    lipGeo.computeVertexNormals();
    tipGroup.add(new THREE.Mesh(lipGeo, mats.chrome));

    // Recessed dark hollow inner soot bore so the twin tips read deeply hollow from every angle
    const innerGeo = new THREE.CylinderGeometry(innerR, innerR, length * 0.96, radialSegs, 1, true);
    const iPos = innerGeo.attributes.position;
    for (let i = 0; i < iPos.count; i++) {
      if (iPos.getY(i) > 0) {
        const zLocal = iPos.getZ(i);
        iPos.setY(i, length * 0.48 + (zLocal / outerR) * slash * 0.5 - 0.003);
      }
    }
    innerGeo.computeVertexNormals();
    tipGroup.add(new THREE.Mesh(innerGeo, mats.seamDark));

    // Deep pitch-dark back baffle disc closing far inside the bore
    const baffle = new THREE.Mesh(new THREE.CircleGeometry(innerR, 16), mats.seamDark);
    baffle.rotation.x = -Math.PI / 2;
    baffle.position.y = -length * 0.34;
    tipGroup.add(baffle);

    return tipGroup;
  };

  [-1.025, -1.145].forEach((tz, idx) => {
    // Smooth elbow curve exiting outward from Y-splitter toward left side (+X)
    const tipElbow = new THREE.Mesh(
      new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3([
          new THREE.Vector3(1.205, 0.356, -0.945),
          new THREE.Vector3(1.225, 0.356, tz),
          new THREE.Vector3(1.265, 0.356, tz - 0.03),
        ]),
        10,
        0.039,
        14,
        false
      ),
      mats.chrome
    );
    exhaustGroup.add(tipElbow);

    // Parallel twin slash-cut tips staggered subtly for classic custom Turkish Axor look
    const tip = buildSlashCutTip(0.04, 0.0335, 0.19, 0.038);
    // Align cylinder +Y axis outward (+X) and swept slightly rearward (-Z)
    tip.rotation.z = -Math.PI / 2;
    tip.rotation.y = 0.42;
    tip.position.set(1.298 + idx * 0.008, 0.356, tz - 0.045);
    exhaustGroup.add(tip);

    // Polished weld collar at tip base
    const tipCollar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.045, 0.022, 16),
      mats.chrome
    );
    tipCollar.rotation.z = -Math.PI / 2;
    tipCollar.rotation.y = 0.42;
    tipCollar.position.set(1.258, 0.356, tz - 0.028);
    exhaustGroup.add(tipCollar);
  });

  // === SHARP SCULPTED WHITE AERO SIDE SKIRTS (zero gap to front arch, rear mudguard & rear cab flare!) ===
  const sideSkirtsGroup = new THREE.Group();
  sideSkirtsGroup.name = 'SideSkirts';
  chassisGroup.add(sideSkirtsGroup);

  [-1, 1].forEach((side) => {
    // Shape drawn in XY with +X mapped to -Z after rotateY(+PI/2) (origin at z=1.06, y=0.44)
    // So local x = 1.06 - z, local y = yWorld - 0.44
    const originZ = 1.06;
    const baseY = 0.44;
    const zToX = (z: number) => originZ - z;
    const yToY = (y: number) => y - baseY;

    const skirtShape = new THREE.Shape();
    // Front edge tightly hugging rear arc of front wheel arch (r=0.71 around z=1.45, y=0.52)
    skirtShape.moveTo(zToX(0.745), yToY(0.45));
    skirtShape.lineTo(zToX(0.74), yToY(0.54));
    skirtShape.lineTo(zToX(0.765), yToY(0.7));
    skirtShape.lineTo(zToX(0.855), yToY(0.9));
    skirtShape.lineTo(zToX(1.045), yToY(1.105));
    // Crisp flat top edge extending straight back to rear mudguard bridge (z=-1.90)
    skirtShape.lineTo(zToX(-1.895), yToY(1.105));
    // Rear edge tightly hugging front arc of rear dual-wheel mudguard (r=0.641 around z=-2.15, y=0.52)
    skirtShape.lineTo(zToX(-1.79), yToY(1.045));
    skirtShape.lineTo(zToX(-1.635), yToY(0.9));
    skirtShape.lineTo(zToX(-1.535), yToY(0.7));
    skirtShape.lineTo(zToX(-1.51), yToY(0.54));
    skirtShape.lineTo(zToX(-1.515), yToY(0.45));
    // Crisp sharp horizontal lower aero skirt edge
    skirtShape.closePath();

    const skirtGeo = new THREE.ExtrudeGeometry(skirtShape, {
      depth: 0.044,
      bevelEnabled: true,
      bevelThickness: 0.011,
      bevelSize: 0.009,
      bevelSegments: 2,
      curveSegments: 8,
    });
    skirtGeo.rotateY(Math.PI / 2);
    const skirt = new THREE.Mesh(skirtGeo, mats.cabWhite);
    skirt.position.set(side > 0 ? 1.158 : -1.202, baseY, originZ);
    skirt.castShadow = true;
    skirt.receiveShadow = true;
    sideSkirtsGroup.add(skirt);

    // Crisp angular upper shoulder crease blade (sculpted white chamfer, NOT a black ink line!)
    const upperBladeShape = new THREE.Shape();
    upperBladeShape.moveTo(zToX(0.88), yToY(0.94));
    upperBladeShape.lineTo(zToX(1.03), yToY(1.095));
    upperBladeShape.lineTo(zToX(-1.86), yToY(1.095));
    upperBladeShape.lineTo(zToX(-1.68), yToY(0.94));
    upperBladeShape.closePath();
    const upperBladeGeo = new THREE.ExtrudeGeometry(upperBladeShape, {
      depth: 0.018,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.005,
      bevelSegments: 2,
    });
    upperBladeGeo.rotateY(Math.PI / 2);
    const upperBlade = new THREE.Mesh(upperBladeGeo, mats.cabWhite);
    upperBlade.position.set(side > 0 ? 1.202 : -1.22, baseY, originZ);
    upperBlade.receiveShadow = true;
    sideSkirtsGroup.add(upperBlade);

    // Crisp lower inset aero kick panel for sharp modern Axor/Actros character line
    const lowerKick = new THREE.Mesh(
      createRoundedBoxGeometry(0.016, 0.115, 2.22, 0.008, 0.004, 1),
      mats.cabWhiteMatteTrim
    );
    lowerKick.position.set(side * 1.215, 0.505, -0.385);
    sideSkirtsGroup.add(lowerKick);

    // Solid horizontal top return shelf bridging outer skirt wall cleanly into chassis frame (no hollow top gap!)
    const topShelf = new THREE.Mesh(
      new THREE.BoxGeometry(0.34, 0.032, 2.74),
      mats.cabWhite
    );
    topShelf.position.set(side * 1.025, 1.094, -0.42);
    topShelf.receiveShadow = true;
    sideSkirtsGroup.add(topShelf);

    // Subtle razor-thin vertical modular panel gap dividing front service cover & rear fuel-tank door
    const splitSeam = new THREE.Mesh(
      new THREE.BoxGeometry(0.018, 0.65, 0.005),
      mats.seamDark
    );
    splitSeam.position.set(side * 1.224, 0.775, -0.18);
    sideSkirtsGroup.add(splitSeam);

    // Crisp subtle horizontal shadow reveal below upper stepped shoulder
    const shoulderReveal = new THREE.Mesh(
      new THREE.BoxGeometry(0.012, 0.005, 2.52),
      mats.seamDark
    );
    shoulderReveal.position.set(side * 1.223, 0.932, -0.39);
    sideSkirtsGroup.add(shoulderReveal);

    // Recessed rectangular service/tank latch handle pocket with slim chrome pull
    const latchPocket = new THREE.Mesh(
      createRoundedBoxGeometry(0.014, 0.068, 0.125, 0.006, 0.002, 1),
      mats.darkPlastic
    );
    latchPocket.position.set(side * 1.217, 0.84, -0.44);
    const latchPull = new THREE.Mesh(
      new THREE.BoxGeometry(0.008, 0.018, 0.072),
      mats.chrome
    );
    latchPull.position.set(side * 1.227, 0.845, -0.44);
    sideSkirtsGroup.add(latchPocket, latchPull);

    // Dual slim modern amber side clearance LED markers
    [-1.08, 0.24].forEach((mz) => {
      const marker = new THREE.Mesh(
        createRoundedBoxGeometry(0.018, 0.026, 0.088, 0.006, 0.002, 1),
        mats.markerAmber
      );
      marker.position.set(side * 1.224, 0.515, mz);
      sideSkirtsGroup.add(marker);
    });
  });

  // === CATWALK SERVICE DECK, STANCHION & ANCHORED SUZIE COILS ===
  const catwalk = new THREE.Mesh(
    createRoundedBoxGeometry(1.18, 0.048, 0.94, 0.03, 0.01, 2),
    mats.stepAluminum
  );
  catwalk.position.set(0, 1.0, 0.02);
  catwalk.receiveShadow = true;
  chassisGroup.add(catwalk);

  // Rear cab bulkhead mounting bar bolted solidly to the back cab wall (z=0.49)
  const bulkheadBar = new THREE.Mesh(
    createRoundedBoxGeometry(0.68, 0.11, 0.08, 0.015, 0.006, 2),
    mats.chassisBlack
  );
  bulkheadBar.position.set(0.03, 1.92, 0.49);
  chassisGroup.add(bulkheadBar);

  // Vertical hose-parking stanchion bolted solidly onto the aluminum catwalk deck (z=-0.34)
  [-0.24, 0.3].forEach((px) => {
    const post = new THREE.Mesh(
      new THREE.BoxGeometry(0.04, 0.46, 0.04),
      mats.chassisBlack
    );
    post.position.set(px, 1.23, -0.34);
    chassisGroup.add(post);
  });
  const dockBar = new THREE.Mesh(
    createRoundedBoxGeometry(0.66, 0.075, 0.09, 0.012, 0.006, 2),
    mats.chassisBlack
  );
  dockBar.position.set(0.03, 1.44, -0.34);
  chassisGroup.add(dockBar);

  // Red (emergency air), Yellow (service air), Black (ABS/EBS electrical) anchored suzie hoses
  chassisGroup.add(buildSuzieCoil(mats.coilRed, mats, 0.22, 1.92, 0.19, 1.48, -0.34));
  chassisGroup.add(buildSuzieCoil(mats.coilYellow, mats, 0.03, 1.92, 0.19, 1.48, -0.34));
  chassisGroup.add(buildSuzieCoil(mats.coilBlack, mats, -0.16, 1.92, 0.19, 1.48, -0.34));

  // === FIFTH-WHEEL COUPLING (BEŞİNCİ TEKER) ===
  const fwGroup = new THREE.Group();
  fwGroup.position.set(0, 1.12, -1.94);
  chassisGroup.add(fwGroup);

  const fwBase = new THREE.Mesh(
    createRoundedBoxGeometry(1.06, 0.14, 0.92, 0.04, 0.015, 2),
    mats.chassisBlack
  );
  fwBase.castShadow = true;
  fwGroup.add(fwBase);

  const fwShape = new THREE.Shape();
  fwShape.absarc(0, 0.05, 0.49, Math.PI * 0.18, Math.PI * 1.82, false);
  fwShape.lineTo(0.26, -0.45);
  fwShape.lineTo(0.11, -0.06);
  fwShape.lineTo(-0.11, -0.06);
  fwShape.lineTo(-0.26, -0.45);
  fwShape.closePath();
  const fwGeo = new THREE.ExtrudeGeometry(fwShape, {
    depth: 0.068,
    bevelEnabled: true,
    bevelThickness: 0.022,
    bevelSize: 0.018,
    bevelSegments: 3,
    curveSegments: 32,
  });
  fwGeo.rotateX(Math.PI / 2);
  const fwPlate = new THREE.Mesh(fwGeo, mats.fifthWheelIron);
  fwPlate.position.y = 0.165;
  fwPlate.castShadow = true;
  fwPlate.receiveShadow = true;
  fwGroup.add(fwPlate);

  const fwHandle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.014, 0.014, 0.58, 10),
    mats.chrome
  );
  fwHandle.rotation.z = Math.PI / 2;
  fwHandle.position.set(-0.46, 0.09, -0.04);
  fwGroup.add(fwHandle);

  // === REAR MUDGUARDS & TAILLIGHT BAR ===
  const guardL = buildRearMudguard(mats, 1);
  guardL.position.set(0.92, 0.52, -2.15);
  const guardR = buildRearMudguard(mats, -1);
  guardR.position.set(-0.92, 0.52, -2.15);
  chassisGroup.add(guardL, guardR);

  const rearBar = new THREE.Mesh(
    createRoundedBoxGeometry(2.38, 0.19, 0.11, 0.02, 0.01, 2),
    mats.chassisBlack
  );
  rearBar.position.set(0, 0.68, -2.86);
  chassisGroup.add(rearBar);

  [-0.94, 0.94].forEach((tx, idx) => {
    const isLeft = idx === 1;
    const housing = new THREE.Mesh(
      createRoundedBoxGeometry(0.46, 0.155, 0.08, 0.02, 0.01, 2),
      mats.darkPlastic
    );
    housing.position.set(tx, 0.68, -2.9);
    chassisGroup.add(housing);

    const lens = new THREE.Mesh(
      new THREE.PlaneGeometry(0.43, 0.125),
      mats.taillightGlass
    );
    lens.position.set(tx, 0.68, -2.944);
    lens.rotation.y = Math.PI;
    chassisGroup.add(lens);

    const sigStrip = new THREE.Mesh(
      new THREE.BoxGeometry(0.11, 0.095, 0.012),
      isLeft ? mats.signalLeft : mats.signalRight
    );
    sigStrip.position.set(tx + (isLeft ? 0.14 : -0.14), 0.68, -2.946);
    const brkStrip = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.095, 0.012),
      mats.brakeGlow
    );
    brkStrip.position.set(tx, 0.68, -2.946);
    const revStrip = new THREE.Mesh(
      new THREE.BoxGeometry(0.1, 0.095, 0.012),
      mats.reverseGlow
    );
    revStrip.position.set(tx + (isLeft ? -0.13 : 0.13), 0.68, -2.946);
    chassisGroup.add(sigStrip, brkStrip, revStrip);
  });

  const rearPlate = new THREE.Mesh(
    new THREE.PlaneGeometry(0.52, 0.11),
    new THREE.MeshStandardMaterial({ map: textures.licensePlate, roughness: 0.36 })
  );
  rearPlate.position.set(0, 0.68, -2.922);
  rearPlate.rotation.y = Math.PI;
  chassisGroup.add(rearPlate);

  // === WHEELS (Classic Chrome Mercedes-Benz Rims + 3D Star Logos!) ===
  const wheelFLPivot = new THREE.Group();
  wheelFLPivot.position.set(1.04, 0.52, 1.45);
  const wheelFLSpin = new THREE.Group();
  wheelFLSpin.add(buildWheel(mats, true, 1, true));
  wheelFLPivot.add(wheelFLSpin);
  chassisGroup.add(wheelFLPivot);

  const wheelFRPivot = new THREE.Group();
  wheelFRPivot.position.set(-1.04, 0.52, 1.45);
  const wheelFRSpin = new THREE.Group();
  wheelFRSpin.add(buildWheel(mats, true, -1, true));
  wheelFRPivot.add(wheelFRSpin);
  chassisGroup.add(wheelFRPivot);

  const wheelRLSpin = new THREE.Group();
  wheelRLSpin.position.set(0.92, 0.52, -2.15);
  const rlOuter = buildWheel(mats, false, 1, true);
  rlOuter.position.x = 0.18;
  const rlInner = buildWheel(mats, false, -1, false);
  rlInner.position.x = -0.16;
  wheelRLSpin.add(rlOuter, rlInner);
  chassisGroup.add(wheelRLSpin);

  const wheelRRSpin = new THREE.Group();
  wheelRRSpin.position.set(-0.92, 0.52, -2.15);
  const rrOuter = buildWheel(mats, false, -1, true);
  rrOuter.position.x = -0.18;
  const rrInner = buildWheel(mats, false, 1, false);
  rrInner.position.x = 0.16;
  wheelRRSpin.add(rrOuter, rrInner);
  chassisGroup.add(wheelRRSpin);

  // =========================================================================
  // === SCULPTED LOFTED AIR-SUSPENDED CAB (Axor 1840 High-Roof) ===
  // =========================================================================
  const cabGroup = new THREE.Group();
  cabGroup.name = 'AxorCab';
  root.add(cabGroup);

  // Solid structural cab floor cleanly below door sills (1.38) and interior carpet (1.394)
  const cabFloor = new THREE.Mesh(
    createRoundedBoxGeometry(2.38, 0.14, 2.02, 0.08, 0.02, 2),
    mats.chassisBlack
  );
  cabFloor.position.set(0, 1.29, 1.56);
  cabFloor.castShadow = true;
  cabFloor.receiveShadow = true;
  cabGroup.add(cabFloor);

  // === 1. SCULPTED LOFTED WRAP-AROUND FRONT BUMPER (y=0.38 to 1.24) ===
  const bumperRings = [
    makeRoundedRectRingXZ(1.22, 2.42, 2.74, 0.36, 0.24, 0.11, 0.02, 7),
    makeRoundedRectRingXZ(1.245, 2.42, 2.79, 0.5, 0.25, 0.125, 0.02, 7),
    makeRoundedRectRingXZ(1.255, 2.42, 2.8, 0.88, 0.24, 0.125, 0.02, 7),
    makeRoundedRectRingXZ(1.245, 2.42, 2.77, 1.14, 0.23, 0.12, 0.02, 7),
    makeRoundedRectRingXZ(1.21, 2.42, 2.7, 1.25, 0.22, 0.1, 0.02, 7),
  ];
  const bumperGeo = createLoftedGeometry(bumperRings, true, true, true);
  const bumperMesh = new THREE.Mesh(bumperGeo, mats.cabWhite);
  bumperMesh.castShadow = true;
  bumperMesh.receiveShadow = true;
  cabGroup.add(bumperMesh);

  // Dark recessed seam line separating bumper from upper cab
  const bumperSeam = new THREE.Mesh(
    createCurvedFrontBar(2.26, 0.018, 0.03, 2.705, 0.105, 1.22),
    mats.seamDark
  );
  bumperSeam.position.y = 1.245;
  cabGroup.add(bumperSeam);

  // Curved bumper upper intake scoop (matches exact Axor black honeycomb mouth!)
  const upperIntake = new THREE.Mesh(
    createCurvedFrontPlane(1.18, 0.17, 2.765, 0.12, 1.22, 20, 2),
    mats.grilleMesh
  );
  upperIntake.position.y = 1.11;
  cabGroup.add(upperIntake);

  // Mid & lower curved black intake slots
  const midIntake = new THREE.Mesh(
    createCurvedFrontPlane(0.76, 0.095, 2.802, 0.125, 1.22, 16, 1),
    mats.darkPlastic
  );
  midIntake.position.y = 0.7;
  cabGroup.add(midIntake);

  const lowerIntake = new THREE.Mesh(
    createCurvedFrontPlane(1.06, 0.095, 2.796, 0.122, 1.22, 18, 1),
    mats.darkPlastic
  );
  lowerIntake.position.y = 0.49;
  cabGroup.add(lowerIntake);

  // Curved chrome trim accents on bumper (matching images__15__61d2ffdf.jpeg)
  const bChromeTop = new THREE.Mesh(
    createCurvedFrontBar(1.24, 0.024, 0.024, 2.792, 0.122, 1.22),
    mats.chrome
  );
  bChromeTop.position.y = 1.02;
  const bChromeBot = new THREE.Mesh(
    createCurvedFrontBar(0.92, 0.024, 0.024, 2.796, 0.12, 1.22),
    mats.chrome
  );
  bChromeBot.position.y = 0.565;
  cabGroup.add(bChromeTop, bChromeBot);

  // Front Turkish License Plate "39 EE 577" flush on curved bumper center
  const frontPlateFrame = new THREE.Mesh(
    createRoundedBoxGeometry(0.56, 0.135, 0.028, 0.014, 0.006, 2),
    mats.darkPlastic
  );
  frontPlateFrame.position.set(0, 0.86, frontCurveZ(0, 2.802, 1.22, 0.125));
  const frontPlateMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.53, 0.112),
    new THREE.MeshStandardMaterial({ map: textures.licensePlate, roughness: 0.36 })
  );
  frontPlateMesh.position.set(0, 0.86, frontCurveZ(0, 2.82, 1.22, 0.125));
  cabGroup.add(frontPlateFrame, frontPlateMesh);

  // Crystal Multi-Element Bi-Xenon Projector Headlights + Fog Lamps (strictly proud of bumper curve!)
  [-0.82, 0.82].forEach((hx, idx) => {
    const isLeft = idx === 1;
    const hl = buildHeadlightAssembly(mats, isLeft);
    const hz = frontCurveZ(hx, 2.812, 1.255, 0.125);
    hl.position.set(hx, 0.81, hz);
    hl.rotation.y = isLeft ? 0.145 : -0.145;
    cabGroup.add(hl);

    // Zero-flicker layered lower fog lamp
    const fog = buildFogLampAssembly(mats);
    const fogZ = frontCurveZ(hx, 2.804, 1.245, 0.125);
    fog.position.set(hx, 0.49, fogZ);
    fog.rotation.y = isLeft ? 0.145 : -0.145;
    cabGroup.add(fog);
  });

  // Real Headlight SpotLights
  const headlightLeftSpot = new THREE.SpotLight(0xfff1cc, 0, 62, Math.PI / 5.2, 0.52, 1.35);
  headlightLeftSpot.position.set(0.82, 0.81, 2.96);
  headlightLeftSpot.target.position.set(0.6, -0.45, 26);
  cabGroup.add(headlightLeftSpot, headlightLeftSpot.target);

  const headlightRightSpot = new THREE.SpotLight(0xfff1cc, 0, 62, Math.PI / 5.2, 0.52, 1.35);
  headlightRightSpot.position.set(-0.82, 0.81, 2.96);
  headlightRightSpot.target.position.set(-0.6, -0.45, 26);
  cabGroup.add(headlightRightSpot, headlightRightSpot.target);

  // Soft interior dome light (tight radius so it never spills outside the cab!)
  const cabInteriorPointLight = new THREE.PointLight(0xffdf9e, 0.48, 2.0, 2.2);
  cabInteriorPointLight.position.set(0, 3.24, 1.72);
  cabGroup.add(cabInteriorPointLight);

  // === SEALED CENTRAL ENGINE BAY ENCLOSURE (prevents empty void visible through wheel arches/steps/doorway) ===
  const engineFrontBulkhead = new THREE.Mesh(
    new THREE.BoxGeometry(1.86, 0.94, 0.05),
    mats.darkPlastic
  );
  engineFrontBulkhead.position.set(0, 0.86, 2.39);
  cabGroup.add(engineFrontBulkhead);

  const engineBellyPan = new THREE.Mesh(
    new THREE.BoxGeometry(1.62, 0.045, 1.68),
    mats.chassisBlack
  );
  engineBellyPan.position.set(0, 0.43, 1.56);
  cabGroup.add(engineBellyPan);

  const engineRearFirewall = new THREE.Mesh(
    new THREE.BoxGeometry(1.78, 0.9, 0.05),
    mats.darkPlastic
  );
  engineRearFirewall.position.set(0, 0.86, 0.72);
  cabGroup.add(engineRearFirewall);

  // === 2. SCULPTED FRONT WHEEL ARCHES, ENCLOSED PERMANENT 4-STEP STAIRWELL & WATERIGHT ENGINE APRONS ===
  [-1, 1].forEach((side) => {
    const archWrap = new THREE.Shape();
    archWrap.absarc(0, 0, 0.71, -0.02, Math.PI - 0.14, false);
    archWrap.absarc(0, 0, 0.59, Math.PI - 0.14, -0.02, true);
    archWrap.closePath();
    const archGeo = new THREE.ExtrudeGeometry(archWrap, {
      depth: 0.23,
      bevelEnabled: true,
      bevelThickness: 0.036,
      bevelSize: 0.028,
      bevelSegments: 4,
      curveSegments: 32,
    });
    archGeo.rotateY(Math.PI / 2);
    const archMesh = new THREE.Mesh(archGeo, mats.cabWhite);
    archMesh.position.set(side > 0 ? 1.02 : -1.25, 0.52, 1.45);
    archMesh.castShadow = true;
    archMesh.receiveShadow = true;
    cabGroup.add(archMesh);

    // Thick solid closed wheel well curved inner liner (zero hollow single-sided arc!)
    const wellShape = new THREE.Shape();
    wellShape.absarc(0, 0, 0.608, 0, Math.PI, false);
    wellShape.absarc(0, 0, 0.575, Math.PI, 0, true);
    wellShape.closePath();
    const wellGeo = new THREE.ExtrudeGeometry(wellShape, {
      depth: 0.52,
      bevelEnabled: false,
      curveSegments: 28,
    });
    wellGeo.rotateY(Math.PI / 2);
    wellGeo.translate(-0.26, 0, 0);
    const well = new THREE.Mesh(wellGeo, mats.darkPlastic);
    well.position.set(side * 0.96, 0.52, 1.45);
    cabGroup.add(well);

    // Solid inboard wheel-well inner apron wall sealing wheel arch completely from engine bay!
    const innerWheelApron = new THREE.Mesh(
      new THREE.BoxGeometry(0.045, 0.94, 1.66),
      mats.darkPlastic
    );
    innerWheelApron.position.set(side * 0.74, 0.87, 1.56);
    cabGroup.add(innerWheelApron);

    // Rear splash bulkhead closing gap behind front tire to side skirt / cab floor
    const rearSplashWall = new THREE.Mesh(
      new THREE.BoxGeometry(0.52, 0.9, 0.045),
      mats.darkPlastic
    );
    rearSplashWall.position.set(side * 0.98, 0.85, 0.74);
    cabGroup.add(rearSplashWall);

    // Under-sill seal panel bridging wheel-arch top cleanly to cab floor edge
    const sillUnderShield = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.22, 1.32),
      mats.darkPlastic
    );
    sillUnderShield.position.set(side * 0.96, 1.24, 1.45);
    cabGroup.add(sillUnderShield);

    // === ENCLOSED AXOR STEPWELL HOUSING (bottom 2 steps permanently visible; top 2 revealed when door opens) ===
    // Deep matte-black inner stepwell backing wall sealing off the engine bay behind all 4 steps
    const stepwellBackWall = new THREE.Mesh(
      new THREE.BoxGeometry(0.05, 1.0, 0.44),
      mats.darkPlastic
    );
    stepwellBackWall.position.set(side * 0.87, 0.86, 2.26);
    stepwellBackWall.receiveShadow = true;
    cabGroup.add(stepwellBackWall);

    // Front stepwell vertical bulkhead wall sealing into rear edge of front bumper (z = 2.42)
    // Lower half matches full bumper width; upper half tucks cleanly inside the closed door inner face!
    const stairFrontWallLower = new THREE.Mesh(
      createRoundedBoxGeometry(0.34, 0.5, 0.044, 0.012, 0.005, 2),
      mats.cabWhite
    );
    stairFrontWallLower.position.set(side * 1.045, 0.63, 2.435);
    stairFrontWallLower.castShadow = true;
    stairFrontWallLower.receiveShadow = true;
    cabGroup.add(stairFrontWallLower);

    const stairFrontWallUpper = new THREE.Mesh(
      createRoundedBoxGeometry(0.24, 0.48, 0.042, 0.01, 0.004, 1),
      mats.darkPlastic
    );
    stairFrontWallUpper.position.set(side * 0.99, 1.12, 2.428);
    cabGroup.add(stairFrontWallUpper);

    const stairFrontLiner = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.48, 0.018),
      mats.darkPlastic
    );
    stairFrontLiner.position.set(side * 1.04, 0.63, 2.412);
    cabGroup.add(stairFrontLiner);

    // Rear stepwell vertical bulkhead wall sealing tightly against front edge of wheel arch (z = 2.10)
    const stairRearWallLower = new THREE.Mesh(
      createRoundedBoxGeometry(0.34, 0.5, 0.046, 0.012, 0.005, 2),
      mats.cabWhite
    );
    stairRearWallLower.position.set(side * 1.045, 0.63, 2.1);
    stairRearWallLower.castShadow = true;
    stairRearWallLower.receiveShadow = true;
    cabGroup.add(stairRearWallLower);

    const stairRearWallUpper = new THREE.Mesh(
      createRoundedBoxGeometry(0.24, 0.48, 0.042, 0.01, 0.004, 1),
      mats.darkPlastic
    );
    stairRearWallUpper.position.set(side * 0.99, 1.12, 2.11);
    cabGroup.add(stairRearWallUpper);

    const stairRearLiner = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.48, 0.018),
      mats.darkPlastic
    );
    stairRearLiner.position.set(side * 1.04, 0.63, 2.126);
    cabGroup.add(stairRearLiner);

    // Sculpted white lower base tray framing the permanently visible bottom stepwell lip (y = 0.36..0.42)
    const stepBaseTray = new THREE.Mesh(
      createRoundedBoxGeometry(0.36, 0.068, 0.385, 0.018, 0.008, 2),
      mats.cabWhite
    );
    stepBaseTray.position.set(side * 1.05, 0.395, 2.268);
    stepBaseTray.castShadow = true;
    stepBaseTray.receiveShadow = true;
    cabGroup.add(stepBaseTray);

    // Subtle razor-thin horizontal reveal shadow line just below closed door bottom rubber lip (y = 0.86)
    const stepLineTrim = new THREE.Mesh(
      new THREE.BoxGeometry(0.01, 0.005, 0.34),
      mats.seamDark
    );
    stepLineTrim.position.set(side * 1.21, 0.858, 2.268);
    cabGroup.add(stepLineTrim);

    // 4 solid stairs with closed vertical risers ascending continuously from ground to cab floor (y = 1.38)
    const stepSpecs = [
      { y: 0.46, outerX: 1.21, prevY: 0.4 },   // Step 1 (permanently visible below door)
      { y: 0.7, outerX: 1.195, prevY: 0.46 },  // Step 2 (permanently visible below door)
      { y: 0.95, outerX: 1.09, prevY: 0.7 },   // Step 3 (revealed when door opens)
      { y: 1.2, outerX: 1.045, prevY: 0.95 },  // Step 4 (revealed when door opens)
    ];
    stepSpecs.forEach(({ y, outerX, prevY }, idx) => {
      const innerX = 0.89;
      const treadW = outerX - innerX;
      const treadCenterX = (outerX + innerX) * 0.5;

      // Solid brushed aluminum tread plate
      const tread = new THREE.Mesh(
        createRoundedBoxGeometry(treadW, 0.028, 0.285, 0.008, 0.003, 1),
        mats.stepAluminum
      );
      tread.position.set(side * treadCenterX, y, 2.268);
      tread.receiveShadow = true;
      cabGroup.add(tread);

      // Raised chrome anti-slip grip ribs
      [-0.088, -0.029, 0.029, 0.088].forEach((rz) => {
        const rib = new THREE.Mesh(
          new THREE.BoxGeometry(treadW - 0.026, 0.008, 0.014),
          mats.chrome
        );
        rib.position.set(side * treadCenterX, y + 0.017, 2.268 + rz);
        cabGroup.add(rib);
      });

      // Closed vertical riser panel beneath step edge so ZERO gap/void is ever visible between steps!
      const riserH = Math.max(0.06, y - prevY);
      const riser = new THREE.Mesh(
        new THREE.BoxGeometry(0.026, riserH, 0.295),
        idx < 2 ? mats.cabWhiteMatteTrim : mats.darkPlastic
      );
      riser.position.set(side * (innerX + treadW * (idx < 2 ? 0.52 : 0.72)), prevY + riserH * 0.5, 2.268);
      cabGroup.add(riser);

      // Dark outer nose strip along the visible front lip of permanent steps
      if (idx < 2) {
        const nosing = new THREE.Mesh(
          new THREE.BoxGeometry(0.018, 0.022, 0.292),
          mats.darkPlastic
        );
        nosing.position.set(side * outerX, y - 0.002, 2.268);
        cabGroup.add(nosing);
      }
    });

    // Final vertical riser & matte rubber doorway sill bridging Step 4 straight into the cabin floor (y = 1.38)
    // Outer edge stays strictly at |x| = 1.105 (cleanly clear of closed door inner face at 1.1175!)
    const topRiser = new THREE.Mesh(
      new THREE.BoxGeometry(0.032, 0.19, 0.31),
      mats.darkPlastic
    );
    topRiser.position.set(side * 0.94, 1.29, 2.268);
    cabGroup.add(topRiser);

    const doorSill = new THREE.Mesh(
      createRoundedBoxGeometry(0.215, 0.036, 1.18, 0.012, 0.004, 1),
      mats.darkPlastic
    );
    doorSill.position.set(side * 0.997, 1.362, 1.83);
    doorSill.receiveShadow = true;
    cabGroup.add(doorSill);

    // Flush amber side turn-signal repeater
    const rep = new THREE.Mesh(
      createRoundedBoxGeometry(0.032, 0.052, 0.095, 0.016, 0.008, 2),
      side > 0 ? mats.signalLeft : mats.signalRight
    );
    rep.position.set(side * 1.245, 1.19, 1.62);
    cabGroup.add(rep);
  });

  // === 3. SCULPTED LOFTED LOWER CAB NOSE (y=1.24 to 2.15) ===
  const noseRings = [
    makeRoundedRectRingXZ(1.22, 2.4, 2.66, 1.24, 0.24, 0.105, 0.03, 7),
    makeRoundedRectRingXZ(1.23, 2.38, 2.69, 1.56, 0.25, 0.115, 0.035, 7),
    makeRoundedRectRingXZ(1.21, 2.36, 2.65, 1.98, 0.24, 0.108, 0.03, 7),
    makeRoundedRectRingXZ(1.19, 2.34, 2.6, 2.16, 0.22, 0.098, 0.025, 7),
  ];
  const noseGeo = createLoftedGeometry(noseRings, true, true, true);
  const noseMesh = new THREE.Mesh(noseGeo, mats.cabWhite);
  noseMesh.castShadow = true;
  noseMesh.receiveShadow = true;
  cabGroup.add(noseMesh);

  // Subtle ultra-thin front service lid panel gaps flanking the grille
  [-0.96, 0.96].forEach((sx) => {
    const seam = new THREE.Mesh(
      new THREE.BoxGeometry(0.0045, 0.78, 0.01),
      mats.seamDark
    );
    seam.position.set(sx, 1.68, frontCurveZ(sx, 2.685, 1.22, 0.11));
    cabGroup.add(seam);
  });
  const topLidSeam = new THREE.Mesh(
    createCurvedFrontBar(1.92, 0.0045, 0.01, 2.632, 0.1, 1.22),
    mats.seamDark
  );
  topLidSeam.position.y = 2.09;
  cabGroup.add(topLidSeam);

  // Side cheek aero air deflector sculpted recesses (Axor signature!)
  [-1, 1].forEach((side) => {
    const cVent = new THREE.Mesh(
      createRoundedBoxGeometry(0.09, 0.34, 0.06, 0.025, 0.01, 2),
      mats.cabWhiteMatteTrim
    );
    cVent.position.set(side * 1.02, 1.6, frontCurveZ(side * 1.02, 2.66, 1.22, 0.11));
    cVent.rotation.y = side * 0.22;
    cabGroup.add(cVent);
  });

  // Lower radiator chin black intake grille
  const chinIntake = new THREE.Mesh(
    createCurvedFrontPlane(1.52, 0.16, 2.68, 0.112, 1.22, 18, 1),
    mats.grilleMesh
  );
  chinIntake.position.y = 1.3;
  cabGroup.add(chinIntake);

  // === SIGNATURE AXOR GRILLE (STRAIGHT VERTICAL WHITE SIDE PILLARS) + CURVED BARS + 3D MERCEDES STAR ===
  const grilleMeshBack = new THREE.Mesh(
    createCurvedFrontPlane(1.6, 0.52, 2.695, 0.112, 1.22, 20, 2),
    mats.grilleMesh
  );
  grilleMeshBack.position.y = 1.62;
  cabGroup.add(grilleMeshBack);

  // Curved outer beveled white grille surround frame
  const gFrameTop = new THREE.Mesh(
    createCurvedFrontBar(1.7, 0.055, 0.06, 2.7, 0.114, 1.22),
    mats.cabWhite
  );
  gFrameTop.position.y = 1.88;
  const gFrameBot = new THREE.Mesh(
    createCurvedFrontBar(1.7, 0.055, 0.06, 2.7, 0.114, 1.22),
    mats.cabWhite
  );
  gFrameBot.position.y = 1.35;
  cabGroup.add(gFrameTop, gFrameBot);

  // Straight vertical white grille side pillars going cleanly straight down (zero diagonal slant!)
  [-1, 1].forEach((side) => {
    const sideBar = new THREE.Mesh(
      createRoundedBoxGeometry(0.068, 0.585, 0.078, 0.02, 0.012, 2),
      mats.cabWhite
    );
    sideBar.position.set(side * 0.815, 1.615, frontCurveZ(side * 0.815, 2.7, 1.22, 0.114));
    sideBar.rotation.z = 0;
    sideBar.rotation.y = side * 0.13;
    cabGroup.add(sideBar);
  });

  // Two iconic bold CURVED horizontal white Axor grille slats spanning squarely between the vertical pillars!
  [1.72, 1.52].forEach((gy) => {
    const slat = new THREE.Mesh(
      createCurvedFrontBar(1.62, 0.078, 0.072, 2.712, 0.116, 1.22),
      mats.cabWhite
    );
    slat.position.y = gy;
    cabGroup.add(slat);
  });

  // === REALISTIC SEALED RED & BLUE LED ÇAKAR PLATES (GRILLE + CHIN BAR) ===
  const grilleStrobeRedDiodeMats: THREE.MeshBasicMaterial[] = [];
  const grilleStrobeRedPlateMats: THREE.MeshBasicMaterial[] = [];
  const grilleStrobeRedHaloMats: THREE.MeshBasicMaterial[] = [];
  const grilleStrobeBlueDiodeMats: THREE.MeshBasicMaterial[] = [];
  const grilleStrobeBluePlateMats: THREE.MeshBasicMaterial[] = [];
  const grilleStrobeBlueHaloMats: THREE.MeshBasicMaterial[] = [];

  // Tight soft oval glow texture anchored directly onto each LED plate face (no mid-air light!)
  const haloCanvas = document.createElement('canvas');
  haloCanvas.width = 256;
  haloCanvas.height = 128;
  const hctx = haloCanvas.getContext('2d');
  if (hctx) {
    const grad = hctx.createRadialGradient(128, 64, 12, 128, 64, 122);
    grad.addColorStop(0.0, 'rgba(255,255,255,0.95)');
    grad.addColorStop(0.32, 'rgba(255,255,255,0.48)');
    grad.addColorStop(0.68, 'rgba(255,255,255,0.12)');
    grad.addColorStop(1.0, 'rgba(255,255,255,0.0)');
    hctx.fillStyle = grad;
    hctx.fillRect(0, 0, 256, 128);
  }
  const strobeHaloTex = new THREE.CanvasTexture(haloCanvas);
  strobeHaloTex.colorSpace = THREE.SRGBColorSpace;

  const redLensGlassMat = new THREE.MeshStandardMaterial({
    color: 0xff2233,
    roughness: 0.14,
    metalness: 0.1,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  });
  const blueLensGlassMat = new THREE.MeshStandardMaterial({
    color: 0x1d78ff,
    roughness: 0.14,
    metalness: 0.1,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  });

  const buildLedStrobePlate = (
    px: number,
    py: number,
    pz: number,
    rotY: number,
    plateW: number,
    plateH: number,
    chipCount: number,
    isRed: boolean
  ) => {
    const podGroup = new THREE.Group();
    podGroup.position.set(px, py, pz);
    podGroup.rotation.y = rotY;

    const depth = 0.044;
    const wallT = 0.007;

    // Matte black sealed aluminum housing body
    const housing = new THREE.Mesh(
      createRoundedBoxGeometry(plateW, plateH, depth, 0.008, 0.004, 2),
      mats.darkPlastic
    );
    podGroup.add(housing);

    // Recessed perimeter bezel frame (4 hollow bars so the glowing plate inside stays wide open)
    const innerW = plateW - wallT * 2;
    const innerH = plateH - wallT * 2;
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(plateW, wallT, 0.008), mats.chrome);
    topBar.position.set(0, plateH / 2 - wallT / 2, depth / 2 + 0.001);
    const botBar = topBar.clone();
    botBar.position.y = -plateH / 2 + wallT / 2;
    const leftBar = new THREE.Mesh(new THREE.BoxGeometry(wallT, innerH, 0.008), mats.chrome);
    leftBar.position.set(-plateW / 2 + wallT / 2, 0, depth / 2 + 0.001);
    const rightBar = leftBar.clone();
    rightBar.position.x = plateW / 2 - wallT / 2;
    podGroup.add(topBar, botBar, leftBar, rightBar);

    // Inner glowing reflector plate inside the housing cavity (illuminates the entire LED plate!)
    const plateMat = new THREE.MeshBasicMaterial({
      color: isRed ? 0x2a060a : 0x061530,
      toneMapped: false,
    });
    const innerPlate = new THREE.Mesh(
      new THREE.PlaneGeometry(innerW - 0.002, innerH - 0.002),
      plateMat
    );
    innerPlate.position.set(0, 0, depth / 2 + 0.002);
    podGroup.add(innerPlate);

    // Individual 3D domed LED chip emitters seated inside the plate reflector
    const diodeMat = new THREE.MeshBasicMaterial({
      color: isRed ? 0x4b0b12 : 0x0d2858,
      toneMapped: false,
    });
    const stepX = (innerW - 0.028) / Math.max(1, chipCount - 1);
    const chipGeo = new THREE.SphereGeometry(0.0115, 10, 8);
    chipGeo.scale(1.05, 1.0, 0.42);
    for (let i = 0; i < chipCount; i++) {
      const dx = chipCount === 1 ? 0 : -(innerW - 0.028) / 2 + i * stepX;
      const chip = new THREE.Mesh(chipGeo, diodeMat);
      chip.position.set(dx, 0, depth / 2 + 0.0042);
      podGroup.add(chip);
    }

    // Subtle tinted clear polycarbonate cover sitting flush inside the bezel
    const glassCover = new THREE.Mesh(
      new THREE.PlaneGeometry(innerW, innerH),
      isRed ? redLensGlassMat : blueLensGlassMat
    );
    glassCover.position.set(0, 0, depth / 2 + 0.008);
    podGroup.add(glassCover);

    // Plate-hugging additive bloom halo right on the glass face (zero mid-air floating light!)
    const haloMat = new THREE.MeshBasicMaterial({
      map: strobeHaloTex,
      color: isRed ? 0xff1e2a : 0x1e7dff,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    const haloPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(plateW * 1.48, plateH * 2.45),
      haloMat
    );
    haloPlane.position.set(0, 0, depth / 2 + 0.012);
    podGroup.add(haloPlane);

    if (isRed) {
      grilleStrobeRedDiodeMats.push(diodeMat);
      grilleStrobeRedPlateMats.push(plateMat);
      grilleStrobeRedHaloMats.push(haloMat);
    } else {
      grilleStrobeBlueDiodeMats.push(diodeMat);
      grilleStrobeBluePlateMats.push(plateMat);
      grilleStrobeBlueHaloMats.push(haloMat);
    }

    cabGroup.add(podGroup);
  };

  // Left side (viewer's left, -X) = RED sealed LED plates | Right side (+X) = BLUE sealed LED plates
  buildLedStrobePlate(-0.43, 1.81, frontCurveZ(-0.43, 2.728, 1.22, 0.115), -0.43 * 0.12, 0.28, 0.056, 6, true);
  buildLedStrobePlate(0.43, 1.81, frontCurveZ(0.43, 2.728, 1.22, 0.115), 0.43 * 0.12, 0.28, 0.056, 6, false);
  buildLedStrobePlate(-0.39, 1.43, frontCurveZ(-0.39, 2.728, 1.22, 0.115), -0.39 * 0.12, 0.26, 0.056, 6, true);
  buildLedStrobePlate(0.39, 1.43, frontCurveZ(0.39, 2.728, 1.22, 0.115), 0.39 * 0.12, 0.26, 0.056, 6, false);

  // Lower chin intake dual LED bar: left RED plate + center bracket + right BLUE plate following front curve
  buildLedStrobePlate(-0.27, 1.30, frontCurveZ(-0.27, 2.712, 1.22, 0.112), -0.055, 0.46, 0.054, 8, true);
  buildLedStrobePlate(0.27, 1.30, frontCurveZ(0.27, 2.712, 1.22, 0.112), 0.055, 0.46, 0.054, 8, false);
  const chinCenterClamp = new THREE.Mesh(
    createRoundedBoxGeometry(0.06, 0.06, 0.05, 0.008, 0.004, 2),
    mats.darkPlastic
  );
  chinCenterClamp.position.set(0, 1.30, frontCurveZ(0, 2.712, 1.22, 0.112));
  cabGroup.add(chinCenterClamp);

  // Glossy black recessed circular Mercedes star cup
  const starCup = new THREE.Mesh(
    new THREE.CylinderGeometry(0.188, 0.2, 0.07, 36),
    mats.darkPlastic
  );
  starCup.rotation.x = Math.PI / 2;
  starCup.position.set(0, 1.62, frontCurveZ(0, 2.715, 1.22, 0.116));
  cabGroup.add(starCup);

  const starCupRim = new THREE.Mesh(
    new THREE.TorusGeometry(0.188, 0.014, 12, 36),
    mats.chrome
  );
  starCupRim.position.set(0, 1.62, frontCurveZ(0, 2.748, 1.22, 0.116));
  cabGroup.add(starCupRim);

  const frontStar = buildMercedesStar(0.168, 0.032, mats.chrome);
  frontStar.position.set(0, 1.62, frontCurveZ(0, 2.752, 1.22, 0.116));
  cabGroup.add(frontStar);

  // === FRONT BADGES (Winged Eagle, TIR Sign, AXOR Script) ===
  const eagleGroup = new THREE.Group();
  eagleGroup.position.set(0, 1.99, frontCurveZ(0, 2.675, 1.22, 0.105));
  [-1, 1].forEach((s) => {
    const wShape = new THREE.Shape();
    wShape.moveTo(0, 0.015);
    wShape.quadraticCurveTo(s * 0.16, 0.052, s * 0.36, 0.03);
    wShape.lineTo(s * 0.27, 0.0);
    wShape.lineTo(s * 0.31, -0.016);
    wShape.lineTo(s * 0.15, -0.014);
    wShape.lineTo(0, -0.04);
    wShape.closePath();
    const wGeo = new THREE.ExtrudeGeometry(wShape, {
      depth: 0.014,
      bevelEnabled: true,
      bevelThickness: 0.005,
      bevelSize: 0.005,
      bevelSegments: 2,
    });
    eagleGroup.add(new THREE.Mesh(wGeo, mats.chrome));
  });
  const eagleCore = new THREE.Mesh(new THREE.SphereGeometry(0.034, 16, 12), mats.chrome);
  eagleCore.scale.set(1, 1.25, 0.45);
  eagleGroup.add(eagleCore);
  cabGroup.add(eagleGroup);

  const tirMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.24, 0.15),
    new THREE.MeshStandardMaterial({ map: textures.tirSign, roughness: 0.32 })
  );
  tirMesh.position.set(0.68, 2.0, frontCurveZ(0.68, 2.662, 1.22, 0.106));
  tirMesh.rotation.y = 0.08;
  cabGroup.add(tirMesh);

  const axorBadgeMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.36, 0.088),
    new THREE.MeshStandardMaterial({
      map: textures.axorBadge,
      transparent: true,
      roughness: 0.16,
      metalness: 0.88,
    })
  );
  axorBadgeMesh.position.set(-0.66, 1.94, frontCurveZ(-0.66, 2.664, 1.22, 0.106));
  axorBadgeMesh.rotation.y = -0.08;
  cabGroup.add(axorBadgeMesh);

  // Sculpted matte black windshield cowl strip
  const cowlStrip = new THREE.Mesh(
    createCurvedFrontBar(2.26, 0.14, 0.1, 2.61, 0.098, 1.22),
    mats.darkPlastic
  );
  cowlStrip.position.y = 2.16;
  cabGroup.add(cowlStrip);

  // === 4. CURVED WRAP-AROUND WINDSHIELD WITH THICK RUBBER GASKET ===
  const windshieldTilt = -0.25;
  const wsGroup = new THREE.Group();
  wsGroup.position.set(0, 2.61, 2.51);
  wsGroup.rotation.x = windshieldTilt;
  cabGroup.add(wsGroup);

  // Outer rubber gasket frame
  const wsGlass = new THREE.Mesh(
    createCurvedFrontPlane(2.14, 0.86, 0, 0.09, 1.18, 26, 4),
    mats.windowGlass
  );
  wsGlass.renderOrder = 10;
  wsGroup.add(wsGlass);

  // Green upper sun tint strip curved cleanly behind outer windshield glass
  const sunStrip = new THREE.Mesh(
    createCurvedFrontPlane(2.12, 0.14, -0.012, 0.09, 1.18, 24, 1),
    mats.greenSunStrip
  );
  sunStrip.position.y = 0.35;
  sunStrip.renderOrder = 9;
  wsGroup.add(sunStrip);

  // Sleek thin twin windshield wipers tucked neatly along the lower cowl
  const makeWiper = (xPivot: number): THREE.Group => {
    const p = new THREE.Group();
    p.position.set(xPivot, 2.175, frontCurveZ(xPivot, 2.668, 1.22, 0.098));
    p.rotation.x = windshieldTilt;
    const hub = new THREE.Mesh(
      new THREE.CylinderGeometry(0.012, 0.014, 0.022, 10),
      mats.darkPlastic
    );
    hub.rotation.x = Math.PI / 2;
    p.add(hub);
    const arm = new THREE.Mesh(
      createRoundedBoxGeometry(0.014, 0.46, 0.011, 0.003, 0.002, 1),
      mats.darkPlastic
    );
    arm.position.set(-0.21, 0.075, 0.012);
    arm.rotation.z = 1.28;
    p.add(arm);
    const blade = new THREE.Mesh(
      createRoundedBoxGeometry(0.58, 0.012, 0.015, 0.003, 0.002, 1),
      mats.darkPlastic
    );
    blade.position.set(-0.41, 0.125, 0.019);
    blade.rotation.z = 0.05;
    p.add(blade);
    return p;
  };
  const wiperLeftPivot = makeWiper(0.68);
  const wiperRightPivot = makeWiper(-0.08);
  cabGroup.add(wiperLeftPivot, wiperRightPivot);

  // === 5. ROUNDED A-PILLARS, SLEEPER WALLS & LOFTED HIGH-ROOF CAB DOME ===
  [-1, 1].forEach((side) => {
    // Sleek, symmetric, flush A-pillar aligned tightly against windshield edge & door front edge (zero gap!)
    const aPillar = new THREE.Mesh(
      createRoundedBoxGeometry(0.125, 0.96, 0.175, 0.02, 0.01, 2),
      mats.cabWhite
    );
    aPillar.position.set(side * 1.132, 2.61, 2.42);
    aPillar.rotation.x = windshieldTilt;
    aPillar.castShadow = true;
    aPillar.receiveShadow = true;
    cabGroup.add(aPillar);

    // Dark rubber A-pillar door-jamb weatherstrip sealing closed door seam completely from inside & out
    const aJambSeal = new THREE.Mesh(
      new THREE.BoxGeometry(0.095, 0.92, 0.055),
      mats.rubberBoot
    );
    aJambSeal.position.set(side * 1.132, 2.6, 2.34);
    aJambSeal.rotation.x = windshieldTilt;
    cabGroup.add(aJambSeal);

    // Slim straight dark rubber windshield side gasket seated cleanly proud of A-pillar front face (no overlap!)
    const aGasket = new THREE.Mesh(
      new THREE.BoxGeometry(0.026, 0.866, 0.032),
      mats.darkPlastic
    );
    aGasket.position.set(side * 1.069, 0, 0.024);
    wsGroup.add(aGasket);

    // Sculpted sleeper side walls behind widened doors (flush into roofCap base)
    const sleeperSide = new THREE.Mesh(
      createRoundedBoxGeometry(0.135, 1.76, 1.0, 0.04, 0.02, 3),
      mats.cabWhite
    );
    sleeperSide.position.set(side * 1.18, 2.2, 0.74);
    sleeperSide.castShadow = true;
    sleeperSide.receiveShadow = true;
    cabGroup.add(sleeperSide);

    // Molded stamped recess panel on sleeper wall
    const sRecess = new THREE.Mesh(
      createRoundedBoxGeometry(0.026, 0.62, 0.58, 0.06, 0.01, 2),
      mats.cabWhiteMatteTrim
    );
    sRecess.position.set(side * 1.242, 2.54, 0.76);
    cabGroup.add(sRecess);

    // Solid white raised sleeper side locker panel seated cleanly proud of sleeperSide outer face (1.2475)
    const lockerDoor = new THREE.Mesh(
      createRoundedBoxGeometry(0.014, 0.4, 0.46, 0.03, 0.005, 2),
      mats.cabWhite
    );
    lockerDoor.position.set(side * 1.256, 1.72, 0.76);
    lockerDoor.castShadow = true;
    lockerDoor.receiveShadow = true;
    cabGroup.add(lockerDoor);

    // Lower sleeper apron bridging cleanly from sleeperSide (y=1.32) down to top of side skirt (y=1.115) behind front wheel arch
    const sleeperLowerApron = new THREE.Mesh(
      createRoundedBoxGeometry(0.11, 0.24, 0.56, 0.012, 0.006, 2),
      mats.cabWhite
    );
    sleeperLowerApron.position.set(side * 1.182, 1.23, 0.52);
    sleeperLowerApron.castShadow = true;
    sleeperLowerApron.receiveShadow = true;
    cabGroup.add(sleeperLowerApron);

    // Sculpted rear cab side air flares / deflectors extending seamlessly down to side skirt top (y=1.115 — ZERO GAP!)
    const flareShape = new THREE.Shape();
    flareShape.moveTo(0, 0);
    flareShape.lineTo(0.58, 0);
    flareShape.lineTo(0.58, 2.465);
    flareShape.quadraticCurveTo(0.38, 2.525, 0.16, 2.425);
    flareShape.quadraticCurveTo(0.06, 1.65, 0, 0);
    const flareGeo = new THREE.ExtrudeGeometry(flareShape, {
      depth: 0.068,
      bevelEnabled: true,
      bevelThickness: 0.018,
      bevelSize: 0.014,
      bevelSegments: 3,
      curveSegments: 18,
    });
    // rotateY(-PI/2) maps x=0.58 (straight vertical edge) -> +Z (flush INTO cab wall at z=0.36!)
    // and x=0 (curved trailing edge) -> Z=-0.22 extending rearward!
    flareGeo.rotateY(-Math.PI / 2);
    const flare = new THREE.Mesh(flareGeo, mats.cabWhite);
    flare.position.set(side > 0 ? 1.218 : -1.15, 1.115, -0.22);
    flare.castShadow = true;
    flare.receiveShadow = true;
    cabGroup.add(flare);

    // Slim realistic matte-black rubber trailing lip along rear sweep of air deflector
    const flareRubberCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 1.184, 1.125, -0.224),
      new THREE.Vector3(side * 1.184, 2.04, -0.178),
      new THREE.Vector3(side * 1.182, 2.9, -0.125),
      new THREE.Vector3(side * 1.178, 3.54, -0.072),
    ]);
    const flareRubberSeal = new THREE.Mesh(
      new THREE.TubeGeometry(flareRubberCurve, 18, 0.0065, 6, false),
      mats.darkPlastic
    );
    cabGroup.add(flareRubberSeal);

    // Hairline mounting seam cleanly proud of flareBracket front face (0.320) with zero bevel slicing
    const flareGasket = new THREE.Mesh(
      new THREE.BoxGeometry(0.114, 2.36, 0.008),
      mats.seamDark
    );
    flareGasket.position.set(side * 1.18, 2.32, 0.323);
    cabGroup.add(flareGasket);

    // Structural mounting flange sealing rear cab corner seam seamlessly down to side skirt top
    const flareBracket = new THREE.Mesh(
      createRoundedBoxGeometry(0.11, 2.38, 0.16, 0.014, 0.006, 2),
      mats.cabWhite
    );
    flareBracket.position.set(side * 1.18, 2.32, 0.24);
    cabGroup.add(flareBracket);

    // Molded black drip rail & top weatherseal overlapping closed door top edge cleanly (zero roof gap!)
    const rail = new THREE.Mesh(
      createRoundedBoxGeometry(0.095, 0.065, 1.74, 0.018, 0.008, 2),
      mats.darkPlastic
    );
    rail.position.set(side * 1.205, 3.04, 1.52);
    cabGroup.add(rail);
  });

  // Solid sculpted rear cab wall (top meets rounded roofCap base seamlessly)
  const backWall = new THREE.Mesh(
    createRoundedBoxGeometry(2.44, 1.78, 0.14, 0.06, 0.025, 3),
    mats.cabWhite
  );
  backWall.position.set(0, 2.21, 0.26);
  backWall.castShadow = true;
  backWall.receiveShadow = true;
  cabGroup.add(backWall);

  const backInner = new THREE.Mesh(
    new THREE.BoxGeometry(2.14, 1.66, 0.03),
    mats.pillarLightGrey
  );
  // 11mm proud of backWall inner face (0.330) so zero coplanar z-fighting occurs
  backInner.position.set(0, 2.23, 0.326);
  cabGroup.add(backInner);

  // Solid under-cab rear close-out deck sealing cab floor down to frame behind engine bay
  const cabRearUnderSkirt = new THREE.Mesh(
    new THREE.BoxGeometry(2.12, 0.24, 0.4),
    mats.darkPlastic
  );
  cabRearUnderSkirt.position.set(0, 1.16, 0.53);
  cabGroup.add(cabRearUnderSkirt);

  // === LOFTED COMPOUND-CURVED TALL HIGH-ROOF CAP (+20cm headroom for spacious airy cab!) ===
  const roofCapRings = [
    makeRoundedRectRingXZ(1.22, 0.22, 2.48, 3.02, 0.24, 0.1, 0.03, 7),
    makeRoundedRectRingXZ(1.205, 0.235, 2.46, 3.28, 0.26, 0.1, 0.028, 7),
    makeRoundedRectRingXZ(1.175, 0.255, 2.41, 3.54, 0.28, 0.09, 0.022, 7),
    makeRoundedRectRingXZ(1.09, 0.31, 2.22, 3.74, 0.32, 0.06, 0.012, 7),
    makeRoundedRectRingXZ(0.86, 0.44, 1.94, 3.83, 0.32, 0.03, 0.0, 7),
  ];
  // capStart = false keeps the interior high-roof cavity open (no flat white ceiling at y=3.02!)
  const roofCapGeo = createLoftedGeometry(roofCapRings, true, false, true);
  const roofCap = new THREE.Mesh(roofCapGeo, mats.cabWhite);
  roofCap.castShadow = true;
  roofCap.receiveShadow = true;
  cabGroup.add(roofCap);

  // Hairline horizontal roof-cap separation seam line
  const roofSeam = new THREE.Mesh(
    createCurvedFrontBar(2.14, 0.008, 0.02, 2.482, 0.098, 1.22),
    mats.seamDark
  );
  roofSeam.position.y = 3.03;
  cabGroup.add(roofSeam);

  // Note: interior rounded carpet headliner shell is built inside buildAxorInterior.ts
  // strictly inset inside roofCap so zero interior upholstery ever pokes through the white exterior shell.

  // === MULTI-PART COMPOSITE AERODYNAMIC ROOF SPOILER (Mercedes-Benz Axor 1840 Aero Kit) ===
  const roofSpoilerGroup = new THREE.Group();
  roofSpoilerGroup.name = 'ExteriorRoofSpoiler';
  cabGroup.add(roofSpoilerGroup);

  // Parametric compound-curved airfoil wing (hollow matte-dark underside + glossy white upper skin)
  const wingHalfSpan = 1.04;
  const wingSegX = 24;
  const wingSegU = 14;
  const wingLEZ = (xNorm: number) => 1.44 - 0.06 * xNorm * xNorm;
  const wingTEZ = (xNorm: number) => 0.06 + 0.06 * xNorm * xNorm;
  const wingTopY = (u: number, xNorm: number) => {
    const base = THREE.MathUtils.lerp(3.82, 4.19, Math.pow(u, 0.62));
    const crown = 0.068 * Math.sin(Math.PI * Math.pow(u, 0.85));
    const kick = u > 0.82 ? Math.pow((u - 0.82) / 0.18, 2) * 0.02 : 0;
    const lateralDrop = 0.048 * xNorm * xNorm;
    return base + crown + kick - lateralDrop;
  };
  const wingThickness = (u: number) => 0.016 + 0.036 * Math.sin(Math.PI * Math.pow(u, 0.72));

  const buildWingSurface = (outer: boolean): THREE.BufferGeometry => {
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    for (let iu = 0; iu <= wingSegU; iu++) {
      const u = iu / wingSegU;
      for (let ix = 0; ix <= wingSegX; ix++) {
        const s = ix / wingSegX;
        const xNorm = s * 2 - 1;
        const x = xNorm * wingHalfSpan;
        const z = THREE.MathUtils.lerp(wingLEZ(xNorm), wingTEZ(xNorm), u);
        const y = wingTopY(u, xNorm) - (outer ? 0 : wingThickness(u));
        positions.push(x, y, z);
        uvs.push(s, u);
      }
    }
    const row = wingSegX + 1;
    for (let iu = 0; iu < wingSegU; iu++) {
      for (let ix = 0; ix < wingSegX; ix++) {
        const a = iu * row + ix;
        const b = a + 1;
        const c = a + row;
        const d = c + 1;
        if (outer) {
          indices.push(a, b, d, a, d, c);
        } else {
          indices.push(a, d, b, a, c, d);
        }
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  };

  // Glossy Arctic White outer aero skin
  const wingTopMesh = new THREE.Mesh(buildWingSurface(true), mats.cabWhite);
  wingTopMesh.castShadow = true;
  wingTopMesh.receiveShadow = true;
  roofSpoilerGroup.add(wingTopMesh);

  // Dark textured fiberglass hollow underside cavity
  const wingBotMesh = new THREE.Mesh(buildWingSurface(false), mats.darkPlastic);
  wingBotMesh.castShadow = true;
  wingBotMesh.receiveShadow = true;
  roofSpoilerGroup.add(wingBotMesh);

  // Flush slim rubber leading-edge & trailing-edge seals (real automotive thickness, no sketch outlines!)
  const leadingPts: THREE.Vector3[] = [];
  const trailingPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 20; i++) {
    const xNorm = (i / 20) * 2 - 1;
    const x = xNorm * (wingHalfSpan - 0.01);
    leadingPts.push(new THREE.Vector3(x, wingTopY(0, xNorm) - 0.014, wingLEZ(xNorm) + 0.002));
    trailingPts.push(new THREE.Vector3(x, wingTopY(1, xNorm) - 0.009, wingTEZ(xNorm) - 0.002));
  }
  const wingLeadingGasket = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(leadingPts), 24, 0.007, 6, false),
    mats.darkPlastic
  );
  roofSpoilerGroup.add(wingLeadingGasket);

  // Sharp slim rubber Gurney trailing-edge lip sealing top & underside wing skins cleanly
  const wingTrailingLip = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(trailingPts), 24, 0.0065, 6, false),
    mats.darkPlastic
  );
  roofSpoilerGroup.add(wingTrailingLip);

  // Integrated slim center high-mount LED brake/clearance bar on spoiler rear lip
  const spoilerBrakeHousing = new THREE.Mesh(
    createRoundedBoxGeometry(0.68, 0.032, 0.03, 0.008, 0.004, 1),
    mats.darkPlastic
  );
  spoilerBrakeHousing.position.set(0, 4.198, 0.044);
  roofSpoilerGroup.add(spoilerBrakeHousing);

  const spoilerBrakeBar = new THREE.Mesh(
    new THREE.BoxGeometry(0.62, 0.014, 0.012),
    mats.brakeGlow
  );
  spoilerBrakeBar.position.set(0, 4.198, 0.029);
  roofSpoilerGroup.add(spoilerBrakeBar);

  // Longitudinal underside stiffening ribs inside the hollow composite spoiler cavity
  [-0.68, -0.24, 0.24, 0.68].forEach((rx) => {
    const xNorm = rx / wingHalfSpan;
    const ribPts: THREE.Vector3[] = [];
    for (let i = 0; i <= 8; i++) {
      const u = THREE.MathUtils.lerp(0.16, 0.96, i / 8);
      ribPts.push(
        new THREE.Vector3(
          rx,
          wingTopY(u, xNorm) - wingThickness(u) - 0.006,
          THREE.MathUtils.lerp(wingLEZ(xNorm), wingTEZ(xNorm), u)
        )
      );
    }
    const rib = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ribPts), 12, 0.012, 6, false),
      mats.chassisBlack
    );
    roofSpoilerGroup.add(rib);
  });

  // Left & Right sculpted aerodynamic side fairing cheeks bridging wing down onto roofCap & flare
  [-1, 1].forEach((side) => {
    const cheekSegU = 12;
    const cheekSegV = 8;
    const cheekOuterPos: number[] = [];
    const cheekInnerPos: number[] = [];
    const cheekUvs: number[] = [];
    const cheekIdx: number[] = [];
    const cheekThick = 0.042;

    const evalCheek = (u: number, v: number) => {
      // v=0 at roof/flare shoulder, v=1 at wing outer edge
      // u=0 at forward tapered nose on roof slope, u=1 at rear trailing sweep
      const zFront = THREE.MathUtils.lerp(1.42, 1.38, v);
      const zRear = THREE.MathUtils.lerp(-0.075, 0.12, v);
      const z = THREE.MathUtils.lerp(zFront, zRear, u);

      const yTop = wingTopY(u, 1.0) + 0.002;
      // Bottom skirt drops cleanly onto roofCap shoulder & merges over side flare top
      const yBotFront = 3.74;
      const yBotRear = 3.46;
      const yBot = THREE.MathUtils.lerp(yBotFront, yBotRear, Math.pow(u, 0.88));
      const y = THREE.MathUtils.lerp(yBot, yTop, v);

      // Tucks inward cleanly from cab/flare side (~1.204) at base up to wing outer edge (1.035)
      const xBase = THREE.MathUtils.lerp(1.135, 1.204, Math.pow(u, 0.58));
      const xTop = 1.035;
      // Subtle convex automotive side bulge for realistic stamped fiberglass look
      const bulge = 0.022 * Math.sin(Math.PI * v) * Math.sin(Math.PI * u * 0.85);
      const xOuter = side * (THREE.MathUtils.lerp(xBase, xTop, Math.pow(v, 0.92)) + bulge);
      const xInner = xOuter - side * cheekThick;
      return { xOuter, xInner, y, z };
    };

    for (let iv = 0; iv <= cheekSegV; iv++) {
      const v = iv / cheekSegV;
      for (let iu = 0; iu <= cheekSegU; iu++) {
        const u = iu / cheekSegU;
        const p = evalCheek(u, v);
        cheekOuterPos.push(p.xOuter, p.y, p.z);
        cheekInnerPos.push(p.xInner, p.y, p.z);
        cheekUvs.push(u, v);
      }
    }
    const rLen = cheekSegU + 1;
    for (let iv = 0; iv < cheekSegV; iv++) {
      for (let iu = 0; iu < cheekSegU; iu++) {
        const a = iv * rLen + iu;
        const b = a + 1;
        const c = a + rLen;
        const d = c + 1;
        if (side > 0) {
          cheekIdx.push(a, d, c, a, b, d);
        } else {
          cheekIdx.push(a, c, d, a, d, b);
        }
      }
    }

    const outerGeo = new THREE.BufferGeometry();
    outerGeo.setAttribute('position', new THREE.Float32BufferAttribute(cheekOuterPos, 3));
    outerGeo.setAttribute('uv', new THREE.Float32BufferAttribute(cheekUvs, 2));
    outerGeo.setIndex(cheekIdx);
    outerGeo.computeVertexNormals();
    const cheekOuter = new THREE.Mesh(outerGeo, mats.cabWhite);
    cheekOuter.castShadow = true;
    cheekOuter.receiveShadow = true;
    roofSpoilerGroup.add(cheekOuter);

    const innerGeo = new THREE.BufferGeometry();
    innerGeo.setAttribute('position', new THREE.Float32BufferAttribute(cheekInnerPos, 3));
    innerGeo.setAttribute('uv', new THREE.Float32BufferAttribute(cheekUvs, 2));
    innerGeo.setIndex(cheekIdx.map((_, i, arr) => {
      // Flip winding for inner dark fiberglass liner
      const tri = Math.floor(i / 3) * 3;
      const off = i % 3;
      return off === 1 ? arr[tri + 2] : off === 2 ? arr[tri + 1] : arr[tri];
    }));
    innerGeo.computeVertexNormals();
    const cheekInner = new THREE.Mesh(innerGeo, mats.darkPlastic);
    cheekInner.receiveShadow = true;
    roofSpoilerGroup.add(cheekInner);

    // Clean slim rubber trailing-edge lip continuing straight up from side air flare (no ink-line crease!)
    const rearPts: THREE.Vector3[] = [];
    const basePts: THREE.Vector3[] = [];
    for (let i = 0; i <= 10; i++) {
      const t = i / 10;
      const pr = evalCheek(1.0, t);
      rearPts.push(new THREE.Vector3(pr.xOuter - side * (cheekThick * 0.42), pr.y, pr.z - 0.002));
      const pb = evalCheek(t, 0.03);
      basePts.push(new THREE.Vector3(pb.xOuter - side * 0.018, pb.y, pb.z));
    }
    roofSpoilerGroup.add(
      new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rearPts), 14, 0.007, 6, false),
        mats.darkPlastic
      )
    );
    // Subtle recessed lower weatherseal tucked cleanly beneath cheek skirt on roofCap shoulder
    roofSpoilerGroup.add(
      new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(basePts), 14, 0.006, 6, false),
        mats.darkPlastic
      )
    );

    // Rear upper corner red clearance marker lamp integrated into spoiler cheek tip
    const topRear = evalCheek(0.98, 0.9);
    const markerHousing = new THREE.Mesh(
      createRoundedBoxGeometry(0.056, 0.042, 0.045, 0.01, 0.005, 1),
      mats.darkPlastic
    );
    markerHousing.position.set(topRear.xOuter - side * 0.026, topRear.y, topRear.z - 0.006);
    roofSpoilerGroup.add(markerHousing);

    const markerLens = new THREE.Mesh(
      new THREE.BoxGeometry(0.036, 0.022, 0.014),
      mats.taillightGlass
    );
    markerLens.position.set(topRear.xOuter - side * 0.026, topRear.y, topRear.z - 0.026);
    roofSpoilerGroup.add(markerLens);

    // Angled telescopic spoiler adjustment strut bolted between flat roof deck & wing underside
    const strutBot = new THREE.Vector3(side * 0.46, 3.825, 0.8);
    const strutTop = new THREE.Vector3(
      side * 0.46,
      wingTopY((1.44 - 0.42) / 1.38, (side * 0.46) / wingHalfSpan) -
        wingThickness((1.44 - 0.42) / 1.38),
      0.42
    );
    const strutDir = new THREE.Vector3().subVectors(strutTop, strutBot);
    const strutLen = strutDir.length();
    const strutMid = new THREE.Vector3().addVectors(strutBot, strutTop).multiplyScalar(0.5);

    // Lower bolted bracket plate on roofCap plateau
    const botPlate = new THREE.Mesh(
      createRoundedBoxGeometry(0.09, 0.018, 0.11, 0.012, 0.004, 1),
      mats.chassisBlack
    );
    botPlate.position.set(strutBot.x, 3.83, strutBot.z);
    roofSpoilerGroup.add(botPlate);
    [-0.028, 0.028].forEach((bx) => {
      const bolt = new THREE.Mesh(
        new THREE.CylinderGeometry(0.008, 0.008, 0.016, 6),
        mats.chrome
      );
      bolt.position.set(strutBot.x + bx, 3.841, strutBot.z);
      roofSpoilerGroup.add(bolt);
    });

    // Upper bolted bracket tucked under the spoiler cavity
    const topPlate = new THREE.Mesh(
      createRoundedBoxGeometry(0.085, 0.018, 0.095, 0.012, 0.004, 1),
      mats.chassisBlack
    );
    topPlate.position.set(strutTop.x, strutTop.y + 0.004, strutTop.z);
    roofSpoilerGroup.add(topPlate);

    // Telescopic strut tube + satin chrome turnbuckle sleeve
    const strutGroup = new THREE.Group();
    strutGroup.position.copy(strutMid);
    strutGroup.quaternion.setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      strutDir.clone().normalize()
    );
    const outerSleeve = new THREE.Mesh(
      new THREE.CylinderGeometry(0.016, 0.018, strutLen * 0.56, 12),
      mats.chassisBlack
    );
    outerSleeve.position.y = -strutLen * 0.2;
    const innerRod = new THREE.Mesh(
      new THREE.CylinderGeometry(0.01, 0.01, strutLen * 0.55, 10),
      mats.chrome
    );
    innerRod.position.y = strutLen * 0.21;
    const turnbuckleCollar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.021, 0.021, 0.036, 6),
      mats.chrome
    );
    turnbuckleCollar.position.y = strutLen * 0.04;
    strutGroup.add(outerSleeve, innerRod, turnbuckleCollar);
    roofSpoilerGroup.add(strutGroup);
  });

  // === LOW-PROFILE POP-UP SMOKED GLASS ROOF HATCH (clear of spoiler leading edge z=1.44!) ===
  const roofHatchGroup = new THREE.Group();
  roofHatchGroup.name = 'RoofSunroofHatch';
  roofHatchGroup.position.set(0, 3.828, 1.75);
  cabGroup.add(roofHatchGroup);

  const hatchGasket = new THREE.Mesh(
    createRoundedBoxGeometry(0.7, 0.022, 0.4, 0.055, 0.008, 2),
    mats.darkPlastic
  );
  hatchGasket.position.y = 0.005;
  roofHatchGroup.add(hatchGasket);

  const hatchRim = new THREE.Mesh(
    createRoundedBoxGeometry(0.65, 0.036, 0.36, 0.05, 0.01, 2),
    mats.cabWhiteMatteTrim
  );
  hatchRim.position.y = 0.02;
  roofHatchGroup.add(hatchRim);

  // Slightly popped-up smoked glass sunroof lid tilted open at the rear
  const hatchLidPivot = new THREE.Group();
  hatchLidPivot.position.set(0, 0.036, 0.14);
  hatchLidPivot.rotation.x = 0.065;
  const hatchGlassLid = new THREE.Mesh(
    createRoundedBoxGeometry(0.58, 0.018, 0.3, 0.04, 0.005, 2),
    mats.sunVisorAcrylic
  );
  hatchGlassLid.position.set(0, 0.009, -0.14);
  hatchLidPivot.add(hatchGlassLid);
  roofHatchGroup.add(hatchLidPivot);

  [-0.2, 0.2].forEach((hx) => {
    const liftArm = new THREE.Mesh(
      new THREE.BoxGeometry(0.016, 0.036, 0.016),
      mats.darkPlastic
    );
    liftArm.position.set(hx, 0.036, -0.09);
    roofHatchGroup.add(liftArm);
  });

  // === GROUNDED RADIO WHIP ANTENNA (firmly seated on flat roof plateau!) ===
  const antGasket = new THREE.Mesh(
    new THREE.CylinderGeometry(0.038, 0.046, 0.02, 14),
    mats.darkPlastic
  );
  antGasket.position.set(-0.48, 3.83, 1.66);
  const antBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.022, 0.032, 0.042, 12),
    mats.darkPlastic
  );
  antBase.position.set(-0.48, 3.852, 1.66);
  const antSpring = new THREE.Mesh(
    new THREE.CylinderGeometry(0.012, 0.012, 0.038, 10),
    mats.chrome
  );
  antSpring.position.set(-0.48, 3.882, 1.652);
  antSpring.rotation.x = -0.32;
  const antRod = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0035, 0.008, 0.62, 8),
    mats.darkPlastic
  );
  antRod.position.set(-0.48, 4.18, 1.55);
  antRod.rotation.x = -0.32;
  const antTip = new THREE.Mesh(
    new THREE.SphereGeometry(0.009, 8, 8),
    mats.chrome
  );
  antTip.position.set(-0.48, 4.475, 1.452);
  cabGroup.add(antGasket, antBase, antSpring, antRod, antTip);

  // === EXTERIOR ILLUMINATED ROOF LIGHTBOX SIGN ("F ÇAKIR" — Tavan Işıklı Tabela!) ===
  const roofSignGroup = new THREE.Group();
  roofSignGroup.name = 'ExteriorRoofLightbox';
  // Seated directly on the sloped upper high-roof brow above the smoked sun visor
  roofSignGroup.position.set(0, 3.4, frontCurveZ(0, 2.46, 1.19, 0.095));
  roofSignGroup.rotation.x = -0.2;
  cabGroup.add(roofSignGroup);

  // Aerodynamic glossy black-framed lightbox body
  const lbHousing = new THREE.Mesh(
    createRoundedBoxGeometry(1.34, 0.225, 0.145, 0.026, 0.012, 2),
    mats.darkPlastic
  );
  roofSignGroup.add(lbHousing);

  // Chrome surround trim ring hugging the front face of the lightbox
  const lbChromeFrame = new THREE.Mesh(
    createRoundedBoxGeometry(1.31, 0.198, 0.026, 0.02, 0.008, 2),
    mats.chrome
  );
  lbChromeFrame.position.z = 0.068;
  roofSignGroup.add(lbChromeFrame);

  // Illuminated backlit "F ÇAKIR" acrylic panel facing forward (+Z)
  const roofSignMat = new THREE.MeshStandardMaterial({
    map: textures.roofLightboxMap,
    emissive: 0xffffff,
    emissiveMap: textures.roofLightboxMap,
    emissiveIntensity: 1.05,
    roughness: 0.16,
    metalness: 0.06,
  });
  const lbFrontFace = new THREE.Mesh(new THREE.PlaneGeometry(1.24, 0.172), roofSignMat);
  lbFrontFace.position.z = 0.083;
  roofSignGroup.add(lbFrontFace);

  // Solid side mounting brackets bolted deep into the roof cap shell (zero gap!)
  [-0.58, 0.58].forEach((bx) => {
    const bracket = new THREE.Mesh(
      createRoundedBoxGeometry(0.052, 0.09, 0.24, 0.01, 0.004, 1),
      mats.darkPlastic
    );
    bracket.position.set(bx, -0.07, -0.11);
    roofSignGroup.add(bracket);
    const boltHead = new THREE.Mesh(
      new THREE.CylinderGeometry(0.01, 0.01, 0.016, 6),
      mats.chrome
    );
    boltHead.rotation.x = Math.PI / 2;
    boltHead.position.set(bx, -0.07, -0.02);
    roofSignGroup.add(boltHead);
  });

  // === TWO 3D MICHELIN MAN ("BİBENDUM") MASCOTS FLANKING THE ROOF SIGN ===
  const michelinWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    emissive: 0x262a33,
    emissiveIntensity: 0.35,
    roughness: 0.24,
    metalness: 0.06,
  });
  const michelinBlueMat = new THREE.MeshStandardMaterial({
    color: 0x0b4da2,
    roughness: 0.38,
    metalness: 0.08,
  });
  const michelinYellowMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    roughness: 0.35,
    metalness: 0.08,
  });

  const buildMichelinMan = (side: 1 | -1): THREE.Group => {
    const m = new THREE.Group();

    // Chrome circular roof mounting base plate
    const basePlate = new THREE.Mesh(
      new THREE.CylinderGeometry(0.082, 0.095, 0.024, 20),
      mats.chrome
    );
    basePlate.position.y = 0.012;
    m.add(basePlate);

    // Chubby white stacked-ring legs
    [-0.036, 0.036].forEach((lx) => {
      [0.042, 0.08, 0.118].forEach((ly, i) => {
        const ring = new THREE.Mesh(
          new THREE.SphereGeometry(0.036 - i * 0.002, 12, 10),
          michelinWhiteMat
        );
        ring.scale.set(1.05, 0.68, 1.15);
        ring.position.set(lx, ly, 0.006);
        m.add(ring);
      });
    });

    // Iconic stacked plump belly & chest rings!
    [
      { y: 0.155, r: 0.072, sx: 1.1, sy: 0.56, sz: 0.92 },
      { y: 0.198, r: 0.082, sx: 1.14, sy: 0.54, sz: 0.96 },
      { y: 0.242, r: 0.078, sx: 1.12, sy: 0.54, sz: 0.92 },
      { y: 0.282, r: 0.068, sx: 1.08, sy: 0.52, sz: 0.88 },
    ].forEach((cfg) => {
      const tire = new THREE.Mesh(new THREE.SphereGeometry(cfg.r, 16, 12), michelinWhiteMat);
      tire.scale.set(cfg.sx, cfg.sy, cfg.sz);
      tire.position.y = cfg.y;
      m.add(tire);
    });

    // Signature blue & yellow Michelin sash diagonally across chest!
    const sashBlue = new THREE.Mesh(
      new THREE.TorusGeometry(0.081, 0.013, 8, 22),
      michelinBlueMat
    );
    sashBlue.position.set(0, 0.228, 0.005);
    sashBlue.rotation.order = 'YXZ';
    sashBlue.rotation.y = Math.PI / 2;
    sashBlue.rotation.x = side > 0 ? 0.55 : -0.55;
    m.add(sashBlue);

    const sashGold = new THREE.Mesh(
      new THREE.BoxGeometry(0.036, 0.018, 0.012),
      michelinYellowMat
    );
    sashGold.position.set(0, 0.228, 0.086);
    m.add(sashGold);

    // Chubby arms (outer arm cheerfully waving UP!)
    const buildArm = (armSide: 1 | -1, waving: boolean) => {
      const armPivot = new THREE.Group();
      armPivot.position.set(armSide * 0.082, 0.268, 0.0);
      armPivot.rotation.z = waving ? armSide * 0.95 : armSide * -0.45;
      armPivot.rotation.x = waving ? -0.25 : -0.18;
      [0.025, 0.062, 0.098].forEach((ay, i) => {
        const seg = new THREE.Mesh(
          new THREE.SphereGeometry(0.031 - i * 0.002, 12, 10),
          michelinWhiteMat
        );
        seg.scale.set(0.85, 0.72, 0.85);
        seg.position.y = ay;
        armPivot.add(seg);
      });
      const fist = new THREE.Mesh(new THREE.SphereGeometry(0.028, 12, 10), michelinWhiteMat);
      fist.position.y = 0.132;
      armPivot.add(fist);
      m.add(armPivot);
    };
    buildArm(side, true);
    buildArm(side === 1 ? -1 : 1, false);

    // Cute round smiling Bibendum head
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.056, 16, 14), michelinWhiteMat);
    head.scale.set(1.06, 0.98, 0.96);
    head.position.set(0, 0.345, 0.005);
    m.add(head);

    // Classic dark smiling eyes & cheeky grin
    [-0.02, 0.02].forEach((ex) => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.008, 8, 8), mats.seamDark);
      eye.position.set(ex, 0.354, 0.056);
      m.add(eye);
    });
    const smile = new THREE.Mesh(
      new THREE.TorusGeometry(0.019, 0.0038, 6, 14, Math.PI),
      mats.seamDark
    );
    smile.rotation.z = Math.PI;
    smile.position.set(0, 0.336, 0.055);
    m.add(smile);

    // Slight proud forward tilt & inward angle
    m.rotation.y = side * -0.18;
    m.rotation.x = 0.22; // compensate roofSignGroup -0.22 slope so mascots stand upright!
    return m;
  };

  const michelinL = buildMichelinMan(1);
  michelinL.position.set(0.84, -0.12, -0.045);
  const michelinR = buildMichelinMan(-1);
  michelinR.position.set(-0.84, -0.12, -0.045);
  roofSignGroup.add(michelinL, michelinR);

  // Contoured matte-black mounting pedestals anchoring both Michelin mascots solidly into roofCap
  [-0.84, 0.84].forEach((mx) => {
    const pedArm = new THREE.Mesh(
      createRoundedBoxGeometry(0.11, 0.036, 0.22, 0.012, 0.005, 1),
      mats.darkPlastic
    );
    pedArm.position.set(mx, -0.125, -0.11);
    pedArm.rotation.x = 0.2;
    const pedGusset = new THREE.Mesh(
      createRoundedBoxGeometry(0.07, 0.08, 0.14, 0.01, 0.004, 1),
      mats.chassisBlack
    );
    pedGusset.position.set(mx, -0.16, -0.15);
    pedGusset.rotation.x = 0.2;
    roofSignGroup.add(pedArm, pedGusset);
  });

  // Upper corner amber clearance marker lights
  [-0.94, 0.94].forEach((mx) => {
    const mz = frontCurveZ(mx, 2.42, 1.175, 0.09);
    const housing = new THREE.Mesh(
      createRoundedBoxGeometry(0.11, 0.044, 0.06, 0.012, 0.006, 2),
      mats.darkPlastic
    );
    housing.position.set(mx, 3.55, mz);
    const lens = new THREE.Mesh(
      new THREE.BoxGeometry(0.088, 0.028, 0.024),
      mats.markerAmber
    );
    lens.position.set(mx, 3.55, mz + 0.024);
    cabGroup.add(housing, lens);
  });

  // Side cab amber roof marker lamps
  [-1, 1].forEach((side) => {
    const sideLamp = new THREE.Mesh(
      createRoundedBoxGeometry(0.036, 0.044, 0.082, 0.015, 0.006, 2),
      mats.markerAmber
    );
    sideLamp.position.set(side * 1.2, 3.42, 1.98);
    cabGroup.add(sideLamp);
  });

  // === COMPOUND-CURVED DARK SMOKED ACRYLIC EXTERNAL SUN VISOR (pivoted cleanly at cab brow!) ===
  const visorGroup = new THREE.Group();
  visorGroup.position.set(0, 3.07, 2.52);
  visorGroup.rotation.x = -0.32;
  cabGroup.add(visorGroup);

  const visorMesh = new THREE.Mesh(
    createCurvedFrontPlane(2.38, 0.24, 0, 0.11, 1.22, 28, 3),
    mats.sunVisorAcrylic
  );
  visorMesh.castShadow = true;
  visorGroup.add(visorMesh);

  // Thick visor top mounting lip sealing flush to roof cap brow
  const visorTopLip = new THREE.Mesh(
    createCurvedFrontBar(2.36, 0.045, 0.08, 2.48, 0.105, 1.22),
    mats.darkPlastic
  );
  visorTopLip.position.y = 3.16;
  cabGroup.add(visorTopLip);

  [-0.78, -0.26, 0.26, 0.78].forEach((vx) => {
    const stud = new THREE.Mesh(
      new THREE.CylinderGeometry(0.014, 0.014, 0.02, 12),
      mats.chrome
    );
    stud.rotation.x = Math.PI / 2;
    stud.position.set(vx, 0.02, frontCurveZ(vx, 0.012, 1.22, 0.11));
    visorGroup.add(stud);
  });

  // Molded matte-black side end-caps wrapping smoked acrylic visor cleanly back into roofCap brow
  [-1, 1].forEach((side) => {
    const endCapShape = new THREE.Shape();
    endCapShape.moveTo(0, -0.118);
    endCapShape.lineTo(0.24, -0.105);
    endCapShape.quadraticCurveTo(0.26, 0.0, 0.23, 0.118);
    endCapShape.lineTo(0, 0.122);
    endCapShape.closePath();
    const endCapGeo = new THREE.ExtrudeGeometry(endCapShape, {
      depth: 0.032,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.006,
      bevelSegments: 2,
      curveSegments: 10,
    });
    endCapGeo.rotateY(Math.PI / 2);
    const endCap = new THREE.Mesh(endCapGeo, mats.darkPlastic);
    endCap.position.set(side > 0 ? 1.176 : -1.208, 0, 0.015);
    visorGroup.add(endCap);
  });

  // === PASSENGER RAMP MIRROR (properly proportioned & aligned over front bumper corner!) ===
  const rampArm = new THREE.Mesh(
    new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(-1.14, 3.04, 2.48),
        new THREE.Vector3(-1.02, 3.06, 2.78),
        new THREE.Vector3(-0.88, 2.94, 2.82),
      ]),
      12,
      0.014,
      8,
      false
    ),
    mats.darkPlastic
  );
  const rampGroup = new THREE.Group();
  rampGroup.position.set(-0.86, 2.91, 2.82);
  rampGroup.rotation.order = 'YXZ';
  rampGroup.rotation.y = 0.24;
  rampGroup.rotation.x = 0.56;
  const rampShell = new THREE.Mesh(
    createRoundedBoxGeometry(0.255, 0.16, 0.072, 0.034, 0.018, 3),
    mats.darkPlastic
  );
  rampGroup.add(rampShell);
  const rampBezel = new THREE.Mesh(
    new THREE.PlaneGeometry(0.222, 0.128),
    mats.seamDark
  );
  rampBezel.position.set(0, 0, -0.0375);
  rampBezel.rotation.y = Math.PI;
  rampGroup.add(rampBezel);
  const rampGlass = createExteriorMirrorSurface(0.206, 0.114, mats);
  rampGlass.position.set(0, 0, -0.0425);
  rampGlass.rotation.y = Math.PI;
  rampGroup.add(rampGlass);
  cabGroup.add(rampArm, rampGroup);

  // Door-mounted curb mirror & main side mirrors are attached directly to doorLeftPivot/doorRightPivot below
  // so they swing outward cleanly together with each door!

  const doorCardPanels: THREE.Mesh[] = [];
  const doorCardInserts: THREE.Mesh[] = [];
  const doorArmrests: THREE.Mesh[] = [];
  const doorSpeakerCones: THREE.Group[] = [];
  const doorSpeakerSpinners: THREE.Group[] = [];
  const doorSpeakerHaloMats: THREE.MeshBasicMaterial[] = [];

  const doorSpkCabinetMat = new THREE.MeshStandardMaterial({
    color: 0x101318,
    roughness: 0.72,
    metalness: 0.25,
  });
  const doorSpkConeMat = new THREE.MeshStandardMaterial({
    color: 0x202530,
    roughness: 0.36,
    metalness: 0.56,
  });
  const doorSpkSurroundMat = new THREE.MeshStandardMaterial({
    color: 0x090b0f,
    roughness: 0.6,
    metalness: 0.14,
  });
  const doorRgbLedStripMat = new THREE.MeshBasicMaterial({
    map: textures.rgbChaseTexture,
    color: 0xffffff,
    toneMapped: false,
  });

  // High-contrast circular "PİONNER" center hub cap texture (upright inside spinning chrome fins)
  const doorCapCanvas = document.createElement('canvas');
  doorCapCanvas.width = 256;
  doorCapCanvas.height = 256;
  const dcCtx = doorCapCanvas.getContext('2d');
  if (dcCtx) {
    const grad = dcCtx.createRadialGradient(128, 120, 12, 128, 128, 124);
    grad.addColorStop(0, '#1f2430');
    grad.addColorStop(0.7, '#0d1016');
    grad.addColorStop(1, '#06080c');
    dcCtx.fillStyle = grad;
    dcCtx.beginPath();
    dcCtx.arc(128, 128, 126, 0, Math.PI * 2);
    dcCtx.fill();
    dcCtx.strokeStyle = '#ff1838';
    dcCtx.lineWidth = 7;
    dcCtx.beginPath();
    dcCtx.arc(128, 128, 108, 0, Math.PI * 2);
    dcCtx.stroke();
    dcCtx.fillStyle = '#f8fafc';
    dcCtx.font = 'bold 46px "Barlow Condensed", "Plus Jakarta Sans", system-ui, sans-serif';
    dcCtx.textAlign = 'center';
    dcCtx.textBaseline = 'middle';
    dcCtx.fillText('PİONNER', 128, 128);
    dcCtx.fillStyle = '#ff1838';
    dcCtx.fillRect(62, 158, 132, 6);
  }
  const doorPionnerCapTex = new THREE.CanvasTexture(doorCapCanvas);
  doorPionnerCapTex.colorSpace = THREE.SRGBColorSpace;
  const doorPionnerCapMat = new THREE.MeshBasicMaterial({
    map: doorPionnerCapTex,
    toneMapped: false,
    side: THREE.DoubleSide,
  });

  // Crisp rectangular "PİONNER" top bezel badge texture
  const doorBadgeCanvas = document.createElement('canvas');
  doorBadgeCanvas.width = 256;
  doorBadgeCanvas.height = 64;
  const dbCtx = doorBadgeCanvas.getContext('2d');
  if (dbCtx) {
    dbCtx.fillStyle = '#090b10';
    dbCtx.fillRect(0, 0, 256, 64);
    dbCtx.strokeStyle = 'rgba(255,255,255,0.48)';
    dbCtx.lineWidth = 3;
    dbCtx.strokeRect(2, 2, 252, 60);
    dbCtx.fillStyle = '#ff1838';
    dbCtx.fillRect(18, 50, 220, 5);
    dbCtx.fillStyle = '#ffffff';
    dbCtx.font = 'bold 42px "Barlow Condensed", "Plus Jakarta Sans", system-ui, sans-serif';
    dbCtx.textAlign = 'center';
    dbCtx.textBaseline = 'middle';
    dbCtx.fillText('PİONNER', 128, 28);
  }
  const doorPionnerBadgeTex = new THREE.CanvasTexture(doorBadgeCanvas);
  doorPionnerBadgeTex.colorSpace = THREE.SRGBColorSpace;
  const doorPionnerBadgeMat = new THREE.MeshBasicMaterial({
    map: doorPionnerBadgeTex,
    toneMapped: false,
    side: THREE.DoubleSide,
  });

  // === 6. REAL AXOR DOORS (STOP AT FIRST LOWER LINE y=0.88 SO LOWER STEPS STAY PERMANENTLY VISIBLE!) ===
  const buildDoor = (side: 1 | -1): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 1.185, 1.38, 2.42);

    // Lower door shell terminates cleanly at world y=0.88 (local v=-0.50), revealing permanent steps 1 & 2 below
    // and curving concentrically around the entire front wheel arch (u = -z_local, v = y_local)
    const archCenterU = 2.42 - 1.45; // 0.97
    const archCenterV = 0.52 - 1.38; // -0.86
    const archCutR = 0.742;
    const doorBottomV = -0.5; // world y = 0.88
    const dyStart = doorBottomV - archCenterV; // 0.36
    const frontArchMeetU = archCenterU - Math.sqrt(archCutR * archCutR - dyStart * dyStart); // 0.321

    const lowerDoorShape = new THREE.Shape();
    lowerDoorShape.moveTo(-0.02, doorBottomV + 0.04);
    lowerDoorShape.quadraticCurveTo(-0.02, doorBottomV, 0.03, doorBottomV);
    lowerDoorShape.lineTo(frontArchMeetU, doorBottomV);
    // Sweep concentrically clockwise over the top of the front wheel arch to rear edge (u = 1.2)
    const arcStart = Math.atan2(dyStart, frontArchMeetU - archCenterU);
    const rearDx = 1.2 - archCenterU; // 0.23
    const arcEnd = Math.atan2(Math.sqrt(archCutR * archCutR - rearDx * rearDx), rearDx);
    const arcSteps = 24;
    for (let i = 1; i <= arcSteps; i++) {
      const a = arcStart + ((arcEnd - arcStart) * i) / arcSteps;
      lowerDoorShape.lineTo(
        archCenterU + Math.cos(a) * archCutR,
        archCenterV + Math.sin(a) * archCutR
      );
    }
    lowerDoorShape.lineTo(1.2, 0.81);
    lowerDoorShape.lineTo(-0.02, 0.81);
    lowerDoorShape.closePath();

    const lowerDoorGeo = new THREE.ExtrudeGeometry(lowerDoorShape, {
      depth: 0.103,
      bevelEnabled: true,
      bevelThickness: 0.016,
      bevelSize: 0.008,
      bevelSegments: 3,
      curveSegments: 16,
    });
    lowerDoorGeo.rotateY(Math.PI / 2);
    lowerDoorGeo.translate(-0.0515, 0, 0);
    const lowerDoor = new THREE.Mesh(lowerDoorGeo, mats.cabWhite);
    lowerDoor.castShadow = true;
    lowerDoor.receiveShadow = true;
    pivot.add(lowerDoor);

    // Dark matte plastic interior backing panel proudly seated inside lower door shell
    const skirtLiner = new THREE.Mesh(
      new THREE.BoxGeometry(0.014, 0.44, 0.32),
      mats.darkPlastic
    );
    skirtLiner.position.set(-side * 0.075, -0.25, -0.155);
    pivot.add(skirtLiner);

    // Crisp lower rubber edge trim along shortened door bottom lip (world y = 0.88)
    const skirtEdgeTrim = new THREE.Mesh(
      createRoundedBoxGeometry(0.118, 0.026, 0.335, 0.008, 0.004, 1),
      mats.darkPlastic
    );
    skirtEdgeTrim.position.set(0, doorBottomV, -0.152);
    pivot.add(skirtEdgeTrim);

    // Stamped horizontal body crease lines seated cleanly proud of outer door face (0.0675)
    const crease = new THREE.Mesh(
      new THREE.BoxGeometry(0.009, 0.014, 1.16),
      mats.seamDark
    );
    crease.position.set(side * 0.072, 0.14, -0.59);
    pivot.add(crease);

    // Horizontal seam aligned precisely with the front bumper upper seam line (world y = 1.245)
    const skirtSeam = new THREE.Mesh(
      new THREE.BoxGeometry(0.009, 0.012, 0.42),
      mats.seamDark
    );
    skirtSeam.position.set(side * 0.072, -0.135, -0.21);
    pivot.add(skirtSeam);

    // Slim dark recessed door perimeter seam line along rear latch edge
    const rearSeam = new THREE.Mesh(
      new THREE.BoxGeometry(0.009, 1.69, 0.01),
      mats.seamDark
    );
    rearSeam.position.set(side * 0.072, 0.785, -1.2);
    pivot.add(rearSeam);

    // Single-piece stamped steel upper door window frame sealed flush into A-pillar & roof drip rail
    const doorFrameShape = new THREE.Shape();
    doorFrameShape.moveTo(-0.02, 0.8);
    doorFrameShape.lineTo(1.2, 0.8);
    doorFrameShape.lineTo(1.2, 1.645);
    doorFrameShape.lineTo(0.19, 1.645);
    doorFrameShape.lineTo(-0.02, 0.8);

    const winHole = new THREE.Path();
    winHole.moveTo(0.069, 0.855);
    winHole.lineTo(1.12, 0.855);
    winHole.lineTo(1.12, 1.545);
    winHole.quadraticCurveTo(1.12, 1.58, 1.078, 1.58);
    winHole.lineTo(0.285, 1.58);
    winHole.quadraticCurveTo(0.245, 1.58, 0.236, 1.535);
    winHole.lineTo(0.069, 0.855);
    doorFrameShape.holes.push(winHole);

    const frameGeo = new THREE.ExtrudeGeometry(doorFrameShape, {
      depth: 0.095,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.006,
      bevelSegments: 2,
      curveSegments: 12,
    });
    frameGeo.rotateY(Math.PI / 2);
    frameGeo.translate(-0.0475, 0, 0);
    const upperDoorShell = new THREE.Mesh(frameGeo, mats.cabWhite);
    upperDoorShell.castShadow = true;
    upperDoorShell.receiveShadow = true;
    pivot.add(upperDoorShell);

    // Matching dark rubber inner window channel pushed 6.5mm proud of door shell (ZERO Z-fighting flicker!)
    const gasketShape = new THREE.Shape();
    gasketShape.moveTo(0.058, 0.842);
    gasketShape.lineTo(1.132, 0.842);
    gasketShape.lineTo(1.132, 1.55);
    gasketShape.quadraticCurveTo(1.132, 1.59, 1.084, 1.59);
    gasketShape.lineTo(0.278, 1.59);
    gasketShape.quadraticCurveTo(0.235, 1.59, 0.226, 1.542);
    gasketShape.lineTo(0.058, 0.842);
    const gasketHole = new THREE.Path();
    gasketHole.moveTo(0.082, 0.866);
    gasketHole.lineTo(1.106, 0.866);
    gasketHole.lineTo(1.106, 1.536);
    gasketHole.quadraticCurveTo(1.106, 1.566, 1.07, 1.566);
    gasketHole.lineTo(0.292, 1.566);
    gasketHole.quadraticCurveTo(0.256, 1.566, 0.248, 1.528);
    gasketHole.lineTo(0.082, 0.866);
    gasketShape.holes.push(gasketHole);
    const gasketGeo = new THREE.ExtrudeGeometry(gasketShape, {
      depth: 0.13,
      bevelEnabled: false,
      curveSegments: 10,
    });
    gasketGeo.rotateY(Math.PI / 2);
    gasketGeo.translate(-0.065, 0, 0);
    const doorGasket = new THREE.Mesh(gasketGeo, mats.rubberBoot);
    pivot.add(doorGasket);

    const sealBottom = new THREE.Mesh(
      createRoundedBoxGeometry(0.132, 0.028, 1.12, 0.01, 0.005, 1),
      mats.rubberBoot
    );
    sealBottom.position.set(0, 0.828, -0.6);
    pivot.add(sealBottom);

    // Flush trapezoid tinted door glass fitted precisely inside the rubber channel
    const glassShape = new THREE.Shape();
    glassShape.moveTo(0.08, 0.864);
    glassShape.lineTo(1.108, 0.864);
    glassShape.lineTo(1.108, 1.54);
    glassShape.quadraticCurveTo(1.108, 1.568, 1.07, 1.568);
    glassShape.lineTo(0.29, 1.568);
    glassShape.quadraticCurveTo(0.254, 1.568, 0.246, 1.53);
    glassShape.lineTo(0.08, 0.864);
    const glassGeo = new THREE.ShapeGeometry(glassShape, 10);
    glassGeo.rotateY(Math.PI / 2);
    const dGlass = new THREE.Mesh(glassGeo, mats.windowGlass);
    dGlass.renderOrder = 10;
    pivot.add(dGlass);

    // Recessed matte black door handle & "1840" badge
    const handle = new THREE.Mesh(
      createRoundedBoxGeometry(0.038, 0.105, 0.165, 0.02, 0.008, 2),
      mats.darkPlastic
    );
    handle.position.set(side * 0.072, 0.44, -1.04);
    pivot.add(handle);

    const badge = new THREE.Mesh(
      new THREE.PlaneGeometry(0.24, 0.074),
      new THREE.MeshStandardMaterial({
        map: textures.badge1840,
        transparent: true,
        depthWrite: false,
        roughness: 0.2,
        metalness: 0.84,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      })
    );
    badge.position.set(side * 0.074, 0.62, -0.78);
    badge.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
    pivot.add(badge);

    // === REALISTIC PROPORTIONED MERCEDES-BENZ AXOR INNER DOOR CARD ===
    // Flush contoured main door panel
    const innerPanel = new THREE.Mesh(
      createRoundedBoxGeometry(0.044, 0.78, 1.12, 0.018, 0.01, 2),
      mats.tabaDark
    );
    innerPanel.position.set(-side * 0.072, 0.41, -0.6);
    doorCardPanels.push(innerPanel);
    pivot.add(innerPanel);

    // Crisp dark rubber inner window weatherstrip gasket cleanly clear of outer sealBottom
    const windowSeal = new THREE.Mesh(
      new THREE.BoxGeometry(0.026, 0.024, 1.12),
      mats.rubberBoot
    );
    windowSeal.position.set(-side * 0.072, 0.808, -0.6);
    pivot.add(windowSeal);

    // Subtle satin upper shoulder trim strip framing the top of the quilted insert
    const doorTrimStrip = new THREE.Mesh(
      new THREE.BoxGeometry(0.012, 0.014, 1.02),
      mats.tabaAccentTrim
    );
    doorTrimStrip.position.set(-side * 0.102, 0.745, -0.6);
    pivot.add(doorTrimStrip);

    // Dark recessed surround bezel behind upper padded insert (no negative polygonOffset bleed)
    const insertFrame = new THREE.Mesh(
      createRoundedBoxGeometry(0.01, 0.24, 0.98, 0.016, 0.006, 2),
      mats.darkPlastic
    );
    insertFrame.position.set(-side * 0.092, 0.615, -0.6);
    pivot.add(insertFrame);

    // Cleanly recessed upper padded leather/velvet insert (zero overlap with armrest!)
    const innerInsert = new THREE.Mesh(
      createRoundedBoxGeometry(0.016, 0.21, 0.94, 0.014, 0.007, 2),
      mats.tabaCognac
    );
    innerInsert.position.set(-side * 0.096, 0.615, -0.6);
    doorCardInserts.push(innerInsert);
    pivot.add(innerInsert);

    // Realistic recessed door opener bowl + satin chrome latch lever
    const handleBowl = new THREE.Mesh(
      createRoundedBoxGeometry(0.018, 0.072, 0.145, 0.014, 0.005, 2),
      mats.interiorBezelDark
    );
    handleBowl.position.set(-side * 0.102, 0.63, -0.88);
    pivot.add(handleBowl);

    const innerHandle = new THREE.Mesh(
      createRoundedBoxGeometry(0.014, 0.028, 0.095, 0.008, 0.004, 1),
      mats.chrome
    );
    innerHandle.position.set(-side * 0.109, 0.63, -0.88);
    pivot.add(innerHandle);

    // Sculpted low-profile ergonomic armrest sitting cleanly BELOW the insert & clear of dash when closed
    const armrest = new THREE.Mesh(
      createRoundedBoxGeometry(0.07, 0.068, 0.66, 0.024, 0.012, 3),
      mats.tabaCognac
    );
    armrest.position.set(-side * 0.118, 0.445, -0.68);
    doorArmrests.push(armrest);
    pivot.add(armrest);

    // Forward sloped armrest pull-grab bridge well behind dash/vents (world z ≤ 2.13)
    const armrestBridge = new THREE.Mesh(
      createRoundedBoxGeometry(0.068, 0.064, 0.12, 0.02, 0.01, 2),
      mats.darkPlastic
    );
    armrestBridge.position.set(-side * 0.116, 0.445, -0.35);
    armrestBridge.rotation.x = 0.22;
    pivot.add(armrestBridge);

    // Underside dark padded grab recess shadow slot beneath armrest
    const grabRecess = new THREE.Mesh(
      createRoundedBoxGeometry(0.044, 0.024, 0.22, 0.008, 0.004, 1),
      mats.interiorBezelDark
    );
    grabRecess.position.set(-side * 0.104, 0.402, -0.58);
    pivot.add(grabRecess);

    // Flush integrated power window & mirror-adjust switch bezel seated directly on top of armrest deck
    const switchPod = new THREE.Mesh(
      createRoundedBoxGeometry(0.044, 0.016, 0.135, 0.006, 0.003, 1),
      mats.interiorBezelDark
    );
    switchPod.position.set(-side * 0.122, 0.481, -0.42);
    pivot.add(switchPod);

    const winSwitchGlow = new THREE.MeshBasicMaterial({
      color: 0xffb347,
      toneMapped: false,
    });
    const switchZPositions = side > 0 ? [-0.405, -0.445] : [-0.425];
    switchZPositions.forEach((sz) => {
      const btn = new THREE.Mesh(
        createRoundedBoxGeometry(0.024, 0.012, 0.024, 0.004, 0.002, 1),
        mats.darkPlastic
      );
      btn.position.set(-side * 0.122, 0.491, sz);
      const glow = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.0035, 0.005), winSwitchGlow);
      glow.position.set(-side * 0.122, 0.498, sz);
      pivot.add(btn, glow);
    });
    if (side > 0) {
      const mirrorKnob = new THREE.Mesh(
        new THREE.CylinderGeometry(0.009, 0.011, 0.018, 12),
        mats.satinMetal
      );
      mirrorKnob.position.set(-side * 0.122, 0.493, -0.368);
      pivot.add(mirrorKnob);
    }

    // Enlarged bold 3D "PİONNER" door woofer speaker (with RGB halo, spinning chrome fins & upright logo cap!)
    const spkGroup = new THREE.Group();
    spkGroup.position.set(-side * 0.108, 0.215, -0.27);
    spkGroup.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
    pivot.add(spkGroup);

    const spkOuterR = 0.155;
    const spkPodBody = new THREE.Mesh(
      new THREE.CylinderGeometry(spkOuterR * 1.03, spkOuterR * 1.08, 0.044, 36),
      doorSpkCabinetMat
    );
    spkPodBody.rotation.x = Math.PI / 2;
    spkPodBody.position.z = -0.012;
    spkGroup.add(spkPodBody);

    const spkRing = new THREE.Mesh(
      new THREE.TorusGeometry(spkOuterR, 0.013, 12, 38),
      mats.chrome
    );
    spkRing.position.z = 0.01;
    spkGroup.add(spkRing);

    const spkBack = new THREE.Mesh(
      new THREE.CircleGeometry(spkOuterR * 0.96, 32),
      doorSpkCabinetMat
    );
    spkBack.position.z = -0.008;
    spkGroup.add(spkBack);

    // Smooth flowing chasing RGB LED ring ("kayar RGB LED") circling the door speaker mouth
    const spkRgbChaseRing = new THREE.Mesh(
      new THREE.TorusGeometry(spkOuterR * 0.915, 0.0075, 10, 36),
      doorRgbLedStripMat
    );
    spkRgbChaseRing.position.z = 0.015;
    spkGroup.add(spkRgbChaseRing);

    // Vivid un-tonemapped RGB speaker halo ring inside door bezel
    const doorHaloMat = new THREE.MeshBasicMaterial({
      color: 0x0026ff,
      toneMapped: false,
    });
    doorSpeakerHaloMats.push(doorHaloMat);
    const spkHalo = new THREE.Mesh(
      new THREE.TorusGeometry(spkOuterR * 0.85, 0.0085, 10, 34),
      doorHaloMat
    );
    spkHalo.position.z = 0.016;
    spkGroup.add(spkHalo);

    const spkSurround = new THREE.Mesh(
      new THREE.TorusGeometry(spkOuterR * 0.72, 0.016, 12, 32),
      doorSpkSurroundMat
    );
    spkSurround.position.z = 0.012;
    spkGroup.add(spkSurround);

    const coneGroup = new THREE.Group();
    coneGroup.position.z = 0.006;
    coneGroup.userData.baseZ = 0.006;
    coneGroup.userData.phase = side > 0 ? 0.2 : 0.7;

    const spkCone = new THREE.Mesh(
      new THREE.CylinderGeometry(spkOuterR * 0.69, spkOuterR * 0.28, 0.036, 30),
      doorSpkConeMat
    );
    spkCone.rotation.x = Math.PI / 2;
    spkCone.position.z = -0.008;
    coneGroup.add(spkCone);

    const spinnerGroup = new THREE.Group();
    spinnerGroup.userData.spinDir = side > 0 ? 1 : -1;
    for (let b = 0; b < 3; b++) {
      const fin = new THREE.Mesh(
        new THREE.BoxGeometry(spkOuterR * 0.56, spkOuterR * 0.075, 0.006),
        mats.chrome
      );
      const ang = (b * Math.PI * 2) / 3;
      fin.rotation.z = ang;
      fin.position.set(
        Math.cos(ang) * spkOuterR * 0.22,
        Math.sin(ang) * spkOuterR * 0.22,
        0.011
      );
      spinnerGroup.add(fin);
    }
    coneGroup.add(spinnerGroup);

    // Stationary upright "PİONNER" center dust cap dome (always readable while fins spin!)
    const capRim = new THREE.Mesh(
      new THREE.CylinderGeometry(spkOuterR * 0.3, spkOuterR * 0.31, 0.012, 28),
      mats.chrome
    );
    capRim.rotation.x = Math.PI / 2;
    capRim.position.z = 0.012;
    coneGroup.add(capRim);

    const logoCap = new THREE.Mesh(
      new THREE.CircleGeometry(spkOuterR * 0.285, 28),
      doorPionnerCapMat
    );
    logoCap.position.z = 0.021;
    coneGroup.add(logoCap);

    spkGroup.add(coneGroup);

    // Solid backed crisp "PİONNER" metallic badge mounted neatly at top rim of the door speaker bezel
    const topBadgeBack = new THREE.Mesh(
      createRoundedBoxGeometry(0.122, 0.035, 0.014, 0.005, 0.002, 1),
      mats.darkPlastic
    );
    topBadgeBack.position.set(0, spkOuterR + 0.016, 0.014);
    spkGroup.add(topBadgeBack);

    const topBadge = new THREE.Mesh(
      new THREE.PlaneGeometry(0.115, 0.029),
      doorPionnerBadgeMat
    );
    topBadge.position.set(0, spkOuterR + 0.016, 0.022);
    spkGroup.add(topBadge);

    doorSpeakerCones.push(coneGroup);
    doorSpeakerSpinners.push(spinnerGroup);

    // Slim sculpted lower map & bottle storage pocket shifted rearward clear of enlarged speaker
    const pocket = new THREE.Mesh(
      createRoundedBoxGeometry(0.048, 0.145, 0.48, 0.018, 0.008, 2),
      mats.darkPlastic
    );
    pocket.position.set(-side * 0.1, 0.185, -0.78);
    pivot.add(pocket);

    const pocketRim = new THREE.Mesh(
      new THREE.BoxGeometry(0.012, 0.012, 0.44),
      mats.satinMetal
    );
    pocketRim.position.set(-side * 0.122, 0.258, -0.78);
    pivot.add(pocketRim);

    const doorReflector = new THREE.Mesh(
      new THREE.BoxGeometry(0.008, 0.032, 0.095),
      mats.redButton
    );
    doorReflector.position.set(-side * 0.098, 0.16, -1.12);
    pivot.add(doorReflector);

    if (side > 0) {
      const decal = new THREE.Mesh(
        new THREE.PlaneGeometry(0.085, 0.22),
        new THREE.MeshStandardMaterial({ map: textures.doorDecalSticker, roughness: 0.45 })
      );
      decal.position.set(-side * 0.068, 0.62, -1.14);
      decal.rotation.y = Math.PI;
      pivot.add(decal);
    }

    return pivot;
  };

  const doorLeftPivot = buildDoor(1);
  const doorRightPivot = buildDoor(-1);

  // Attach left & right main side mirrors directly onto door frames (door pivot at ±1.185, 1.38, 2.42)
  const mirrorL = buildSideMirror(mats, 1);
  mirrorL.position.set(0.044, 1.12, -0.2);
  doorLeftPivot.add(mirrorL);

  const mirrorR = buildSideMirror(mats, -1);
  mirrorR.position.set(-0.044, 1.12, -0.2);
  doorRightPivot.add(mirrorR);

  // Attach passenger side door-top curb mirror directly onto passenger door frame top rail
  const curbArm = new THREE.Mesh(
    new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.01, 1.56, -0.42),
        new THREE.Vector3(-0.24, 1.62, -0.42),
        new THREE.Vector3(-0.26, 1.52, -0.42),
      ]),
      10,
      0.013,
      8,
      false
    ),
    mats.darkPlastic
  );
  const curbGroup = new THREE.Group();
  curbGroup.position.set(-0.245, 1.5, -0.42);
  curbGroup.rotation.z = -0.18;
  curbGroup.rotation.x = 0.08;
  const curbShell = new THREE.Mesh(
    createRoundedBoxGeometry(0.19, 0.09, 0.25, 0.03, 0.015, 2),
    mats.darkPlastic
  );
  curbGroup.add(curbShell);
  const curbBezel = new THREE.Mesh(
    new THREE.PlaneGeometry(0.16, 0.218),
    mats.seamDark
  );
  curbBezel.rotation.x = Math.PI / 2;
  curbBezel.position.set(0, -0.0465, 0);
  curbGroup.add(curbBezel);
  const curbGlass = createExteriorMirrorSurface(0.146, 0.204, mats);
  curbGlass.rotation.x = Math.PI / 2;
  curbGlass.position.set(0, -0.0515, 0);
  curbGroup.add(curbGlass);
  doorRightPivot.add(curbArm, curbGroup);

  cabGroup.add(doorLeftPivot, doorRightPivot);

  return {
    root,
    chassisGroup,
    cabGroup,
    doorLeftPivot,
    doorRightPivot,
    doorCardPanels,
    doorCardInserts,
    doorArmrests,
    doorSpeakerCones,
    doorSpeakerSpinners,
    doorSpeakerHaloMats,
    doorRgbLedStripMat,
    sideSkirtsGroup,
    wheelFLPivot,
    wheelFRPivot,
    wheelFLSpin,
    wheelFRSpin,
    wheelRLSpin,
    wheelRRSpin,
    wiperLeftPivot,
    wiperRightPivot,
    headlightLeftSpot,
    headlightRightSpot,
    cabInteriorPointLight,
    roofSignMat,
    grilleStrobeRedDiodeMats,
    grilleStrobeRedPlateMats,
    grilleStrobeRedHaloMats,
    grilleStrobeBlueDiodeMats,
    grilleStrobeBluePlateMats,
    grilleStrobeBlueHaloMats,
    dispose: () => {
      roofSignMat.dispose();
      grilleStrobeRedDiodeMats.forEach((m) => m.dispose());
      grilleStrobeRedPlateMats.forEach((m) => m.dispose());
      grilleStrobeRedHaloMats.forEach((m) => m.dispose());
      grilleStrobeBlueDiodeMats.forEach((m) => m.dispose());
      grilleStrobeBluePlateMats.forEach((m) => m.dispose());
      grilleStrobeBlueHaloMats.forEach((m) => m.dispose());
      redLensGlassMat.dispose();
      blueLensGlassMat.dispose();
      strobeHaloTex.dispose();
      michelinWhiteMat.dispose();
      michelinBlueMat.dispose();
      michelinYellowMat.dispose();
      doorSpkCabinetMat.dispose();
      doorSpkConeMat.dispose();
      doorSpkSurroundMat.dispose();
      doorPionnerCapTex.dispose();
      doorPionnerCapMat.dispose();
      doorPionnerBadgeTex.dispose();
      doorPionnerBadgeMat.dispose();
      doorSpeakerHaloMats.forEach((m) => m.dispose());
      doorRgbLedStripMat.dispose();
      root.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          (obj as THREE.Mesh).geometry.dispose();
        }
      });
    },
  };
}
