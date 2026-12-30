import * as THREE from 'three';

const _corners = [
  new THREE.Vector3(),
  new THREE.Vector3(),
  new THREE.Vector3(),
  new THREE.Vector3(),
];
const _worldNormal = new THREE.Vector3();
const _worldCenter = new THREE.Vector3();
const _toCam = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _tmpPt = new THREE.Vector3();
const _relPt = new THREE.Vector3();

// Exact classic Axor 4-spoke + airbag hub outline in steeringWheelPivot local XY (matching axorInteriorSculpt.ts)
const WHEEL_HUB_SPOKE_POLY: ReadonlyArray<readonly [number, number]> = [
  [-0.088, 0.068],
  [0.0, 0.078],
  [0.088, 0.068],
  [0.145, 0.056],
  [0.205, 0.038],
  [0.208, 0.008],
  [0.205, -0.025],
  [0.145, -0.036],
  [0.104, -0.068],
  [0.122, -0.118],
  [0.138, -0.16],
  [0.112, -0.178],
  [0.082, -0.19],
  [0.048, -0.128],
  [0.0, -0.106],
  [-0.048, -0.128],
  [-0.082, -0.19],
  [-0.112, -0.178],
  [-0.138, -0.16],
  [-0.122, -0.118],
  [-0.104, -0.068],
  [-0.145, -0.036],
  [-0.205, -0.025],
  [-0.208, 0.008],
  [-0.205, 0.038],
  [-0.145, 0.056],
];

// Steering wheel torus rim dimensions (matching axorInteriorSculpt.ts)
const WHEEL_MAJOR_R = 0.236;
const WHEEL_RIM_SEGMENTS = 36;

function wheelMinorRadiusAt(theta: number): number {
  const tNorm = ((theta % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
  const gripL = Math.exp(-Math.pow((tNorm - Math.PI) / 0.42, 2));
  const gripR =
    Math.exp(-Math.pow(tNorm / 0.42, 2)) +
    Math.exp(-Math.pow((tNorm - Math.PI * 2) / 0.42, 2));
  const thumbL = Math.exp(-Math.pow((tNorm - 2.68) / 0.24, 2));
  const thumbR = Math.exp(-Math.pow((tNorm - 0.46) / 0.24, 2));
  return 0.0265 + 0.0055 * (gripL + gripR) + 0.0038 * (thumbL + thumbR);
}

export interface CarPlayOccluders {
  steeringWheelPivot: THREE.Object3D;
  steeringColumnPivot?: THREE.Object3D;
  gearStickPivot?: THREE.Object3D;
  driverSeatGroup?: THREE.Object3D;
}

// Persistent offscreen 2D canvas for universally supported PNG alpha masking (works cleanly on Chromium OOPiF iframes, Safari, Firefox, mobile!)
// Scaled to 0.34 and throttled to ~14 Hz during motion to avoid Chromium GPU compositor texture churn / crashes!
const MASK_SCALE = 0.34;
const MIN_MASK_INTERVAL_MS = 70;
let _maskCanvas: HTMLCanvasElement | null = null;
let _maskCtx: CanvasRenderingContext2D | null = null;
let _lastMaskKey = '';
let _lastMaskUrl = '';
let _lastMaskTimeMs = -1000;

function ensureMaskCanvas(domW: number, domH: number): CanvasRenderingContext2D | null {
  if (typeof document === 'undefined') return null;
  const cw = Math.max(64, Math.round(domW * MASK_SCALE));
  const ch = Math.max(32, Math.round(domH * MASK_SCALE));
  if (!_maskCanvas) {
    _maskCanvas = document.createElement('canvas');
  }
  if (_maskCanvas.width !== cw || _maskCanvas.height !== ch) {
    _maskCanvas.width = cw;
    _maskCanvas.height = ch;
    _lastMaskKey = '';
  }
  if (!_maskCtx) {
    _maskCtx = _maskCanvas.getContext('2d');
  }
  return _maskCtx;
}

function solveHomography(
  srcW: number,
  srcH: number,
  dst: [number, number][]
): number[] | null {
  const src: [number, number][] = [
    [0, 0],
    [srcW, 0],
    [srcW, srcH],
    [0, srcH],
  ];

  const m: number[][] = [];
  for (let i = 0; i < 4; i++) {
    const [sx, sy] = src[i];
    const [dx, dy] = dst[i];
    m.push([sx, sy, 1, 0, 0, 0, -dx * sx, -dx * sy, dx]);
    m.push([0, 0, 0, sx, sy, 1, -dy * sx, -dy * sy, dy]);
  }

  for (let col = 0; col < 8; col++) {
    let pivot = col;
    let maxVal = Math.abs(m[col][col]);
    for (let r = col + 1; r < 8; r++) {
      const v = Math.abs(m[r][col]);
      if (v > maxVal) {
        maxVal = v;
        pivot = r;
      }
    }
    if (maxVal < 1e-8) return null;
    if (pivot !== col) {
      const tmp = m[col];
      m[col] = m[pivot];
      m[pivot] = tmp;
    }
    const diag = m[col][col];
    for (let r = col + 1; r < 8; r++) {
      const f = m[r][col] / diag;
      for (let c = col; c < 9; c++) {
        m[r][c] -= f * m[col][c];
      }
    }
  }

  const h = new Array<number>(8);
  for (let i = 7; i >= 0; i--) {
    let sum = m[i][8];
    for (let j = i + 1; j < 8; j++) {
      sum -= m[i][j] * h[j];
    }
    h[i] = sum / m[i][i];
  }
  return h;
}

function invertHomography(h: number[]): number[] | null {
  const a = h[0], b = h[1], c = h[2];
  const d = h[3], e = h[4], f = h[5];
  const g = h[6], k = h[7], l = 1;

  const c00 = e * l - f * k;
  const c01 = -(d * l - f * g);
  const c02 = d * k - e * g;
  const c10 = -(b * l - c * k);
  const c11 = a * l - c * g;
  const c12 = -(a * k - b * g);
  const c20 = b * f - c * e;
  const c21 = -(a * f - c * d);
  const c22 = a * e - b * d;

  const det = a * c00 + b * c01 + c * c02;
  if (Math.abs(det) < 1e-10) return null;
  const invDet = 1 / det;

  return [
    c00 * invDet, c10 * invDet, c20 * invDet,
    c01 * invDet, c11 * invDet, c21 * invDet,
    c02 * invDet, c12 * invDet, c22 * invDet,
  ];
}

function overlapsDomRect(
  pts: [number, number][],
  domWidth: number,
  domHeight: number
): boolean {
  let minU = Infinity;
  let maxU = -Infinity;
  let minV = Infinity;
  let maxV = -Infinity;
  for (let i = 0; i < pts.length; i++) {
    const u = pts[i][0];
    const v = pts[i][1];
    if (u < minU) minU = u;
    if (u > maxU) maxU = u;
    if (v < minV) minV = v;
    if (v > maxV) maxV = v;
  }
  return maxU >= -3 && minU <= domWidth + 3 && maxV >= -3 && minV <= domHeight + 3;
}

function buildBoxCorners(
  minX: number,
  maxX: number,
  minY: number,
  maxY: number,
  minZ: number,
  maxZ: number
): ReadonlyArray<readonly [number, number, number]> {
  return [
    [minX, minY, minZ],
    [maxX, minY, minZ],
    [minX, maxY, minZ],
    [maxX, maxY, minZ],
    [minX, minY, maxZ],
    [maxX, minY, maxZ],
    [minX, maxY, maxZ],
    [maxX, maxY, maxZ],
  ];
}

function convexHull2D(pts: [number, number][]): [number, number][] {
  if (pts.length < 3) return pts;
  const sorted = pts.slice().sort((a, b) => (a[0] === b[0] ? a[1] - b[1] : a[0] - b[0]));
  const cross = (o: [number, number], a: [number, number], b: [number, number]) =>
    (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);

  const lower: [number, number][] = [];
  for (let i = 0; i < sorted.length; i++) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], sorted[i]) <= 0) {
      lower.pop();
    }
    lower.push(sorted[i]);
  }
  const upper: [number, number][] = [];
  for (let i = sorted.length - 1; i >= 0; i--) {
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], sorted[i]) <= 0) {
      upper.pop();
    }
    upper.push(sorted[i]);
  }
  lower.pop();
  upper.pop();
  return lower.concat(upper);
}

// Tight local profile boxes matching buildAxorInterior.ts (no oversized coarse boxes cutting past geometry!)
const COL_SHROUD_BOX = buildBoxCorners(-0.072, 0.072, -0.066, 0.066, 0.015, 0.2);

function buildOcclusionPngMask(
  occluders: CarPlayOccluders,
  invH: number[],
  domWidth: number,
  domHeight: number,
  camera: THREE.Camera,
  viewportW: number,
  viewportH: number
): string {
  const projectFromObj = (
    obj: THREE.Object3D,
    lx: number,
    ly: number,
    lz: number,
    minPlaneDist: number
  ): [number, number] | null => {
    _tmpPt.set(lx, ly, lz).applyMatrix4(obj.matrixWorld);
    _relPt.copy(_tmpPt).sub(_worldCenter);
    if (_relPt.dot(_worldNormal) < minPlaneDist) return null;

    _tmpPt.project(camera);
    if (_tmpPt.z < -1 || _tmpPt.z > 1) return null;

    const sx = (_tmpPt.x * 0.5 + 0.5) * viewportW;
    const sy = (-_tmpPt.y * 0.5 + 0.5) * viewportH;

    const w = invH[6] * sx + invH[7] * sy + invH[8];
    if (Math.abs(w) < 1e-6) return null;
    const u = (invH[0] * sx + invH[1] * sy + invH[2]) / w;
    const v = (invH[3] * sx + invH[4] * sy + invH[5]) / w;
    return [u, v];
  };

  const wheelPivot = occluders.steeringWheelPivot;
  const outerRing: [number, number][] = [];
  const innerRing: [number, number][] = [];
  let rimValid = true;
  for (let i = 0; i < WHEEL_RIM_SEGMENTS; i++) {
    const theta = (i / WHEEL_RIM_SEGMENTS) * Math.PI * 2;
    const cosT = Math.cos(theta);
    const sinT = Math.sin(theta);
    const minorR = wheelMinorRadiusAt(theta) + 0.002;
    const rOut = WHEEL_MAJOR_R + minorR;
    const rIn = WHEEL_MAJOR_R - minorR;

    const pOut = projectFromObj(wheelPivot, rOut * cosT, rOut * sinT, -0.01, -0.005);
    const pIn = projectFromObj(wheelPivot, rIn * cosT, rIn * sinT, -0.01, -0.005);
    if (!pOut || !pIn) {
      rimValid = false;
      break;
    }
    outerRing.push(pOut);
    innerRing.push(pIn);
  }

  const drawRim = rimValid && overlapsDomRect(outerRing, domWidth, domHeight);

  // Check rim partial fallback segments if part of the wheel clipped behind camera/plane
  const partialQuads: [number, number][][] = [];
  if (!rimValid) {
    for (let i = 0; i < WHEEL_RIM_SEGMENTS; i++) {
      const t0 = (i / WHEEL_RIM_SEGMENTS) * Math.PI * 2;
      const t1 = ((i + 1) / WHEEL_RIM_SEGMENTS) * Math.PI * 2;
      const m0 = wheelMinorRadiusAt(t0) + 0.002;
      const m1 = wheelMinorRadiusAt(t1) + 0.002;
      const q0 = projectFromObj(wheelPivot, (WHEEL_MAJOR_R + m0) * Math.cos(t0), (WHEEL_MAJOR_R + m0) * Math.sin(t0), -0.01, 0.002);
      const q1 = projectFromObj(wheelPivot, (WHEEL_MAJOR_R + m1) * Math.cos(t1), (WHEEL_MAJOR_R + m1) * Math.sin(t1), -0.01, 0.002);
      const q2 = projectFromObj(wheelPivot, (WHEEL_MAJOR_R - m1) * Math.cos(t1), (WHEEL_MAJOR_R - m1) * Math.sin(t1), -0.01, 0.002);
      const q3 = projectFromObj(wheelPivot, (WHEEL_MAJOR_R - m0) * Math.cos(t0), (WHEEL_MAJOR_R - m0) * Math.sin(t0), -0.01, 0.002);
      if (q0 && q1 && q2 && q3 && overlapsDomRect([q0, q1, q2, q3], domWidth, domHeight)) {
        partialQuads.push([q0, q1, q2, q3]);
      }
    }
  }

  // Exact hub + 4 spokes polygon
  const spokePts: [number, number][] = [];
  for (let i = 0; i < WHEEL_HUB_SPOKE_POLY.length; i++) {
    const pt = projectFromObj(wheelPivot, WHEEL_HUB_SPOKE_POLY[i][0], WHEEL_HUB_SPOKE_POLY[i][1], -0.022, 0.004);
    if (pt) spokePts.push(pt);
  }
  const drawSpokes = spokePts.length >= 3 && overlapsDomRect(spokePts, domWidth, domHeight);

  // Tight column shroud hull
  let shroudHull: [number, number][] | null = null;
  if (occluders.steeringColumnPivot) {
    const sPts: [number, number][] = [];
    for (let i = 0; i < COL_SHROUD_BOX.length; i++) {
      const p = projectFromObj(occluders.steeringColumnPivot, COL_SHROUD_BOX[i][0], COL_SHROUD_BOX[i][1], COL_SHROUD_BOX[i][2], 0.006);
      if (p) sPts.push(p);
    }
    if (sPts.length >= 3 && overlapsDomRect(sPts, domWidth, domHeight)) {
      shroudHull = convexHull2D(sPts);
    }
  }

  // Exact slim right/left stalk capsule lines (matching cylinder radius 0.018 at buildAxorInterior.ts)
  const rightStalkA = occluders.steeringColumnPivot
    ? projectFromObj(occluders.steeringColumnPivot, -0.06, -0.005, 0.1, 0.004)
    : null;
  const rightStalkB = occluders.steeringColumnPivot
    ? projectFromObj(occluders.steeringColumnPivot, -0.23, -0.005, 0.1, 0.004)
    : null;
  const drawRightStalk =
    Boolean(rightStalkA && rightStalkB && overlapsDomRect([rightStalkA, rightStalkB], domWidth, domHeight));

  const leftStalkA = occluders.steeringColumnPivot
    ? projectFromObj(occluders.steeringColumnPivot, 0.06, -0.012, 0.095, 0.004)
    : null;
  const leftStalkB = occluders.steeringColumnPivot
    ? projectFromObj(occluders.steeringColumnPivot, 0.245, -0.012, 0.095, 0.004)
    : null;
  const drawLeftStalk =
    Boolean(leftStalkA && leftStalkB && overlapsDomRect([leftStalkA, leftStalkB], domWidth, domHeight));

  // Exact gear stick shaft + pear knob
  const gearA = occluders.gearStickPivot
    ? projectFromObj(occluders.gearStickPivot, 0, 0.02, 0, 0.005)
    : null;
  const gearB = occluders.gearStickPivot
    ? projectFromObj(occluders.gearStickPivot, 0, 0.165, 0, 0.005)
    : null;
  const gearRim = occluders.gearStickPivot
    ? projectFromObj(occluders.gearStickPivot, 0.025, 0.165, 0, 0.005)
    : null;
  const drawGear = Boolean(gearA && gearB && overlapsDomRect([gearA, gearB], domWidth, domHeight));

  // Fast reject — zero canvas work & zero PNG encode when nothing occludes the screen!
  if (!drawRim && partialQuads.length === 0 && !drawSpokes && !shroudHull && !drawRightStalk && !drawLeftStalk && !drawGear) {
    _lastMaskKey = '';
    _lastMaskUrl = '';
    _lastMaskTimeMs = -1000;
    return '';
  }

  // Dirty-check 4px quantized key so parked/steady views & micro-jitter do ZERO canvas redraws or toDataURL allocations!
  const q = (v: number) => Math.round(v * 0.25);
  let key = `${drawRim ? 1 : 0}|${partialQuads.length}|${drawSpokes ? 1 : 0}|${shroudHull ? 1 : 0}|${drawRightStalk ? 1 : 0}|${drawLeftStalk ? 1 : 0}|${drawGear ? 1 : 0}`;
  if (drawRim) {
    key += `|R${q(outerRing[0][0])},${q(outerRing[0][1])},${q(outerRing[9][0])},${q(outerRing[9][1])},${q(outerRing[18][0])},${q(outerRing[18][1])},${q(outerRing[27][0])},${q(outerRing[27][1])}`;
  } else if (partialQuads.length > 0) {
    const first = partialQuads[0][0];
    const last = partialQuads[partialQuads.length - 1][2];
    key += `|P${q(first[0])},${q(first[1])},${q(last[0])},${q(last[1])}`;
  }
  if (drawSpokes) {
    key += `|S${q(spokePts[0][0])},${q(spokePts[0][1])},${q(spokePts[6][0])},${q(spokePts[6][1])},${q(spokePts[14][0])},${q(spokePts[14][1])}`;
  }
  if (shroudHull) {
    key += `|C${q(shroudHull[0][0])},${q(shroudHull[0][1])},${q(shroudHull[shroudHull.length - 1][0])},${q(shroudHull[shroudHull.length - 1][1])}`;
  }
  if (drawRightStalk && rightStalkA && rightStalkB) {
    key += `|RS${q(rightStalkA[0])},${q(rightStalkA[1])},${q(rightStalkB[0])},${q(rightStalkB[1])}`;
  }
  if (drawLeftStalk && leftStalkA && leftStalkB) {
    key += `|LS${q(leftStalkA[0])},${q(leftStalkA[1])},${q(leftStalkB[0])},${q(leftStalkB[1])}`;
  }
  if (drawGear && gearA && gearB) {
    key += `|G${q(gearA[0])},${q(gearA[1])},${q(gearB[0])},${q(gearB[1])}`;
  }

  const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
  if (_lastMaskUrl && (key === _lastMaskKey || nowMs - _lastMaskTimeMs < MIN_MASK_INTERVAL_MS)) {
    return _lastMaskUrl;
  }

  const ctx = ensureMaskCanvas(domWidth, domHeight);
  if (!ctx || !_maskCanvas) return '';

  const cw = _maskCanvas.width;
  const ch = _maskCanvas.height;

  ctx.save();
  ctx.globalCompositeOperation = 'source-over';
  ctx.clearRect(0, 0, cw, ch);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, cw, ch);

  // Punch TRUE alpha = 0 holes everywhere foreground 3D geometry overlaps the CarPlay screen!
  ctx.globalCompositeOperation = 'destination-out';
  ctx.fillStyle = '#000000';
  ctx.strokeStyle = '#000000';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.scale(MASK_SCALE, MASK_SCALE);

  const fillPoly = (pts: [number, number][]) => {
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) {
      ctx.lineTo(pts[i][0], pts[i][1]);
    }
    ctx.closePath();
    ctx.fill();
  };

  if (drawRim) {
    ctx.beginPath();
    ctx.moveTo(outerRing[0][0], outerRing[0][1]);
    for (let i = 1; i < outerRing.length; i++) {
      ctx.lineTo(outerRing[i][0], outerRing[i][1]);
    }
    ctx.closePath();
    ctx.moveTo(innerRing[0][0], innerRing[0][1]);
    for (let i = 1; i < innerRing.length; i++) {
      ctx.lineTo(innerRing[i][0], innerRing[i][1]);
    }
    ctx.closePath();
    ctx.fill('evenodd');
  } else if (partialQuads.length > 0) {
    for (let i = 0; i < partialQuads.length; i++) {
      fillPoly(partialQuads[i]);
    }
  }

  if (drawSpokes) {
    fillPoly(spokePts);
  }
  if (shroudHull && shroudHull.length >= 3) {
    fillPoly(shroudHull);
  }
  if (drawRightStalk && rightStalkA && rightStalkB) {
    ctx.lineWidth = 22;
    ctx.beginPath();
    ctx.moveTo(rightStalkA[0], rightStalkA[1]);
    ctx.lineTo(rightStalkB[0], rightStalkB[1]);
    ctx.stroke();
  }
  if (drawLeftStalk && leftStalkA && leftStalkB) {
    ctx.lineWidth = 22;
    ctx.beginPath();
    ctx.moveTo(leftStalkA[0], leftStalkA[1]);
    ctx.lineTo(leftStalkB[0], leftStalkB[1]);
    ctx.stroke();
  }
  if (drawGear && gearA && gearB) {
    const knobR = gearRim ? Math.max(10, Math.hypot(gearRim[0] - gearB[0], gearRim[1] - gearB[1])) : 16;
    ctx.lineWidth = Math.max(8, knobR * 0.72);
    ctx.beginPath();
    ctx.moveTo(gearA[0], gearA[1]);
    ctx.lineTo(gearB[0], gearB[1]);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(gearB[0], gearB[1], knobR, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();

  _lastMaskKey = key;
  _lastMaskTimeMs = nowMs;
  _lastMaskUrl = `url("${_maskCanvas.toDataURL('image/png')}")`;
  return _lastMaskUrl;
}

export interface ScreenProjectionResult {
  visible: boolean;
  transform: string;
  maskImage: string;
}

/**
 * Projects a 3D PlaneGeometry mesh (facing local +Z) into an exact CSS matrix3d()
 * perspective transform and generates a universally supported dirty-checked PNG alpha mask
 * so foreground 3D cabin geometry renders cleanly IN FRONT of the live CarPlay video.
 */
export function projectMeshQuadToCssMatrix3d(
  mesh: THREE.Mesh,
  planeWidth: number,
  planeHeight: number,
  domWidth: number,
  domHeight: number,
  camera: THREE.Camera,
  viewportW: number,
  viewportH: number,
  occluders?: CarPlayOccluders
): ScreenProjectionResult {
  mesh.updateWorldMatrix(true, false);
  mesh.getWorldQuaternion(_quat);
  _worldNormal.set(0, 0, 1).applyQuaternion(_quat).normalize();
  mesh.getWorldPosition(_worldCenter);
  _toCam.copy(camera.position).sub(_worldCenter);
  const dist = _toCam.length();
  if (dist < 0.05) return { visible: false, transform: '', maskImage: '' };
  _toCam.multiplyScalar(1 / dist);

  if (_worldNormal.dot(_toCam) < 0.12) {
    return { visible: false, transform: '', maskImage: '' };
  }

  const hw = planeWidth * 0.5;
  const hh = planeHeight * 0.5;

  _corners[0].set(-hw, hh, 0);
  _corners[1].set(hw, hh, 0);
  _corners[2].set(hw, -hh, 0);
  _corners[3].set(-hw, -hh, 0);

  const dst: [number, number][] = [];
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  for (let i = 0; i < 4; i++) {
    const v = _corners[i].applyMatrix4(mesh.matrixWorld).project(camera);
    if (v.z < -1 || v.z > 1) {
      return { visible: false, transform: '', maskImage: '' };
    }
    const sx = (v.x * 0.5 + 0.5) * viewportW;
    const sy = (-v.y * 0.5 + 0.5) * viewportH;
    dst.push([sx, sy]);
    if (sx < minX) minX = sx;
    if (sx > maxX) maxX = sx;
    if (sy < minY) minY = sy;
    if (sy > maxY) maxY = sy;
  }

  if (maxX < 0 || minX > viewportW || maxY < 0 || minY > viewportH) {
    return { visible: false, transform: '', maskImage: '' };
  }
  if (maxX - minX < 28 || maxY - minY < 16) {
    return { visible: false, transform: '', maskImage: '' };
  }

  const h = solveHomography(domWidth, domHeight, dst);
  if (!h) return { visible: false, transform: '', maskImage: '' };

  let maskImage = '';
  if (occluders) {
    const invH = invertHomography(h);
    if (invH) {
      maskImage = buildOcclusionPngMask(
        occluders,
        invH,
        domWidth,
        domHeight,
        camera,
        viewportW,
        viewportH
      );
    }
  }

  const matrix = `matrix3d(${h[0]}, ${h[3]}, 0, ${h[6]}, ${h[1]}, ${h[4]}, 0, ${h[7]}, 0, 0, 1, 0, ${h[2]}, ${h[5]}, 0, 1)`;
  return { visible: true, transform: matrix, maskImage };
}
