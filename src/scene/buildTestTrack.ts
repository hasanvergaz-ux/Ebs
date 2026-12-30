import * as THREE from 'three';
import { blockInteriorLights } from './materials';
import type { TextureBundle } from './textures';

export interface TestTrackHandles {
  group: THREE.Group;
  contactShadowPlane: THREE.Mesh;
  dispose: () => void;
}

export interface SpeedBumpDef {
  xMin: number;
  xMax: number;
  zCenter: number;
  halfLen: number;
  heightLeft: number; // height at xMax (+X side, driver's left)
  heightRight: number; // height at xMin (-X side, driver's right)
}

/**
 * Single source of truth for the Kasis Test Yolu (speed bumps, alternating asymmetric humps,
 * rapid washboard corrugations, and a diagonal ramp) so 3D meshes and 4-wheel suspension match 1:1!
 */
export const BUMP_DEFS: SpeedBumpDef[] = [
  // 1. Two full-width classic yellow-black speed bumps right ahead of starting bay
  { xMin: -3.7, xMax: 3.7, zCenter: 20, halfLen: 1.15, heightLeft: 0.22, heightRight: 0.22 },
  { xMin: -3.7, xMax: 3.7, zCenter: 31, halfLen: 1.15, heightLeft: 0.24, heightRight: 0.24 },

  // 2. Alternating asymmetric left/right humps to clearly test INDEPENDENT wheel suspension!
  { xMin: 0.15, xMax: 3.7, zCenter: 44, halfLen: 1.35, heightLeft: 0.27, heightRight: 0.27 },
  { xMin: -3.7, xMax: -0.15, zCenter: 51, halfLen: 1.35, heightLeft: 0.27, heightRight: 0.27 },
  { xMin: 0.15, xMax: 3.7, zCenter: 58, halfLen: 1.35, heightLeft: 0.27, heightRight: 0.27 },
  { xMin: -3.7, xMax: -0.15, zCenter: 65, halfLen: 1.35, heightLeft: 0.27, heightRight: 0.27 },
  { xMin: 0.15, xMax: 3.7, zCenter: 72, halfLen: 1.35, heightLeft: 0.27, heightRight: 0.27 },
  { xMin: -3.7, xMax: -0.15, zCenter: 79, halfLen: 1.35, heightLeft: 0.27, heightRight: 0.27 },

  // 3. Rapid washboard corrugation set (amortisör & titreşim testi)
  { xMin: -3.7, xMax: 3.7, zCenter: 92, halfLen: 0.92, heightLeft: 0.17, heightRight: 0.17 },
  { xMin: -3.7, xMax: 3.7, zCenter: 97, halfLen: 0.92, heightLeft: 0.17, heightRight: 0.17 },
  { xMin: -3.7, xMax: 3.7, zCenter: 102, halfLen: 0.92, heightLeft: 0.17, heightRight: 0.17 },
  { xMin: -3.7, xMax: 3.7, zCenter: 107, halfLen: 0.92, heightLeft: 0.17, heightRight: 0.17 },
  { xMin: -3.7, xMax: 3.7, zCenter: 112, halfLen: 0.92, heightLeft: 0.17, heightRight: 0.17 },

  // 4. Diagonal asymmetric cross-twist ramp
  { xMin: -3.7, xMax: 3.7, zCenter: 124, halfLen: 1.55, heightLeft: 0.28, heightRight: 0.05 },
];

/**
 * Exact heightfield query matching BUMP_DEFS smoothly with raised-cosine profiles.
 * Used by each of the 4 independent wheel corners in truckPhysics.ts!
 */
export function getGroundHeight(wx: number, wz: number): number {
  let maxY = 0;
  for (let i = 0; i < BUMP_DEFS.length; i++) {
    const b = BUMP_DEFS[i];
    if (wx < b.xMin || wx > b.xMax) continue;
    const dz = Math.abs(wz - b.zCenter);
    if (dz >= b.halfLen) continue;
    const tZ = 0.5 * (1 + Math.cos((Math.PI * dz) / b.halfLen));
    const uX = (wx - b.xMin) / Math.max(0.001, b.xMax - b.xMin);
    const localPeak = b.heightRight + (b.heightLeft - b.heightRight) * uX;
    // Slight smooth side bevel so wheels roll gracefully onto narrow humps
    const edgeDist = Math.min(wx - b.xMin, b.xMax - wx);
    const sideBlend = Math.min(1, edgeDist / 0.16);
    const y = localPeak * tZ * sideBlend;
    if (y > maxY) maxY = y;
  }
  return maxY;
}

/** Create a crisp high-visibility yellow/black chevron striped texture for speed bumps */
function createHazardStripeTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#eab308';
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = '#181a1f';
  for (let x = -64; x < 320; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 24, 0);
    ctx.lineTo(x + 4, 64);
    ctx.lineTo(x - 20, 64);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(3, 1);
  tex.needsUpdate = true;
  return tex;
}

/** Build a smooth raised-cosine 3D speed-bump mesh matching getGroundHeight 1:1 */
function buildSpeedBumpMesh(b: SpeedBumpDef, mat: THREE.Material): THREE.Mesh {
  const width = b.xMax - b.xMin;
  const length = b.halfLen * 2;
  const segX = 12;
  const segZ = 18;
  const geo = new THREE.PlaneGeometry(width, length, segX, segZ);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position as THREE.BufferAttribute;
  const cx = (b.xMin + b.xMax) * 0.5;
  for (let i = 0; i < pos.count; i++) {
    const lx = pos.getX(i);
    const lz = pos.getZ(i);
    const wx = cx + lx;
    const wz = b.zCenter + lz;
    const dz = Math.abs(lz);
    const tZ = 0.5 * (1 + Math.cos((Math.PI * dz) / b.halfLen));
    const uX = (wx - b.xMin) / Math.max(0.001, width);
    const localPeak = b.heightRight + (b.heightLeft - b.heightRight) * uX;
    const edgeDist = Math.min(wx - b.xMin, b.xMax - wx);
    const sideBlend = Math.min(1, edgeDist / 0.14);
    pos.setX(i, wx);
    pos.setY(i, 0.01 + localPeak * tZ * sideBlend);
    pos.setZ(i, wz);
  }
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Vast ETS 2–inspired outdoor asphalt proving ground with a dedicated Kasis Test Yolu
 * (speed bumps, alternating asymmetric humps, washboard set, diagonal ramp),
 * weathered concrete jersey barriers, light poles, skidpad rings, slalom cones, and rolling hills.
 */
export function buildTestTrack(textures: TextureBundle): TestTrackHandles {
  const group = new THREE.Group();
  group.name = 'ProvingGround';

  const groundGeo = new THREE.PlaneGeometry(1600, 1600);
  const groundMat = blockInteriorLights(
    new THREE.MeshStandardMaterial({
      map: textures.asphaltMap,
      bumpMap: textures.asphaltBump,
      bumpScale: 0.005,
      roughnessMap: textures.asphaltRough,
      roughness: 0.92,
      metalness: 0.03,
    })
  );
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  group.add(ground);

  const paintMat = blockInteriorLights(
    new THREE.MeshStandardMaterial({
      color: 0xe3e7eb,
      roughness: 0.86,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -2,
    })
  );
  const yellowPaintMat = blockInteriorLights(
    new THREE.MeshStandardMaterial({
      color: 0xd99b26,
      roughness: 0.86,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -3,
    })
  );

  // === DEDICATED KASİS TEST YOLU (Independent Suspension Course!) ===
  const stripeTex = createHazardStripeTexture();
  const bumpMat = blockInteriorLights(
    new THREE.MeshStandardMaterial({
      map: stripeTex,
      roughness: 0.72,
      metalness: 0.08,
    })
  );
  BUMP_DEFS.forEach((b) => {
    group.add(buildSpeedBumpMesh(b, bumpMat));
  });

  // Ground painted warning sign directly ahead of the truck at z=12
  const kasisSign = new THREE.Mesh(
    new THREE.PlaneGeometry(5.8, 2.9),
    blockInteriorLights(
      new THREE.MeshStandardMaterial({
        map: textures.kasisSignMap,
        transparent: true,
        roughness: 0.82,
        polygonOffset: true,
        polygonOffsetFactor: -3,
        polygonOffsetUnits: -4,
      })
    )
  );
  kasisSign.rotation.x = -Math.PI / 2;
  kasisSign.rotation.z = Math.PI; // Readable looking forward toward +Z from cab!
  kasisSign.position.set(0, 0.032, 12.2);
  group.add(kasisSign);

  // Side hazard marker bollards flanking the Kasis Test Yolu
  const bollardGeo = new THREE.CylinderGeometry(0.08, 0.09, 0.92, 10);
  bollardGeo.translate(0, 0.46, 0);
  const bollardMat = blockInteriorLights(
    new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.45 })
  );
  const bollardPositions: [number, number][] = [];
  [20, 31, 44, 51, 58, 65, 72, 79, 92, 102, 112, 124].forEach((bz) => {
    bollardPositions.push([4.35, bz]);
    bollardPositions.push([-4.35, bz]);
  });
  const bollards = new THREE.InstancedMesh(bollardGeo, bollardMat, bollardPositions.length);
  const dummy = new THREE.Object3D();
  bollardPositions.forEach(([bx, bz], i) => {
    dummy.position.set(bx, 0, bz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    bollards.setMatrixAt(i, dummy.matrix);
  });
  bollards.castShadow = false;
  bollards.instanceMatrix.needsUpdate = true;
  bollards.computeBoundingSphere();
  group.add(bollards);

  // Concentric calibration skidpad rings
  [18, 42, 78, 138].forEach((radius, idx) => {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(radius - 0.14, radius + 0.14, 112),
      idx === 1 ? yellowPaintMat : paintMat
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.014;
    ring.receiveShadow = true;
    group.add(ring);
  });

  // Acceleration lane markings
  [-3.8, 3.8].forEach((lx) => {
    const line = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 440), paintMat);
    line.rotation.x = -Math.PI / 2;
    line.position.set(lx, 0.02, 40);
    line.receiveShadow = true;
    group.add(line);
  });

  const dashGeo = new THREE.PlaneGeometry(0.16, 4.5);
  const dashCount = 46;
  const dashInst = new THREE.InstancedMesh(dashGeo, yellowPaintMat, dashCount);
  for (let i = 0; i < dashCount; i++) {
    dummy.position.set(0, 0.026, -145 + i * 10);
    dummy.rotation.set(-Math.PI / 2, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    dashInst.setMatrixAt(i, dummy.matrix);
  }
  dashInst.instanceMatrix.needsUpdate = true;
  dashInst.computeBoundingSphere();
  group.add(dashInst);

  // Starting bay outline
  const bayEdgeL = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 9), paintMat);
  bayEdgeL.rotation.x = -Math.PI / 2;
  bayEdgeL.position.set(2.15, 0.026, 0);
  const bayEdgeR = bayEdgeL.clone();
  bayEdgeR.position.x = -2.15;
  const bayStop = new THREE.Mesh(new THREE.PlaneGeometry(4.46, 0.2), paintMat);
  bayStop.rotation.x = -Math.PI / 2;
  bayStop.position.set(0, 0.026, 4.5);
  group.add(bayEdgeL, bayEdgeR, bayStop);

  // Slalom rubber cones (InstancedMesh)
  const conePositions: [number, number][] = [];
  for (let i = 0; i < 8; i++) {
    conePositions.push([-16, 20 + i * 14]);
  }
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    conePositions.push([Math.cos(a) * 138, Math.sin(a) * 138]);
  }
  const coneGeo = new THREE.ConeGeometry(0.24, 0.72, 12);
  coneGeo.translate(0, 0.36, 0);
  const coneMat = blockInteriorLights(
    new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.65 })
  );
  const coneBaseGeo = new THREE.BoxGeometry(0.46, 0.06, 0.46);
  coneBaseGeo.translate(0, 0.03, 0);
  const coneBaseMat = blockInteriorLights(
    new THREE.MeshStandardMaterial({ color: 0x1b1e23, roughness: 0.85 })
  );
  const coneStripeGeo = new THREE.CylinderGeometry(0.115, 0.145, 0.16, 12);
  coneStripeGeo.translate(0, 0.44, 0);
  const coneStripeMat = blockInteriorLights(
    new THREE.MeshStandardMaterial({ color: 0xf4f6f8, roughness: 0.35 })
  );

  const cones = new THREE.InstancedMesh(coneGeo, coneMat, conePositions.length);
  const bases = new THREE.InstancedMesh(coneBaseGeo, coneBaseMat, conePositions.length);
  const stripes = new THREE.InstancedMesh(coneStripeGeo, coneStripeMat, conePositions.length);
  cones.castShadow = false;
  conePositions.forEach(([x, z], i) => {
    dummy.position.set(x, 0, z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    cones.setMatrixAt(i, dummy.matrix);
    bases.setMatrixAt(i, dummy.matrix);
    stripes.setMatrixAt(i, dummy.matrix);
  });
  cones.instanceMatrix.needsUpdate = true;
  bases.instanceMatrix.needsUpdate = true;
  stripes.instanceMatrix.needsUpdate = true;
  cones.computeBoundingSphere();
  bases.computeBoundingSphere();
  stripes.computeBoundingSphere();
  group.add(cones, bases, stripes);

  // Precast concrete jersey barriers far out at R=244m
  const barrierShape = new THREE.Shape();
  barrierShape.moveTo(-0.34, 0);
  barrierShape.lineTo(0.34, 0);
  barrierShape.lineTo(0.24, 0.28);
  barrierShape.lineTo(0.14, 1.05);
  barrierShape.lineTo(-0.14, 1.05);
  barrierShape.lineTo(-0.24, 0.28);
  barrierShape.closePath();
  const barrierGeo = new THREE.ExtrudeGeometry(barrierShape, {
    depth: 9.2,
    bevelEnabled: false,
  });
  barrierGeo.center();
  barrierGeo.translate(0, 0.525, 0);
  const barrierMat = blockInteriorLights(
    new THREE.MeshStandardMaterial({
      map: textures.concreteMap,
      roughness: 0.9,
    })
  );
  const barrierCount = 64;
  const barriers = new THREE.InstancedMesh(barrierGeo, barrierMat, barrierCount);
  for (let i = 0; i < barrierCount; i++) {
    const a = (i / barrierCount) * Math.PI * 2;
    const r = 244;
    dummy.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
    dummy.rotation.set(0, -a, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    barriers.setMatrixAt(i, dummy.matrix);
  }
  barriers.instanceMatrix.needsUpdate = true;
  barriers.computeBoundingSphere();
  group.add(barriers);

  // Galvanized steel light poles
  const poleMat = blockInteriorLights(
    new THREE.MeshStandardMaterial({
      color: 0x8b949e,
      roughness: 0.42,
      metalness: 0.78,
    })
  );
  const poleGeo = new THREE.CylinderGeometry(0.08, 0.14, 11.5, 10);
  poleGeo.translate(0, 5.75, 0);
  const armGeo = new THREE.BoxGeometry(0.14, 0.14, 2.2);
  const polePositions: [number, number, number][] = [];
  for (let i = -3; i <= 3; i++) {
    polePositions.push([18, i * 48, -Math.PI / 2]);
    polePositions.push([-32, i * 48, Math.PI / 2]);
  }
  const poles = new THREE.InstancedMesh(poleGeo, poleMat, polePositions.length);
  const arms = new THREE.InstancedMesh(armGeo, poleMat, polePositions.length);
  polePositions.forEach(([x, z, rot], i) => {
    dummy.position.set(x, 0, z);
    dummy.rotation.set(0, rot, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    poles.setMatrixAt(i, dummy.matrix);

    dummy.position.set(x + Math.sin(rot) * 1.0, 11.4, z + Math.cos(rot) * 1.0);
    dummy.updateMatrix();
    arms.setMatrixAt(i, dummy.matrix);
  });
  poles.instanceMatrix.needsUpdate = true;
  arms.instanceMatrix.needsUpdate = true;
  poles.computeBoundingSphere();
  arms.computeBoundingSphere();
  group.add(poles, arms);

  // Distant atmospheric rolling hills
  const hillMat = blockInteriorLights(
    new THREE.MeshStandardMaterial({
      color: 0x5c6670,
      roughness: 0.96,
      metalness: 0.02,
    })
  );
  const hillGeo = new THREE.ConeGeometry(92, 42, 11);
  hillGeo.translate(0, 15, 0);
  const hillCount = 26;
  const hills = new THREE.InstancedMesh(hillGeo, hillMat, hillCount);
  const tint = new THREE.Color();
  for (let i = 0; i < hillCount; i++) {
    const a = (i / hillCount) * Math.PI * 2 + 0.08;
    const dist = 360 + (i % 3) * 65;
    const sx = 1.25 + (i % 4) * 0.45;
    const sy = 0.65 + (i % 5) * 0.28;
    dummy.position.set(Math.cos(a) * dist, -4, Math.sin(a) * dist);
    dummy.rotation.set(0, a * 1.7, 0);
    dummy.scale.set(sx, sy, sx * 0.9);
    dummy.updateMatrix();
    hills.setMatrixAt(i, dummy.matrix);
    tint.setHSL(0.58, 0.1, 0.34 + (i % 4) * 0.04);
    hills.setColorAt(i, tint);
  }
  hills.instanceMatrix.needsUpdate = true;
  if (hills.instanceColor) hills.instanceColor.needsUpdate = true;
  hills.computeBoundingSphere();
  group.add(hills);

  // Tight soft contact shadow plane directly beneath truck
  const contactShadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(4.2, 8.0),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.72,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -5,
    })
  );
  contactShadowPlane.rotation.x = -Math.PI / 2;
  contactShadowPlane.position.y = 0.038;
  group.add(contactShadowPlane);

  return {
    group,
    contactShadowPlane,
    dispose: () => {
      stripeTex.dispose();
      group.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry.dispose();
          if (Array.isArray(m.material)) {
            m.material.forEach((mat) => mat.dispose());
          } else {
            m.material.dispose();
          }
        }
      });
    },
  };
}
