import { useEffect, useRef } from 'react';
import { Compass, MapPin, Navigation, X, Youtube } from 'lucide-react';

export interface NavWaypoint {
  id: string;
  label: string;
  x: number;
  z: number;
}

export const TRACK_WAYPOINTS: NavWaypoint[] = [
  { id: 'start', label: 'Başlangıç', x: 0, z: 0 },
  { id: 'kasis', label: 'Kasis Testi', x: 0, z: 68 },
  { id: 'slalom', label: 'Slalom', x: -16, z: 68 },
  { id: 'skidpad', label: 'Skidpad', x: 42, z: 0 },
  { id: 'north', label: 'Kuzey Düzlük', x: 0, z: 210 },
];

interface NavigationOverlayProps {
  truckX: number;
  truckZ: number;
  headingDeg: number;
  speedKmh: number;
  destination: NavWaypoint | null;
  onSelectDestination: (wp: NavWaypoint | null) => void;
  onOpenCarPlay: () => void;
  onClose: () => void;
}

export function NavigationOverlay({
  truckX,
  truckZ,
  headingDeg,
  speedKmh,
  destination,
  onSelectDestination,
  onOpenCarPlay,
  onClose,
}: NavigationOverlayProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = 310;
    const h = 228;
    if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
      canvas.width = w * dpr;
      canvas.height = h * dpr;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.scale(dpr, dpr);

    // Dark automotive GPS canvas background
    ctx.fillStyle = '#09111c';
    ctx.fillRect(0, 0, w, h);

    // Radar coordinate grid
    ctx.strokeStyle = 'rgba(56,189,248,0.10)';
    ctx.lineWidth = 1;
    for (let x = 0; x < w; x += 28) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 0; y < h; y += 28) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    const cx = w * 0.5;
    const cy = h * 0.52;
    const scale = 0.42; // Shows entire proving ground clearly!

    // Center map on world (0, 20) so all track zones & barrier stay readable
    const viewX = truckX * 0.35;
    const viewZ = truckZ * 0.35 + 16;
    const toScreen = (wx: number, wz: number): [number, number] => [
      cx - (wx - viewX) * scale,
      cy - (wz - viewZ) * scale,
    ];

    // Proving ground rings & perimeter jersey barrier
    const [ox, oz] = toScreen(0, 0);
    const rings: [number, string, number][] = [
      [244, '#334155', 2.5],
      [138, '#475569', 1.4],
      [78, '#64748b', 1.4],
      [42, '#eab308', 2.0],
      [18, '#94a3b8', 1.4],
    ];
    rings.forEach(([r, col, lw]) => {
      ctx.strokeStyle = col;
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.arc(ox, oz, r * scale, 0, Math.PI * 2);
      ctx.stroke();
    });

    // Acceleration straight strip
    const [s1x, s1y] = toScreen(-3.8, -145);
    const [s2x, s2y] = toScreen(3.8, 260);
    ctx.fillStyle = 'rgba(148,163,184,0.22)';
    ctx.fillRect(
      Math.min(s1x, s2x),
      Math.min(s1y, s2y),
      Math.max(4, Math.abs(s2x - s1x)),
      Math.abs(s2y - s1y)
    );

    // Light poles along strip flanks
    ctx.fillStyle = 'rgba(250,204,21,0.45)';
    for (let pz = -144; pz <= 144; pz += 48) {
      const [lpx, lpy] = toScreen(18, pz);
      const [rpx, rpy] = toScreen(-32, pz);
      ctx.fillRect(lpx - 1, lpy - 1, 2, 2);
      ctx.fillRect(rpx - 1, rpy - 1, 2, 2);
    }

    // Speed bump test course markers along main strip
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 2.2;
    [20, 31, 44, 51, 58, 65, 72, 79, 92, 97, 102, 107, 112, 124].forEach((bz) => {
      const [bx1, by1] = toScreen(-3.6, bz);
      const [bx2, by2] = toScreen(3.6, bz);
      ctx.beginPath();
      ctx.moveTo(bx1, by1);
      ctx.lineTo(bx2, by2);
      ctx.stroke();
    });

    // Slalom cones
    ctx.fillStyle = '#f97316';
    for (let i = 0; i < 8; i++) {
      const [px, py] = toScreen(-16, 20 + i * 14);
      ctx.beginPath();
      ctx.arc(px, py, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Starting bay marker
    const [bx, by] = toScreen(0, 0);
    ctx.strokeStyle = 'rgba(248,250,252,0.5)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(bx - 3, by - 4, 6, 8);

    // Waypoint dots
    TRACK_WAYPOINTS.forEach((wp) => {
      const [wx, wy] = toScreen(wp.x, wp.z);
      const isActive = destination?.id === wp.id;
      ctx.fillStyle = isActive ? '#ef4444' : 'rgba(125,211,252,0.55)';
      ctx.beginPath();
      ctx.arc(wx, wy, isActive ? 5.5 : 3.2, 0, Math.PI * 2);
      ctx.fill();
      if (isActive) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
    });

    // Truck live position
    const [tx, ty] = toScreen(truckX, truckZ);

    // Active dashed route line
    if (destination) {
      const [dx, dy] = toScreen(destination.x, destination.z);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2.6;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(dx, dy);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Live truck arrow + heading cone
    const headRad = (headingDeg * Math.PI) / 180;
    ctx.save();
    ctx.translate(tx, ty);
    ctx.rotate(-headRad);
    ctx.fillStyle = 'rgba(56,189,248,0.22)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, 22, -Math.PI * 0.68, -Math.PI * 0.32);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#38bdf8';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -9);
    ctx.lineTo(6.5, 7);
    ctx.lineTo(0, 3.5);
    ctx.lineTo(-6.5, 7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // North compass tick
    ctx.fillStyle = 'rgba(15,23,42,0.85)';
    ctx.fillRect(w - 30, 8, 22, 22);
    ctx.fillStyle = '#f87171';
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('K', w - 19, 23);

    ctx.restore();
  }, [truckX, truckZ, headingDeg, destination]);

  const distM = destination
    ? Math.round(Math.hypot(destination.x - truckX, destination.z - truckZ))
    : null;
  const headingNorm = ((Math.round(-headingDeg) % 360) + 360) % 360;

  return (
    <aside
      className="fixed left-5 top-20 z-30 w-[310px] max-w-[calc(100vw-40px)] overflow-hidden border border-sky-400/35 bg-[rgba(10,14,21,0.95)] text-slate-100 shadow-2xl"
      style={{ borderRadius: '12px' }}
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-white/10 bg-[#0d1420] px-3 py-2">
        <div className="flex items-center gap-2">
          <div className="flex h-6 w-6 items-center justify-center rounded-md bg-sky-500/20 text-sky-400">
            <Navigation className="h-3.5 w-3.5" />
          </div>
          <div>
            <h2 className="text-xs font-bold tracking-wide text-white">GPS Navigasyon</h2>
            <p className="text-[10px] text-slate-400">Deneme Pisti Canlı Harita</p>
          </div>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onOpenCarPlay}
            className="flex items-center gap-1 rounded bg-white/8 px-2 py-1 text-[10px] font-semibold text-slate-200 transition-colors hover:bg-red-600 hover:text-white"
            title="CarPlay Ekranını Aç"
          >
            <Youtube className="h-3 w-3" />
            Müzik
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-slate-400 transition-colors hover:bg-white/10 hover:text-white"
            aria-label="Navigasyonu Kapat"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Live Map Canvas */}
      <div className="relative bg-[#09111c]">
        <canvas ref={canvasRef} className="block h-[228px] w-full" />
        <div className="pointer-events-none absolute bottom-2 left-2 right-2 flex items-center justify-between rounded-md bg-[rgba(7,11,18,0.88)] px-2.5 py-1 text-[11px]">
          <div className="flex items-center gap-1.5 text-sky-300">
            <Compass className="h-3.5 w-3.5" />
            <span className="font-mono-num font-semibold">{headingNorm}°</span>
          </div>
          <span className="font-mono-num font-semibold text-white">
            {Math.round(speedKmh)} km/h
          </span>
          <span className="font-semibold text-amber-300">
            {distM !== null ? `${distM} m` : 'Serbest'}
          </span>
        </div>
      </div>

      {/* Clickable Destination Waypoints */}
      <div className="border-t border-white/10 p-2.5">
        <div className="mb-1.5 flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-slate-400">
          <span className="flex items-center gap-1">
            <MapPin className="h-3 w-3 text-sky-400" />
            Hedef Seç
          </span>
          {destination && (
            <button
              type="button"
              onClick={() => onSelectDestination(null)}
              className="text-sky-400 hover:text-sky-300"
            >
              Temizle
            </button>
          )}
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {TRACK_WAYPOINTS.map((wp) => {
            const active = destination?.id === wp.id;
            return (
              <button
                key={wp.id}
                type="button"
                onClick={() => onSelectDestination(active ? null : wp)}
                className={`rounded-md border px-2 py-1.5 text-left text-[11px] font-semibold transition-colors ${
                  active
                    ? 'border-sky-400 bg-sky-500/20 text-white'
                    : 'border-white/10 bg-white/5 text-slate-300 hover:border-white/25 hover:bg-white/10'
                }`}
              >
                {wp.label}
              </button>
            );
          })}
        </div>
      </div>
    </aside>
  );
}
