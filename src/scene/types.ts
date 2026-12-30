export type CameraMode =
  | 'orbit'
  | 'interior'
  | 'chase'
  | 'front'
  | 'rear'
  | 'cabinDetail'
  | 'walk'
  | 'bed'
  | 'ground';

export type LightingMode = 'day' | 'sunset' | 'night';

export type InteriorStyle = 'turkish_mod' | 'tan_quilted' | 'blue_plush' | 'factory_dark';

export type SignalMode = 'off' | 'left' | 'right' | 'hazard';

export type DriveMode = 'R' | 'N' | 'D';

export type AmbientColorMode =
  | 'auto'
  | 'red'
  | 'blue'
  | 'purple'
  | 'cyan'
  | 'green'
  | 'amber'
  | 'white'
  | 'off';

export interface SeatConfig {
  /** Fore/aft seat slide in meters (-0.18 back .. +0.20 forward) */
  foreAft: number;
  /** Vertical seat height in meters (-0.14 down .. +0.16 up) */
  height: number;
  /** Vertical look pitch offset in degrees (-20 down .. +14 up) */
  pitchDeg: number;
  /** Steering wheel vertical tilt/height in meters (-0.10 down .. +0.10 up) */
  wheelHeight: number;
  /** Steering wheel fore/aft telescope depth in meters (-0.10 closer .. +0.10 further) */
  wheelDepth: number;
}

export interface TruckTelemetry {
  speedKmh: number;
  rpm: number;
  gear: number; // -1 = R, 0 = N, 1..12 = forward gears
  driveMode: DriveMode;
  ambientColor: AmbientColorMode;
  footwellColor: AmbientColorMode;
  steeringDeg: number;
  steeringWheelDeg: number; // -450..+450 (900° lock-to-lock, + = right CW, - = left CCW)
  throttle: number;
  brake: number;
  parkingBrake: boolean;
  headlights: boolean;
  highBeams: boolean;
  wipers: boolean;
  signal: SignalMode;
  sideSkirts: boolean;
  interiorStyle: InteriorStyle;
  lightingMode: LightingMode;
  cameraMode: CameraMode;
  audioEnabled: boolean;
  doorsOpen: boolean;
  sunVisorsDown: boolean;
  readingLightsOn: boolean;
  fridgeOpen: boolean;
  grilleStrobeOn: boolean;
  odometerKm: number;
  fuelPct: number;
  coolantTempC: number;
  airPressureBar: number;
  seatConfig: SeatConfig;
  truckX: number;
  truckZ: number;
  headingDeg: number;
}

export interface DrivingInput {
  forward: boolean;
  backward: boolean;
  left: boolean;
  right: boolean;
  handbrake: boolean;
  /** Optional analog 900-degree steering wheel angle (-450 = full left, +450 = full right) */
  steeringWheelDeg?: number | null;
  /** Optional analog throttle pedal 0..1 */
  throttleAnalog?: number | null;
  /** Optional analog brake/reverse pedal 0..1 */
  brakeAnalog?: number | null;
  /** Optional analog walking joystick X axis (-1 = left, +1 = right) */
  walkMoveX?: number | null;
  /** Optional analog walking joystick Y axis (-1 = backward, +1 = forward) */
  walkMoveY?: number | null;
}
