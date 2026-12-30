import * as THREE from 'three';
import { getGroundHeight } from './buildTestTrack';
import type { DriveMode, DrivingInput } from './types';

export interface TruckPhysicsState {
  x: number;
  z: number;
  heading: number; // radians, 0 = facing +Z
  speedMs: number; // signed forward speed (m/s)
  steerAngle: number; // radians (+ = left/+X)
  steeringWheelDeg: number; // -450..+450 (900° lock-to-lock, + = right CW)
  wheelSpin: number; // radians
  rpm: number;
  gear: number; // -1 = R, 0 = N, 1..12
  driveMode: DriveMode;
  throttle: number; // 0..1
  brake: number; // 0..1
  clutch: number; // 0..1
  parkingBrake: boolean;
  // Independent 4-wheel suspension: [FL, FR, RL, RR]
  wheelGroundY: [number, number, number, number];
  wheelOffsetY: [number, number, number, number];
  wheelVelY: [number, number, number, number];
  // Separate chassis + floating air-suspended cab kinematics
  chassisHeaveY: number;
  chassisHeaveVel: number;
  chassisPitch: number;
  chassisPitchVel: number;
  chassisRoll: number;
  chassisRollVel: number;
  cabPitch: number;
  cabPitchVel: number;
  cabRoll: number;
  cabRollVel: number;
  shiftKickTimer: number;
  odometerKm: number;
  fuelPct: number;
  coolantTempC: number;
  airPressureBar: number;
}

const WHEELBASE = 3.6; // meters (front z=+1.45, rear z=-2.15)
const TIRE_RADIUS = 0.52;
const MAX_STEER_LOW_SPEED = 0.58; // ~33 deg
const MAX_STEER_HIGH_SPEED = 0.16; // ~9 deg
const MAX_SPEED_FWD_MS = 27.2; // ~98 km/h bobtail governor
const MAX_SPEED_REV_MS = -7.5; // ~27 km/h reverse
const IDLE_RPM = 620;

// Speed thresholds (km/h) for 12-speed simulated Telligent shifting
const GEAR_MAX_KMH = [0, 8, 13, 19, 26, 34, 43, 53, 64, 74, 83, 91, 102];

export function createInitialPhysicsState(): TruckPhysicsState {
  return {
    x: 0,
    z: 0,
    heading: 0,
    speedMs: 0,
    steerAngle: 0,
    steeringWheelDeg: 0,
    wheelSpin: 0,
    rpm: IDLE_RPM,
    gear: 1,
    driveMode: 'D',
    throttle: 0,
    brake: 0,
    clutch: 0,
    parkingBrake: true,
    wheelGroundY: [0, 0, 0, 0],
    wheelOffsetY: [0, 0, 0, 0],
    wheelVelY: [0, 0, 0, 0],
    chassisHeaveY: 0,
    chassisHeaveVel: 0,
    chassisPitch: 0,
    chassisPitchVel: 0,
    chassisRoll: 0,
    chassisRollVel: 0,
    cabPitch: 0,
    cabPitchVel: 0,
    cabRoll: 0,
    cabRollVel: 0,
    shiftKickTimer: 0,
    odometerKm: 412850,
    fuelPct: 78,
    coolantTempC: 86,
    airPressureBar: 8.4,
  };
}

export function stepTruckPhysics(
  state: TruckPhysicsState,
  input: DrivingInput,
  dt: number
): void {
  const clampedDt = Math.min(dt, 0.05);
  const absSpeedMs = Math.abs(state.speedMs);
  const absSpeedKmh = absSpeedMs * 3.6;

  // Throttle & brake pedal smoothing (heavy diesel pedal response)
  let targetThrottle = 0;
  let targetBrake = 0;
  let driveDir = 0; // +1 fwd, -1 rev

  const gasMag =
    input.throttleAnalog != null
      ? THREE.MathUtils.clamp(input.throttleAnalog, 0, 1)
      : input.forward
        ? 1
        : 0;
  const brakeMag =
    input.brakeAnalog != null
      ? THREE.MathUtils.clamp(input.brakeAnalog, 0, 1)
      : input.backward
        ? 1
        : 0;

  if (brakeMag > 0.02) {
    targetBrake = brakeMag;
  }
  if (gasMag > 0.02 && brakeMag <= 0.05) {
    if (state.driveMode === 'D') {
      if (state.speedMs < -0.5) {
        targetBrake = Math.max(targetBrake, gasMag);
      } else {
        targetThrottle = gasMag;
        driveDir = 1;
      }
    } else if (state.driveMode === 'R') {
      if (state.speedMs > 0.5) {
        targetBrake = Math.max(targetBrake, gasMag);
      } else {
        targetThrottle = gasMag * 0.78;
        driveDir = -1;
      }
    } else {
      // Neutral: allow revving engine freely without driving wheels
      targetThrottle = gasMag;
      driveDir = 0;
    }
  }

  // If user tries to drive while parking brake is on, gently auto-release only on explicit button;
  // otherwise keep held so parking brake feels real!
  state.throttle = THREE.MathUtils.damp(state.throttle, targetThrottle, 5.5, clampedDt);
  state.brake = THREE.MathUtils.damp(state.brake, targetBrake, 8.0, clampedDt);

  // Speed-sensitive steering lock (turns tightly in yards, stays calm at highway speed)
  const steerFactor = THREE.MathUtils.clamp(1 - absSpeedKmh / 95, 0.0, 1.0);
  const maxSteer = THREE.MathUtils.lerp(MAX_STEER_HIGH_SPEED, MAX_STEER_LOW_SPEED, steerFactor);

  if (input.steeringWheelDeg != null) {
    const clampedWheelDeg = THREE.MathUtils.clamp(input.steeringWheelDeg, -450, 450);
    // Turning CW (+) = steer right (-steerAngle), CCW (-) = steer left (+steerAngle)
    const wheelNorm = -clampedWheelDeg / 450;
    const targetSteer = wheelNorm * maxSteer;
    state.steerAngle = THREE.MathUtils.damp(state.steerAngle, targetSteer, 14.0, clampedDt);
    state.steeringWheelDeg = THREE.MathUtils.damp(state.steeringWheelDeg, clampedWheelDeg, 18.0, clampedDt);
  } else {
    const steerInput = (input.left ? 1 : 0) - (input.right ? 1 : 0);
    const targetSteer = steerInput * maxSteer;
    const steerRate = steerInput !== 0 ? 3.2 : 4.2;
    state.steerAngle = THREE.MathUtils.damp(state.steerAngle, targetSteer, steerRate, clampedDt);
    const targetWheelDeg = -THREE.MathUtils.clamp(state.steerAngle / Math.max(maxSteer, 0.05), -1, 1) * 450;
    state.steeringWheelDeg = THREE.MathUtils.damp(state.steeringWheelDeg, targetWheelDeg, 10.0, clampedDt);
  }

  // Determine longitudinal acceleration
  let accel = 0;
  if (state.parkingBrake || input.handbrake) {
    // Strong pneumatic spring brake hold
    const holdDecel = 9.5;
    if (Math.abs(state.speedMs) < holdDecel * clampedDt) {
      accel = -state.speedMs / Math.max(clampedDt, 0.001);
    } else {
      accel = -Math.sign(state.speedMs) * holdDecel;
    }
    state.brake = Math.max(state.brake, input.handbrake ? 1 : 0.35);
  } else {
    // Propulsion force (strong low-end bobtail tractor pull)
    if (driveDir === 1 && state.speedMs < MAX_SPEED_FWD_MS) {
      const govScale = THREE.MathUtils.clamp((MAX_SPEED_FWD_MS - state.speedMs) / 4.0, 0.15, 1.0);
      const lowTorque = state.speedMs < 10 ? 1.15 : 0.82;
      accel += state.throttle * 4.4 * lowTorque * govScale;
    } else if (driveDir === -1 && state.speedMs > MAX_SPEED_REV_MS) {
      accel -= state.throttle * 2.8;
    }

    // Service air brakes
    if (state.brake > 0.02 && absSpeedMs > 0.05) {
      accel -= Math.sign(state.speedMs) * state.brake * 8.2;
    }

    // Natural rolling resistance + aerodynamic drag of high-roof cab
    const rolling = Math.sign(state.speedMs) * 0.24 * Math.min(1, absSpeedMs * 1.5);
    const aero = 0.0019 * state.speedMs * Math.abs(state.speedMs);
    accel -= rolling + aero;
  }

  const prevSpeed = state.speedMs;
  state.speedMs += accel * clampedDt;
  if (Math.abs(state.speedMs) < 0.04 && targetThrottle === 0) {
    state.speedMs = 0;
  }
  state.speedMs = THREE.MathUtils.clamp(state.speedMs, MAX_SPEED_REV_MS, MAX_SPEED_FWD_MS);

  const realAccel = (state.speedMs - prevSpeed) / Math.max(clampedDt, 0.001);

  // Bicycle kinematics (rear axle driven, front wheels steer)
  const angularVel = (state.speedMs / WHEELBASE) * Math.tan(state.steerAngle);
  state.heading += angularVel * clampedDt;
  const vx = Math.sin(state.heading) * state.speedMs;
  const vz = Math.cos(state.heading) * state.speedMs;
  state.x += vx * clampedDt;
  state.z += vz * clampedDt;

  // Keep truck softly inside expansive proving ground bounds (radius 240m)
  const distFromCenter = Math.hypot(state.x, state.z);
  if (distFromCenter > 240) {
    const scale = 240 / distFromCenter;
    state.x *= scale;
    state.z *= scale;
    state.speedMs *= 0.85;
  }

  // Wheel rotation
  state.wheelSpin += (state.speedMs * clampedDt) / TIRE_RADIUS;

  // Automatic R / N / D transmission (smooth 12-speed auto-shifting in D)
  const prevGear = state.gear;
  if (state.driveMode === 'N') {
    state.gear = 0;
  } else if (state.driveMode === 'R') {
    state.gear = -1;
  } else {
    const spdKmh = Math.max(0, state.speedMs * 3.6);
    let g = 1;
    while (g < 12 && spdKmh > GEAR_MAX_KMH[g] * 0.92) {
      g++;
    }
    state.gear = g;
  }

  if (state.gear !== prevGear && state.gear > 0 && state.speedMs > 0.4) {
    state.shiftKickTimer = 0.28;
    state.clutch = 1;
  } else {
    state.shiftKickTimer = Math.max(0, state.shiftKickTimer - clampedDt);
    state.clutch = THREE.MathUtils.damp(state.clutch, 0, 7, clampedDt);
  }

  // Realistic OM457LA RPM curve (620 idle, shifts around 1850-2100 RPM)
  let targetRpm = IDLE_RPM;
  if ((state.parkingBrake || state.driveMode === 'N') && state.throttle > 0.05) {
    // Allow revving engine in neutral or with parking brake engaged
    targetRpm = IDLE_RPM + state.throttle * 1450;
  } else if (state.gear === -1) {
    targetRpm = IDLE_RPM + (Math.abs(state.speedMs) / 7.5) * 1350 + state.throttle * 160;
  } else if (state.gear > 0) {
    const gMin = GEAR_MAX_KMH[state.gear - 1];
    const gMax = GEAR_MAX_KMH[state.gear];
    const ratio = THREE.MathUtils.clamp(
      (Math.max(0, state.speedMs * 3.6) - gMin * 0.65) / Math.max(1, gMax - gMin * 0.65),
      0,
      1
    );
    targetRpm =
      state.speedMs < 0.3 && state.throttle < 0.05
        ? IDLE_RPM
        : 980 + ratio * 1020 + state.throttle * 180;
  }
  // Subtle diesel idle pulse
  const idleShake = Math.sin(performance.now() * 0.045) * 10;
  state.rpm = THREE.MathUtils.damp(state.rpm, targetRpm + idleShake, 6.5, clampedDt);

  // Subtle odometer & operating vitals drift
  state.odometerKm += (Math.abs(state.speedMs) * clampedDt) / 1000;
  const targetTemp = 86 + Math.min(8, state.throttle * 4 + (absSpeedKmh / 100) * 4);
  state.coolantTempC = THREE.MathUtils.damp(state.coolantTempC, targetTemp, 0.2, clampedDt);
  const targetAir = state.brake > 0.3 ? 7.7 : 8.5;
  state.airPressureBar = THREE.MathUtils.damp(state.airPressureBar, targetAir, 0.5, clampedDt);

  // === INDEPENDENT 4-WHEEL SUSPENSION OVER SPEED BUMPS ===
  // Wheel local coords matching buildAxorExterior.ts: FL(+1.04,+1.45), FR(-1.04,+1.45), RL(+0.92,-2.15), RR(-0.92,-2.15)
  const cosH = Math.cos(state.heading);
  const sinH = Math.sin(state.heading);
  const wheelCoords: [number, number][] = [
    [1.04, 1.45],
    [-1.04, 1.45],
    [0.92, -2.15],
    [-0.92, -2.15],
  ];
  const tireSpringK = 140.0;
  const tireDamperC = 17.5;
  for (let i = 0; i < 4; i++) {
    const [lx, lz] = wheelCoords[i];
    const wx = state.x + lx * cosH + lz * sinH;
    const wz = state.z - lx * sinH + lz * cosH;
    const groundY = getGroundHeight(wx, wz);
    state.wheelGroundY[i] = groundY;

    // Fast unsprung tire response hugs each bump independently; stays clamped to ground surface
    const force = (groundY - state.wheelOffsetY[i]) * tireSpringK - state.wheelVelY[i] * tireDamperC;
    state.wheelVelY[i] += force * clampedDt;
    state.wheelOffsetY[i] += state.wheelVelY[i] * clampedDt;
    // Prevent tire from sinking visibly below solid speed-bump crest
    if (state.wheelOffsetY[i] < groundY - 0.025) {
      state.wheelOffsetY[i] = groundY - 0.025;
      if (state.wheelVelY[i] < 0) state.wheelVelY[i] *= -0.15;
    }
    state.wheelOffsetY[i] = THREE.MathUtils.clamp(state.wheelOffsetY[i], -0.12, 0.36);
  }

  const [flY, frY, rlY, rrY] = state.wheelOffsetY;
  const avgWheelY = (flY + frY + rlY + rrY) * 0.25;
  const avgFrontY = (flY + frY) * 0.5;
  const avgRearY = (rlY + rrY) * 0.5;
  const avgLeftY = (flY + rlY) * 0.5;
  const avgRightY = (frY + rrY) * 0.5;

  // Sprung chassis heave spring-damper (absorbs bumps smoothly like leaf + air springs)
  const prevHeaveVel = state.chassisHeaveVel;
  const heaveSpringK = 42.0;
  const heaveDamperC = 8.4;
  const heaveAcc = (avgWheelY - state.chassisHeaveY) * heaveSpringK - state.chassisHeaveVel * heaveDamperC;
  state.chassisHeaveVel += heaveAcc * clampedDt;
  state.chassisHeaveY = THREE.MathUtils.clamp(
    state.chassisHeaveY + state.chassisHeaveVel * clampedDt,
    -0.14,
    0.34
  );
  const bumpVerticalJerk = THREE.MathUtils.clamp(
    (state.chassisHeaveVel - prevHeaveVel) / Math.max(clampedDt, 0.004),
    -18,
    18
  );

  // Chassis pitch & roll combine independent road bump geometry + acceleration dive / cornering lean
  const lateralAccel = state.speedMs * angularVel;
  const roadPitch = Math.atan2(avgRearY - avgFrontY, WHEELBASE);
  const roadRoll = Math.atan2(avgLeftY - avgRightY, 1.96);

  const prevChassisPitch = state.chassisPitch;
  const prevChassisRoll = state.chassisRoll;

  const targetChassisPitch = THREE.MathUtils.clamp(
    roadPitch + -realAccel * 0.0042,
    -0.16,
    0.16
  );
  const chassisPitchAcc =
    (targetChassisPitch - state.chassisPitch) * 48.0 - state.chassisPitchVel * 9.2;
  state.chassisPitchVel += chassisPitchAcc * clampedDt;
  state.chassisPitch = THREE.MathUtils.clamp(
    state.chassisPitch + state.chassisPitchVel * clampedDt,
    -0.18,
    0.18
  );

  const targetChassisRoll = THREE.MathUtils.clamp(
    roadRoll + lateralAccel * 0.0075,
    -0.19,
    0.19
  );
  const chassisRollAcc =
    (targetChassisRoll - state.chassisRoll) * 44.0 - state.chassisRollVel * 8.6;
  state.chassisRollVel += chassisRollAcc * clampedDt;
  state.chassisRoll = THREE.MathUtils.clamp(
    state.chassisRoll + state.chassisRollVel * clampedDt,
    -0.2,
    0.2
  );

  // Signature Mercedes Axor AIR-SUSPENDED FLOATING CAB secondary spring-damper physics!
  const chassisPitchRate = (state.chassisPitch - prevChassisPitch) / Math.max(clampedDt, 0.004);
  const chassisRollRate = (state.chassisRoll - prevChassisRoll) / Math.max(clampedDt, 0.004);
  const targetCabPitch = THREE.MathUtils.clamp(
    -realAccel * 0.011 - bumpVerticalJerk * 0.0028 - chassisPitchRate * 0.04,
    -0.11,
    0.11
  );
  const targetCabRoll = THREE.MathUtils.clamp(
    lateralAccel * 0.015 - chassisRollRate * 0.055,
    -0.12,
    0.12
  );
  const springK = 26.0;
  const damperC = 5.6;

  const pitchAcc = (targetCabPitch - state.cabPitch) * springK - state.cabPitchVel * damperC;
  state.cabPitchVel += pitchAcc * clampedDt;
  state.cabPitch += state.cabPitchVel * clampedDt;

  const rollAcc = (targetCabRoll - state.cabRoll) * springK - state.cabRollVel * damperC;
  state.cabRollVel += rollAcc * clampedDt;
  state.cabRoll += state.cabRollVel * clampedDt;
}
