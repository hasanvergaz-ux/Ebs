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

/**
 * Solve 8x8 linear system A*x = b via Gaussian elimination with partial pivoting.
 * Maps a flat DOM rectangle (0,0)-(w,h) exactly onto any projected 3D screen quad!
 */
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

  // Build augmented 8x9 matrix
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

export interface ScreenProjectionResult {
  visible: boolean;
  transform: string;
}

/**
 * Projects a 3D PlaneGeometry mesh (facing local +Z) into an exact CSS matrix3d()
 * perspective transform so a live HTML iframe sits flush on the in-cab CarPlay tablet!
 */
export function projectMeshQuadToCssMatrix3d(
  mesh: THREE.Mesh,
  planeWidth: number,
  planeHeight: number,
  domWidth: number,
  domHeight: number,
  camera: THREE.Camera,
  viewportW: number,
  viewportH: number
): ScreenProjectionResult {
  mesh.updateWorldMatrix(true, false);
  mesh.getWorldQuaternion(_quat);
  _worldNormal.set(0, 0, 1).applyQuaternion(_quat).normalize();
  mesh.getWorldPosition(_worldCenter);
  _toCam.copy(camera.position).sub(_worldCenter);
  const dist = _toCam.length();
  if (dist < 0.05) return { visible: false, transform: '' };
  _toCam.multiplyScalar(1 / dist);

  // Backface cull so iframe hides cleanly when viewed from behind/exterior
  if (_worldNormal.dot(_toCam) < 0.12) {
    return { visible: false, transform: '' };
  }

  const hw = planeWidth * 0.5;
  const hh = planeHeight * 0.5;

  // Local corners facing +Z (viewer faces -Z looking at plane -> +X is viewer's LEFT)
  _corners[0].set(-hw, hh, 0); // Top-Left
  _corners[1].set(hw, hh, 0); // Top-Right
  _corners[2].set(hw, -hh, 0); // Bottom-Right
  _corners[3].set(-hw, -hh, 0); // Bottom-Left

  const dst: [number, number][] = [];
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  for (let i = 0; i < 4; i++) {
    const v = _corners[i].applyMatrix4(mesh.matrixWorld).project(camera);
    if (v.z < -1 || v.z > 1) {
      return { visible: false, transform: '' };
    }
    const sx = (v.x * 0.5 + 0.5) * viewportW;
    const sy = (-v.y * 0.5 + 0.5) * viewportH;
    dst.push([sx, sy]);
    if (sx < minX) minX = sx;
    if (sx > maxX) maxX = sx;
    if (sy < minY) minY = sy;
    if (sy > maxY) maxY = sy;
  }

  // Hide when completely offscreen or way too tiny to see
  if (maxX < 0 || minX > viewportW || maxY < 0 || minY > viewportH) {
    return { visible: false, transform: '' };
  }
  if (maxX - minX < 28 || maxY - minY < 16) {
    return { visible: false, transform: '' };
  }

  const h = solveHomography(domWidth, domHeight, dst);
  if (!h) return { visible: false, transform: '' };

  // Convert 3x3 homography into CSS 4x4 column-major matrix3d (transform-origin: 0 0)
  const matrix = `matrix3d(${h[0]}, ${h[3]}, 0, ${h[6]}, ${h[1]}, ${h[4]}, 0, ${h[7]}, 0, 0, 1, 0, ${h[2]}, ${h[5]}, 0, 1)`;
  return { visible: true, transform: matrix };
}
