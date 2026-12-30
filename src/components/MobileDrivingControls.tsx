import { memo, useCallback, useEffect, useRef } from 'react';
import type { CameraMode, DriveMode, DrivingInput } from '../scene/types';

interface MobileDrivingControlsProps {
  onInputChange: (partial: Partial<DrivingInput>) => void;
  speedKmh: number;
  dockOpen: boolean;
  /** Compact lift offset when dock is expanded so wheel and pedals never overlap the panel */
  gear: number;
  driveMode: DriveMode;
  cameraMode: CameraMode;
}

const JOY_MAX_RADIUS = 46; // px deflection radius for analog walking thumbstick

const MAX_WHEEL_DEG = 450; // ±450° = 900° lock-to-lock (1.25 turns each side)
const WHEEL_ARC_RADIUS = 86;
const WHEEL_ARC_CIRC = 2 * Math.PI * WHEEL_ARC_RADIUS;

function normalizeDeltaDeg(delta: number): number {
  let d = delta;
  while (d > 180) d -= 360;
  while (d < -180) d += 360;
  return d;
}

export const MobileDrivingControls = memo(function MobileDrivingControls({
  onInputChange,
  speedKmh,
  dockOpen,
  gear,
  driveMode,
  cameraMode,
}: MobileDrivingControlsProps) {
  const isWalkingMode = cameraMode === 'walk' || cameraMode === 'ground';
  const isBedMode = cameraMode === 'bed';
  // High-frequency refs (60fps DOM transform updates without React re-render lag)
  const wheelZoneRef = useRef<HTMLDivElement | null>(null);
  const wheelSvgRef = useRef<SVGSVGElement | null>(null);
  const angleLabelRef = useRef<HTMLSpanElement | null>(null);
  const arcLeftRef = useRef<SVGCircleElement | null>(null);
  const arcRightRef = useRef<SVGCircleElement | null>(null);

  const gasBarRef = useRef<HTMLDivElement | null>(null);
  const brakeBarRef = useRef<HTMLDivElement | null>(null);
  const gasPedalRef = useRef<HTMLDivElement | null>(null);
  const brakePedalRef = useRef<HTMLDivElement | null>(null);

  const wheelAngleRef = useRef(0);
  const wheelPointerIdRef = useRef<number | null>(null);
  const lastPointerAngleDegRef = useRef(0);
  const centerXRef = useRef(0);
  const centerYRef = useRef(0);

  const gasPointerIdRef = useRef<number | null>(null);
  const brakePointerIdRef = useRef<number | null>(null);
  const gasValueRef = useRef(0);
  const brakeValueRef = useRef(0);

  // Walking analog thumbstick refs (zero re-render 60fps updates)
  const joyBaseRef = useRef<HTMLDivElement | null>(null);
  const joyKnobRef = useRef<HTMLDivElement | null>(null);
  const joyPointerIdRef = useRef<number | null>(null);
  const joyCenterRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  const speedRef = useRef(speedKmh);
  const onInputRef = useRef(onInputChange);

  useEffect(() => {
    speedRef.current = speedKmh;
  }, [speedKmh]);

  useEffect(() => {
    onInputRef.current = onInputChange;
  }, [onInputChange]);

  // Reset inactive analog inputs when switching between driving, walking, and bed modes
  useEffect(() => {
    if (isWalkingMode || isBedMode) {
      wheelPointerIdRef.current = null;
      gasPointerIdRef.current = null;
      brakePointerIdRef.current = null;
      wheelAngleRef.current = 0;
      gasValueRef.current = 0;
      brakeValueRef.current = 0;
      onInputRef.current({
        steeringWheelDeg: null,
        throttleAnalog: null,
        brakeAnalog: null,
      });
    }
    if (!isWalkingMode) {
      joyPointerIdRef.current = null;
      if (joyKnobRef.current) {
        joyKnobRef.current.style.transform = 'translate3d(0px, 0px, 0px)';
      }
      onInputRef.current({
        walkMoveX: null,
        walkMoveY: null,
      });
    }
  }, [isWalkingMode, isBedMode]);

  const paintWheelDom = useCallback((deg: number) => {
    if (wheelSvgRef.current) {
      wheelSvgRef.current.style.transform = `rotate(${deg.toFixed(1)}deg)`;
    }
    if (angleLabelRef.current) {
      const rounded = Math.round(deg);
      angleLabelRef.current.textContent =
        rounded === 0 ? '0°' : rounded > 0 ? `+${rounded}°` : `${rounded}°`;
      wheelZoneRef.current?.setAttribute('aria-valuenow', String(rounded));
    }
    const frac = Math.min(1, Math.abs(deg) / MAX_WHEEL_DEG);
    // Each half-arc covers up to 180° visually (max half circumference)
    const arcLen = frac * (WHEEL_ARC_CIRC * 0.44);
    if (arcRightRef.current) {
      arcRightRef.current.style.strokeDasharray =
        deg > 0 ? `${arcLen.toFixed(1)} ${WHEEL_ARC_CIRC}` : `0 ${WHEEL_ARC_CIRC}`;
    }
    if (arcLeftRef.current) {
      arcLeftRef.current.style.strokeDasharray =
        deg < 0 ? `${arcLen.toFixed(1)} ${WHEEL_ARC_CIRC}` : `0 ${WHEEL_ARC_CIRC}`;
    }
  }, []);

  const paintPedalDom = useCallback(
    (which: 'gas' | 'brake', val: number) => {
      const bar = which === 'gas' ? gasBarRef.current : brakeBarRef.current;
      const pad = which === 'gas' ? gasPedalRef.current : brakePedalRef.current;
      if (bar) {
        bar.style.height = `${Math.round(val * 100)}%`;
      }
      if (pad) {
        const tilt = val * 14;
        const scale = 1 - val * 0.04;
        pad.style.transform = `perspective(260px) rotateX(${tilt.toFixed(1)}deg) scale(${scale.toFixed(3)})`;
      }
    },
    []
  );

  // Smooth caster self-centering loop when driver lets go of the 900° wheel
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();
    let wasActive = false;

    const tick = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      if (wheelPointerIdRef.current === null && Math.abs(wheelAngleRef.current) > 0.2) {
        // Faster return like real truck caster angle when moving, softer when parked
        const speedFactor = Math.min(1, speedRef.current / 35);
        const returnSpeed = 2.6 + speedFactor * 3.8;
        wheelAngleRef.current *= Math.exp(-returnSpeed * dt);
        if (Math.abs(wheelAngleRef.current) <= 0.35) {
          wheelAngleRef.current = 0;
        }
        paintWheelDom(wheelAngleRef.current);
        onInputRef.current({
          steeringWheelDeg:
            wheelAngleRef.current === 0 ? null : wheelAngleRef.current,
        });
        wasActive = wheelAngleRef.current !== 0;
      } else if (wheelPointerIdRef.current !== null) {
        wasActive = true;
      } else if (wasActive) {
        wasActive = false;
        onInputRef.current({ steeringWheelDeg: null });
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      // Reset analog overrides cleanly when controls unmount
      onInputRef.current({
        steeringWheelDeg: null,
        throttleAnalog: null,
        brakeAnalog: null,
        walkMoveX: null,
        walkMoveY: null,
      });
    };
  }, [paintWheelDom]);

  // === 900° Steering Wheel Pointer Handlers ===
  const handleWheelPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (wheelPointerIdRef.current !== null) return;
    e.stopPropagation();
    e.preventDefault();
    const el = wheelZoneRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    centerXRef.current = rect.left + rect.width / 2;
    centerYRef.current = rect.top + rect.height / 2;
    wheelPointerIdRef.current = e.pointerId;
    el.setPointerCapture(e.pointerId);

    lastPointerAngleDegRef.current =
      (Math.atan2(e.clientY - centerYRef.current, e.clientX - centerXRef.current) *
        180) /
      Math.PI;
    onInputRef.current({ steeringWheelDeg: wheelAngleRef.current });
  };

  const handleWheelPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (wheelPointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    e.preventDefault();

    const dx = e.clientX - centerXRef.current;
    const dy = e.clientY - centerYRef.current;
    // Ignore jitter right at the exact center pivot of the wheel
    if (dx * dx + dy * dy < 160) return;

    const currentDeg = (Math.atan2(dy, dx) * 180) / Math.PI;
    const delta = normalizeDeltaDeg(currentDeg - lastPointerAngleDegRef.current);
    lastPointerAngleDegRef.current = currentDeg;

    const next = Math.max(
      -MAX_WHEEL_DEG,
      Math.min(MAX_WHEEL_DEG, wheelAngleRef.current + delta)
    );
    wheelAngleRef.current = next;
    paintWheelDom(next);
    onInputRef.current({ steeringWheelDeg: next });
  };

  const handleWheelPointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (wheelPointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    wheelPointerIdRef.current = null;
    try {
      wheelZoneRef.current?.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore already released pointer capture
    }
  };

  // === Analog Gas & Brake Pedal Pointer Handlers ===
  const calcPedalValue = (el: HTMLElement, clientY: number): number => {
    const rect = el.getBoundingClientRect();
    // Bottom of pedal = 0.45 minimum comfortable press so simple tap immediately moves truck,
    // sliding up toward the top boosts smoothly to 1.0 (full throttle / full braking).
    const raw = 1 - (clientY - rect.top) / Math.max(1, rect.height);
    const clamped = Math.max(0, Math.min(1, raw));
    return Math.min(1, 0.42 + clamped * 0.62);
  };

  const handleGasDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (gasPointerIdRef.current !== null) return;
    e.stopPropagation();
    e.preventDefault();
    gasPointerIdRef.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    const val = calcPedalValue(e.currentTarget, e.clientY);
    gasValueRef.current = val;
    paintPedalDom('gas', val);
    onInputRef.current({ throttleAnalog: val, forward: false });
  };

  const handleGasMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (gasPointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    e.preventDefault();
    const val = calcPedalValue(e.currentTarget, e.clientY);
    gasValueRef.current = val;
    paintPedalDom('gas', val);
    onInputRef.current({ throttleAnalog: val });
  };

  const handleGasEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (gasPointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    gasPointerIdRef.current = null;
    gasValueRef.current = 0;
    paintPedalDom('gas', 0);
    onInputRef.current({ throttleAnalog: null, forward: false });
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore already released capture
    }
  };

  const handleBrakeDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (brakePointerIdRef.current !== null) return;
    e.stopPropagation();
    e.preventDefault();
    brakePointerIdRef.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    const val = calcPedalValue(e.currentTarget, e.clientY);
    brakeValueRef.current = val;
    paintPedalDom('brake', val);
    onInputRef.current({ brakeAnalog: val, backward: false });
  };

  const handleBrakeMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (brakePointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    e.preventDefault();
    const val = calcPedalValue(e.currentTarget, e.clientY);
    brakeValueRef.current = val;
    paintPedalDom('brake', val);
    onInputRef.current({ brakeAnalog: val });
  };

  const handleBrakeEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (brakePointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    brakePointerIdRef.current = null;
    brakeValueRef.current = 0;
    paintPedalDom('brake', 0);
    onInputRef.current({ brakeAnalog: null, backward: false });
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore already released capture
    }
  };

  // === Analog Walking Joystick Handlers (360° smooth movement inside cabin or outside) ===
  const updateJoystick = (clientX: number, clientY: number) => {
    const dx = clientX - joyCenterRef.current.x;
    const dy = clientY - joyCenterRef.current.y;
    const dist = Math.hypot(dx, dy);
    const clampedDist = Math.min(JOY_MAX_RADIUS, dist);
    const angle = dist > 0.001 ? Math.atan2(dy, dx) : 0;
    const ox = Math.cos(angle) * clampedDist;
    const oy = Math.sin(angle) * clampedDist;

    if (joyKnobRef.current) {
      joyKnobRef.current.style.transform = `translate3d(${ox.toFixed(1)}px, ${oy.toFixed(1)}px, 0px)`;
    }
    const nx = ox / JOY_MAX_RADIUS; // -1 left .. +1 right
    const ny = -oy / JOY_MAX_RADIUS; // +1 forward (up) .. -1 backward (down)
    onInputRef.current({ walkMoveX: nx, walkMoveY: ny });
  };

  const handleJoyDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerIdRef.current !== null) return;
    e.stopPropagation();
    e.preventDefault();
    const el = joyBaseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    joyCenterRef.current = {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
    };
    joyPointerIdRef.current = e.pointerId;
    el.setPointerCapture(e.pointerId);
    updateJoystick(e.clientX, e.clientY);
  };

  const handleJoyMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    e.preventDefault();
    updateJoystick(e.clientX, e.clientY);
  };

  const handleJoyEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    joyPointerIdRef.current = null;
    if (joyKnobRef.current) {
      joyKnobRef.current.style.transform = 'translate3d(0px, 0px, 0px)';
    }
    onInputRef.current({ walkMoveX: null, walkMoveY: null });
    try {
      joyBaseRef.current?.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore already released capture
    }
  };

  const bottomOffsetClass = dockOpen ? 'bottom-44 sm:bottom-36' : 'bottom-14 sm:bottom-8';

  // Sitting on the sleeper bed: leave screen completely open for touch-look dragging
  if (isBedMode) {
    return null;
  }

  // Standing inside cabin aisle or outside around the tractor: show 360° analog walking joystick
  if (isWalkingMode) {
    return (
      <div
        className={`fixed left-4 z-20 flex select-none touch-none flex-col items-center transition-all duration-200 sm:left-7 ${bottomOffsetClass}`}
      >
        <div
          ref={joyBaseRef}
          onPointerDown={handleJoyDown}
          onPointerMove={handleJoyMove}
          onPointerUp={handleJoyEnd}
          onPointerCancel={handleJoyEnd}
          role="application"
          aria-label="Yürüme analog kolu"
          className="relative flex h-[138px] w-[138px] cursor-grab items-center justify-center rounded-full border border-white/18 bg-[rgba(12,16,22,0.56)] shadow-[0_6px_20px_rgba(0,0,0,0.48)] touch-none select-none active:cursor-grabbing sm:h-[152px] sm:w-[152px]"
        >
          {/* Subtle inner ring and directional ticks */}
          <div className="pointer-events-none absolute inset-3 rounded-full border border-white/10" />
          <div className="pointer-events-none absolute top-2.5 h-2 w-0.5 rounded-full bg-amber-400/80" />
          <div className="pointer-events-none absolute bottom-2.5 h-2 w-0.5 rounded-full bg-white/30" />
          <div className="pointer-events-none absolute left-2.5 h-0.5 w-2 rounded-full bg-white/30" />
          <div className="pointer-events-none absolute right-2.5 h-0.5 w-2 rounded-full bg-white/30" />

          {/* Draggable Analog Thumb Knob */}
          <div
            ref={joyKnobRef}
            className="pointer-events-none flex h-[56px] w-[56px] items-center justify-center rounded-full border-2 border-amber-400/75 bg-[rgba(24,30,40,0.92)] shadow-[0_4px_14px_rgba(0,0,0,0.6)] will-change-transform sm:h-[62px] sm:w-[62px]"
          >
            <div className="h-4 w-4 rounded-full bg-amber-400/80" />
          </div>
        </div>
        <div className="pointer-events-none mt-1.5 rounded border border-white/15 bg-[rgba(12,16,22,0.88)] px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-wider text-slate-300">
          {cameraMode === 'ground' ? 'Dışarıda Yürü' : 'Kabin İçi Yürü'}
        </div>
      </div>
    );
  }

  return (
    <>
      {/* LEFT: 900-Degree Mercedes-Benz Axor Steering Wheel */}
      <div
        className={`fixed left-3 z-20 flex select-none touch-none flex-col items-center transition-all duration-200 sm:left-6 ${bottomOffsetClass}`}
      >
        <div
          ref={wheelZoneRef}
          onPointerDown={handleWheelPointerDown}
          onPointerMove={handleWheelPointerMove}
          onPointerUp={handleWheelPointerEnd}
          onPointerCancel={handleWheelPointerEnd}
          role="slider"
          aria-label="900 derece direksiyon simidi"
          aria-valuemin={-450}
          aria-valuemax={450}
          aria-valuenow={0}
          className="relative flex h-[168px] w-[168px] cursor-grab items-center justify-center touch-none select-none active:cursor-grabbing sm:h-[192px] sm:w-[192px]"
        >
          {/* Outer 900° lock arc gauge (fixed frame) */}
          <svg
            viewBox="0 0 200 200"
            className="pointer-events-none absolute inset-0 h-full w-full"
            aria-hidden="true"
          >
            {/* Subtle dark circular base plate without CSS blur */}
            <circle
              cx="100"
              cy="100"
              r="94"
              fill="rgba(12,16,22,0.48)"
              stroke="rgba(255,255,255,0.14)"
              strokeWidth="1.5"
            />
            {/* Tick marks at -450° / -180° / 0° / +180° / +450° */}
            <line x1="100" y1="6" x2="100" y2="14" stroke="rgba(245,158,11,0.75)" strokeWidth="2" />
            <line x1="14" y1="100" x2="21" y2="100" stroke="rgba(255,255,255,0.28)" strokeWidth="1.5" />
            <line x1="186" y1="100" x2="179" y2="100" stroke="rgba(255,255,255,0.28)" strokeWidth="1.5" />

            {/* Clockwise (right turn) progress arc */}
            <circle
              ref={arcRightRef}
              cx="100"
              cy="100"
              r={WHEEL_ARC_RADIUS}
              fill="none"
              stroke="#f59e0b"
              strokeWidth="3.5"
              strokeLinecap="round"
              strokeDasharray={`0 ${WHEEL_ARC_CIRC}`}
              transform="rotate(-90 100 100)"
            />
            {/* Counter-clockwise (left turn) progress arc */}
            <circle
              ref={arcLeftRef}
              cx="100"
              cy="100"
              r={WHEEL_ARC_RADIUS}
              fill="none"
              stroke="#f59e0b"
              strokeWidth="3.5"
              strokeLinecap="round"
              strokeDasharray={`0 ${WHEEL_ARC_CIRC}`}
              transform="translate(200 0) scale(-1 1) rotate(-90 100 100)"
            />
          </svg>

          {/* Rotating Mercedes-Benz Axor 4-Spoke Leather Steering Wheel */}
          <svg
            ref={wheelSvgRef}
            viewBox="0 0 200 200"
            className="pointer-events-none h-[84%] w-[84%] drop-shadow-[0_4px_12px_rgba(0,0,0,0.65)] will-change-transform"
            style={{ transform: 'rotate(0deg)' }}
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="axorRimGrad" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#3c424c" />
                <stop offset="48%" stopColor="#1e2228" />
                <stop offset="100%" stopColor="#121519" />
              </linearGradient>
              <linearGradient id="axorHubGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#343a44" />
                <stop offset="100%" stopColor="#1b1f25" />
              </linearGradient>
              <linearGradient id="axorStarChrome" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#f8fafc" />
                <stop offset="50%" stopColor="#94a3b8" />
                <stop offset="100%" stopColor="#e2e8f0" />
              </linearGradient>
            </defs>

            {/* 4 Sculpted Spokes */}
            {/* Upper-left spoke */}
            <path
              d="M 80 96 L 26 84 L 24 102 L 78 112 Z"
              fill="#232830"
              stroke="#12151a"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            {/* Upper-right spoke */}
            <path
              d="M 120 96 L 174 84 L 176 102 L 122 112 Z"
              fill="#232830"
              stroke="#12151a"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            {/* Lower-left spoke */}
            <path
              d="M 82 116 L 62 174 L 78 178 L 96 126 Z"
              fill="#232830"
              stroke="#12151a"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            {/* Lower-right spoke */}
            <path
              d="M 118 116 L 138 174 L 122 178 L 104 126 Z"
              fill="#232830"
              stroke="#12151a"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />

            {/* Outer thick grained leather rim */}
            <circle
              cx="100"
              cy="100"
              r="78"
              fill="none"
              stroke="url(#axorRimGrad)"
              strokeWidth="18"
            />
            {/* Rim inner highlight bevel */}
            <circle
              cx="100"
              cy="100"
              r="85.5"
              fill="none"
              stroke="rgba(255,255,255,0.16)"
              strokeWidth="1.2"
            />
            <circle
              cx="100"
              cy="100"
              r="70"
              fill="none"
              stroke="rgba(0,0,0,0.48)"
              strokeWidth="1.5"
            />

            {/* 9 and 3 o'clock thumb grip contours */}
            <path
              d="M 24 79 A 78 78 0 0 0 24 121"
              fill="none"
              stroke="#14171c"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            <path
              d="M 176 79 A 78 78 0 0 1 176 121"
              fill="none"
              stroke="#14171c"
              strokeWidth="2.5"
              strokeLinecap="round"
            />

            {/* High-visibility 12 o'clock centering stripe (counts full 360° turns!) */}
            <rect x="94" y="13.5" width="12" height="17" rx="2.5" fill="#f59e0b" />
            <rect x="97.5" y="13.5" width="5" height="17" fill="#fef3c7" opacity="0.6" />

            {/* Subtle 6 o'clock leather stitching mark */}
            <line x1="100" y1="169" x2="100" y2="186" stroke="rgba(255,255,255,0.22)" strokeWidth="2" />

            {/* Center Axor Airbag Horn Pad */}
            <path
              d="M 67 96 C 67 79, 80 73, 100 73 C 120 73, 133 79, 133 96 C 133 116, 121 131, 100 131 C 79 131, 67 116, 67 96 Z"
              fill="url(#axorHubGrad)"
              stroke="#111418"
              strokeWidth="2"
            />
            <path
              d="M 73 96 C 73 83, 83 79, 100 79 C 117 79, 127 83, 127 96 C 127 112, 117 125, 100 125 C 83 125, 73 112, 73 96 Z"
              fill="none"
              stroke="rgba(255,255,255,0.1)"
              strokeWidth="1"
            />

            {/* Chrome Mercedes-Benz 3-Pointed Star */}
            <g transform="translate(100,101)">
              <circle r="15.5" fill="#171b21" stroke="url(#axorStarChrome)" strokeWidth="2.3" />
              <polygon points="0,-14 2.4,0 0,2 -2.4,0" fill="url(#axorStarChrome)" />
              <polygon points="12.2,7 1.2,-1.8 0,2 -1.2,0.5" fill="url(#axorStarChrome)" />
              <polygon points="-12.2,7 -1.2,-1.8 0,2 1.2,0.5" fill="url(#axorStarChrome)" />
              <circle r="2.1" fill="#e2e8f0" />
            </g>
          </svg>

          {/* Compact degree badge */}
          <div className="pointer-events-none absolute -bottom-2 flex items-center gap-1.5 border border-white/15 bg-[rgba(12,16,22,0.88)] px-2.5 py-0.5 text-[11px] font-medium text-slate-200 rounded">
            <span className="text-[10px] uppercase tracking-wider text-slate-400">900°</span>
            <span ref={angleLabelRef} className="font-mono-num min-w-[40px] text-center text-amber-400">
              0°
            </span>
          </div>
        </div>
      </div>

      {/* RIGHT: Realistic Analog Gas & Brake / Reverse Pedals */}
      <div
        className={`fixed right-3 z-20 flex select-none touch-none items-end gap-2.5 transition-all duration-200 sm:right-6 sm:gap-3.5 ${bottomOffsetClass}`}
      >
        {/* BRAKE / REVERSE PEDAL */}
        <div
          onPointerDown={handleBrakeDown}
          onPointerMove={handleBrakeMove}
          onPointerUp={handleBrakeEnd}
          onPointerCancel={handleBrakeEnd}
          role="button"
          aria-label="Fren pedalı"
          className="relative flex h-[112px] w-[62px] cursor-pointer flex-col items-center justify-end touch-none select-none sm:h-[126px] sm:w-[70px]"
        >
          <div
            ref={brakePedalRef}
            className="relative flex h-full w-full flex-col justify-between overflow-hidden border border-white/20 bg-[rgba(20,24,30,0.88)] p-2 shadow-[0_6px_16px_rgba(0,0,0,0.55)] rounded-md transition-shadow"
            style={{ transformOrigin: '50% 100%' }}
          >
            {/* Analog pressure fill bar */}
            <div
              ref={brakeBarRef}
              className="pointer-events-none absolute inset-x-0 bottom-0 bg-red-500/35"
              style={{ height: '0%' }}
            />
            {/* Rubber pedal grip ribs */}
            <div className="relative z-10 flex flex-col gap-1.5 pt-1">
              {[0, 1, 2, 3, 4].map((i) => (
                <div key={i} className="h-1.5 w-full rounded-sm bg-white/14" />
              ))}
            </div>
            <div className="relative z-10 flex flex-col items-center leading-tight">
              <span className="text-[11px] font-bold tracking-wide text-red-300">
                FREN
              </span>
            </div>
          </div>
        </div>

        {/* GAS / THROTTLE PEDAL (taller commercial truck organ-style pedal) */}
        <div
          onPointerDown={handleGasDown}
          onPointerMove={handleGasMove}
          onPointerUp={handleGasEnd}
          onPointerCancel={handleGasEnd}
          role="button"
          aria-label="Gaz pedalı"
          className="relative flex h-[148px] w-[62px] cursor-pointer flex-col items-center justify-end touch-none select-none sm:h-[164px] sm:w-[70px]"
        >
          <div
            ref={gasPedalRef}
            className="relative flex h-full w-full flex-col justify-between overflow-hidden border border-white/20 bg-[rgba(20,24,30,0.88)] p-2 shadow-[0_6px_16px_rgba(0,0,0,0.55)] rounded-md transition-shadow"
            style={{ transformOrigin: '50% 100%' }}
          >
            {/* Analog pressure fill bar */}
            <div
              ref={gasBarRef}
              className="pointer-events-none absolute inset-x-0 bottom-0 bg-emerald-500/35"
              style={{ height: '0%' }}
            />
            {/* Brushed vertical commercial accelerator ribs */}
            <div className="relative z-10 flex flex-1 justify-center gap-2 py-2">
              <div className="w-1.5 rounded-full bg-white/16" />
              <div className="w-1.5 rounded-full bg-white/16" />
              <div className="w-1.5 rounded-full bg-white/16" />
            </div>
            <div className="relative z-10 flex flex-col items-center leading-tight">
              <span className="text-xs font-bold tracking-wide text-emerald-300">
                {driveMode === 'R' ? 'GERİ' : 'GAZ'}
              </span>
              <span className="text-[9px] font-medium text-slate-400">
                {driveMode === 'D' && gear > 0 ? `D${gear}` : driveMode}
              </span>
            </div>
          </div>
        </div>
      </div>
    </>
  );
});
