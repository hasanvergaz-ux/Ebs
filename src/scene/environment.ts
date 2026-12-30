import * as THREE from 'three';
import type { LightingMode } from './types';

export interface SkyEnvironmentHandles {
  skyDome: THREE.Mesh;
  uniforms: {
    uTopColor: { value: THREE.Color };
    uHorizonColor: { value: THREE.Color };
    uGroundColor: { value: THREE.Color };
    uSunColor: { value: THREE.Color };
    uSunDir: { value: THREE.Vector3 };
    uCloudIntensity: { value: number };
    uTime: { value: number };
  };
  applyMode: (mode: LightingMode) => { sunPos: THREE.Vector3; fogColor: number };
  bakeEnvMap: (renderer: THREE.WebGLRenderer, mode: LightingMode) => THREE.WebGLRenderTarget;
  dispose: () => void;
}

const SKY_VERT = /* glsl */ `
  varying vec3 vWorldDir;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldDir = normalize(position);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const SKY_FRAG = /* glsl */ `
  uniform vec3 uTopColor;
  uniform vec3 uHorizonColor;
  uniform vec3 uGroundColor;
  uniform vec3 uSunColor;
  uniform vec3 uSunDir;
  uniform float uCloudIntensity;
  uniform float uTime;
  varying vec3 vWorldDir;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash(i);
    float b = hash(i + vec2(1.0, 0.0));
    float c = hash(i + vec2(0.0, 1.0));
    float d = hash(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 3; i++) {
      v += a * noise(p);
      p *= 2.04;
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec3 dir = normalize(vWorldDir);
    float h = dir.y;

    // Sky vertical atmospheric gradient
    vec3 col;
    if (h >= 0.0) {
      float t = pow(clamp(h, 0.0, 1.0), 0.58);
      col = mix(uHorizonColor, uTopColor, t);

      // Soft realistic layered overcast-fairweather clouds (classic European ETS 2 sky!)
      if (h > 0.03) {
        vec2 uv = dir.xz / (h + 0.16) * 1.45 + vec2(uTime * 0.008, uTime * 0.003);
        float c1 = fbm(uv);
        float c2 = fbm(uv * 2.1 + 3.4);
        float clouds = smoothstep(0.42, 0.78, c1 * 0.72 + c2 * 0.28);
        float horizonFade = smoothstep(0.03, 0.24, h);
        vec3 cloudLit = mix(uHorizonColor * 1.08, vec3(1.0, 0.99, 0.97), 0.65);
        vec3 cloudShadow = mix(uTopColor * 0.76, uHorizonColor * 0.85, 0.5);
        vec3 cloudCol = mix(cloudShadow, cloudLit, smoothstep(0.4, 0.85, c2));
        col = mix(col, cloudCol, clouds * horizonFade * uCloudIntensity);
      }
    } else {
      float t = pow(clamp(-h, 0.0, 1.0), 0.45);
      col = mix(uHorizonColor, uGroundColor, t);
    }

    // Soft atmospheric Mie forward scattering glow (no hard round disc ball)
    float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
    float sunHalo = pow(sunDot, 12.0) * 0.22;
    col += uSunColor * sunHalo;

    // Subtle crisp horizon haze band
    float haze = exp(-abs(h) * 14.0) * 0.22;
    col = mix(col, uHorizonColor, haze);

    gl_FragColor = vec4(col, 1.0);
  }
`;

export function createSkyEnvironment(): SkyEnvironmentHandles {
  const uniforms = {
    uTopColor: { value: new THREE.Color(0x4b7cb0) },
    uHorizonColor: { value: new THREE.Color(0xcad8e5) },
    uGroundColor: { value: new THREE.Color(0x3a3e42) },
    uSunColor: { value: new THREE.Color(0xfff1d4) },
    uSunDir: { value: new THREE.Vector3(0.48, 0.52, 0.62).normalize() },
    uCloudIntensity: { value: 0.68 },
    uTime: { value: 0 },
  };

  const skyGeo = new THREE.SphereGeometry(620, 32, 20);
  const skyMat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: SKY_VERT,
    fragmentShader: SKY_FRAG,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });

  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  skyDome.name = 'SkyDome';
  skyDome.frustumCulled = false;
  skyDome.renderOrder = -1000;

  const applyMode = (mode: LightingMode) => {
    if (mode === 'day') {
      uniforms.uTopColor.value.setHex(0x4274aa);
      uniforms.uHorizonColor.value.setHex(0xc9d6e3);
      uniforms.uGroundColor.value.setHex(0x3c4045);
      uniforms.uSunColor.value.setHex(0xfff3d6);
      uniforms.uSunDir.value.set(0.55, 0.48, 0.68).normalize();
      uniforms.uCloudIntensity.value = 0.72;
      return { sunPos: new THREE.Vector3(24, 21, 26), fogColor: 0xc5d2df };
    } else if (mode === 'sunset') {
      uniforms.uTopColor.value.setHex(0x283f6b);
      uniforms.uHorizonColor.value.setHex(0xe59c6a);
      uniforms.uGroundColor.value.setHex(0x332b29);
      uniforms.uSunColor.value.setHex(0xffb468);
      uniforms.uSunDir.value.set(-0.78, 0.16, 0.52).normalize();
      uniforms.uCloudIntensity.value = 0.62;
      return { sunPos: new THREE.Vector3(-36, 9, 22), fogColor: 0xd9966a };
    } else {
      uniforms.uTopColor.value.setHex(0x09111f);
      uniforms.uHorizonColor.value.setHex(0x1b293f);
      uniforms.uGroundColor.value.setHex(0x0d1015);
      uniforms.uSunColor.value.setHex(0x88aad9);
      uniforms.uSunDir.value.set(0.4, 0.45, 0.7).normalize();
      uniforms.uCloudIntensity.value = 0.35;
      return { sunPos: new THREE.Vector3(16, 22, 22), fogColor: 0x162235 };
    }
  };

  /**
   * Bakes a physically accurate outdoor reflection environment map from our procedural sky dome + ground
   * so chrome Mercedes stars, clearcoat white paint, windshield glass, and side mirrors reflect a REAL horizon!
   */
  const bakeEnvMap = (renderer: THREE.WebGLRenderer, mode: LightingMode): THREE.WebGLRenderTarget => {
    applyMode(mode);
    const envScene = new THREE.Scene();
    const bakeSkyGeo = new THREE.SphereGeometry(20, 24, 16);
    const bakeSkyMat = new THREE.ShaderMaterial({
      uniforms: {
        uTopColor: { value: uniforms.uTopColor.value.clone() },
        uHorizonColor: { value: uniforms.uHorizonColor.value.clone() },
        uGroundColor: { value: uniforms.uGroundColor.value.clone() },
        uSunColor: { value: uniforms.uSunColor.value.clone() },
        uSunDir: { value: uniforms.uSunDir.value.clone() },
        uCloudIntensity: { value: uniforms.uCloudIntensity.value },
        uTime: { value: 0 },
      },
      vertexShader: SKY_VERT,
      fragmentShader: SKY_FRAG,
      side: THREE.BackSide,
    });
    const bakeSky = new THREE.Mesh(bakeSkyGeo, bakeSkyMat);
    envScene.add(bakeSky);

    // Add bright subtle overhead soft bounce panel so upward-facing clearcoat catches clean highlights
    const bouncePanel = new THREE.Mesh(
      new THREE.PlaneGeometry(18, 18),
      new THREE.MeshBasicMaterial({
        color: mode === 'night' ? 0x2c3c55 : mode === 'sunset' ? 0xffd7b0 : 0xffffff,
        side: THREE.DoubleSide,
      })
    );
    bouncePanel.position.set(0, 12, 0);
    bouncePanel.rotation.x = Math.PI / 2;
    envScene.add(bouncePanel);

    const pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();
    const rt = pmrem.fromScene(envScene, 0.025);
    pmrem.dispose();
    bakeSkyGeo.dispose();
    bakeSkyMat.dispose();
    bouncePanel.geometry.dispose();
    (bouncePanel.material as THREE.Material).dispose();
    return rt;
  };

  return {
    skyDome,
    uniforms,
    applyMode,
    bakeEnvMap,
    dispose: () => {
      skyGeo.dispose();
      skyMat.dispose();
    },
  };
}
