import * as THREE from 'three';

/**
 * Builds a smooth lofted BufferGeometry from an ordered array of closed or open 3D cross-section rings.
 * Each ring must contain the same number of Vector3 points.
 * Supports optional start/end caps and automatic smooth vertex normals.
 */
export function createLoftedGeometry(
  rings: THREE.Vector3[][],
  closed = false,
  capStart = false,
  capEnd = false
): THREE.BufferGeometry {
  const numRings = rings.length;
  const ptsPerRing = rings[0].length;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let r = 0; r < numRings; r++) {
    const v = numRings > 1 ? r / (numRings - 1) : 0;
    const ring = rings[r];
    for (let p = 0; p < ptsPerRing; p++) {
      const pt = ring[p];
      positions.push(pt.x, pt.y, pt.z);
      const u = ptsPerRing > 1 ? p / (ptsPerRing - 1) : 0;
      uvs.push(u, v);
    }
  }

  const segLimit = closed ? ptsPerRing : ptsPerRing - 1;
  for (let r = 0; r < numRings - 1; r++) {
    for (let p = 0; p < segLimit; p++) {
      const pNext = (p + 1) % ptsPerRing;
      const a = r * ptsPerRing + p;
      const b = r * ptsPerRing + pNext;
      const c = (r + 1) * ptsPerRing + pNext;
      const d = (r + 1) * ptsPerRing + p;
      indices.push(a, c, b, a, d, c);
    }
  }

  if (capStart && closed) {
    const center = new THREE.Vector3();
    rings[0].forEach((pt) => center.add(pt));
    center.divideScalar(ptsPerRing);
    const cIdx = positions.length / 3;
    positions.push(center.x, center.y, center.z);
    uvs.push(0.5, 0.5);
    for (let p = 0; p < ptsPerRing; p++) {
      const pNext = (p + 1) % ptsPerRing;
      indices.push(cIdx, p, pNext);
    }
  }

  if (capEnd && closed) {
    const last = numRings - 1;
    const center = new THREE.Vector3();
    rings[last].forEach((pt) => center.add(pt));
    center.divideScalar(ptsPerRing);
    const cIdx = positions.length / 3;
    positions.push(center.x, center.y, center.z);
    uvs.push(0.5, 0.5);
    const base = last * ptsPerRing;
    for (let p = 0; p < ptsPerRing; p++) {
      const pNext = (p + 1) % ptsPerRing;
      indices.push(cIdx, base + pNext, base + p);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates a rounded-rectangle cross section ring in the XZ plane at a given Y height.
 * Front is +Z, rear is -Z. Slightly bows the front (+Z) face for authentic automotive curvature.
 */
export function makeRoundedRectRingXZ(
  halfW: number,
  zBack: number,
  zFront: number,
  y: number,
  cornerR: number,
  frontCrown = 0.06,
  sideCrown = 0.025,
  cornerSegs = 6
): THREE.Vector3[] {
  const r = Math.min(cornerR, halfW * 0.48, (zFront - zBack) * 0.48);
  const rawPts: THREE.Vector2[] = [];

  // Counter-clockwise in XZ when viewed from +Y?
  // Let's trace: front-right -> front-left -> back-left -> back-right
  // Corner centers:
  const corners: { cx: number; cz: number; a0: number; a1: number }[] = [
    { cx: halfW - r, cz: zFront - r, a0: 0, a1: Math.PI / 2 }, // +X, +Z
    { cx: -halfW + r, cz: zFront - r, a0: Math.PI / 2, a1: Math.PI }, // -X, +Z
    { cx: -halfW + r, cz: zBack + r, a0: Math.PI, a1: Math.PI * 1.5 }, // -X, -Z
    { cx: halfW - r, cz: zBack + r, a0: Math.PI * 1.5, a1: Math.PI * 2 }, // +X, -Z
  ];

  // Add front edge midpoint subdivision for smooth bow
  const addEdge = (p0: THREE.Vector2, p1: THREE.Vector2, divs: number) => {
    for (let i = 1; i < divs; i++) {
      const t = i / divs;
      rawPts.push(new THREE.Vector2(
        THREE.MathUtils.lerp(p0.x, p1.x, t),
        THREE.MathUtils.lerp(p0.y, p1.y, t)
      ));
    }
  };

  for (let c = 0; c < 4; c++) {
    const corner = corners[c];
    for (let i = 0; i <= cornerSegs; i++) {
      const a = THREE.MathUtils.lerp(corner.a0, corner.a1, i / cornerSegs);
      rawPts.push(new THREE.Vector2(corner.cx + Math.cos(a) * r, corner.cz + Math.sin(a) * r));
    }
    const next = corners[(c + 1) % 4];
    const pEnd = new THREE.Vector2(
      corner.cx + Math.cos(corner.a1) * r,
      corner.cz + Math.sin(corner.a1) * r
    );
    const pStart = new THREE.Vector2(
      next.cx + Math.cos(next.a0) * r,
      next.cz + Math.sin(next.a0) * r
    );
    addEdge(pEnd, pStart, 6);
  }

  return rawPts.map((pt) => {
    let x = pt.x;
    let z = pt.y;
    const xNorm = THREE.MathUtils.clamp(x / Math.max(halfW, 0.001), -1, 1);
    const zMid = (zFront + zBack) * 0.5;
    const zHalf = Math.max((zFront - zBack) * 0.5, 0.001);
    const zNorm = THREE.MathUtils.clamp((z - zMid) / zHalf, -1, 1);

    // Subtle convex automotive front face bow (peaks at center x=0)
    if (zNorm > 0.3) {
      const fw = THREE.MathUtils.smoothstep(zNorm, 0.3, 1.0);
      z += frontCrown * (1 - xNorm * xNorm) * fw;
    }
    // Subtle convex side body barrel curvature
    if (Math.abs(xNorm) > 0.65) {
      const sw = THREE.MathUtils.smoothstep(Math.abs(xNorm), 0.65, 1.0);
      x += Math.sign(x) * sideCrown * (1 - zNorm * zNorm) * sw;
    }
    return new THREE.Vector3(x, y, z);
  });
}

/**
 * Creates a rounded 3D solid panel via ExtrudeGeometry with clean bevels.
 */
export function createRoundedBoxGeometry(
  width: number,
  height: number,
  depth: number,
  radius = 0.04,
  bevelSize = 0.015,
  bevelSegments = 3
): THREE.ExtrudeGeometry {
  const hw = width / 2 - bevelSize;
  const hh = height / 2 - bevelSize;
  const r = Math.min(radius, hw * 0.9, hh * 0.9);
  const shape = new THREE.Shape();
  shape.moveTo(-hw + r, -hh);
  shape.lineTo(hw - r, -hh);
  shape.quadraticCurveTo(hw, -hh, hw, -hh + r);
  shape.lineTo(hw, hh - r);
  shape.quadraticCurveTo(hw, hh, hw - r, hh);
  shape.lineTo(-hw + r, hh);
  shape.quadraticCurveTo(-hw, hh, -hw, hh - r);
  shape.lineTo(-hw, -hh + r);
  shape.quadraticCurveTo(-hw, -hh, -hw + r, -hh);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.004, depth - bevelSize * 2),
    bevelEnabled: true,
    bevelThickness: bevelSize,
    bevelSize,
    bevelSegments,
    curveSegments: 10,
  });
  geo.center();
  return geo;
}

/**
 * Generates a curved panel wrapping horizontally across the front of the cab
 * matching the frontCrown curvature formula above so badges, grille slats, bumper slots,
 * and seams lie perfectly flush with zero gaps!
 */
export function frontCurveZ(x: number, baseZ: number, halfW = 1.22, crown = 0.095): number {
  const xn = THREE.MathUtils.clamp(x / halfW, -1, 1);
  return baseZ + crown * (1 - xn * xn);
}

/**
 * Creates a curved horizontal bar (like Axor grille slats or chrome strips) following frontCurveZ.
 */
export function createCurvedFrontBar(
  width: number,
  height: number,
  thickness: number,
  baseZ: number,
  crown = 0.095,
  halfW = 1.22,
  segments = 24
): THREE.BufferGeometry {
  const h2 = height / 2;
  const t2 = thickness / 2;
  const rings: THREE.Vector3[][] = [];

  for (let i = 0; i <= segments; i++) {
    const x = THREE.MathUtils.lerp(-width / 2, width / 2, i / segments);
    const cz = frontCurveZ(x, baseZ, halfW, crown);
    // Exact Y-up, Z-forward beveled rectangular cross-section ring (ordered to produce outward normals when moving +X)
    const bevel = Math.min(h2, t2) * 0.25;
    rings.push([
      new THREE.Vector3(x, -h2 + bevel, cz - t2),
      new THREE.Vector3(x, h2 - bevel, cz - t2),
      new THREE.Vector3(x, h2, cz - t2 + bevel),
      new THREE.Vector3(x, h2, cz + t2 - bevel),
      new THREE.Vector3(x, h2 - bevel, cz + t2),
      new THREE.Vector3(x, -h2 + bevel, cz + t2),
      new THREE.Vector3(x, -h2, cz + t2 - bevel),
      new THREE.Vector3(x, -h2, cz - t2 + bevel),
    ]);
  }

  return createLoftedGeometry(rings, true, true, true);
}

/**
 * Creates a curved vertical-sweeping plane (like the wrap-around Axor windshield or bumper face strip)
 * aligned with frontCurveZ.
 */
export function createCurvedFrontPlane(
  width: number,
  height: number,
  baseZ: number,
  crown = 0.095,
  halfW = 1.22,
  segX = 24,
  segY = 4
): THREE.PlaneGeometry {
  const geo = new THREE.PlaneGeometry(width, height, segX, segY);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = frontCurveZ(x, baseZ, halfW, crown);
    pos.setZ(i, z);
  }
  geo.computeVertexNormals();
  return geo;
}
