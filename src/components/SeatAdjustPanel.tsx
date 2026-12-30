import { memo } from 'react';
import { RotateCcw, X } from 'lucide-react';
import type { SeatConfig } from '../scene/types';

interface SeatAdjustPanelProps {
  seatConfig: SeatConfig;
  onChange: (partial: Partial<SeatConfig>) => void;
  onReset: () => void;
  onClose: () => void;
}

export const SeatAdjustPanel = memo(function SeatAdjustPanel({
  seatConfig,
  onChange,
  onReset,
  onClose,
}: SeatAdjustPanelProps) {
  const foreAftCm = Math.round(seatConfig.foreAft * 100);
  const heightCm = Math.round(seatConfig.height * 100);
  const pitchDeg = Math.round(seatConfig.pitchDeg);
  const wheelHeightCm = Math.round(seatConfig.wheelHeight * 100);
  const wheelDepthCm = Math.round(seatConfig.wheelDepth * 100);

  const nudgeFore = (deltaM: number) =>
    onChange({ foreAft: Math.max(-0.18, Math.min(0.2, seatConfig.foreAft + deltaM)) });
  const nudgeHeight = (deltaM: number) =>
    onChange({ height: Math.max(-0.14, Math.min(0.16, seatConfig.height + deltaM)) });
  const nudgePitch = (deltaDeg: number) =>
    onChange({ pitchDeg: Math.max(-22, Math.min(14, seatConfig.pitchDeg + deltaDeg)) });
  const nudgeWheelHeight = (deltaM: number) =>
    onChange({ wheelHeight: Math.max(-0.1, Math.min(0.1, seatConfig.wheelHeight + deltaM)) });
  const nudgeWheelDepth = (deltaM: number) =>
    onChange({ wheelDepth: Math.max(-0.1, Math.min(0.1, seatConfig.wheelDepth + deltaM)) });

  return (
    <div
      className="fixed left-4 top-20 z-30 w-[min(286px,calc(100vw-2rem))] border border-white/15 bg-[rgba(15,19,25,0.92)] p-3.5 text-slate-100 shadow-2xl sm:left-5 sm:top-24"
      style={{ borderRadius: '8px' }}
    >
      <div className="mb-3 flex items-center justify-between border-b border-white/10 pb-2">
        <span className="text-xs font-semibold tracking-wide text-amber-400">
          Koltuk ve Direksiyon Ayarı
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onReset}
            className="flex items-center gap-1 rounded bg-white/10 px-2 py-1 text-[11px] font-medium text-slate-200 hover:bg-white/20"
            title="Varsayılan ayara dön"
          >
            <RotateCcw className="h-3 w-3" />
            Sıfırla
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded bg-white/10 p-1 text-slate-300 hover:bg-white/20 hover:text-white"
            aria-label="Koltuk ayarını kapat"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-3">
        {/* İleri / Geri */}
        <div>
          <div className="mb-1 flex items-center justify-between text-[11px]">
            <span className="font-medium text-slate-300">Koltuk İleri / Geri</span>
            <span className="font-mono-num text-amber-400">
              {foreAftCm > 0 ? `+${foreAftCm}` : foreAftCm} cm
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => nudgeFore(-0.02)}
              className="h-7 w-7 shrink-0 rounded bg-white/10 text-xs font-bold text-slate-100 hover:bg-white/20 active:bg-white/30"
              aria-label="Koltuğu geri al"
            >
              −
            </button>
            <input
              type="range"
              min={-0.18}
              max={0.2}
              step={0.01}
              value={seatConfig.foreAft}
              onChange={(e) => onChange({ foreAft: parseFloat(e.target.value) })}
              className="h-1.5 w-full cursor-pointer accent-amber-500"
            />
            <button
              type="button"
              onClick={() => nudgeFore(0.02)}
              className="h-7 w-7 shrink-0 rounded bg-white/10 text-xs font-bold text-slate-100 hover:bg-white/20 active:bg-white/30"
              aria-label="Koltuğu ileri al"
            >
              +
            </button>
          </div>
        </div>

        {/* Yukarı / Aşağı */}
        <div>
          <div className="mb-1 flex items-center justify-between text-[11px]">
            <span className="font-medium text-slate-300">Koltuk Yukarı / Aşağı</span>
            <span className="font-mono-num text-amber-400">
              {heightCm > 0 ? `+${heightCm}` : heightCm} cm
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => nudgeHeight(-0.02)}
              className="h-7 w-7 shrink-0 rounded bg-white/10 text-xs font-bold text-slate-100 hover:bg-white/20 active:bg-white/30"
              aria-label="Koltuğu indir"
            >
              −
            </button>
            <input
              type="range"
              min={-0.14}
              max={0.16}
              step={0.01}
              value={seatConfig.height}
              onChange={(e) => onChange({ height: parseFloat(e.target.value) })}
              className="h-1.5 w-full cursor-pointer accent-amber-500"
            />
            <button
              type="button"
              onClick={() => nudgeHeight(0.02)}
              className="h-7 w-7 shrink-0 rounded bg-white/10 text-xs font-bold text-slate-100 hover:bg-white/20 active:bg-white/30"
              aria-label="Koltuğu yükselt"
            >
              +
            </button>
          </div>
        </div>

        {/* Bakış Açısı Yukarı / Aşağı */}
        <div>
          <div className="mb-1 flex items-center justify-between text-[11px]">
            <span className="font-medium text-slate-300">Bakış Açısı (Dik)</span>
            <span className="font-mono-num text-amber-400">
              {pitchDeg > 0 ? `+${pitchDeg}` : pitchDeg}°
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => nudgePitch(-2)}
              className="h-7 w-7 shrink-0 rounded bg-white/10 text-xs font-bold text-slate-100 hover:bg-white/20 active:bg-white/30"
              aria-label="Bakış açısını aşağı indir"
            >
              −
            </button>
            <input
              type="range"
              min={-22}
              max={14}
              step={1}
              value={seatConfig.pitchDeg}
              onChange={(e) => onChange({ pitchDeg: parseFloat(e.target.value) })}
              className="h-1.5 w-full cursor-pointer accent-amber-500"
            />
            <button
              type="button"
              onClick={() => nudgePitch(2)}
              className="h-7 w-7 shrink-0 rounded bg-white/10 text-xs font-bold text-slate-100 hover:bg-white/20 active:bg-white/30"
              aria-label="Bakış açısını yukarı kaldır"
            >
              +
            </button>
          </div>
        </div>

        <div className="border-t border-white/10 pt-2.5">
          <div className="mb-2 text-[11px] font-semibold tracking-wide text-amber-400">
            Direksiyon Ayarı
          </div>

          {/* Direksiyon Yukarı / Aşağı */}
          <div className="mb-2.5">
            <div className="mb-1 flex items-center justify-between text-[11px]">
              <span className="font-medium text-slate-300">Direksiyon Aşağı / Yukarı</span>
              <span className="font-mono-num text-amber-400">
                {wheelHeightCm > 0 ? `+${wheelHeightCm}` : wheelHeightCm} cm
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => nudgeWheelHeight(-0.01)}
                className="h-7 w-7 shrink-0 rounded bg-white/10 text-xs font-bold text-slate-100 hover:bg-white/20 active:bg-white/30"
                aria-label="Direksiyonu indir"
              >
                −
              </button>
              <input
                type="range"
                min={-0.1}
                max={0.1}
                step={0.01}
                value={seatConfig.wheelHeight}
                onChange={(e) => onChange({ wheelHeight: parseFloat(e.target.value) })}
                className="h-1.5 w-full cursor-pointer accent-amber-500"
              />
              <button
                type="button"
                onClick={() => nudgeWheelHeight(0.01)}
                className="h-7 w-7 shrink-0 rounded bg-white/10 text-xs font-bold text-slate-100 hover:bg-white/20 active:bg-white/30"
                aria-label="Direksiyonu yükselt"
              >
                +
              </button>
            </div>
          </div>

          {/* Direksiyon İleri / Geri */}
          <div>
            <div className="mb-1 flex items-center justify-between text-[11px]">
              <span className="font-medium text-slate-300">Direksiyon İleri / Geri</span>
              <span className="font-mono-num text-amber-400">
                {wheelDepthCm > 0 ? `+${wheelDepthCm}` : wheelDepthCm} cm
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => nudgeWheelDepth(-0.01)}
                className="h-7 w-7 shrink-0 rounded bg-white/10 text-xs font-bold text-slate-100 hover:bg-white/20 active:bg-white/30"
                aria-label="Direksiyonu kendine çek"
              >
                −
              </button>
              <input
                type="range"
                min={-0.1}
                max={0.1}
                step={0.01}
                value={seatConfig.wheelDepth}
                onChange={(e) => onChange({ wheelDepth: parseFloat(e.target.value) })}
                className="h-1.5 w-full cursor-pointer accent-amber-500"
              />
              <button
                type="button"
                onClick={() => nudgeWheelDepth(0.01)}
                className="h-7 w-7 shrink-0 rounded bg-white/10 text-xs font-bold text-slate-100 hover:bg-white/20 active:bg-white/30"
                aria-label="Direksiyonu ileri it"
              >
                +
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
});
