import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Armchair,
  BedDouble,
  Camera,
  ChevronDown,
  ChevronUp,
  DoorOpen,
  Footprints,
  Gauge,
  Lightbulb,
  LogIn,
  LogOut,
  Moon,
  Palette,
  RotateCcw,
  Sliders,
  Sun,
  Sunrise,
  Volume2,
  VolumeX,
  Wind,
  Youtube,
  Zap,
} from 'lucide-react';
import { CarPlayModal, type YouTubeTrack } from './components/CarPlayModal';
import { MobileDrivingControls } from './components/MobileDrivingControls';
import { SeatAdjustPanel } from './components/SeatAdjustPanel';
import { DEFAULT_SEAT_CONFIG, TruckViewport } from './scene/TruckViewport';
import type {
  AmbientColorMode,
  CameraMode,
  DriveMode,
  DrivingInput,
  InteriorStyle,
  LightingMode,
  SeatConfig,
  TruckTelemetry,
} from './scene/types';

type DockTab = 'camera' | 'trim' | 'controls';

const INITIAL_TELEMETRY: TruckTelemetry = {
  speedKmh: 0,
  rpm: 620,
  gear: 1,
  driveMode: 'D',
  ambientColor: 'auto',
  footwellColor: 'red',
  steeringDeg: 0,
  steeringWheelDeg: 0,
  throttle: 0,
  brake: 0,
  parkingBrake: true,
  headlights: false,
  highBeams: false,
  wipers: false,
  signal: 'off',
  sideSkirts: true,
  interiorStyle: 'turkish_mod',
  lightingMode: 'day',
  cameraMode: 'orbit',
  audioEnabled: false,
  doorsOpen: false,
  sunVisorsDown: false,
  readingLightsOn: false,
  fridgeOpen: false,
  grilleStrobeOn: false,
  odometerKm: 412850,
  fuelPct: 78,
  coolantTempC: 86,
  airPressureBar: 8.4,
  seatConfig: { ...DEFAULT_SEAT_CONFIG },
  truckX: 0,
  truckZ: 0,
  headingDeg: 0,
};

const CAMERA_OPTIONS: { id: CameraMode; label: string }[] = [
  { id: 'orbit', label: 'Serbest' },
  { id: 'interior', label: 'Kabin İçi' },
  { id: 'walk', label: 'Yürüme' },
  { id: 'bed', label: 'Yatak' },
  { id: 'ground', label: 'Dışarı İn' },
  { id: 'cabinDetail', label: 'İç Detay' },
  { id: 'chase', label: 'Takip' },
  { id: 'front', label: 'Ön Yüz' },
  { id: 'rear', label: 'Arka / Şasi' },
];

const TRIM_OPTIONS: { id: InteriorStyle; label: string; desc: string }[] = [
  { id: 'turkish_mod', label: 'Türk Mod', desc: 'Bordo kadife, beyaz püskül, ponponlu perde & BARON/Maşallah' },
  { id: 'tan_quilted', label: 'Taba Deri', desc: 'Konyak taba kokpit, baklava deri koltuk, krem tavan & uyumlu kapılar' },
  { id: 'blue_plush', label: 'Mavi Halı', desc: 'Özel mavi kadife paspas ve torpido' },
  { id: 'factory_dark', label: 'Standart', desc: 'Fabrika koyu gri döşeme' },
];

const LIGHT_OPTIONS: { id: LightingMode; label: string }[] = [
  { id: 'day', label: 'Gündüz' },
  { id: 'sunset', label: 'Gün Batımı' },
  { id: 'night', label: 'Gece' },
];

const AMBIENT_OPTIONS: { id: AmbientColorMode; label: string; swatch: string }[] = [
  {
    id: 'auto',
    label: 'RGB',
    swatch: 'linear-gradient(135deg, #ef4444, #eab308, #22c55e, #3b82f6, #a855f7)',
  },
  { id: 'red', label: 'Kırmızı', swatch: '#ef4444' },
  { id: 'blue', label: 'Mavi', swatch: '#3b82f6' },
  { id: 'purple', label: 'Mor', swatch: '#a855f7' },
  { id: 'cyan', label: 'Turkuaz', swatch: '#06b6d4' },
  { id: 'green', label: 'Yeşil', swatch: '#22c55e' },
  { id: 'amber', label: 'Amber', swatch: '#f59e0b' },
  { id: 'white', label: 'Beyaz', swatch: '#f3f4f6' },
  { id: 'off', label: 'Kapalı', swatch: '#1f2937' },
];

const DRIVE_MODES: DriveMode[] = ['R', 'N', 'D'];

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const viewportRef = useRef<TruckViewport | null>(null);
  const [telemetry, setTelemetry] = useState<TruckTelemetry>(INITIAL_TELEMETRY);
  const [dockOpen, setDockOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true
  );
  const [touchControlsOpen, setTouchControlsOpen] = useState(() => {
    if (typeof window === 'undefined') return false;
    return (
      window.innerWidth < 1024 ||
      Boolean(window.matchMedia?.('(pointer: coarse)').matches)
    );
  });
  const [activeTab, setActiveTab] = useState<DockTab>('camera');
  const [seatPanelOpen, setSeatPanelOpen] = useState(false);
  const [ambientPanelOpen, setAmbientPanelOpen] = useState(false);
  const [carPlayOpen, setCarPlayOpen] = useState(false);
  const [carPlayMinimized, setCarPlayMinimized] = useState(false);
  const [activeTrack, setActiveTrack] = useState<YouTubeTrack | null>(null);
  const [musicVolume, setMusicVolume] = useState(80);
  const [musicMuted, setMusicMuted] = useState(false);
  const [spatialVolume, setSpatialVolume] = useState(80);
  const [webglError, setWebglError] = useState(false);

  const handleDrivingInput = useCallback((partial: Partial<DrivingInput>) => {
    viewportRef.current?.setDrivingInput(partial);
  }, []);

  const handleToggleSeatPanel = () => {
    setSeatPanelOpen((prev) => {
      const next = !prev;
      if (next && telemetry.cameraMode !== 'interior') {
        viewportRef.current?.setCameraMode('interior');
      }
      return next;
    });
  };

  const handleSeatChange = useCallback((partial: Partial<SeatConfig>) => {
    viewportRef.current?.setSeatConfig(partial);
  }, []);

  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const vp = new TruckViewport(mount, {
      onTelemetry: (data) => setTelemetry(data),
      onWebglError: () => setWebglError(true),
      onOpenCarPlay: () => {
        setCarPlayOpen(true);
        setCarPlayMinimized(false);
      },
      onSpatialVolume: (effVol, masterVol, muted) => {
        setSpatialVolume((prev) => (prev === effVol ? prev : effVol));
        setMusicVolume((prev) => (prev === masterVol ? prev : masterVol));
        setMusicMuted((prev) => (prev === muted ? prev : muted));
      },
    });
    viewportRef.current = vp;

    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'KeyV' && !e.repeat) {
        setDockOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKey);

    return () => {
      window.removeEventListener('keydown', onKey);
      vp.dispose();
      viewportRef.current = null;
    };
  }, []);

  const handleSelectTrack = useCallback((track: YouTubeTrack | null) => {
    setActiveTrack(track);
    viewportRef.current?.setCarPlayTrack(track?.title ?? null);
  }, []);

  const handleRegisterScreenHost = useCallback((el: HTMLDivElement | null) => {
    viewportRef.current?.setCarPlayOverlayElement(el);
  }, []);

  const cameraModeRef = useRef(telemetry.cameraMode);
  useEffect(() => {
    cameraModeRef.current = telemetry.cameraMode;
  }, [telemetry.cameraMode]);

  const handleResetSeat = useCallback(() => {
    viewportRef.current?.resetSeatConfig();
  }, []);

  const handleCloseSeat = useCallback(() => {
    setSeatPanelOpen(false);
  }, []);

  const handleMasterVolumeChange = useCallback((vol01: number) => {
    viewportRef.current?.setMusicVolume(vol01);
  }, []);

  const handleToggleMute = useCallback(() => {
    viewportRef.current?.toggleMusicMute();
  }, []);

  const handleMinimizeCarPlay = useCallback(() => {
    setCarPlayMinimized(true);
    if (cameraModeRef.current !== 'interior' && cameraModeRef.current !== 'cabinDetail') {
      viewportRef.current?.setCameraMode('interior');
    }
  }, []);

  const handleCloseAllCarPlay = useCallback(() => {
    handleSelectTrack(null);
    setCarPlayOpen(false);
    setCarPlayMinimized(false);
  }, [handleSelectTrack]);

  useEffect(() => {
    const isProjected = Boolean(
      activeTrack &&
        (activeTrack.videoId || activeTrack.listId) &&
        (!carPlayOpen || carPlayMinimized)
    );
    viewportRef.current?.setCarPlayOverlayActive(isProjected);
  }, [activeTrack, carPlayOpen, carPlayMinimized]);

  const vp = viewportRef.current;
  const gearText =
    telemetry.driveMode === 'R'
      ? 'R'
      : telemetry.driveMode === 'N'
        ? 'N'
        : `D${Math.max(1, telemetry.gear)}`;
  const rpmPct = Math.min(100, Math.max(0, (telemetry.rpm / 2600) * 100));

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#141921] text-slate-100">
      {/* Isolated WebGL canvas mount */}
      <div
        ref={canvasMountRef}
        className="absolute inset-0 h-full w-full cursor-grab active:cursor-grabbing"
      />

      {webglError && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#141921] p-6">
          <div className="max-w-md border border-white/15 bg-[#1b222c] p-6 text-center">
            <h1 className="font-display text-2xl font-semibold tracking-wide text-white">
              3D Görüntüleyici Başlatılamadı
            </h1>
            <p className="mt-2 text-sm text-slate-300">
              Tarayıcınızda WebGL desteği kapalı veya grafik bağlamı kesildi. Sayfayı yenileyerek tekrar deneyebilirsiniz.
            </p>
          </div>
        </div>
      )}

      {/* Minimal Top-Left Identity */}
      <header className="pointer-events-none fixed left-5 top-5 z-10 flex flex-col gap-0.5">
        <h1 className="font-display text-2xl font-bold tracking-wide text-white drop-shadow-[0_1px_4px_rgba(0,0,0,0.75)] sm:text-3xl">
          Axor 1840
        </h1>
        <p className="text-xs font-medium tracking-wide text-slate-200 drop-shadow-[0_1px_3px_rgba(0,0,0,0.8)]">
          Mercedes-Benz <span aria-hidden="true">·</span> 4x2 Çekici <span aria-hidden="true">·</span> Deneme Pisti
        </p>
      </header>

      {/* Compact Top-Right Telemetry Readout */}
      <div
        className="pointer-events-none fixed right-5 top-5 z-10 flex items-stretch gap-4 border border-white/12 bg-[rgba(15,19,25,0.82)] px-4 py-2.5 text-slate-100"
        style={{ borderRadius: '6px' }}
      >
        <div className="flex flex-col items-end justify-center leading-none">
          <span className="font-mono-num text-2xl font-semibold text-white">
            {Math.round(telemetry.speedKmh)}
          </span>
          <span className="mt-1 text-[11px] font-medium text-slate-400">km/h</span>
        </div>

        <div className="w-px bg-white/12" aria-hidden="true" />

        <div className="flex flex-col items-center justify-center leading-none">
          <span className="font-mono-num text-xl font-semibold text-amber-400">
            {gearText}
          </span>
          <span className="mt-1 text-[11px] font-medium text-slate-400">Vites</span>
        </div>

        <div className="hidden w-px bg-white/12 sm:block" aria-hidden="true" />

        <div className="hidden w-24 flex-col justify-center sm:flex">
          <div className="flex items-baseline justify-between text-[11px]">
            <span className="text-slate-400">Devir</span>
            <span className="font-mono-num font-medium text-slate-100">
              {Math.round(telemetry.rpm)}
            </span>
          </div>
          <div className="mt-1.5 h-1.5 w-full overflow-hidden bg-white/12">
            <div
              className="h-full transition-all duration-75"
              style={{
                width: `${rpmPct}%`,
                backgroundColor:
                  telemetry.rpm > 2100
                    ? '#ef4444'
                    : telemetry.rpm >= 1000 && telemetry.rpm <= 1650
                      ? '#22c55e'
                      : '#f59e0b',
              }}
            />
          </div>
        </div>

        {telemetry.parkingBrake && (
          <>
            <div className="w-px bg-white/12" aria-hidden="true" />
            <div className="flex items-center text-xs font-semibold text-red-400">
              El Freni
            </div>
          </>
        )}
      </div>

      {/* Floating Seat & Gaze Adjustment Panel */}
      {seatPanelOpen && (
        <SeatAdjustPanel
          seatConfig={telemetry.seatConfig}
          onChange={handleSeatChange}
          onReset={handleResetSeat}
          onClose={handleCloseSeat}
        />
      )}

      {/* Interactive CarPlay YouTube Tablet Overlay */}
      <CarPlayModal
        isOpen={carPlayOpen}
        minimized={carPlayMinimized}
        activeTrack={activeTrack}
        spatialVolume={spatialVolume}
        masterVolume={musicVolume}
        musicMuted={musicMuted}
        onMasterVolumeChange={handleMasterVolumeChange}
        onToggleMute={handleToggleMute}
        onSelectTrack={handleSelectTrack}
        onMinimize={handleMinimizeCarPlay}
        onRegisterScreenHost={handleRegisterScreenHost}
        onCloseAll={handleCloseAllCarPlay}
      />

      {/* 900-Degree Mobile Steering Wheel & Pedals (or Walking Analog Joystick out of seat) */}
      {touchControlsOpen && (
        <MobileDrivingControls
          onInputChange={handleDrivingInput}
          speedKmh={telemetry.speedKmh}
          dockOpen={dockOpen}
          gear={telemetry.gear}
          driveMode={telemetry.driveMode}
          cameraMode={telemetry.cameraMode}
        />
      )}

      {/* Collapsible Unified Bottom Control Dock */}
      <div className="pointer-events-none fixed bottom-4 left-1/2 z-20 flex w-[min(920px,94vw)] -translate-x-1/2 flex-col items-center">
        {/* Compact Dual RGB Ambient Control Bar (Tavan/Yatak & Ayak Altı) */}
        {ambientPanelOpen && (
          <div
            className="pointer-events-auto mb-1.5 flex flex-col gap-1.5 border border-white/15 bg-[rgba(15,19,25,0.95)] px-3 py-2"
            style={{ borderRadius: '6px' }}
          >
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="w-[82px] shrink-0 text-[11px] font-semibold text-slate-300">
                Tavan / Yatak
              </span>
              <div className="flex flex-wrap items-center gap-1">
                {AMBIENT_OPTIONS.map((opt) => {
                  const active = telemetry.ambientColor === opt.id;
                  return (
                    <button
                      key={`cab-${opt.id}`}
                      type="button"
                      onClick={() => vp?.setAmbientColor(opt.id)}
                      className={`flex items-center gap-1.5 px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-white text-slate-950'
                          : 'bg-white/8 text-slate-200 hover:bg-white/16'
                      }`}
                      style={{ borderRadius: '4px' }}
                      title={opt.label}
                    >
                      <span
                        className="h-3 w-3 shrink-0 rounded-full border border-white/35"
                        style={{ background: opt.swatch }}
                        aria-hidden="true"
                      />
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="h-px bg-white/10" aria-hidden="true" />

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="w-[82px] shrink-0 text-[11px] font-semibold text-slate-300">
                Ayak Altı
              </span>
              <div className="flex flex-wrap items-center gap-1">
                {AMBIENT_OPTIONS.map((opt) => {
                  const active = telemetry.footwellColor === opt.id;
                  return (
                    <button
                      key={`fw-${opt.id}`}
                      type="button"
                      onClick={() => vp?.setFootwellColor(opt.id)}
                      className={`flex items-center gap-1.5 px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-white text-slate-950'
                          : 'bg-white/8 text-slate-200 hover:bg-white/16'
                      }`}
                      style={{ borderRadius: '4px' }}
                      title={opt.label}
                    >
                      <span
                        className="h-3 w-3 shrink-0 rounded-full border border-white/35"
                        style={{ background: opt.swatch }}
                        aria-hidden="true"
                      />
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Contextual quick bar when walking inside cabin, sitting on bed, or standing outside */}
        {(telemetry.cameraMode === 'walk' ||
          telemetry.cameraMode === 'bed' ||
          telemetry.cameraMode === 'ground') && (
          <div
            className="pointer-events-auto mb-1.5 flex flex-wrap items-center justify-center gap-1.5 border border-white/15 bg-[rgba(15,19,25,0.92)] px-3 py-1.5 text-xs text-slate-200"
            style={{ borderRadius: '6px' }}
          >
            {telemetry.cameraMode === 'bed' ? (
              <button
                type="button"
                onClick={() => vp?.startCabinWalk()}
                className="flex items-center gap-1.5 bg-white/10 px-2.5 py-1 font-medium text-white hover:bg-white/20 whitespace-nowrap"
                style={{ borderRadius: '4px' }}
              >
                <Footprints className="h-3.5 w-3.5" />
                Yataktan Kalk
              </button>
            ) : (
              <button
                type="button"
                onClick={() => vp?.sitOnBed()}
                className="flex items-center gap-1.5 bg-white/10 px-2.5 py-1 font-medium text-white hover:bg-white/20 whitespace-nowrap"
                style={{ borderRadius: '4px' }}
              >
                <BedDouble className="h-3.5 w-3.5" />
                Yatağa Otur
              </button>
            )}
            <button
              type="button"
              onClick={() => vp?.returnToDriverSeat()}
              className="flex items-center gap-1.5 bg-amber-500 px-2.5 py-1 font-semibold text-slate-950 hover:bg-amber-400 whitespace-nowrap"
              style={{ borderRadius: '4px' }}
            >
              <Armchair className="h-3.5 w-3.5" />
              {telemetry.cameraMode === 'ground' ? 'Araca Bin' : 'Sürücüye Dön'}
            </button>
            {telemetry.cameraMode !== 'ground' && (
              <span className="hidden pl-1 text-[11px] text-slate-400 sm:inline">
                {telemetry.cameraMode === 'bed'
                  ? 'Sürükle: Etrafa Bak'
                  : 'W/A/S/D: Yürü · Sürükle: Bak'}
              </span>
            )}
            {telemetry.cameraMode === 'ground' && (
              <span className="hidden pl-1 text-[11px] text-slate-400 sm:inline">
                W/A/S/D: Araç Etrafında Yürü · Sürükle: Bak
              </span>
            )}
          </div>
        )}

        {/* Toggle handle row */}
        <div className="pointer-events-auto mb-1.5 flex flex-wrap items-center justify-center gap-1.5">
          <button
            type="button"
            onClick={() => setDockOpen((v) => !v)}
            className="flex items-center gap-1.5 border border-white/15 bg-[rgba(15,19,25,0.88)] px-3.5 py-1 text-xs font-medium text-slate-200 transition-colors hover:bg-[rgba(28,34,44,0.95)] whitespace-nowrap"
            style={{ borderRadius: '6px' }}
          >
            {dockOpen ? (
              <>
                <ChevronDown className="h-3.5 w-3.5" />
                Paneli Gizle
              </>
            ) : (
              <>
                <ChevronUp className="h-3.5 w-3.5" />
                Kontroller
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => vp?.toggleDoors()}
            className={`flex items-center gap-1.5 border px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
              telemetry.doorsOpen
                ? 'border-amber-400/50 bg-amber-500 text-slate-950 hover:bg-amber-400'
                : 'border-white/15 bg-[rgba(15,19,25,0.88)] text-slate-200 hover:bg-[rgba(28,34,44,0.95)]'
            }`}
            style={{ borderRadius: '6px' }}
          >
            <DoorOpen className="h-3.5 w-3.5" />
            {telemetry.doorsOpen ? 'Kapıları Kapat' : 'Kapıları Aç'}
          </button>

          <button
            type="button"
            onClick={() => vp?.startCabinWalk()}
            className={`flex items-center gap-1.5 border px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
              telemetry.cameraMode === 'walk'
                ? 'border-amber-400/50 bg-amber-500 text-slate-950 hover:bg-amber-400'
                : 'border-white/15 bg-[rgba(15,19,25,0.88)] text-slate-200 hover:bg-[rgba(28,34,44,0.95)]'
            }`}
            style={{ borderRadius: '6px' }}
          >
            <Footprints className="h-3.5 w-3.5" />
            Kabin Yürüyüş
          </button>

          <button
            type="button"
            onClick={() =>
              telemetry.cameraMode === 'bed' ? vp?.startCabinWalk() : vp?.sitOnBed()
            }
            className={`flex items-center gap-1.5 border px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
              telemetry.cameraMode === 'bed'
                ? 'border-amber-400/50 bg-amber-500 text-slate-950 hover:bg-amber-400'
                : 'border-white/15 bg-[rgba(15,19,25,0.88)] text-slate-200 hover:bg-[rgba(28,34,44,0.95)]'
            }`}
            style={{ borderRadius: '6px' }}
          >
            <BedDouble className="h-3.5 w-3.5" />
            {telemetry.cameraMode === 'bed' ? 'Yataktan Kalk' : 'Yatağa Otur'}
          </button>

          <button
            type="button"
            onClick={() =>
              telemetry.cameraMode === 'ground' ? vp?.enterTruck() : vp?.exitTruck()
            }
            className={`flex items-center gap-1.5 border px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
              telemetry.cameraMode === 'ground'
                ? 'border-emerald-400/50 bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                : 'border-white/15 bg-[rgba(15,19,25,0.88)] text-slate-200 hover:bg-[rgba(28,34,44,0.95)]'
            }`}
            style={{ borderRadius: '6px' }}
          >
            {telemetry.cameraMode === 'ground' ? (
              <>
                <LogIn className="h-3.5 w-3.5" />
                Araca Bin
              </>
            ) : (
              <>
                <LogOut className="h-3.5 w-3.5" />
                Araçtan İn
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleToggleSeatPanel}
            className={`flex items-center gap-1.5 border px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
              seatPanelOpen
                ? 'border-amber-400/50 bg-amber-500 text-slate-950 hover:bg-amber-400'
                : 'border-white/15 bg-[rgba(15,19,25,0.88)] text-slate-200 hover:bg-[rgba(28,34,44,0.95)]'
            }`}
            style={{ borderRadius: '6px' }}
          >
            <Armchair className="h-3.5 w-3.5" />
            Koltuk Ayarı
          </button>

          <button
            type="button"
            onClick={() => setAmbientPanelOpen((v) => !v)}
            className={`flex items-center gap-1.5 border px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
              ambientPanelOpen
                ? 'border-amber-400/50 bg-amber-500 text-slate-950 hover:bg-amber-400'
                : 'border-white/15 bg-[rgba(15,19,25,0.88)] text-slate-200 hover:bg-[rgba(28,34,44,0.95)]'
            }`}
            style={{ borderRadius: '6px' }}
          >
            <Palette className="h-3.5 w-3.5" />
            Ambiyans
          </button>

          <button
            type="button"
            onClick={() => setTouchControlsOpen((v) => !v)}
            className={`flex items-center gap-1.5 border px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
              touchControlsOpen
                ? 'border-amber-400/50 bg-amber-500 text-slate-950 hover:bg-amber-400'
                : 'border-white/15 bg-[rgba(15,19,25,0.88)] text-slate-200 hover:bg-[rgba(28,34,44,0.95)]'
            }`}
            style={{ borderRadius: '6px' }}
          >
            <Gauge className="h-3.5 w-3.5" />
            900° Direksiyon
          </button>

          <button
            type="button"
            onClick={() => {
              setCarPlayOpen(true);
              setCarPlayMinimized(false);
            }}
            className={`flex items-center gap-1.5 border px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
              carPlayOpen && !carPlayMinimized
                ? 'border-red-400/60 bg-red-600 text-white hover:bg-red-500'
                : activeTrack
                  ? 'border-red-500/60 bg-[rgba(40,14,18,0.92)] text-red-200 hover:bg-[rgba(65,18,24,0.95)]'
                  : 'border-white/15 bg-[rgba(15,19,25,0.88)] text-slate-200 hover:bg-[rgba(28,34,44,0.95)]'
            }`}
            style={{ borderRadius: '6px' }}
          >
            <Youtube className="h-3.5 w-3.5 text-red-400" />
            CarPlay
            {activeTrack && (
              <span className="h-1.5 w-1.5 rounded-full bg-red-400" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={() => vp?.toggleGrilleStrobe()}
            className={`flex items-center gap-1.5 border px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
              telemetry.grilleStrobeOn
                ? 'border-white/30 bg-gradient-to-r from-red-600 to-blue-600 text-white hover:from-red-500 hover:to-blue-500'
                : 'border-white/15 bg-[rgba(15,19,25,0.88)] text-slate-200 hover:bg-[rgba(28,34,44,0.95)]'
            }`}
            style={{ borderRadius: '6px' }}
          >
            <Zap className="h-3.5 w-3.5" />
            Çakar LED
          </button>
        </div>

        {dockOpen && (
          <div
            className="pointer-events-auto w-full border border-white/15 bg-[rgba(15,19,25,0.88)] p-3 text-slate-100 shadow-2xl"
            style={{ borderRadius: '8px' }}
          >
            {/* Tab Row */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2.5">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setActiveTab('camera')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    activeTab === 'camera'
                      ? 'bg-amber-500 text-slate-950'
                      : 'text-slate-300 hover:bg-white/10 hover:text-white'
                  }`}
                  style={{ borderRadius: '4px' }}
                >
                  <Camera className="h-3.5 w-3.5" />
                  Kamera ve Işık
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('trim')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    activeTab === 'trim'
                      ? 'bg-amber-500 text-slate-950'
                      : 'text-slate-300 hover:bg-white/10 hover:text-white'
                  }`}
                  style={{ borderRadius: '4px' }}
                >
                  <Sliders className="h-3.5 w-3.5" />
                  İç ve Dış Detay
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('controls')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    activeTab === 'controls'
                      ? 'bg-amber-500 text-slate-950'
                      : 'text-slate-300 hover:bg-white/10 hover:text-white'
                  }`}
                  style={{ borderRadius: '4px' }}
                >
                  <Lightbulb className="h-3.5 w-3.5" />
                  Donanım ve Sürüş
                </button>
              </div>

              {/* Quick essential driving actions always visible */}
              <div className="flex items-center gap-1.5">
                <div
                  className="flex items-center overflow-hidden border border-white/12 bg-white/5"
                  style={{ borderRadius: '4px' }}
                  role="group"
                  aria-label="Otomatik vites"
                >
                  {DRIVE_MODES.map((dm) => {
                    const active = telemetry.driveMode === dm;
                    const activeCls =
                      dm === 'R'
                        ? 'bg-red-600 text-white'
                        : dm === 'N'
                          ? 'bg-amber-400 text-slate-950'
                          : 'bg-emerald-500 text-slate-950';
                    return (
                      <button
                        key={dm}
                        type="button"
                        onClick={() => vp?.setDriveMode(dm)}
                        className={`px-2.5 py-1.5 text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                          active ? activeCls : 'text-slate-300 hover:bg-white/10 hover:text-white'
                        }`}
                      >
                        {dm}
                      </button>
                    );
                  })}
                </div>
                <button
                  type="button"
                  onClick={() => vp?.toggleParkingBrake()}
                  className={`px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    telemetry.parkingBrake
                      ? 'bg-red-600 text-white hover:bg-red-500'
                      : 'bg-white/10 text-slate-200 hover:bg-white/20'
                  }`}
                  style={{ borderRadius: '4px' }}
                >
                  {telemetry.parkingBrake ? 'El Freni Çekili' : 'El Freni Bırak'}
                </button>
                <button
                  type="button"
                  onClick={() => vp?.toggleAudio()}
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    telemetry.audioEnabled
                      ? 'bg-white/18 text-white'
                      : 'bg-white/8 text-slate-300 hover:bg-white/15'
                  }`}
                  style={{ borderRadius: '4px' }}
                  aria-label="Ses"
                >
                  {telemetry.audioEnabled ? (
                    <Volume2 className="h-3.5 w-3.5" />
                  ) : (
                    <VolumeX className="h-3.5 w-3.5" />
                  )}
                  <span className="hidden sm:inline">Ses</span>
                </button>
              </div>
            </div>

            {/* Active Tab Body */}
            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2.5">
              {activeTab === 'camera' && (
                <>
                  <div className="no-scrollbar flex items-center gap-1 overflow-x-auto">
                    {CAMERA_OPTIONS.map((cam) => (
                      <button
                        key={cam.id}
                        type="button"
                        onClick={() => vp?.setCameraMode(cam.id)}
                        className={`px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                          telemetry.cameraMode === cam.id
                            ? 'bg-white text-slate-950'
                            : 'bg-white/8 text-slate-200 hover:bg-white/16'
                        }`}
                        style={{ borderRadius: '4px' }}
                      >
                        {cam.label}
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center gap-1">
                    {LIGHT_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => vp?.setLightingMode(opt.id)}
                        className={`flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                          telemetry.lightingMode === opt.id
                            ? 'bg-white text-slate-950'
                            : 'bg-white/8 text-slate-200 hover:bg-white/16'
                        }`}
                        style={{ borderRadius: '4px' }}
                      >
                        {opt.id === 'day' && <Sun className="h-3.5 w-3.5" />}
                        {opt.id === 'sunset' && <Sunrise className="h-3.5 w-3.5" />}
                        {opt.id === 'night' && <Moon className="h-3.5 w-3.5" />}
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </>
              )}

              {activeTab === 'trim' && (
                <>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {TRIM_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          vp?.setInteriorStyle(opt.id);
                          if (
                            telemetry.cameraMode !== 'interior' &&
                            telemetry.cameraMode !== 'cabinDetail'
                          ) {
                            vp?.setCameraMode('cabinDetail');
                          }
                        }}
                        className={`px-3 py-1.5 text-left text-xs transition-colors whitespace-nowrap shrink-0 ${
                          telemetry.interiorStyle === opt.id
                            ? 'bg-white text-slate-950 font-semibold'
                            : 'bg-white/8 text-slate-200 hover:bg-white/16 font-medium'
                        }`}
                        style={{ borderRadius: '4px' }}
                        title={opt.desc}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => vp?.toggleDoors()}
                      className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        telemetry.doorsOpen
                          ? 'bg-amber-500 text-slate-950'
                          : 'bg-white/8 text-slate-200 hover:bg-white/16'
                      }`}
                      style={{ borderRadius: '4px' }}
                    >
                      <DoorOpen className="h-3.5 w-3.5" />
                      {telemetry.doorsOpen ? 'Kapıları Kapat' : 'Kapıları Aç'}
                    </button>
                    <button
                      type="button"
                      onClick={() => vp?.toggleSideSkirts()}
                      className={`px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        telemetry.sideSkirts
                          ? 'bg-white text-slate-950'
                          : 'bg-white/8 text-slate-200 hover:bg-white/16'
                      }`}
                      style={{ borderRadius: '4px' }}
                    >
                      {telemetry.sideSkirts ? 'Yan Etek: Açık' : 'Yan Etek: Kapalı'}
                    </button>
                  </div>
                </>
              )}

              {activeTab === 'controls' && (
                <>
                  <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto">
                    <button
                      type="button"
                      onClick={() => vp?.toggleHeadlights()}
                      className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        telemetry.headlights
                          ? 'bg-amber-400 text-slate-950'
                          : 'bg-white/8 text-slate-200 hover:bg-white/16'
                      }`}
                      style={{ borderRadius: '4px' }}
                    >
                      <Lightbulb className="h-3.5 w-3.5" />
                      {!telemetry.headlights
                        ? 'Farlar: Kapalı'
                        : telemetry.highBeams
                          ? 'Uzun Far'
                          : 'Kısa Far'}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        vp?.setSignalMode(telemetry.signal === 'left' ? 'off' : 'left')
                      }
                      className={`px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        telemetry.signal === 'left'
                          ? 'bg-emerald-500 text-slate-950'
                          : 'bg-white/8 text-slate-200 hover:bg-white/16'
                      }`}
                      style={{ borderRadius: '4px' }}
                    >
                      Sol Sinyal
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        vp?.setSignalMode(telemetry.signal === 'right' ? 'off' : 'right')
                      }
                      className={`px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        telemetry.signal === 'right'
                          ? 'bg-emerald-500 text-slate-950'
                          : 'bg-white/8 text-slate-200 hover:bg-white/16'
                      }`}
                      style={{ borderRadius: '4px' }}
                    >
                      Sağ Sinyal
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        vp?.setSignalMode(
                          telemetry.signal === 'hazard' ? 'off' : 'hazard'
                        )
                      }
                      className={`px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        telemetry.signal === 'hazard'
                          ? 'bg-red-600 text-white'
                          : 'bg-white/8 text-slate-200 hover:bg-white/16'
                      }`}
                      style={{ borderRadius: '4px' }}
                    >
                      Dörtlü
                    </button>
                    <button
                      type="button"
                      onClick={() => vp?.toggleWipers()}
                      className={`flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        telemetry.wipers
                          ? 'bg-white text-slate-950'
                          : 'bg-white/8 text-slate-200 hover:bg-white/16'
                      }`}
                      style={{ borderRadius: '4px' }}
                    >
                      <Wind className="h-3.5 w-3.5" />
                      Silecek
                    </button>
                    <button
                      type="button"
                      onClick={() => vp?.triggerHorn()}
                      className="px-2.5 py-1.5 text-xs font-medium bg-white/8 text-slate-200 hover:bg-white/16 whitespace-nowrap shrink-0"
                      style={{ borderRadius: '4px' }}
                    >
                      Korna
                    </button>
                    <button
                      type="button"
                      onClick={() => vp?.toggleSunVisors()}
                      className={`px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        telemetry.sunVisorsDown
                          ? 'bg-amber-400 text-slate-950'
                          : 'bg-white/8 text-slate-200 hover:bg-white/16'
                      }`}
                      style={{ borderRadius: '4px' }}
                    >
                      Güneşlik
                    </button>
                    <button
                      type="button"
                      onClick={() => vp?.toggleReadingLights()}
                      className={`px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        telemetry.readingLightsOn
                          ? 'bg-amber-300 text-slate-950'
                          : 'bg-white/8 text-slate-200 hover:bg-white/16'
                      }`}
                      style={{ borderRadius: '4px' }}
                    >
                      Okuma Işığı
                    </button>
                    <button
                      type="button"
                      onClick={() => vp?.toggleFridge()}
                      className={`px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        telemetry.fridgeOpen
                          ? 'bg-sky-400 text-slate-950'
                          : 'bg-white/8 text-slate-200 hover:bg-white/16'
                      }`}
                      style={{ borderRadius: '4px' }}
                    >
                      Buzdolabı
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => vp?.resetTruck()}
                    className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium bg-white/8 text-slate-200 hover:bg-white/16 whitespace-nowrap shrink-0"
                    style={{ borderRadius: '4px' }}
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Sıfırla
                  </button>
                </>
              )}
            </div>

            {/* Quiet keyboard shortcut line */}
            <div className="mt-2.5 hidden items-center justify-between border-t border-white/8 pt-2 text-[11px] text-slate-400 md:flex">
              <span>
                W/A/S/D Sürüş <span aria-hidden="true">·</span> 1/2/3 R-N-D{' '}
                <span aria-hidden="true">·</span> Space El Freni{' '}
                <span aria-hidden="true">·</span> C Kamera{' '}
                <span aria-hidden="true">·</span> O Kapılar{' '}
                <span aria-hidden="true">·</span> L Far{' '}
                <span aria-hidden="true">·</span> Q/E/F Sinyal{' '}
                <span aria-hidden="true">·</span> H Korna{' '}
                <span aria-hidden="true">·</span> V Panel
              </span>
              <span className="font-mono-num">
                {Math.round(telemetry.odometerKm)} km <span aria-hidden="true">·</span>{' '}
                {telemetry.airPressureBar.toFixed(1)} bar
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
