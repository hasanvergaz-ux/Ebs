import * as THREE from 'three';
import { buildMercedesStar } from './buildAxorExterior';
import { createLoftedGeometry, createRoundedBoxGeometry } from './geometryUtils';
import type { TruckMaterials } from './materials';
import type { TextureBundle } from './textures';

/** Smoothstep helper */
function sstep(edge0: number, edge1: number, x: number): number {
  const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Refined classic Mercedes-Benz Axor dashboard top profile across cab width
 * x ∈ [-1.14 (passenger), +1.14 (driver)].
 * Spacious forward sightline with arched binnacle and proud raised center button brow.
 */
export function dashTopY(x: number): number {
  const base = 2.27;
  // Sleeker arched binnacle hood starting cleanly at x=0.32 so it never overhangs or blocks CarPlay view
  const binnacleBump = 0.064 * sstep(0.32, 0.44, x) * (1 - sstep(0.84, 1.0, x));
  // Gentle clean passenger deck slope (no awkward center crest hump!)
  const passSlope = -0.006 * sstep(-0.48, -0.98, x);
  return base + binnacleBump + passSlope;
}

/**
 * Authentic Mercedes-Benz Axor smooth wrap-around front lip Z position.
 * Cab faces +Z, driver sits at x = +0.58 looking +Z.
 * Smooth recessed flat bay behind CarPlay so zero dash/velvet pieces poke in front of the screen.
 */
export function dashFrontZ(x: number): number {
  // Base pushed slightly forward for spacious driver knee & footwell volume
  const base = 2.22;
  // Gentle driver cluster curve
  const clusterCurve = -0.042 * sstep(0.32, 0.46, x) * (1 - sstep(0.82, 1.0, x));
  // Clean moderate center console bank cleanly BEHIND the dual-screen CarPlay bezel
  const proudSwitchBank = -0.072 * sstep(-0.48, -0.18, x) * (1 - sstep(0.18, 0.4, x));
  // Slight left-corner wrap meeting the driver door panel seamlessly
  const farLeftWrap = -0.08 * sstep(0.88, 1.12, x);
  // Open airy passenger dash sweeping cleanly forward
  const passOpen = 0.04 * sstep(-0.48, -0.92, x);
  return base + clusterCurve + proudSwitchBank + farLeftWrap + passOpen;
}

/**
 * Builds the classic sculpted Mercedes-Benz Axor dashboard shell:
 * - Spacious lofted shell with smooth driver-curved button bank beneath CarPlay
 * - Contour-locked red velvet top cover (for Turkish Mod) / suede top (for Taba Deri)
 * - Continuous lower knee bolster skirt
 * - Brushed trim accent spear sweeping across passenger dash
 * - Clean uniform white braided piping along the exact bottom hem of the velvet carpet
 * - Neat straight hanging white tassel fringe across the level center/passenger section
 * - Iconic silver stadium bezel framing the VDO analog gauge cluster
 */
export function buildSculptedAxorDashboard(mats: TruckMaterials): {
  dashBody: THREE.Mesh;
  velvetTopOverlay: THREE.Mesh;
  cockpitSpearMesh: THREE.Mesh;
  kneeBolsterMesh: THREE.Mesh;
  whitePipingMesh: THREE.Mesh;
  tasselRibbon: THREE.Mesh;
  clusterSilverBezel: THREE.Mesh;
} {
  const numStations = 84;
  const xStart = 1.065;
  const xEnd = -1.065;

  const dashRings: THREE.Vector3[][] = [];
  const velvetTopRings: THREE.Vector3[][] = [];
  const kneeRings: THREE.Vector3[][] = [];
  const spearPts: THREE.Vector3[] = [];
  const pipePts: THREE.Vector3[] = [];
  const tasselPositions: number[] = [];
  const tasselUvs: number[] = [];
  const tasselIndices: number[] = [];

  for (let i = 0; i <= numStations; i++) {
    const t = i / numStations;
    const x = THREE.MathUtils.lerp(xStart, xEnd, t);
    const yTop = dashTopY(x);
    const zFront = dashFrontZ(x);
    // Extra vertical belly depth across the center button/HVAC console bank
    const inBank = sstep(-0.46, -0.18, x) * (1 - sstep(0.18, 0.38, x));
    const yBottom = 1.88 - 0.1 * inBank;
    const zBottom = zFront + (0.14 - 0.05 * inBank);
    const zCowl = 2.57;

    dashRings.push([
      new THREE.Vector3(x, yBottom, zBottom),
      new THREE.Vector3(x, yBottom + 0.09, zFront + 0.025),
      new THREE.Vector3(x, yTop - 0.14, zFront - 0.008),
      new THREE.Vector3(x, yTop - 0.045, zFront + 0.004),
      new THREE.Vector3(x, yTop, zFront + 0.068),
      new THREE.Vector3(x, yTop - 0.006, zFront + 0.25),
      new THREE.Vector3(x, yTop - 0.02, zCowl),
      new THREE.Vector3(x, yBottom + 0.04, zCowl),
      new THREE.Vector3(x, yBottom - 0.045, zCowl - 0.05),
      new THREE.Vector3(x, yBottom - 0.018, zBottom + 0.14),
    ]);

    // Contour-locked top upholstery pad cleanly tucked behind the CarPlay dual-screen bay
    const inCpBay = sstep(-0.1, -0.03, x) * (1 - sstep(0.28, 0.36, x));
    const lipY = yTop - 0.032;
    const lipZ = zFront - 0.009 + 0.045 * inCpBay;
    velvetTopRings.push([
      new THREE.Vector3(x, lipY, lipZ),
      new THREE.Vector3(x, yTop + 0.01 - 0.012 * inCpBay, zFront + 0.056 + 0.035 * inCpBay),
      new THREE.Vector3(x, yTop + 0.005, zFront + 0.24),
      new THREE.Vector3(x, yTop - 0.012, zCowl - 0.02),
      new THREE.Vector3(x, yTop - 0.026, zCowl - 0.02),
      new THREE.Vector3(x, lipY - 0.01, lipZ + 0.017),
    ]);

    // Lower knee bolster skirt connecting center bank smoothly under fascia
    const skirtBotY = yBottom - 0.08;
    kneeRings.push([
      new THREE.Vector3(x, yBottom + 0.03, zFront + 0.03),
      new THREE.Vector3(x, skirtBotY, zBottom + 0.06),
      new THREE.Vector3(x, skirtBotY - 0.015, zBottom + 0.22),
      new THREE.Vector3(x, yBottom + 0.02, zCowl - 0.06),
    ]);

    const spearY = yTop - 0.082 - 0.05 * sstep(0.2, 0.38, x);
    spearPts.push(new THREE.Vector3(x, spearY, zFront - 0.016));

    // White braided piping sits strictly along the passenger velvet hem (clear of dual-screen CarPlay & cluster!)
    if (x >= -1.015 && x <= -0.065) {
      pipePts.push(new THREE.Vector3(x, lipY, lipZ - 0.009));
    }
  }

  // Neat straight tassel ribbon strictly along the passenger stretch (clear of gauge cluster & dual-screen CarPlay)
  const tasselStations = 44;
  const tasselXStart = -0.08;
  const tasselXEnd = -1.01;
  for (let i = 0; i <= tasselStations; i++) {
    const t = i / tasselStations;
    const x = THREE.MathUtils.lerp(tasselXStart, tasselXEnd, t);
    const yTop = dashTopY(x);
    const zFront = dashFrontZ(x);
    const fringeYTop = yTop - 0.035;
    const fringeYBot = fringeYTop - 0.044;
    const fringeZTop = zFront - 0.018;
    const fringeZBot = zFront - 0.022;
    tasselPositions.push(x, fringeYTop, fringeZTop);
    tasselPositions.push(x, fringeYBot, fringeZBot);
    const u = t * 2.4;
    tasselUvs.push(u, 1);
    tasselUvs.push(u, 0);
    if (i < tasselStations) {
      const baseIdx = i * 2;
      tasselIndices.push(baseIdx, baseIdx + 2, baseIdx + 1, baseIdx + 1, baseIdx + 2, baseIdx + 3);
    }
  }

  const dashBody = new THREE.Mesh(
    createLoftedGeometry(dashRings, true, true, true),
    mats.dashDark
  );
  dashBody.castShadow = false;
  dashBody.receiveShadow = false;

  const velvetTopOverlay = new THREE.Mesh(
    createLoftedGeometry(velvetTopRings, true, true, true),
    mats.redVelvet
  );
  velvetTopOverlay.castShadow = false;
  velvetTopOverlay.receiveShadow = false;

  const kneeBolsterMesh = new THREE.Mesh(
    createLoftedGeometry(kneeRings, true, true, true),
    mats.dashDark
  );
  kneeBolsterMesh.castShadow = false;
  kneeBolsterMesh.receiveShadow = false;

  const spearCurve = new THREE.CatmullRomCurve3(spearPts);
  const cockpitSpearMesh = new THREE.Mesh(
    new THREE.TubeGeometry(spearCurve, 84, 0.008, 10, false),
    mats.satinMetal
  );

  const pipeCurve = new THREE.CatmullRomCurve3(pipePts);
  const whitePipingMesh = new THREE.Mesh(
    new THREE.TubeGeometry(pipeCurve, 96, 0.0075, 12, false),
    mats.whitePipingLed
  );

  const tasselGeo = new THREE.BufferGeometry();
  tasselGeo.setAttribute('position', new THREE.Float32BufferAttribute(tasselPositions, 3));
  tasselGeo.setAttribute('uv', new THREE.Float32BufferAttribute(tasselUvs, 2));
  tasselGeo.setIndex(tasselIndices);
  tasselGeo.computeVertexNormals();
  const tasselRibbon = new THREE.Mesh(tasselGeo, mats.tasselFringeMat);

  // Classic Mercedes-Benz Axor stadium/arched silver-grey bezel surrounding the VDO analog dials
  const bezelOuter = new THREE.Shape();
  const bw = 0.28;
  const bh = 0.124;
  const br = 0.058;
  bezelOuter.moveTo(-bw + br, -bh);
  bezelOuter.lineTo(bw - br, -bh);
  bezelOuter.quadraticCurveTo(bw, -bh, bw, -bh + br);
  bezelOuter.lineTo(bw, bh - br);
  bezelOuter.quadraticCurveTo(bw, bh, bw - br, bh);
  bezelOuter.lineTo(-bw + br, bh);
  bezelOuter.quadraticCurveTo(-bw, bh, -bw, bh - br);
  bezelOuter.lineTo(-bw, -bh + br);
  bezelOuter.quadraticCurveTo(-bw, -bh, -bw + br, -bh);

  const bezelHole = new THREE.Path();
  const hw = 0.252;
  const hh = 0.1;
  const hr = 0.045;
  bezelHole.moveTo(-hw + hr, -hh);
  bezelHole.lineTo(hw - hr, -hh);
  bezelHole.quadraticCurveTo(hw, -hh, hw, -hh + hr);
  bezelHole.lineTo(hw, hh - hr);
  bezelHole.quadraticCurveTo(hw, hh, hw - hr, hh);
  bezelHole.lineTo(-hw + hr, hh);
  bezelHole.quadraticCurveTo(-hw, hh, -hw, hh - hr);
  bezelHole.lineTo(-hw, -hh + hr);
  bezelHole.quadraticCurveTo(-hw, -hh, -hw + hr, -hh);
  bezelOuter.holes.push(bezelHole);

  const bezelGeo = new THREE.ExtrudeGeometry(bezelOuter, {
    depth: 0.028,
    bevelEnabled: true,
    bevelThickness: 0.011,
    bevelSize: 0.0085,
    bevelSegments: 4,
    curveSegments: 22,
  });
  bezelGeo.center();
  const clusterSilverBezel = new THREE.Mesh(bezelGeo, mats.clusterSilverFrame);

  return {
    dashBody,
    velvetTopOverlay,
    cockpitSpearMesh,
    kneeBolsterMesh,
    whitePipingMesh,
    tasselRibbon,
    clusterSilverBezel,
  };
}

/**
 * Authentic Classic Mercedes-Benz Axor 4-Spoke Steering Wheel!
 * - Chunky sculpted rim (red velvet default for Turkish mod, leather/taba swappable)
 * - Classic wide curved 4-spoke soft-rubber Mercedes-Benz spider with open upper/lower cutouts
 * - Sculpted soft trapezoidal horn/SRS airbag pad (NO flat modern Actros pods/silver collars!)
 * - Crisp recessed chrome 3-pointed Mercedes-Benz star & subtle embossed SRS AIRBAG label
 */
export function buildSculptedAxorSteeringWheel(
  mats: TruckMaterials,
  textures: TextureBundle
): {
  group: THREE.Group;
  rimTargets: THREE.Mesh[];
  hubTargets: THREE.Mesh[];
  spokeTrimTargets: THREE.Mesh[];
} {
  const g = new THREE.Group();
  const rimTargets: THREE.Mesh[] = [];
  const hubTargets: THREE.Mesh[] = [];
  const spokeTrimTargets: THREE.Mesh[] = [];
  const majorR = 0.236; // Classic generous truck steering wheel diameter (~47cm)
  const segU = 88;
  const segV = 26;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segU; i++) {
    const u = i / segU;
    const theta = u * Math.PI * 2;
    const cosT = Math.cos(theta);
    const sinT = Math.sin(theta);

    // Classic Axor thick soft grip pads at 9-3 & thumb swells
    const gripL = Math.exp(-Math.pow((theta - Math.PI) / 0.42, 2));
    const gripR = Math.exp(-Math.pow((theta - 0.0) / 0.42, 2)) + Math.exp(-Math.pow((theta - Math.PI * 2) / 0.42, 2));
    const thumbL = Math.exp(-Math.pow((theta - 2.68) / 0.24, 2));
    const thumbR = Math.exp(-Math.pow((theta - 0.46) / 0.24, 2));
    const minorR =
      0.026 + 0.0055 * (gripL + gripR) + 0.0038 * (thumbL + thumbR);

    for (let j = 0; j <= segV; j++) {
      const v = j / segV;
      const phi = v * Math.PI * 2;
      const rr = majorR + minorR * Math.cos(phi);
      const px = rr * cosT;
      const py = rr * sinT;
      const pz = minorR * 1.15 * Math.sin(phi);
      positions.push(px, py, pz);
      uvs.push(u * 4.5, v * 1.0);
    }
  }

  for (let i = 0; i < segU; i++) {
    for (let j = 0; j < segV; j++) {
      const a = i * (segV + 1) + j;
      const b = (i + 1) * (segV + 1) + j;
      const c = (i + 1) * (segV + 1) + (j + 1);
      const d = i * (segV + 1) + (j + 1);
      indices.push(a, b, d, b, c, d);
    }
  }

  const rimGeo = new THREE.BufferGeometry();
  rimGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  rimGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  rimGeo.setIndex(indices);
  rimGeo.computeVertexNormals();

  const rimMesh = new THREE.Mesh(rimGeo, mats.redVelvet);
  rimMesh.castShadow = false;
  rimMesh.receiveShadow = false;
  rimTargets.push(rimMesh);
  g.add(rimMesh);

  // Classic authentic Axor 4-spoke curved rubber-leather body:
  // Outer tips computed mathematically to meet the rim's inner curve FLUSH (majorR - minorR - bevelSize)
  // so ZERO spoke material pokes inside or through the rim front/back/edges!
  const bevelS = 0.008;
  const rimInnerAt = (theta: number): number => {
    const tNorm = ((theta % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    const gripL = Math.exp(-Math.pow((tNorm - Math.PI) / 0.42, 2));
    const gripR =
      Math.exp(-Math.pow(tNorm / 0.42, 2)) +
      Math.exp(-Math.pow((tNorm - Math.PI * 2) / 0.42, 2));
    const thumbL = Math.exp(-Math.pow((tNorm - 2.68) / 0.24, 2));
    const thumbR = Math.exp(-Math.pow((tNorm - 0.46) / 0.24, 2));
    const minorR = 0.026 + 0.0055 * (gripL + gripR) + 0.0038 * (thumbL + thumbR);
    return majorR - minorR - bevelS + 0.0015;
  };
  const ptOnInnerRim = (theta: number): [number, number] => {
    const r = rimInnerAt(theta);
    return [Math.cos(theta) * r, Math.sin(theta) * r];
  };

  // Horizontal arms span θ = -0.11 .. +0.18 rad (~9:30 / 2:30), lower legs span θ = -1.16 .. -0.85 rad (~7 / 5 o'clock)
  const hTopR = ptOnInnerRim(0.18);
  const hMidR = ptOnInnerRim(0.03);
  const hBotR = ptOnInnerRim(-0.115);
  const lOutR = ptOnInnerRim(-0.84);
  const lMidR = ptOnInnerRim(-1.0);
  const lInR = ptOnInnerRim(-1.165);

  const hubShape = new THREE.Shape();
  hubShape.moveTo(0, 0.078);
  hubShape.bezierCurveTo(0.082, 0.078, 0.145, 0.056, hTopR[0], hTopR[1]);
  hubShape.quadraticCurveTo(hMidR[0], hMidR[1], hBotR[0], hBotR[1]);
  hubShape.bezierCurveTo(0.156, -0.03, 0.128, -0.044, 0.104, -0.068);
  hubShape.bezierCurveTo(0.116, -0.098, 0.126, -0.126, lOutR[0], lOutR[1]);
  hubShape.quadraticCurveTo(lMidR[0], lMidR[1], lInR[0], lInR[1]);
  hubShape.bezierCurveTo(0.064, -0.15, 0.048, -0.128, 0.034, -0.114);
  hubShape.quadraticCurveTo(0, -0.104, -0.034, -0.114);
  hubShape.bezierCurveTo(-0.048, -0.128, -0.064, -0.15, -lInR[0], lInR[1]);
  hubShape.quadraticCurveTo(-lMidR[0], lMidR[1], -lOutR[0], lOutR[1]);
  hubShape.bezierCurveTo(-0.126, -0.126, -0.116, -0.098, -0.104, -0.068);
  hubShape.bezierCurveTo(-0.128, -0.044, -0.156, -0.03, -hBotR[0], hBotR[1]);
  hubShape.quadraticCurveTo(-hMidR[0], hMidR[1], -hTopR[0], hTopR[1]);
  hubShape.bezierCurveTo(-0.145, 0.056, -0.082, 0.078, 0, 0.078);

  const hubGeo = new THREE.ExtrudeGeometry(hubShape, {
    depth: 0.026,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: bevelS,
    bevelSegments: 5,
    curveSegments: 30,
  });
  hubGeo.translate(0, 0, -0.013);
  const hubSpider = new THREE.Mesh(hubGeo, mats.steeringLeather);
  hubSpider.castShadow = false;
  hubSpider.receiveShadow = false;
  hubTargets.push(hubSpider);
  g.add(hubSpider);

  // Authentic plump rounded trapezoidal Axor center horn / SRS airbag boss
  const airbagShape = new THREE.Shape();
  airbagShape.moveTo(0, 0.072);
  airbagShape.bezierCurveTo(0.086, 0.072, 0.112, 0.048, 0.112, -0.008);
  airbagShape.bezierCurveTo(0.106, -0.068, 0.078, -0.102, 0, -0.106);
  airbagShape.bezierCurveTo(-0.078, -0.102, -0.106, -0.068, -0.112, -0.008);
  airbagShape.bezierCurveTo(-0.112, 0.048, -0.086, 0.072, 0, 0.072);

  const airbagGeo = new THREE.ExtrudeGeometry(airbagShape, {
    depth: 0.028,
    bevelEnabled: true,
    bevelThickness: 0.018,
    bevelSize: 0.009,
    bevelSegments: 5,
    curveSegments: 26,
  });
  airbagGeo.translate(0, 0, -0.042);
  const airbagPad = new THREE.Mesh(airbagGeo, mats.dashDark);
  hubTargets.push(airbagPad);
  g.add(airbagPad);

  // Subtle molded horn-thumb indents flanking the center pad (authentic classic Axor touch!)
  [-0.145, 0.145].forEach((bx) => {
    const indent = new THREE.Mesh(
      createRoundedBoxGeometry(0.036, 0.016, 0.008, 0.006, 0.002, 2),
      mats.interiorBezelDark
    );
    indent.position.set(bx, 0.012, -0.038);
    spokeTrimTargets.push(indent);
    g.add(indent);
  });

  // Recessed dark star well + bold chrome Mercedes-Benz 3-pointed star in center
  const starDish = new THREE.Mesh(new THREE.CircleGeometry(0.046, 36), mats.interiorBezelDark);
  starDish.rotation.y = Math.PI;
  starDish.position.set(0, -0.006, -0.0615);
  g.add(starDish);

  const starRim = new THREE.Mesh(
    new THREE.TorusGeometry(0.0465, 0.0042, 12, 36),
    mats.chrome
  );
  starRim.position.set(0, -0.006, -0.062);
  g.add(starRim);

  const centerStar = buildMercedesStar(0.044, 0.0095, mats.chrome);
  centerStar.rotation.y = Math.PI;
  centerStar.position.set(0, -0.006, -0.066);
  g.add(centerStar);

  // Embossed SRS AIRBAG label below the star
  const srsLabel = new THREE.Mesh(
    new THREE.PlaneGeometry(0.09, 0.044),
    new THREE.MeshBasicMaterial({
      map: textures.srsAirbagMap,
      transparent: true,
      depthWrite: false,
    })
  );
  srsLabel.rotation.y = Math.PI;
  srsLabel.position.set(0, -0.072, -0.062);
  g.add(srsLabel);

  return { group: g, rimTargets, hubTargets, spokeTrimTargets };
}
