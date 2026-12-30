import * as THREE from 'three';

export interface TextureBundle {
  licensePlate: THREE.CanvasTexture;
  tirSign: THREE.CanvasTexture;
  axorBadge: THREE.CanvasTexture;
  badge1840: THREE.CanvasTexture;
  grilleMesh: THREE.CanvasTexture;
  grilleMeshBump: THREE.CanvasTexture;
  tireTread: THREE.CanvasTexture;
  tireTreadBump: THREE.CanvasTexture;
  tireSidewall: THREE.CanvasTexture;
  headlightLens: THREE.CanvasTexture;
  headlightBump: THREE.CanvasTexture;
  taillightLens: THREE.CanvasTexture;
  fenderRibBump: THREE.CanvasTexture;
  tanSeatBack: THREE.CanvasTexture;
  tanSeatCushion: THREE.CanvasTexture;
  quiltedBeige: THREE.CanvasTexture;
  quiltedBeigeBump: THREE.CanvasTexture;
  blueVelvetMat: THREE.CanvasTexture;
  blueVelvetBump: THREE.CanvasTexture;
  factorySeatFabric: THREE.CanvasTexture;
  mattressFabric: THREE.CanvasTexture;
  speedometerDial: THREE.CanvasTexture;
  tachometerDial: THREE.CanvasTexture;
  subGaugesDial: THREE.CanvasTexture;
  switchPanel: THREE.CanvasTexture;
  centerHvacPanel: THREE.CanvasTexture;
  radioTachograph: THREE.CanvasTexture;
  asphaltMap: THREE.CanvasTexture;
  asphaltBump: THREE.CanvasTexture;
  asphaltRough: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  lcdCanvas: HTMLCanvasElement;
  lcdCtx: CanvasRenderingContext2D;
  lcdTexture: THREE.CanvasTexture;
  doorDecalSticker: THREE.CanvasTexture;
  dashGrainBump: THREE.CanvasTexture;
  leatherGrainBump: THREE.CanvasTexture;
  concreteMap: THREE.CanvasTexture;
  redVelvetMap: THREE.CanvasTexture;
  redVelvetBump: THREE.CanvasTexture;
  dashTasselFringe: THREE.CanvasTexture;
  upperValanceCurtain: THREE.CanvasTexture;
  meshSideCurtain: THREE.CanvasTexture;
  artvinDecal: THREE.CanvasTexture;
  masallahDecal: THREE.CanvasTexture;
  shifterBadge: THREE.CanvasTexture;
  srsAirbagMap: THREE.CanvasTexture;
  areonXMap: THREE.CanvasTexture;
  carPlayCanvas: HTMLCanvasElement;
  carPlayCtx: CanvasRenderingContext2D;
  carPlayTexture: THREE.CanvasTexture;
  rgbChaseTexture: THREE.CanvasTexture;
  aCakirNeonMap: THREE.CanvasTexture;
  roofLightboxMap: THREE.CanvasTexture;
  kasisSignMap: THREE.CanvasTexture;
  gpsCanvas: HTMLCanvasElement;
  gpsCtx: CanvasRenderingContext2D;
  gpsTexture: THREE.CanvasTexture;
  brushedAluMap: THREE.CanvasTexture;
  ribbedTrayMap: THREE.CanvasTexture;
  mirrorCamLeftMap: THREE.CanvasTexture;
  mirrorCamRightMap: THREE.CanvasTexture;
  standardCarpetMap: THREE.CanvasTexture;
  standardCarpetBump: THREE.CanvasTexture;
  dispose: () => void;
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  isColor: boolean,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = anisotropy;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  } else {
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
  }
  tex.needsUpdate = true;
  return tex;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawDiamondQuilt(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  step: number,
  baseColor: string,
  lineDark: string,
  lineLight: string
) {
  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, w, h);

  // Subtle fabric noise
  for (let i = 0; i < 1600; i++) {
    const nx = (i * 73) % w;
    const ny = (i * 197 + Math.floor(i / 40) * 31) % h;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.03)';
    ctx.fillRect(nx, ny, 2, 2);
  }

  // Diagonal grid
  for (let k = -h; k < w + h; k += step) {
    // Shadow line
    ctx.strokeStyle = lineDark;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(k, 0);
    ctx.lineTo(k + h, h);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(k, 0);
    ctx.lineTo(k - h, h);
    ctx.stroke();

    // Highlight stitch
    ctx.strokeStyle = lineLight;
    ctx.lineWidth = 1.2;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(k + 1.5, 0);
    ctx.lineTo(k + h + 1.5, h);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(k - 1.5, 0);
    ctx.lineTo(k - h - 1.5, h);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Intersection soft tufts
  for (let y = 0; y <= h; y += step / 2) {
    const odd = Math.round(y / (step / 2)) % 2;
    for (let x = odd * (step / 2); x <= w; x += step) {
      const grad = ctx.createRadialGradient(x, y, 0.5, x, y, step * 0.22);
      grad.addColorStop(0, 'rgba(0,0,0,0.18)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, y, step * 0.22, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

export function drawLcdScreen(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  speedKmh: number,
  gear: number,
  rpm: number,
  odometerKm: number,
  fuelPct: number,
  coolantTempC: number,
  parkingBrake: boolean,
  airBar: number,
  headlights = false,
  highBeams = false,
  hazard = false
) {
  // Classic crisp Mercedes-Benz Axor monochrome/steel-blue multi-info LCD display
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#c8dce8');
  bg.addColorStop(0.5, '#b8cfdd');
  bg.addColorStop(1, '#a9c2d2');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Inner bezel border
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, w - 4, h - 4);

  // Live clock + air pressure + active status badges
  const now = new Date();
  const clockStr = `${now.getHours().toString().padStart(2, '0')}:${now
    .getMinutes()
    .toString()
    .padStart(2, '0')}`;
  ctx.fillStyle = '#0f172a';
  ctx.font = `700 ${Math.round(h * 0.11)}px monospace`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(clockStr, 14, Math.round(h * 0.14));

  ctx.textAlign = 'right';
  ctx.fillText(`${airBar.toFixed(1)} bar`, w - 14, Math.round(h * 0.14));

  if (parkingBrake) {
    ctx.fillStyle = '#991b1b';
    drawRoundedRect(ctx, w * 0.38, h * 0.055, w * 0.24, h * 0.16, 6);
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.font = `800 ${Math.round(h * 0.1)}px monospace`;
    ctx.textAlign = 'center';
    ctx.fillText('PARK', w * 0.5, Math.round(h * 0.135));
  } else if (hazard) {
    ctx.fillStyle = '#b91c1c';
    drawRoundedRect(ctx, w * 0.36, h * 0.055, w * 0.28, h * 0.16, 6);
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.font = `800 ${Math.round(h * 0.095)}px monospace`;
    ctx.textAlign = 'center';
    ctx.fillText('▲ DÖRTLÜ', w * 0.5, Math.round(h * 0.135));
  } else if (headlights) {
    ctx.fillStyle = highBeams ? '#1d4ed8' : '#15803d';
    drawRoundedRect(ctx, w * 0.39, h * 0.055, w * 0.22, h * 0.16, 6);
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.font = `800 ${Math.round(h * 0.095)}px monospace`;
    ctx.textAlign = 'center';
    ctx.fillText(highBeams ? 'UZUN' : 'FAR', w * 0.5, Math.round(h * 0.135));
  }

  // Horizontal divider
  ctx.strokeStyle = 'rgba(15,23,42,0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(10, h * 0.25);
  ctx.lineTo(w - 10, h * 0.25);
  ctx.stroke();

  // Center big digital speed & gear block
  const gearLabel = gear === -1 ? 'R' : gear === 0 ? 'N' : `D${gear}`;
  ctx.fillStyle = '#0f172a';
  ctx.font = `800 ${Math.round(h * 0.34)}px monospace`;
  ctx.textAlign = 'left';
  ctx.fillText(`${Math.round(speedKmh).toString().padStart(2, ' ')}`, 18, Math.round(h * 0.5));
  ctx.font = `700 ${Math.round(h * 0.11)}px monospace`;
  ctx.fillText('km/h', 22, Math.round(h * 0.68));

  // Right side gear box
  ctx.fillStyle = 'rgba(15,23,42,0.12)';
  drawRoundedRect(ctx, w * 0.55, h * 0.31, w * 0.38, h * 0.38, 8);
  ctx.fill();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.fillStyle = '#0f172a';
  ctx.font = `800 ${Math.round(h * (gearLabel.length > 2 ? 0.22 : 0.27))}px monospace`;
  ctx.textAlign = 'center';
  ctx.fillText(gearLabel, w * 0.74, Math.round(h * 0.51));

  // Bottom bar (odometer, coolant, fuel bar)
  ctx.strokeStyle = 'rgba(15,23,42,0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(10, h * 0.76);
  ctx.lineTo(w - 10, h * 0.76);
  ctx.stroke();

  ctx.fillStyle = '#0f172a';
  ctx.font = `700 ${Math.round(h * 0.095)}px monospace`;
  ctx.textAlign = 'left';
  ctx.fillText(`${Math.round(odometerKm).toString().padStart(6, '0')} km`, 14, Math.round(h * 0.88));
  ctx.textAlign = 'right';
  ctx.fillText(`${Math.round(coolantTempC)}°C · ${Math.round(fuelPct)}%`, w - 14, Math.round(h * 0.88));
}

export function drawCarPlayScreen(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  nowPlayingTitle: string | null
) {
  // Deep automotive OLED CarPlay background
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#0f172a');
  bg.addColorStop(0.55, '#111827');
  bg.addColorStop(1, '#1f1116');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Left CarPlay dock rail
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(0, 0, 74, h);
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.fillRect(74, 0, 2, h);

  // Clock & LTE inside dock
  const now = new Date();
  const hh = now.getHours().toString().padStart(2, '0');
  const mm = now.getMinutes().toString().padStart(2, '0');
  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 22px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${hh}:${mm}`, 37, 36);
  ctx.fillStyle = '#38bdf8';
  ctx.font = '700 13px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillText('5G', 37, 58);

  // Mini dock app shortcuts
  const dockColors = ['#dc2626', '#22c55e', '#3b82f6'];
  dockColors.forEach((col, i) => {
    ctx.fillStyle = col;
    drawRoundedRect(ctx, 19, 86 + i * 58, 36, 36, 9);
    ctx.fill();
  });
  // Play glyph in YouTube dock icon
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(32, 96);
  ctx.lineTo(32, 112);
  ctx.lineTo(46, 104);
  ctx.closePath();
  ctx.fill();

  // Main YouTube CarPlay App Card (left half)
  const ytGrad = ctx.createLinearGradient(92, 22, 286, 168);
  ytGrad.addColorStop(0, '#dc2626');
  ytGrad.addColorStop(1, '#7f1d1d');
  ctx.fillStyle = ytGrad;
  drawRoundedRect(ctx, 92, 22, 196, 152, 22);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Big white YouTube play triangle
  ctx.fillStyle = '#ffffff';
  drawRoundedRect(ctx, 148, 52, 84, 58, 16);
  ctx.fill();
  ctx.fillStyle = '#dc2626';
  ctx.beginPath();
  ctx.moveTo(180, 68);
  ctx.lineTo(180, 94);
  ctx.lineTo(205, 81);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.font = '800 26px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('YouTube', 190, 142);

  // Right Navigation / Truck Status Card
  ctx.fillStyle = '#1e293b';
  drawRoundedRect(ctx, 304, 22, 190, 152, 22);
  ctx.fill();
  // Subtle road map lines
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(318, 146);
  ctx.lineTo(476, 48);
  ctx.stroke();
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(324, 154);
  ctx.lineTo(412, 92);
  ctx.lineTo(472, 92);
  ctx.stroke();
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '700 18px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('Axor 1840', 320, 50);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 14px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillText('Deneme Pisti', 320, 72);

  // Bottom Now Playing / Tap-to-Open YouTube Banner
  ctx.fillStyle = nowPlayingTitle ? 'rgba(220,38,38,0.28)' : 'rgba(255,255,255,0.09)';
  drawRoundedRect(ctx, 92, 190, 402, 54, 16);
  ctx.fill();
  ctx.strokeStyle = nowPlayingTitle ? 'rgba(248,113,113,0.5)' : 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = nowPlayingTitle ? '#fca5a5' : '#94a3b8';
  ctx.font = '700 13px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(nowPlayingTitle ? 'ŞİMDİ ÇALIYOR' : 'DOKUN & YOUTUBE AÇ', 110, 211);

  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 18px "Plus Jakarta Sans", Arial, sans-serif';
  const label = nowPlayingTitle
    ? nowPlayingTitle.length > 34
      ? `${nowPlayingTitle.slice(0, 33)}…`
      : nowPlayingTitle
    : 'Şarkı açmak için ekrana bas';
  ctx.fillText(label, 110, 232);
}

export function drawGpsScreen(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  truckX: number,
  truckZ: number,
  headingRad: number,
  speedKmh: number,
  destX: number | null = null,
  destZ: number | null = null,
  destLabel: string | null = null
) {
  // Deep automotive GPS dark map theme
  ctx.fillStyle = '#09111c';
  ctx.fillRect(0, 0, w, h);

  // Subtle radar coordinate grid
  ctx.strokeStyle = 'rgba(56,189,248,0.10)';
  ctx.lineWidth = 1;
  for (let gx = 0; gx < w; gx += 32) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, h);
    ctx.stroke();
  }
  for (let gy = 0; gy < h; gy += 32) {
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(w, gy);
    ctx.stroke();
  }

  const cx = w * 0.5;
  const cy = h * 0.54;
  const scale = 0.72; // px per meter (shows proving ground rings nicely)

  // Map world (x, z) relative to truck center: +Z is UP on map
  const toScreen = (wx: number, wz: number): [number, number] => [
    cx - (wx - truckX) * scale,
    cy - (wz - truckZ) * scale,
  ];

  // Concentric proving ground rings (18, 42, 78, 138, barrier 244)
  const rings: [number, string, number][] = [
    [244, '#334155', 4],
    [138, '#475569', 2],
    [78, '#64748b', 2],
    [42, '#eab308', 2.5],
    [18, '#94a3b8', 2],
  ];
  rings.forEach(([r, col, lw]) => {
    const [ox, oz] = toScreen(0, 0);
    ctx.strokeStyle = col;
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.arc(ox, oz, r * scale, 0, Math.PI * 2);
    ctx.stroke();
  });

  // Acceleration strip
  const [s1x, s1y] = toScreen(-3.8, -145);
  const [s2x, s2y] = toScreen(3.8, 260);
  ctx.fillStyle = 'rgba(148,163,184,0.22)';
  ctx.fillRect(Math.min(s1x, s2x), Math.min(s1y, s2y), Math.abs(s2x - s1x), Math.abs(s2y - s1y));

  // Kasis Test Yolu markers (yellow stripes across straight ahead lane)
  ctx.fillStyle = '#facc15';
  [20, 31, 44, 51, 58, 65, 72, 79, 92, 102, 112, 124].forEach((bz) => {
    const [bx, by] = toScreen(0, bz);
    ctx.fillRect(bx - 4, by - 1, 8, 2);
  });

  // Slalom cones
  ctx.fillStyle = '#f97316';
  for (let i = 0; i < 8; i++) {
    const [px, py] = toScreen(-16, 20 + i * 14);
    ctx.beginPath();
    ctx.arc(px, py, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Active route line
  if (destX !== null && destZ !== null) {
    const [dx, dy] = toScreen(destX, destZ);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 4;
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(dx, dy);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(dx, dy, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // Truck live arrow at center rotated by headingRad
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-headingRad);
  ctx.fillStyle = 'rgba(56,189,248,0.22)';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.arc(0, 0, 26, -Math.PI * 0.68, -Math.PI * 0.32);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#38bdf8';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -12);
  ctx.lineTo(9, 10);
  ctx.lineTo(0, 5);
  ctx.lineTo(-9, 10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Top translucent GPS header bar
  ctx.fillStyle = 'rgba(6,10,18,0.88)';
  ctx.fillRect(0, 0, w, 40);
  ctx.fillStyle = '#38bdf8';
  ctx.font = '800 18px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('GPS NAV', 14, 26);

  ctx.fillStyle = '#e2e8f0';
  ctx.font = '700 16px monospace';
  ctx.textAlign = 'right';
  ctx.fillText(`${Math.round(speedKmh)} km/h`, w - 14, 26);

  // Bottom bar
  ctx.fillStyle = 'rgba(6,10,18,0.88)';
  ctx.fillRect(0, h - 34, w, 34);
  ctx.fillStyle = destLabel ? '#7dd3fc' : '#94a3b8';
  ctx.font = '700 14px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.textAlign = 'center';
  if (destX !== null && destZ !== null && destLabel) {
    const dist = Math.hypot(destX - truckX, destZ - truckZ);
    ctx.fillText(`${destLabel} · ${Math.round(dist)} m`, w / 2, h - 12);
  } else {
    ctx.fillText('Deneme Pisti · Harita için bas', w / 2, h - 12);
  }
}

export function createTruckTextures(maxAnisotropy: number): TextureBundle {
  const allTextures: THREE.CanvasTexture[] = [];
  const track = (t: THREE.CanvasTexture) => {
    allTextures.push(t);
    return t;
  };

  // 1. Turkish License Plate "39 EE 577"
  const [plateC, plateCtx] = makeCanvas(512, 112);
  plateCtx.fillStyle = '#f4f6f7';
  plateCtx.fillRect(0, 0, 512, 112);
  // Black border
  plateCtx.strokeStyle = '#1b1d21';
  plateCtx.lineWidth = 8;
  drawRoundedRect(plateCtx, 4, 4, 504, 104, 10);
  plateCtx.stroke();
  // Blue TR strip
  plateCtx.fillStyle = '#0e499c';
  plateCtx.fillRect(8, 8, 58, 96);
  plateCtx.fillStyle = '#ffffff';
  plateCtx.font = 'bold 34px "Plus Jakarta Sans", Arial, sans-serif';
  plateCtx.textAlign = 'center';
  plateCtx.textBaseline = 'middle';
  plateCtx.fillText('TR', 37, 68);
  // Text
  plateCtx.fillStyle = '#14161a';
  plateCtx.font = '700 68px "Barlow Condensed", Arial, sans-serif';
  plateCtx.fillText('39 EE 577', 286, 61);
  // Mounting screw dots
  plateCtx.fillStyle = '#7b8088';
  plateCtx.beginPath();
  plateCtx.arc(132, 56, 4.5, 0, Math.PI * 2);
  plateCtx.arc(440, 56, 4.5, 0, Math.PI * 2);
  plateCtx.fill();
  const licensePlate = track(finalizeTexture(plateC, maxAnisotropy, true));

  // 2. TIR blue/white sign
  const [tirC, tirCtx] = makeCanvas(256, 160);
  tirCtx.fillStyle = '#ffffff';
  tirCtx.fillRect(0, 0, 256, 160);
  tirCtx.strokeStyle = '#0d4aa6';
  tirCtx.lineWidth = 10;
  tirCtx.strokeRect(10, 10, 236, 140);
  tirCtx.fillStyle = '#0d4aa6';
  tirCtx.font = '700 104px "Barlow Condensed", Arial, sans-serif';
  tirCtx.textAlign = 'center';
  tirCtx.textBaseline = 'middle';
  tirCtx.fillText('TIR', 128, 86);
  const tirSign = track(finalizeTexture(tirC, maxAnisotropy, true));

  // 3. AXOR Badge
  const [axorC, axorCtx] = makeCanvas(512, 128);
  axorCtx.clearRect(0, 0, 512, 128);
  axorCtx.font = 'italic 700 94px "Barlow Condensed", Arial, sans-serif';
  axorCtx.textAlign = 'center';
  axorCtx.textBaseline = 'middle';
  axorCtx.strokeStyle = '#25292f';
  axorCtx.lineWidth = 7;
  axorCtx.strokeText('AXOR', 256, 66);
  const axorGrad = axorCtx.createLinearGradient(0, 24, 0, 108);
  axorGrad.addColorStop(0, '#ffffff');
  axorGrad.addColorStop(0.5, '#cbd2d9');
  axorGrad.addColorStop(0.6, '#7a828a');
  axorGrad.addColorStop(1, '#eef2f5');
  axorCtx.fillStyle = axorGrad;
  axorCtx.fillText('AXOR', 256, 66);
  const axorBadge = track(finalizeTexture(axorC, maxAnisotropy, true));

  // 4. 1840 Badge
  const [b1840C, b1840Ctx] = makeCanvas(256, 80);
  b1840Ctx.clearRect(0, 0, 256, 80);
  b1840Ctx.font = 'italic 700 58px "Barlow Condensed", Arial, sans-serif';
  b1840Ctx.textAlign = 'center';
  b1840Ctx.textBaseline = 'middle';
  b1840Ctx.strokeStyle = '#1f2329';
  b1840Ctx.lineWidth = 5;
  b1840Ctx.strokeText('1840', 128, 42);
  b1840Ctx.fillStyle = '#d4d9df';
  b1840Ctx.fillText('1840', 128, 42);
  const badge1840 = track(finalizeTexture(b1840C, maxAnisotropy, true));

  // 5. Grille Mesh (hex/diamond perforated black plastic)
  const [meshC, meshCtx] = makeCanvas(256, 256);
  const [meshBC, meshBCtx] = makeCanvas(256, 256);
  meshCtx.fillStyle = '#0c0e11';
  meshCtx.fillRect(0, 0, 256, 256);
  meshBCtx.fillStyle = '#101010';
  meshBCtx.fillRect(0, 0, 256, 256);
  const cols = 16;
  const rows = 16;
  const cw = 256 / cols;
  const rh = 256 / rows;
  meshCtx.strokeStyle = '#252930';
  meshCtx.lineWidth = 3.2;
  meshBCtx.strokeStyle = '#e0e0e0';
  meshBCtx.lineWidth = 3.2;
  for (let r = 0; r <= rows; r++) {
    for (let c = 0; c <= cols; c++) {
      const ox = (r % 2) * (cw * 0.5) + c * cw;
      const oy = r * rh;
      meshCtx.beginPath();
      meshCtx.ellipse(ox, oy, cw * 0.34, rh * 0.28, 0, 0, Math.PI * 2);
      meshCtx.stroke();
      meshBCtx.beginPath();
      meshBCtx.ellipse(ox, oy, cw * 0.34, rh * 0.28, 0, 0, Math.PI * 2);
      meshBCtx.stroke();
    }
  }
  const grilleMesh = track(finalizeTexture(meshC, maxAnisotropy, true, 4, 2));
  const grilleMeshBump = track(finalizeTexture(meshBC, maxAnisotropy, false, 4, 2));

  // 6. Tire Tread & Bump
  const [treadC, treadCtx] = makeCanvas(512, 512);
  const [treadBC, treadBCtx] = makeCanvas(512, 512);
  treadCtx.fillStyle = '#17191c';
  treadCtx.fillRect(0, 0, 512, 512);
  treadBCtx.fillStyle = '#d8d8d8';
  treadBCtx.fillRect(0, 0, 512, 512);
  // 4 deep circumferential grooves
  const grooves = [108, 202, 310, 404];
  grooves.forEach((gx) => {
    treadCtx.fillStyle = '#090a0c';
    treadCtx.fillRect(gx - 14, 0, 28, 512);
    treadBCtx.fillStyle = '#121212';
    treadBCtx.fillRect(gx - 14, 0, 28, 512);
  });
  // Shoulder & rib sipes
  for (let y = 0; y < 512; y += 32) {
    treadCtx.strokeStyle = '#0b0c0e';
    treadCtx.lineWidth = 5;
    treadBCtx.strokeStyle = '#202020';
    treadBCtx.lineWidth = 5;
    // Left shoulder
    treadCtx.beginPath();
    treadCtx.moveTo(0, y);
    treadCtx.lineTo(94, y + 12);
    treadCtx.stroke();
    treadBCtx.beginPath();
    treadBCtx.moveTo(0, y);
    treadBCtx.lineTo(94, y + 12);
    treadBCtx.stroke();
    // Right shoulder
    treadCtx.beginPath();
    treadCtx.moveTo(512, y);
    treadCtx.lineTo(418, y + 12);
    treadCtx.stroke();
    treadBCtx.beginPath();
    treadBCtx.moveTo(512, y);
    treadBCtx.lineTo(418, y + 12);
    treadBCtx.stroke();
    // Center zig-zag blocks
    treadCtx.beginPath();
    treadCtx.moveTo(216, y + 8);
    treadCtx.lineTo(296, y - 6);
    treadCtx.stroke();
    treadBCtx.beginPath();
    treadBCtx.moveTo(216, y + 8);
    treadBCtx.lineTo(296, y - 6);
    treadBCtx.stroke();
  }
  const tireTread = track(finalizeTexture(treadC, maxAnisotropy, true, 1, 6));
  const tireTreadBump = track(finalizeTexture(treadBC, maxAnisotropy, false, 1, 6));

  // 7. Tire Sidewall
  const [swC, swCtx] = makeCanvas(512, 512);
  swCtx.fillStyle = '#181a1e';
  swCtx.fillRect(0, 0, 512, 512);
  swCtx.strokeStyle = '#23262b';
  swCtx.lineWidth = 6;
  swCtx.beginPath();
  swCtx.arc(256, 256, 224, 0, Math.PI * 2);
  swCtx.stroke();
  swCtx.lineWidth = 3;
  swCtx.beginPath();
  swCtx.arc(256, 256, 178, 0, Math.PI * 2);
  swCtx.stroke();
  swCtx.save();
  swCtx.translate(256, 256);
  swCtx.fillStyle = '#32363d';
  swCtx.font = 'bold 20px Arial, sans-serif';
  swCtx.textAlign = 'center';
  const label = '315 / 80 R 22.5   •   CONTINENTAL   •   315 / 80 R 22.5   •   ';
  for (let i = 0; i < label.length; i++) {
    const a = (i / label.length) * Math.PI * 2;
    swCtx.save();
    swCtx.rotate(a);
    swCtx.fillText(label[i], 0, -196);
    swCtx.restore();
  }
  swCtx.restore();
  const tireSidewall = track(finalizeTexture(swC, maxAnisotropy, true));

  // 8. Premium Dark-Chrome Multi-Chamber Headlight Reflector Backing
  const [hlC, hlCtx] = makeCanvas(512, 256);
  const [hlBC, hlBCtx] = makeCanvas(512, 256);
  const hlBg = hlCtx.createLinearGradient(0, 0, 0, 256);
  hlBg.addColorStop(0, '#1e252e');
  hlBg.addColorStop(0.5, '#3b4552');
  hlBg.addColorStop(1, '#1a2028');
  hlCtx.fillStyle = hlBg;
  hlCtx.fillRect(0, 0, 512, 256);
  hlBCtx.fillStyle = '#808080';
  hlBCtx.fillRect(0, 0, 512, 256);

  // Inner faceted chrome reflector panel wash
  const chromeWash = hlCtx.createLinearGradient(70, 20, 440, 236);
  chromeWash.addColorStop(0, '#6a7480');
  chromeWash.addColorStop(0.35, '#cfd6de');
  chromeWash.addColorStop(0.65, '#8a94a0');
  chromeWash.addColorStop(1, '#58626e');
  hlCtx.fillStyle = chromeWash;
  hlCtx.fillRect(18, 18, 476, 220);

  // Subtle vertical & horizontal diamond reflector facets
  for (let y = 20; y < 236; y += 14) {
    hlCtx.fillStyle = 'rgba(255,255,255,0.10)';
    hlCtx.fillRect(18, y, 476, 2);
    hlCtx.fillStyle = 'rgba(0,0,0,0.12)';
    hlCtx.fillRect(18, y + 6, 476, 2);
    hlBCtx.fillStyle = '#b4b4b4';
    hlBCtx.fillRect(18, y, 476, 3);
    hlBCtx.fillStyle = '#4c4c4c';
    hlBCtx.fillRect(18, y + 6, 476, 3);
  }
  hlCtx.strokeStyle = '#14181f';
  hlCtx.lineWidth = 18;
  hlCtx.strokeRect(9, 9, 494, 238);
  const headlightLens = track(finalizeTexture(hlC, maxAnisotropy, true));
  const headlightBump = track(finalizeTexture(hlBC, maxAnisotropy, false));

  // 9. Rear Taillight Cluster
  const [tlC, tlCtx] = makeCanvas(512, 160);
  tlCtx.fillStyle = '#18191c';
  tlCtx.fillRect(0, 0, 512, 160);
  // Amber section
  tlCtx.fillStyle = '#d97706';
  tlCtx.fillRect(14, 16, 130, 128);
  // Red brake/tail section
  tlCtx.fillStyle = '#b91c1c';
  tlCtx.fillRect(156, 16, 200, 128);
  // Reverse white section
  tlCtx.fillStyle = '#d9dee3';
  tlCtx.fillRect(368, 16, 130, 128);
  // Horizontal prism flutes
  for (let y = 16; y < 144; y += 8) {
    tlCtx.fillStyle = 'rgba(255,255,255,0.14)';
    tlCtx.fillRect(14, y, 484, 2);
    tlCtx.fillStyle = 'rgba(0,0,0,0.15)';
    tlCtx.fillRect(14, y + 4, 484, 2);
  }
  const taillightLens = track(finalizeTexture(tlC, maxAnisotropy, true));

  // 10. Rear Fender Rib Bump
  const [frC, frCtx] = makeCanvas(256, 256);
  frCtx.fillStyle = '#606060';
  frCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 16) {
    frCtx.fillStyle = '#f0f0f0';
    frCtx.fillRect(0, y, 256, 7);
    frCtx.fillStyle = '#101010';
    frCtx.fillRect(0, y + 9, 256, 5);
  }
  const fenderRibBump = track(finalizeTexture(frC, maxAnisotropy, false, 1, 2));

  // 11. Quilted Beige Insert & Bump (matching images__14__9c06f12b.jpeg)
  const [qbC, qbCtx] = makeCanvas(512, 512);
  drawDiamondQuilt(qbCtx, 512, 512, 48, '#d9cbb3', 'rgba(85,62,38,0.45)', 'rgba(255,248,236,0.55)');
  const quiltedBeige = track(finalizeTexture(qbC, maxAnisotropy, true, 2, 2));

  const [qbbC, qbbCtx] = makeCanvas(512, 512);
  drawDiamondQuilt(qbbCtx, 512, 512, 48, '#a0a0a0', '#181818', '#e5e5e5');
  const quiltedBeigeBump = track(finalizeTexture(qbbC, maxAnisotropy, false, 2, 2));

  // 12. Tan Leather Seat Backrest w/ Red Mercedes-Benz Star & Script
  const [tsbC, tsbCtx] = makeCanvas(512, 768);
  tsbCtx.fillStyle = '#b46f3c';
  tsbCtx.fillRect(0, 0, 512, 768);
  // Subtle leather grain
  for (let i = 0; i < 4000; i++) {
    tsbCtx.fillStyle = i % 2 === 0 ? 'rgba(255,220,180,0.04)' : 'rgba(60,30,10,0.05)';
    tsbCtx.fillRect((i * 89) % 512, (i * 173 + i) % 768, 2, 2);
  }
  // Center quilted beige insert panel
  tsbCtx.save();
  drawRoundedRect(tsbCtx, 118, 270, 276, 480, 18);
  tsbCtx.clip();
  drawDiamondQuilt(tsbCtx, 512, 768, 46, '#d9cbb3', 'rgba(92,68,40,0.45)', 'rgba(255,248,236,0.5)');
  tsbCtx.restore();
  tsbCtx.strokeStyle = '#7c451f';
  tsbCtx.lineWidth = 6;
  drawRoundedRect(tsbCtx, 118, 270, 276, 480, 18);
  tsbCtx.stroke();

  // Embroidered red Mercedes-Benz star on upper backrest/headrest area
  tsbCtx.save();
  tsbCtx.translate(256, 150);
  tsbCtx.strokeStyle = '#b82522';
  tsbCtx.lineWidth = 10;
  tsbCtx.beginPath();
  tsbCtx.arc(0, 0, 58, 0, Math.PI * 2);
  tsbCtx.stroke();
  for (let i = 0; i < 3; i++) {
    tsbCtx.save();
    tsbCtx.rotate((i * Math.PI * 2) / 3);
    tsbCtx.fillStyle = '#b82522';
    tsbCtx.beginPath();
    tsbCtx.moveTo(0, -54);
    tsbCtx.lineTo(10, -4);
    tsbCtx.lineTo(0, 2);
    tsbCtx.lineTo(-10, -4);
    tsbCtx.closePath();
    tsbCtx.fill();
    tsbCtx.restore();
  }
  tsbCtx.restore();
  tsbCtx.fillStyle = '#b82522';
  tsbCtx.font = 'italic 700 42px Georgia, serif';
  tsbCtx.textAlign = 'center';
  tsbCtx.fillText('Mercedes-Benz', 256, 244);
  const tanSeatBack = track(finalizeTexture(tsbC, maxAnisotropy, true));

  // 13. Tan Leather Seat Cushion
  const [tscC, tscCtx] = makeCanvas(512, 512);
  tscCtx.fillStyle = '#b46f3c';
  tscCtx.fillRect(0, 0, 512, 512);
  tscCtx.save();
  drawRoundedRect(tscCtx, 108, 26, 296, 460, 22);
  tscCtx.clip();
  drawDiamondQuilt(tscCtx, 512, 512, 46, '#d9cbb3', 'rgba(92,68,40,0.45)', 'rgba(255,248,236,0.5)');
  tscCtx.restore();
  tscCtx.strokeStyle = '#7c451f';
  tscCtx.lineWidth = 6;
  drawRoundedRect(tscCtx, 108, 26, 296, 460, 22);
  tscCtx.stroke();
  const tanSeatCushion = track(finalizeTexture(tscC, maxAnisotropy, true));

  // 14. Blue Plush Turkish Velvet Mat (from indir_8e1dcb4e.jpeg)
  const [bvC, bvCtx] = makeCanvas(512, 512);
  const [bvBC, bvBCtx] = makeCanvas(512, 512);
  bvCtx.fillStyle = '#0c4fa8';
  bvCtx.fillRect(0, 0, 512, 512);
  bvBCtx.fillStyle = '#808080';
  bvBCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 6500; i++) {
    const px = (i * 113) % 512;
    const py = (i * 239 + i * 3) % 512;
    bvCtx.fillStyle = i % 3 === 0 ? 'rgba(65,140,255,0.22)' : 'rgba(5,32,80,0.2)';
    bvCtx.fillRect(px, py, 3, 3);
    bvBCtx.fillStyle = i % 2 === 0 ? '#a8a8a8' : '#585858';
    bvBCtx.fillRect(px, py, 2, 2);
  }
  // Tiny subtle embroidered flecks matching indir_8e1dcb4e
  for (let i = 0; i < 28; i++) {
    const fx = ((i * 97) % 450) + 30;
    const fy = ((i * 149) % 450) + 30;
    bvCtx.fillStyle = i % 2 === 0 ? '#a8c8f8' : '#e0c070';
    bvCtx.beginPath();
    bvCtx.arc(fx, fy, 3.2, 0, Math.PI * 2);
    bvCtx.fill();
  }
  // Border lace trim
  bvCtx.strokeStyle = '#9ec0f5';
  bvCtx.lineWidth = 8;
  bvCtx.setLineDash([12, 6]);
  bvCtx.strokeRect(10, 10, 492, 492);
  bvCtx.setLineDash([]);
  const blueVelvetMat = track(finalizeTexture(bvC, maxAnisotropy, true, 2, 2));
  const blueVelvetBump = track(finalizeTexture(bvBC, maxAnisotropy, false, 2, 2));

  // 15. Factory Dark Pattern Seat Fabric (from images__13__06c08b74.jpeg)
  const [ffC, ffCtx] = makeCanvas(256, 256);
  ffCtx.fillStyle = '#33363b';
  ffCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 16) {
    for (let x = 0; x < 256; x += 16) {
      ffCtx.fillStyle = (x + y) % 32 === 0 ? '#4e535b' : '#24272b';
      ffCtx.fillRect(x, y, 7, 7);
    }
  }
  const factorySeatFabric = track(finalizeTexture(ffC, maxAnisotropy, true, 3, 3));

  // 16. Sleeper Bunk Mattress Fabric
  const [mfC, mfCtx] = makeCanvas(512, 512);
  drawDiamondQuilt(mfCtx, 512, 512, 64, '#2b2e34', 'rgba(0,0,0,0.4)', 'rgba(255,255,255,0.08)');
  const mattressFabric = track(finalizeTexture(mfC, maxAnisotropy, true, 2, 1));

  // 17. Speedometer Dial (0–125 km/h)
  const [spdC, spdCtx] = makeCanvas(512, 512);
  spdCtx.fillStyle = '#12151a';
  spdCtx.fillRect(0, 0, 512, 512);
  spdCtx.strokeStyle = '#3c424c';
  spdCtx.lineWidth = 10;
  spdCtx.beginPath();
  spdCtx.arc(256, 256, 240, 0, Math.PI * 2);
  spdCtx.stroke();
  const startA = Math.PI * 0.75;
  const sweepA = Math.PI * 1.5;
  for (let v = 0; v <= 125; v += 5) {
    const t = v / 125;
    const a = startA + t * sweepA;
    const major = v % 20 === 0 || v === 125;
    const r0 = major ? 186 : 202;
    const r1 = 224;
    spdCtx.strokeStyle = v >= 100 ? '#ef4444' : '#e6eaee';
    spdCtx.lineWidth = major ? 5 : 2.5;
    spdCtx.beginPath();
    spdCtx.moveTo(256 + Math.cos(a) * r0, 256 + Math.sin(a) * r0);
    spdCtx.lineTo(256 + Math.cos(a) * r1, 256 + Math.sin(a) * r1);
    spdCtx.stroke();
    if (major) {
      spdCtx.fillStyle = '#f2f4f7';
      spdCtx.font = '700 34px "Barlow Condensed", Arial, sans-serif';
      spdCtx.textAlign = 'center';
      spdCtx.textBaseline = 'middle';
      spdCtx.fillText(`${v}`, 256 + Math.cos(a) * 148, 256 + Math.sin(a) * 148);
    }
  }
  spdCtx.fillStyle = '#9aa3ad';
  spdCtx.font = '600 28px "Plus Jakarta Sans", Arial, sans-serif';
  spdCtx.textAlign = 'center';
  spdCtx.fillText('km/h', 256, 355);
  spdCtx.fillStyle = '#58606b';
  spdCtx.font = '600 20px monospace';
  spdCtx.fillText('VDO · AXOR', 256, 175);
  const speedometerDial = track(finalizeTexture(spdC, maxAnisotropy, true));

  // 18. Tachometer Dial (0–3000 RPM with green eco & red zone!)
  const [rpmC, rpmCtx] = makeCanvas(512, 512);
  rpmCtx.fillStyle = '#12151a';
  rpmCtx.fillRect(0, 0, 512, 512);
  rpmCtx.strokeStyle = '#3c424c';
  rpmCtx.lineWidth = 10;
  rpmCtx.beginPath();
  rpmCtx.arc(256, 256, 240, 0, Math.PI * 2);
  rpmCtx.stroke();
  // Green eco band (1000–1600 RPM)
  rpmCtx.strokeStyle = '#16a34a';
  rpmCtx.lineWidth = 18;
  rpmCtx.beginPath();
  rpmCtx.arc(256, 256, 210, startA + (10 / 30) * sweepA, startA + (16 / 30) * sweepA);
  rpmCtx.stroke();
  // Yellow engine brake band (1600–2200)
  rpmCtx.strokeStyle = '#d97706';
  rpmCtx.lineWidth = 12;
  rpmCtx.beginPath();
  rpmCtx.arc(256, 256, 212, startA + (16 / 30) * sweepA, startA + (22 / 30) * sweepA);
  rpmCtx.stroke();
  // Red zone (2200–3000)
  rpmCtx.strokeStyle = '#dc2626';
  rpmCtx.lineWidth = 18;
  rpmCtx.beginPath();
  rpmCtx.arc(256, 256, 210, startA + (22 / 30) * sweepA, startA + sweepA);
  rpmCtx.stroke();
  for (let v = 0; v <= 30; v++) {
    const t = v / 30;
    const a = startA + t * sweepA;
    const major = v % 5 === 0;
    const r0 = major ? 182 : 202;
    const r1 = 224;
    rpmCtx.strokeStyle = v >= 22 ? '#f87171' : '#e6eaee';
    rpmCtx.lineWidth = major ? 5 : 2;
    rpmCtx.beginPath();
    rpmCtx.moveTo(256 + Math.cos(a) * r0, 256 + Math.sin(a) * r0);
    rpmCtx.lineTo(256 + Math.cos(a) * r1, 256 + Math.sin(a) * r1);
    rpmCtx.stroke();
    if (major) {
      rpmCtx.fillStyle = '#f2f4f7';
      rpmCtx.font = '700 34px "Barlow Condensed", Arial, sans-serif';
      rpmCtx.textAlign = 'center';
      rpmCtx.textBaseline = 'middle';
      rpmCtx.fillText(`${v}`, 256 + Math.cos(a) * 148, 256 + Math.sin(a) * 148);
    }
  }
  rpmCtx.fillStyle = '#9aa3ad';
  rpmCtx.font = '600 24px "Plus Jakarta Sans", Arial, sans-serif';
  rpmCtx.textAlign = 'center';
  rpmCtx.fillText('1/min x100', 256, 355);
  const tachometerDial = track(finalizeTexture(rpmC, maxAnisotropy, true));

  // 19. Dual sub-gauges (fuel & coolant temp)
  const [sgC, sgCtx] = makeCanvas(512, 220);
  sgCtx.fillStyle = '#12151a';
  sgCtx.fillRect(0, 0, 512, 220);
  const drawMini = (cx: number, cy: number, title: string, lowRed: boolean, highRed: boolean) => {
    sgCtx.strokeStyle = '#3d434d';
    sgCtx.lineWidth = 4;
    sgCtx.beginPath();
    sgCtx.arc(cx, cy, 86, 0, Math.PI * 2);
    sgCtx.stroke();
    for (let i = 0; i <= 8; i++) {
      const a = Math.PI * 0.8 + (i / 8) * Math.PI * 1.4;
      sgCtx.strokeStyle = (lowRed && i <= 1) || (highRed && i >= 7) ? '#ef4444' : '#d5dbe2';
      sgCtx.lineWidth = i % 2 === 0 ? 4 : 2;
      sgCtx.beginPath();
      sgCtx.moveTo(cx + Math.cos(a) * 62, cy + Math.sin(a) * 62);
      sgCtx.lineTo(cx + Math.cos(a) * 76, cy + Math.sin(a) * 76);
      sgCtx.stroke();
    }
    sgCtx.fillStyle = '#b4bcc6';
    sgCtx.font = 'bold 24px monospace';
    sgCtx.textAlign = 'center';
    sgCtx.fillText(title, cx, cy + 48);
  };
  drawMini(140, 114, 'FUEL', true, false);
  drawMini(372, 114, '°C', false, true);
  const subGaugesDial = track(finalizeTexture(sgC, maxAnisotropy, true));

  // 20. Center Switch Panel (matching indir_8e1dcb4e & original_3c9af984)
  const [swpC, swpCtx] = makeCanvas(512, 320);
  swpCtx.fillStyle = '#1b1e23';
  swpCtx.fillRect(0, 0, 512, 320);
  // Subtle panel bevel lines
  swpCtx.strokeStyle = '#2d323a';
  swpCtx.lineWidth = 4;
  swpCtx.strokeRect(8, 8, 496, 304);
  // Two columns of rocker switches
  const drawRocker = (x: number, y: number, w: number, h: number, color: string, label: string) => {
    swpCtx.fillStyle = '#0f1115';
    drawRoundedRect(swpCtx, x - 3, y - 3, w + 6, h + 6, 8);
    swpCtx.fill();
    swpCtx.fillStyle = color;
    drawRoundedRect(swpCtx, x, y, w, h, 6);
    swpCtx.fill();
    swpCtx.strokeStyle = 'rgba(255,255,255,0.12)';
    swpCtx.lineWidth = 2;
    swpCtx.stroke();
    if (label) {
      swpCtx.fillStyle = '#e5e7eb';
      swpCtx.font = 'bold 14px Arial, sans-serif';
      swpCtx.textAlign = 'center';
      swpCtx.textBaseline = 'middle';
      swpCtx.fillText(label, x + w / 2, y + h / 2);
    }
  };
  // Left switches
  drawRocker(30, 36, 48, 82, '#282c33', 'ASR');
  drawRocker(92, 36, 48, 82, '#282c33', 'PTO');
  drawRocker(30, 146, 48, 82, '#282c33', 'DIFF');
  drawRocker(92, 146, 48, 82, '#282c33', 'INT');
  // Middle HVAC rotary dials
  [78, 178, 258].forEach((cy, idx) => {
    const cx = 224;
    swpCtx.strokeStyle = '#606875';
    swpCtx.lineWidth = 4;
    swpCtx.beginPath();
    swpCtx.arc(cx, cy, 34, 0, Math.PI * 2);
    swpCtx.stroke();
    swpCtx.fillStyle = '#14171b';
    swpCtx.beginPath();
    swpCtx.arc(cx, cy, 28, 0, Math.PI * 2);
    swpCtx.fill();
    swpCtx.strokeStyle = idx === 1 ? '#ef4444' : '#38bdf8';
    swpCtx.lineWidth = 5;
    swpCtx.beginPath();
    swpCtx.arc(cx, cy, 34, -0.7, 0.7);
    swpCtx.stroke();
    swpCtx.fillStyle = '#d1d5db';
    swpCtx.fillRect(cx - 3, cy - 22, 6, 44);
  });
  // Prominent RED Hazard warning button!
  drawRocker(312, 36, 52, 86, '#c81e1e', '▲');
  drawRocker(378, 36, 46, 86, '#282c33', 'FOG');
  drawRocker(436, 36, 46, 86, '#282c33', 'BCN');
  drawRocker(312, 146, 46, 82, '#282c33', 'MIR');
  drawRocker(372, 146, 46, 82, '#282c33', 'ENG');
  drawRocker(432, 146, 50, 82, '#282c33', 'ECAS');
  const switchPanel = track(finalizeTexture(swpC, maxAnisotropy, true));

  // 21. Center HVAC & NOT AUS panel (from original_3c9af984.jpg)
  const [hpC, hpCtx] = makeCanvas(512, 256);
  hpCtx.fillStyle = '#20242a';
  hpCtx.fillRect(0, 0, 512, 256);
  // Twin louvered air vents across top
  for (let side = 0; side < 2; side++) {
    const vx = 24 + side * 240;
    hpCtx.fillStyle = '#111317';
    drawRoundedRect(hpCtx, vx, 18, 224, 92, 10);
    hpCtx.fill();
    for (let ly = 32; ly < 104; ly += 16) {
      hpCtx.fillStyle = '#323842';
      hpCtx.fillRect(vx + 10, ly, 204, 6);
    }
    hpCtx.fillStyle = '#9ca3af';
    hpCtx.fillRect(vx + 102, 56, 20, 14);
  }
  // Lower switches including iconic RED "NOT AUS"
  drawRocker(34, 134, 52, 86, '#282c33', 'DEF');
  drawRocker(98, 134, 52, 86, '#282c33', 'A/C');
  drawRocker(168, 134, 54, 86, '#c81e1e', 'NOT');
  hpCtx.fillStyle = '#ffffff';
  hpCtx.font = 'bold 12px Arial';
  hpCtx.textAlign = 'center';
  hpCtx.fillText('AUS', 195, 196);
  drawRocker(242, 134, 52, 86, '#282c33', 'AUX');
  drawRocker(312, 134, 52, 86, '#282c33', 'CAB');
  drawRocker(376, 134, 52, 86, '#282c33', 'WIN');
  drawRocker(438, 134, 48, 86, '#282c33', '12V');
  const centerHvacPanel = track(finalizeTexture(hpC, maxAnisotropy, true));

  // 22. Radio / Tachograph Unit
  const [radC, radCtx] = makeCanvas(512, 180);
  radCtx.fillStyle = '#181a1f';
  radCtx.fillRect(0, 0, 512, 180);
  radCtx.fillStyle = '#2d4b42';
  radCtx.fillRect(108, 36, 296, 62);
  radCtx.fillStyle = '#9ef0c8';
  radCtx.font = 'bold 28px monospace';
  radCtx.textAlign = 'center';
  radCtx.fillText('FM 98.4  AXOR', 256, 76);
  radCtx.fillStyle = '#2b3038';
  radCtx.beginPath();
  radCtx.arc(54, 86, 28, 0, Math.PI * 2);
  radCtx.arc(458, 86, 28, 0, Math.PI * 2);
  radCtx.fill();
  for (let i = 0; i < 6; i++) {
    radCtx.fillStyle = '#323740';
    radCtx.fillRect(108 + i * 50, 122, 42, 26);
  }
  const radioTachograph = track(finalizeTexture(radC, maxAnisotropy, true));

  // 23. Sunlit Asphalt Proving Ground Textures (color, bump, roughness)
  const [aspC, aspCtx] = makeCanvas(512, 512);
  const [aspBC, aspBCtx] = makeCanvas(512, 512);
  const [aspRC, aspRCtx] = makeCanvas(512, 512);
  aspCtx.fillStyle = '#484d54';
  aspCtx.fillRect(0, 0, 512, 512);
  aspBCtx.fillStyle = '#808080';
  aspBCtx.fillRect(0, 0, 512, 512);
  aspRCtx.fillStyle = '#d4d4d4';
  aspRCtx.fillRect(0, 0, 512, 512);
  // Aggregate mineral speckle
  for (let i = 0; i < 24000; i++) {
    const x = (i * 157 + (i % 7) * 31) % 512;
    const y = (i * 293 + Math.floor(i / 50) * 19) % 512;
    const shade = (i * 37) % 45;
    const v = 54 + shade;
    aspCtx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    aspCtx.fillRect(x, y, 2, 2);
    const bv = 80 + shade * 2.8;
    aspBCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    aspBCtx.fillRect(x, y, 2, 2);
    const rv = 180 + (shade % 55);
    aspRCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
    aspRCtx.fillRect(x, y, 2, 2);
  }
  // Subtle concrete expansion seam lines
  aspCtx.strokeStyle = 'rgba(30,33,38,0.22)';
  aspCtx.lineWidth = 2;
  aspCtx.strokeRect(1, 1, 510, 510);
  const asphaltMap = track(finalizeTexture(aspC, maxAnisotropy, true, 90, 90));
  const asphaltBump = track(finalizeTexture(aspBC, maxAnisotropy, false, 90, 90));
  const asphaltRough = track(finalizeTexture(aspRC, maxAnisotropy, false, 90, 90));

  // 24. Radial soft contact shadow under truck
  const [csC, csCtx] = makeCanvas(512, 512);
  const cg = csCtx.createRadialGradient(256, 256, 40, 256, 256, 240);
  cg.addColorStop(0, 'rgba(0,0,0,0.68)');
  cg.addColorStop(0.55, 'rgba(0,0,0,0.42)');
  cg.addColorStop(0.82, 'rgba(0,0,0,0.14)');
  cg.addColorStop(1, 'rgba(0,0,0,0)');
  csCtx.fillStyle = cg;
  csCtx.fillRect(0, 0, 512, 512);
  const contactShadow = track(finalizeTexture(csC, maxAnisotropy, true));

  // 25. Live LCD multi-function display
  const [lcdCanvas, lcdCtx] = makeCanvas(320, 220);
  drawLcdScreen(lcdCtx, 320, 220, 0, 0, 620, 412850, 74, 86, true, 8.2);
  const lcdTexture = track(finalizeTexture(lcdCanvas, maxAnisotropy, true));

  // 26. Door inspection sticker (seen inside door frame in images__14__9c06f12b.jpeg)
  const [stC, stCtx] = makeCanvas(128, 320);
  stCtx.fillStyle = '#edf1f5';
  stCtx.fillRect(0, 0, 128, 320);
  stCtx.strokeStyle = '#9aa5b1';
  stCtx.lineWidth = 4;
  stCtx.strokeRect(4, 4, 120, 312);
  stCtx.fillStyle = '#1e3a8a';
  stCtx.fillRect(14, 24, 100, 18);
  stCtx.fillStyle = '#dc2626';
  stCtx.beginPath();
  stCtx.moveTo(64, 58);
  stCtx.lineTo(104, 118);
  stCtx.lineTo(24, 118);
  stCtx.closePath();
  stCtx.fill();
  stCtx.fillStyle = '#334155';
  for (let y = 140; y < 290; y += 22) {
    stCtx.fillRect(16, y, 96, 8);
  }
  const doorDecalSticker = track(finalizeTexture(stC, maxAnisotropy, true));

  // 27. Stippled Automotive Dashboard Plastic Micro-Grain Bump
  const [dgC, dgCtx] = makeCanvas(256, 256);
  dgCtx.fillStyle = '#808080';
  dgCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 16000; i++) {
    const x = (i * 131 + (i % 13) * 17) % 256;
    const y = (i * 257 + Math.floor(i / 29) * 11) % 256;
    const v = 90 + ((i * 53) % 85);
    dgCtx.fillStyle = `rgb(${v},${v},${v})`;
    dgCtx.fillRect(x, y, 2, 2);
  }
  const dashGrainBump = track(finalizeTexture(dgC, maxAnisotropy, false, 6, 6));

  // 28. Leather Pebble Grain Micro-Bump
  const [lgC, lgCtx] = makeCanvas(256, 256);
  lgCtx.fillStyle = '#646464';
  lgCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1800; i++) {
    const x = (i * 97 + (i % 11) * 19) % 256;
    const y = (i * 181 + Math.floor(i / 17) * 23) % 256;
    const r = 2 + (i % 3);
    lgCtx.fillStyle = i % 2 === 0 ? '#a8a8a8' : '#8c8c8c';
    lgCtx.beginPath();
    lgCtx.arc(x, y, r, 0, Math.PI * 2);
    lgCtx.fill();
  }
  const leatherGrainBump = track(finalizeTexture(lgC, maxAnisotropy, false, 4, 4));

  // 29. Weathered Precast Concrete (jersey barriers, curbs)
  const [conC, conCtx] = makeCanvas(256, 256);
  conCtx.fillStyle = '#9aa0a6';
  conCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 8000; i++) {
    const x = (i * 109) % 256;
    const y = (i * 227 + Math.floor(i / 40) * 13) % 256;
    const v = 132 + ((i * 29) % 44);
    conCtx.fillStyle = `rgb(${v},${v},${v - 2})`;
    conCtx.fillRect(x, y, 2, 2);
  }
  // Subtle grime at base
  const cg2 = conCtx.createLinearGradient(0, 140, 0, 256);
  cg2.addColorStop(0, 'rgba(60,58,52,0)');
  cg2.addColorStop(1, 'rgba(55,52,46,0.38)');
  conCtx.fillStyle = cg2;
  conCtx.fillRect(0, 140, 256, 116);
  const concreteMap = track(finalizeTexture(conC, maxAnisotropy, true, 3, 1));

  // 30. High-Richness Marbled Red/Burgundy/Gold Crushed Velvet (matches Mercedes-Benz-Axor-3_919fb48a.jpg!)
  const [rvC, rvCtx] = makeCanvas(512, 512);
  const [rvBC, rvBCtx] = makeCanvas(512, 512);
  rvCtx.fillStyle = '#380607';
  rvCtx.fillRect(0, 0, 512, 512);
  rvBCtx.fillStyle = '#686868';
  rvBCtx.fillRect(0, 0, 512, 512);
  // Layered organic crushed velvet marbling with crisp crimson/gold directional sheen
  for (let i = 0; i < 620; i++) {
    const cx = (i * 137 + (i % 13) * 29) % 512;
    const cy = (i * 251 + Math.floor(i / 11) * 37) % 512;
    const rx = 8 + (i % 24);
    const ry = 5 + ((i * 5) % 16);
    const rot = ((i * 23) % 360) * (Math.PI / 180);
    const mode = i % 6;
    const color =
      mode === 0
        ? 'rgba(196, 18, 22, 0.72)'
        : mode === 1
          ? 'rgba(218, 128, 34, 0.5)'
          : mode === 2
            ? 'rgba(128, 8, 12, 0.75)'
            : mode === 3
              ? 'rgba(20, 2, 3, 0.68)'
              : mode === 4
                ? 'rgba(235, 48, 30, 0.56)'
                : 'rgba(176, 72, 22, 0.45)';
    rvCtx.save();
    rvCtx.translate(cx, cy);
    rvCtx.rotate(rot);
    rvCtx.fillStyle = color;
    rvCtx.beginPath();
    rvCtx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    rvCtx.fill();
    rvCtx.restore();

    rvBCtx.save();
    rvBCtx.translate(cx, cy);
    rvBCtx.rotate(rot);
    rvBCtx.fillStyle = mode === 3 ? 'rgba(25,25,25,0.55)' : 'rgba(225,225,225,0.4)';
    rvBCtx.beginPath();
    rvBCtx.ellipse(0, 0, rx * 0.85, ry * 0.85, 0, 0, Math.PI * 2);
    rvBCtx.fill();
    rvBCtx.restore();
  }
  for (let i = 0; i < 8000; i++) {
    const px = (i * 163) % 512;
    const py = (i * 277 + Math.floor(i / 40) * 11) % 512;
    rvCtx.fillStyle = i % 3 === 0 ? 'rgba(255,175,90,0.16)' : 'rgba(18,2,2,0.18)';
    rvCtx.fillRect(px, py, 2, 2);
  }
  const redVelvetMap = track(finalizeTexture(rvC, maxAnisotropy, true, 2, 2));
  const redVelvetBump = track(finalizeTexture(rvBC, maxAnisotropy, false, 2, 2));

  // 31. Hanging White Dashboard Tassel Fringe (alpha transparent PNG-style canvas)
  const [tfC, tfCtx] = makeCanvas(512, 96);
  tfCtx.clearRect(0, 0, 512, 96);
  // Crisp braided white top tape
  tfCtx.fillStyle = '#f8fafc';
  tfCtx.fillRect(0, 0, 512, 20);
  tfCtx.fillStyle = '#cbd5e1';
  tfCtx.fillRect(0, 14, 512, 4);
  // Evenly spaced hanging white conical tassels
  const tasselCount = 16;
  const stepX = 512 / tasselCount;
  for (let i = 0; i < tasselCount; i++) {
    const cx = (i + 0.5) * stepX;
    // Cord
    tfCtx.strokeStyle = '#f1f5f9';
    tfCtx.lineWidth = 3;
    tfCtx.beginPath();
    tfCtx.moveTo(cx, 18);
    tfCtx.lineTo(cx, 44);
    tfCtx.stroke();
    // Bead collar
    tfCtx.fillStyle = '#e2e8f0';
    tfCtx.beginPath();
    tfCtx.arc(cx, 40, 5.5, 0, Math.PI * 2);
    tfCtx.fill();
    // Flared cloth tassel skirt
    tfCtx.fillStyle = '#f8fafc';
    tfCtx.beginPath();
    tfCtx.moveTo(cx - 4, 44);
    tfCtx.lineTo(cx + 4, 44);
    tfCtx.lineTo(cx + 10, 86);
    tfCtx.lineTo(cx - 10, 86);
    tfCtx.closePath();
    tfCtx.fill();
    tfCtx.strokeStyle = 'rgba(100,116,139,0.45)';
    tfCtx.lineWidth = 1.5;
    tfCtx.stroke();
  }
  const dashTasselFringe = track(finalizeTexture(tfC, maxAnisotropy, true, 2, 1));

  // 32. Upper Windshield Rust-Brown Valance Curtain w/ White Trim & Hanging Amber-Red Pom-Poms
  const [uvC, uvCtx] = makeCanvas(1024, 256);
  uvCtx.clearRect(0, 0, 1024, 256);
  // Fabric valance body with subtle vertical drape shading
  const vg = uvCtx.createLinearGradient(0, 0, 0, 155);
  vg.addColorStop(0, '#5a2b14');
  vg.addColorStop(0.55, '#8c4920');
  vg.addColorStop(1, '#7a3b18');
  uvCtx.fillStyle = vg;
  uvCtx.beginPath();
  uvCtx.moveTo(0, 0);
  uvCtx.lineTo(1024, 0);
  uvCtx.lineTo(1024, 148);
  for (let x = 1024; x >= 0; x -= 64) {
    uvCtx.quadraticCurveTo(x - 32, 162, x - 64, 148);
  }
  uvCtx.closePath();
  uvCtx.fill();
  // Crisp white wavy border trim along valance bottom edge
  uvCtx.strokeStyle = '#f8fafc';
  uvCtx.lineWidth = 14;
  uvCtx.beginPath();
  uvCtx.moveTo(0, 148);
  for (let x = 0; x < 1024; x += 64) {
    uvCtx.quadraticCurveTo(x + 32, 162, x + 64, 148);
  }
  uvCtx.stroke();
  // Hanging amber/terracotta beaded pom-poms below the white edge!
  const pomCount = 16;
  const pomStep = 1024 / pomCount;
  for (let i = 0; i < pomCount; i++) {
    const cx = (i + 0.5) * pomStep;
    uvCtx.strokeStyle = '#7c2d12';
    uvCtx.lineWidth = 3;
    uvCtx.beginPath();
    uvCtx.moveTo(cx, 155);
    uvCtx.lineTo(cx, 206);
    uvCtx.stroke();
    // Upper tiny bead
    uvCtx.fillStyle = '#c2410c';
    uvCtx.beginPath();
    uvCtx.arc(cx, 184, 7, 0, Math.PI * 2);
    uvCtx.fill();
    // Lower fuzzy pom-pom cluster
    uvCtx.fillStyle = '#9a3412';
    uvCtx.beginPath();
    uvCtx.arc(cx, 214, 13, 0, Math.PI * 2);
    uvCtx.fill();
    uvCtx.fillStyle = '#ea580c';
    uvCtx.beginPath();
    uvCtx.arc(cx - 3, 211, 6, 0, Math.PI * 2);
    uvCtx.fill();
  }
  const upperValanceCurtain = track(finalizeTexture(uvC, maxAnisotropy, true));

  // 33. Perforated Side Window Sunshade Mesh Curtain (diamond lattice circles matching photo right!)
  const [mcC, mcCtx] = makeCanvas(256, 256);
  mcCtx.fillStyle = 'rgba(14, 16, 20, 0.94)';
  mcCtx.fillRect(0, 0, 256, 256);
  mcCtx.globalCompositeOperation = 'destination-out';
  const cell = 32;
  for (let row = 0; row <= 8; row++) {
    for (let col = 0; col <= 8; col++) {
      const ox = col * cell + (row % 2 === 1 ? cell / 2 : 0);
      const oy = row * (cell * 0.88);
      mcCtx.beginPath();
      mcCtx.arc(ox, oy, 10.5, 0, Math.PI * 2);
      mcCtx.fill();
    }
  }
  mcCtx.globalCompositeOperation = 'source-over';
  const meshSideCurtain = track(finalizeTexture(mcC, maxAnisotropy, true, 3, 2));

  // 34. Lower Windshield Hollow White "BARON" Decal (mirrored when seen from inside cab!)
  const [avC, avCtx] = makeCanvas(1024, 180);
  avCtx.clearRect(0, 0, 1024, 180);
  avCtx.save();
  // Mirror horizontally so reading from INSIDE looking OUT shows authentic reversed glass decal!
  avCtx.translate(1024, 0);
  avCtx.scale(-1, 1);
  avCtx.font = 'italic 800 144px "Barlow Condensed", Impact, Arial, sans-serif';
  avCtx.textAlign = 'center';
  avCtx.textBaseline = 'middle';
  avCtx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
  avCtx.lineWidth = 5;
  avCtx.strokeText('B A R O N', 512, 92);
  avCtx.restore();
  const artvinDecal = track(finalizeTexture(avC, maxAnisotropy, true));

  // 35. Upper Windshield Cursive Red "Maşallah" Decal (mirrored from inside cab!)
  const [msC, msCtx] = makeCanvas(512, 160);
  msCtx.clearRect(0, 0, 512, 160);
  msCtx.save();
  msCtx.translate(512, 0);
  msCtx.scale(-1, 1);
  msCtx.font = 'italic 700 84px Georgia, serif';
  msCtx.textAlign = 'center';
  msCtx.textBaseline = 'middle';
  msCtx.strokeStyle = 'rgba(255,255,255,0.75)';
  msCtx.lineWidth = 6;
  msCtx.strokeText('Maşallah', 256, 82);
  msCtx.fillStyle = '#c81e1e';
  msCtx.fillText('Maşallah', 256, 82);
  msCtx.restore();
  const masallahDecal = track(finalizeTexture(msC, maxAnisotropy, true));

  // 36. Telligent Console Shifter Green Indicator Badge (bottom-right foreground in photo!)
  const [sbC, sbCtx] = makeCanvas(128, 128);
  sbCtx.fillStyle = '#2b3038';
  sbCtx.fillRect(0, 0, 128, 128);
  sbCtx.fillStyle = '#0f281f';
  drawRoundedRect(sbCtx, 14, 18, 100, 92, 12);
  sbCtx.fill();
  sbCtx.strokeStyle = '#34d399';
  sbCtx.lineWidth = 5;
  sbCtx.strokeRect(30, 34, 68, 58);
  sbCtx.strokeStyle = '#6ee7b7';
  sbCtx.lineWidth = 4;
  sbCtx.beginPath();
  sbCtx.moveTo(64, 34);
  sbCtx.lineTo(64, 92);
  sbCtx.moveTo(30, 63);
  sbCtx.lineTo(98, 63);
  sbCtx.stroke();
  sbCtx.fillStyle = '#34d399';
  sbCtx.beginPath();
  sbCtx.arc(46, 48, 5, 0, Math.PI * 2);
  sbCtx.fill();
  const shifterBadge = track(finalizeTexture(sbC, maxAnisotropy, true));

  // 37. Embossed SRS AIRBAG horn pad bump/albedo detail
  const [abC, abCtx] = makeCanvas(256, 128);
  abCtx.clearRect(0, 0, 256, 128);
  abCtx.fillStyle = 'rgba(210,218,228,0.45)';
  abCtx.font = '700 30px "Plus Jakarta Sans", Arial, sans-serif';
  abCtx.textAlign = 'center';
  abCtx.textBaseline = 'middle';
  abCtx.fillText('SRS', 128, 46);
  abCtx.font = '600 22px "Plus Jakarta Sans", Arial, sans-serif';
  abCtx.fillText('AIRBAG', 128, 82);
  const srsAirbagMap = track(finalizeTexture(abC, maxAnisotropy, true));

  // 38. Iconic Areon X Hanging Car Air Freshener (gloss black + crimson red accent + bold X + AREON logo)
  const [axC, axCtx] = makeCanvas(256, 320);
  axCtx.clearRect(0, 0, 256, 320);
  // Glossy obsidian body background
  const axBg = axCtx.createLinearGradient(0, 0, 256, 320);
  axBg.addColorStop(0, '#181b22');
  axBg.addColorStop(0.5, '#0b0d11');
  axBg.addColorStop(1, '#1a0b0e');
  axCtx.fillStyle = axBg;
  drawRoundedRect(axCtx, 12, 12, 232, 296, 44);
  axCtx.fill();
  // Crisp outer crimson-silver pinstripe rim
  axCtx.strokeStyle = '#dc2626';
  axCtx.lineWidth = 7;
  drawRoundedRect(axCtx, 18, 18, 220, 284, 38);
  axCtx.stroke();
  // Subtle metallic highlight sheen
  const axSheen = axCtx.createLinearGradient(20, 20, 220, 180);
  axSheen.addColorStop(0, 'rgba(255,255,255,0.16)');
  axSheen.addColorStop(0.5, 'rgba(255,255,255,0.02)');
  axSheen.addColorStop(1, 'rgba(220,38,38,0.10)');
  axCtx.fillStyle = axSheen;
  drawRoundedRect(axCtx, 22, 22, 212, 276, 34);
  axCtx.fill();
  // Hanging eyelet ring
  axCtx.fillStyle = '#090b0f';
  axCtx.beginPath();
  axCtx.arc(128, 38, 10, 0, Math.PI * 2);
  axCtx.fill();
  axCtx.strokeStyle = '#d1d5db';
  axCtx.lineWidth = 3;
  axCtx.stroke();
  // Brand wordmark
  axCtx.fillStyle = '#f8fafc';
  axCtx.font = '800 38px "Plus Jakarta Sans", Arial, sans-serif';
  axCtx.textAlign = 'center';
  axCtx.textBaseline = 'middle';
  axCtx.fillText('AREON', 128, 92);
  // Stylized bold red/silver X emblem
  axCtx.save();
  axCtx.translate(128, 192);
  axCtx.lineCap = 'round';
  axCtx.strokeStyle = '#ef4444';
  axCtx.lineWidth = 30;
  axCtx.beginPath();
  axCtx.moveTo(-58, -56);
  axCtx.lineTo(58, 56);
  axCtx.moveTo(58, -56);
  axCtx.lineTo(-58, 56);
  axCtx.stroke();
  axCtx.strokeStyle = '#f8fafc';
  axCtx.lineWidth = 10;
  axCtx.beginPath();
  axCtx.moveTo(-56, -54);
  axCtx.lineTo(56, 54);
  axCtx.moveTo(56, -54);
  axCtx.lineTo(-56, 54);
  axCtx.stroke();
  axCtx.restore();
  // Bottom tag line
  axCtx.fillStyle = '#fca5a5';
  axCtx.font = '700 18px "Plus Jakarta Sans", Arial, sans-serif';
  axCtx.fillText('BLACK · X', 128, 276);
  const areonXMap = track(finalizeTexture(axC, maxAnisotropy, true));

  // 39. Live Interactive CarPlay Touchscreen Display
  const [carPlayCanvas, carPlayCtx] = makeCanvas(512, 260);
  drawCarPlayScreen(carPlayCtx, 512, 260, null);
  const carPlayTexture = track(finalizeTexture(carPlayCanvas, maxAnisotropy, true));

  // 40. Flowing/Chasing RGB Neon LED Strip Texture (kayar LED!)
  const [rgbC, rgbCtx] = makeCanvas(512, 32);
  const rgbGrad = rgbCtx.createLinearGradient(0, 0, 512, 0);
  rgbGrad.addColorStop(0.0, '#ff1233');
  rgbGrad.addColorStop(0.16, '#ff6b00');
  rgbGrad.addColorStop(0.32, '#ffd400');
  rgbGrad.addColorStop(0.48, '#00ff88');
  rgbGrad.addColorStop(0.66, '#00c8ff');
  rgbGrad.addColorStop(0.84, '#9b2dff');
  rgbGrad.addColorStop(1.0, '#ff1233');
  rgbCtx.fillStyle = rgbGrad;
  rgbCtx.fillRect(0, 0, 512, 32);
  // Smooth flowing wave glow for silky "kayar RGB LED" speaker rings (no harsh strobe flicker)
  const diffGrad = rgbCtx.createLinearGradient(0, 0, 0, 32);
  diffGrad.addColorStop(0.0, 'rgba(255,255,255,0.06)');
  diffGrad.addColorStop(0.5, 'rgba(255,255,255,0.34)');
  diffGrad.addColorStop(1.0, 'rgba(255,255,255,0.06)');
  rgbCtx.fillStyle = diffGrad;
  rgbCtx.fillRect(0, 0, 512, 32);
  for (let x = 0; x < 512; x += 2) {
    const wave = (Math.sin((x / 512) * Math.PI * 2 * 3) + 1) * 0.5;
    const alpha = 0.04 + Math.pow(wave, 2.2) * 0.42;
    rgbCtx.fillStyle = `rgba(255,255,255,${alpha.toFixed(3)})`;
    rgbCtx.fillRect(x, 4, 2, 24);
  }
  const rgbChaseTexture = track(finalizeTexture(rgbC, maxAnisotropy, true, 1, 1));
  rgbChaseTexture.wrapS = THREE.RepeatWrapping;
  rgbChaseTexture.wrapT = THREE.ClampToEdgeWrapping;

  // 41. Rear Sleeper Wall Center Red RGB Neon "F ÇAKIR" Plaque
  const [acC, acCtx] = makeCanvas(1024, 256);
  acCtx.clearRect(0, 0, 1024, 256);
  const acWash = acCtx.createRadialGradient(512, 128, 30, 512, 128, 460);
  acWash.addColorStop(0, 'rgba(255, 16, 36, 0.58)');
  acWash.addColorStop(0.55, 'rgba(220, 0, 28, 0.22)');
  acWash.addColorStop(1, 'rgba(0, 0, 0, 0)');
  acCtx.fillStyle = acWash;
  acCtx.fillRect(0, 0, 1024, 256);

  acCtx.save();
  acCtx.strokeStyle = '#ff1a2f';
  acCtx.lineWidth = 8;
  acCtx.shadowColor = '#ff0022';
  acCtx.shadowBlur = 24;
  drawRoundedRect(acCtx, 28, 24, 968, 208, 32);
  acCtx.stroke();
  acCtx.strokeStyle = '#ff8a96';
  acCtx.lineWidth = 2.5;
  drawRoundedRect(acCtx, 28, 24, 968, 208, 32);
  acCtx.stroke();
  acCtx.restore();

  acCtx.textAlign = 'center';
  acCtx.textBaseline = 'middle';
  acCtx.font = 'italic 800 148px Georgia, "Times New Roman", serif';
  acCtx.save();
  acCtx.shadowColor = '#ff0020';
  acCtx.shadowBlur = 44;
  acCtx.strokeStyle = 'rgba(255, 18, 40, 0.88)';
  acCtx.lineWidth = 18;
  acCtx.strokeText('F ÇAKIR', 512, 134);
  acCtx.restore();
  acCtx.save();
  acCtx.shadowColor = '#ff2238';
  acCtx.shadowBlur = 20;
  acCtx.fillStyle = '#ff1e34';
  acCtx.fillText('F ÇAKIR', 512, 134);
  acCtx.restore();
  acCtx.fillStyle = '#ffd6dc';
  acCtx.font = 'italic 800 148px Georgia, "Times New Roman", serif';
  acCtx.lineWidth = 2;
  acCtx.strokeStyle = '#ffffff';
  acCtx.strokeText('F ÇAKIR', 512, 134);
  const aCakirNeonMap = track(finalizeTexture(acC, maxAnisotropy, true));

  // 42. Exterior Illuminated Roof Lightbox Sign ("F ÇAKIR")
  const [lbC, lbCtx] = makeCanvas(1024, 192);
  const lbBg = lbCtx.createLinearGradient(0, 0, 0, 192);
  lbBg.addColorStop(0, '#101216');
  lbBg.addColorStop(0.5, '#190b0f');
  lbBg.addColorStop(1, '#090a0d');
  lbCtx.fillStyle = lbBg;
  lbCtx.fillRect(0, 0, 1024, 192);

  // Subtle crimson glow wash across lightbox acrylic
  const lbWash = lbCtx.createRadialGradient(512, 96, 20, 512, 96, 480);
  lbWash.addColorStop(0, 'rgba(255, 24, 42, 0.36)');
  lbWash.addColorStop(1, 'rgba(0, 0, 0, 0)');
  lbCtx.fillStyle = lbWash;
  lbCtx.fillRect(0, 0, 1024, 192);

  // Chrome-red border framing
  lbCtx.strokeStyle = '#e5e7eb';
  lbCtx.lineWidth = 10;
  drawRoundedRect(lbCtx, 12, 12, 1000, 168, 22);
  lbCtx.stroke();
  lbCtx.strokeStyle = '#ef4444';
  lbCtx.lineWidth = 4;
  drawRoundedRect(lbCtx, 22, 22, 980, 148, 16);
  lbCtx.stroke();

  // Flanking small classic decorative truck star accents
  const drawMiniStar = (sx: number, sy: number) => {
    lbCtx.save();
    lbCtx.translate(sx, sy);
    lbCtx.fillStyle = '#fde68a';
    lbCtx.beginPath();
    for (let i = 0; i < 5; i++) {
      const a1 = (i * 2 * Math.PI) / 5 - Math.PI / 2;
      const a2 = a1 + Math.PI / 5;
      lbCtx.lineTo(Math.cos(a1) * 18, Math.sin(a1) * 18);
      lbCtx.lineTo(Math.cos(a2) * 8, Math.sin(a2) * 8);
    }
    lbCtx.closePath();
    lbCtx.fill();
    lbCtx.restore();
  };
  drawMiniStar(98, 96);
  drawMiniStar(926, 96);

  // Crisp glowing backlit "F ÇAKIR" text
  lbCtx.textAlign = 'center';
  lbCtx.textBaseline = 'middle';
  lbCtx.font = 'italic 800 116px Georgia, "Times New Roman", serif';
  lbCtx.save();
  lbCtx.shadowColor = '#ff1a30';
  lbCtx.shadowBlur = 26;
  lbCtx.strokeStyle = '#ff2238';
  lbCtx.lineWidth = 10;
  lbCtx.strokeText('F ÇAKIR', 512, 101);
  lbCtx.restore();
  lbCtx.fillStyle = '#ffffff';
  lbCtx.fillText('F ÇAKIR', 512, 101);
  const roofLightboxMap = track(finalizeTexture(lbC, maxAnisotropy, true));

  // 43. Ground Painted Warning Sign for Speed-Bump Suspension Test Lane
  const [ksC, ksCtx] = makeCanvas(512, 256);
  ksCtx.clearRect(0, 0, 512, 256);
  ksCtx.strokeStyle = '#facc15';
  ksCtx.lineWidth = 14;
  ksCtx.strokeRect(14, 14, 484, 228);
  ksCtx.fillStyle = 'rgba(250,204,21,0.92)';
  ksCtx.font = '800 68px "Barlow Condensed", Impact, Arial, sans-serif';
  ksCtx.textAlign = 'center';
  ksCtx.textBaseline = 'middle';
  ksCtx.fillText('KASİS TESTİ', 256, 98);
  ksCtx.fillStyle = 'rgba(255,255,255,0.9)';
  ksCtx.font = '700 32px "Plus Jakarta Sans", Arial, sans-serif';
  ksCtx.fillText('▲  SÜSPANSİYON  ▲', 256, 178);
  const kasisSignMap = track(finalizeTexture(ksC, maxAnisotropy, true));

  // 44. Live Left-Dash 3D GPS Navigasyon Display
  const [gpsCanvas, gpsCtx] = makeCanvas(384, 240);
  drawGpsScreen(gpsCtx, 384, 240, 0, 0, 0, 0, null, null, null);
  const gpsTexture = track(finalizeTexture(gpsCanvas, maxAnisotropy, true));

  // 45. Satin Brushed Aluminum (Actros L sweeping cockpit & steering wheel U-bezel!)
  const [aluC, aluCtx] = makeCanvas(512, 128);
  const aluGrad = aluCtx.createLinearGradient(0, 0, 0, 128);
  aluGrad.addColorStop(0, '#cfd5dc');
  aluGrad.addColorStop(0.5, '#b6bec8');
  aluGrad.addColorStop(1, '#c8cfd6');
  aluCtx.fillStyle = aluGrad;
  aluCtx.fillRect(0, 0, 512, 128);
  for (let y = 0; y < 128; y++) {
    const shade = (y * 37) % 19 < 9 ? 'rgba(255,255,255,0.08)' : 'rgba(20,24,30,0.06)';
    aluCtx.fillStyle = shade;
    aluCtx.fillRect(0, y, 512, 1);
  }
  const brushedAluMap = track(finalizeTexture(aluC, maxAnisotropy, true, 2, 1));

  // 46. Molded Non-Slip Ribbed Rubber Tray (Actros L passenger dashboard deck & fold-out table!)
  const [rtC, rtCtx] = makeCanvas(512, 256);
  rtCtx.fillStyle = '#252930';
  rtCtx.fillRect(0, 0, 512, 256);
  for (let x = 18; x < 500; x += 28) {
    for (let y = 18; y < 240; y += 34) {
      rtCtx.fillStyle = '#15181d';
      drawRoundedRect(rtCtx, x, y, 16, 20, 4);
      rtCtx.fill();
      rtCtx.fillStyle = 'rgba(255,255,255,0.06)';
      rtCtx.fillRect(x + 2, y + 2, 12, 2);
    }
  }
  const ribbedTrayMap = track(finalizeTexture(rtC, maxAnisotropy, true, 2, 1));

  // 47. Actros L Portrait MirrorCam Digital Side-Mirror Screens (Left & Right)
  const buildMirrorCamTex = (isLeft: boolean): THREE.CanvasTexture => {
    const [mcC, mcCtx] = makeCanvas(256, 640);
    // Clean pale bright overcast sky
    const sky = mcCtx.createLinearGradient(0, 0, 0, 290);
    sky.addColorStop(0, '#c7d9ea');
    sky.addColorStop(1, '#eef3f7');
    mcCtx.fillStyle = sky;
    mcCtx.fillRect(0, 0, 256, 290);

    // Distant horizon silhouette
    mcCtx.fillStyle = '#9aa5b1';
    mcCtx.fillRect(0, 286, 256, 18);

    // Asphalt highway perspective
    const road = mcCtx.createLinearGradient(0, 300, 0, 640);
    road.addColorStop(0, '#808892');
    road.addColorStop(1, '#4b525c');
    mcCtx.fillStyle = road;
    mcCtx.fillRect(0, 300, 256, 340);

    // Crisp lane edge line receding to horizon
    mcCtx.strokeStyle = 'rgba(255,255,255,0.78)';
    mcCtx.lineWidth = 4;
    mcCtx.beginPath();
    if (isLeft) {
      mcCtx.moveTo(190, 300);
      mcCtx.lineTo(20, 640);
    } else {
      mcCtx.moveTo(66, 300);
      mcCtx.lineTo(236, 640);
    }
    mcCtx.stroke();

    // Subtle Actros L MirrorCam distance guide bars
    mcCtx.strokeStyle = 'rgba(255,255,255,0.65)';
    mcCtx.lineWidth = 2.5;
    mcCtx.beginPath();
    mcCtx.moveTo(18, 412);
    mcCtx.lineTo(238, 412);
    mcCtx.stroke();
    mcCtx.strokeStyle = 'rgba(56,189,248,0.62)';
    mcCtx.lineWidth = 2;
    mcCtx.beginPath();
    mcCtx.moveTo(18, 518);
    mcCtx.lineTo(238, 518);
    mcCtx.stroke();

    // White truck flank slice along inner edge for realistic spatial reference
    mcCtx.fillStyle = '#e5e9ee';
    if (isLeft) {
      mcCtx.beginPath();
      mcCtx.moveTo(256, 320);
      mcCtx.lineTo(212, 640);
      mcCtx.lineTo(256, 640);
      mcCtx.closePath();
      mcCtx.fill();
    } else {
      mcCtx.beginPath();
      mcCtx.moveTo(0, 320);
      mcCtx.lineTo(44, 640);
      mcCtx.lineTo(0, 640);
      mcCtx.closePath();
      mcCtx.fill();
    }

    // Minimalist camera status badge in top corner
    mcCtx.fillStyle = 'rgba(15,23,42,0.55)';
    drawRoundedRect(mcCtx, 12, 12, 54, 22, 6);
    mcCtx.fill();
    mcCtx.fillStyle = '#e0f2fe';
    mcCtx.font = '700 11px monospace';
    mcCtx.textAlign = 'center';
    mcCtx.textBaseline = 'middle';
    mcCtx.fillText(isLeft ? 'CAM L' : 'CAM R', 39, 23);

    return track(finalizeTexture(mcC, maxAnisotropy, true));
  };
  const mirrorCamLeftMap = buildMirrorCamTex(true);
  const mirrorCamRightMap = buildMirrorCamTex(false);

  // 48. Thick Plush Tufted Charcoal-Grey Standard Cabin Floor Carpet
  const [scC, scCtx] = makeCanvas(512, 512);
  const [scBC, scBCtx] = makeCanvas(512, 512);
  scCtx.fillStyle = '#262a31';
  scCtx.fillRect(0, 0, 512, 512);
  scBCtx.fillStyle = '#747474';
  scBCtx.fillRect(0, 0, 512, 512);
  // Soft brushed plush pile directional mottling
  for (let i = 0; i < 480; i++) {
    const bx = (i * 137 + (i % 13) * 29) % 512;
    const by = (i * 223 + Math.floor(i / 17) * 41) % 512;
    const rw = 16 + (i % 28);
    const rh = 10 + ((i * 7) % 20);
    const shade = i % 3 === 0 ? 'rgba(66,73,84,0.22)' : i % 3 === 1 ? 'rgba(20,23,28,0.24)' : 'rgba(50,55,64,0.2)';
    scCtx.fillStyle = shade;
    scCtx.beginPath();
    scCtx.ellipse(bx, by, rw, rh, ((i * 17) % 180) * (Math.PI / 180), 0, Math.PI * 2);
    scCtx.fill();
  }
  // Dense soft velvet/looped carpet micro-tufts for genuine fluffy look
  for (let i = 0; i < 26000; i++) {
    const px = (i * 163 + (i % 19) * 31) % 512;
    const py = (i * 277 + Math.floor(i / 29) * 17) % 512;
    const m = i % 5;
    scCtx.fillStyle =
      m === 0
        ? 'rgba(92,99,112,0.45)'
        : m === 1
          ? 'rgba(62,68,78,0.48)'
          : m === 2
            ? 'rgba(18,20,24,0.52)'
            : m === 3
              ? 'rgba(42,47,55,0.45)'
              : 'rgba(110,118,132,0.32)';
    const sz = m === 4 ? 3 : 2;
    scCtx.fillRect(px, py, sz, sz);
    const bv = m === 2 ? 32 : m === 0 || m === 4 ? 228 : 138;
    scBCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    scBCtx.fillRect(px, py, sz, sz);
  }
  // Subtle woven backing diagonal stitch hint
  scCtx.strokeStyle = 'rgba(16,18,22,0.14)';
  scCtx.lineWidth = 1.5;
  for (let k = -512; k < 1024; k += 24) {
    scCtx.beginPath();
    scCtx.moveTo(k, 0);
    scCtx.lineTo(k + 512, 512);
    scCtx.stroke();
  }
  const standardCarpetMap = track(finalizeTexture(scC, maxAnisotropy, true, 3, 3));
  const standardCarpetBump = track(finalizeTexture(scBC, maxAnisotropy, false, 3, 3));

  return {
    licensePlate,
    tirSign,
    axorBadge,
    badge1840,
    grilleMesh,
    grilleMeshBump,
    tireTread,
    tireTreadBump,
    tireSidewall,
    headlightLens,
    headlightBump,
    taillightLens,
    fenderRibBump,
    tanSeatBack,
    tanSeatCushion,
    quiltedBeige,
    quiltedBeigeBump,
    blueVelvetMat,
    blueVelvetBump,
    factorySeatFabric,
    mattressFabric,
    speedometerDial,
    tachometerDial,
    subGaugesDial,
    switchPanel,
    centerHvacPanel,
    radioTachograph,
    asphaltMap,
    asphaltBump,
    asphaltRough,
    contactShadow,
    lcdCanvas,
    lcdCtx,
    lcdTexture,
    doorDecalSticker,
    dashGrainBump,
    leatherGrainBump,
    concreteMap,
    redVelvetMap,
    redVelvetBump,
    dashTasselFringe,
    upperValanceCurtain,
    meshSideCurtain,
    artvinDecal,
    masallahDecal,
    shifterBadge,
    srsAirbagMap,
    areonXMap,
    carPlayCanvas,
    carPlayCtx,
    carPlayTexture,
    rgbChaseTexture,
    aCakirNeonMap,
    roofLightboxMap,
    kasisSignMap,
    gpsCanvas,
    gpsCtx,
    gpsTexture,
    brushedAluMap,
    ribbedTrayMap,
    mirrorCamLeftMap,
    mirrorCamRightMap,
    standardCarpetMap,
    standardCarpetBump,
    dispose: () => {
      allTextures.forEach((t) => t.dispose());
    },
  };
}
