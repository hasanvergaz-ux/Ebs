import { memo, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  Clock,
  Disc3,
  Home,
  Link2,
  Loader2,
  Minimize2,
  Music2,
  Play,
  Search,
  Trash2,
  Volume2,
  VolumeX,
  Wifi,
  X,
  Youtube,
} from 'lucide-react';

export interface YouTubeTrack {
  id: string;
  title: string;
  artist: string;
  videoId?: string;
  listId?: string;
  accent: string;
  thumbnail?: string;
}

interface SearchVideoItem {
  videoId: string;
  title: string;
  channel: string;
  duration: string;
  views: string;
  thumbnail: string;
}

const STORAGE_KEY = 'axor_carplay_history_v1';

const PRESET_TRACKS: YouTubeTrack[] = [
  {
    id: 'deep-house-tr',
    title: 'Türkçe Pop Deep House Mix',
    artist: 'Araba & Uzun Yol Seçkisi',
    videoId: 'eolJeA0Cviw',
    accent: '#dc2626',
  },
  {
    id: 'uzun-yol-pop',
    title: 'Uzun Yol Türkçe Pop Mix',
    artist: 'Kesintisiz Sürüş Listesi',
    videoId: 'ZbeXIx-u3fA',
    accent: '#ea580c',
  },
  {
    id: 'enerjik-pop',
    title: 'Yolda Dinlemelik Enerjik Mix',
    artist: 'Türkçe Pop Seti',
    videoId: 'thxiAbQYEqM',
    accent: '#d97706',
  },
  {
    id: 'hareketli-remix',
    title: 'Hareketli Türkçe Pop Remix',
    artist: 'Gece Sürüşü Remixleri',
    videoId: 'y3XB0n78Scc',
    accent: '#0284c7',
  },
  {
    id: 'lofi-radio',
    title: 'Lofi Hip Hop Radio (7/24)',
    artist: 'Lofi Girl · Canlı Yayın',
    videoId: '5qap5aO4i9A',
    accent: '#7c3aed',
  },
];

function parseYouTubeInput(raw: string): { videoId?: string; listId?: string } | null {
  const input = raw.trim();
  if (!input) return null;

  if (/^[a-zA-Z0-9_-]{11}$/.test(input)) {
    return { videoId: input };
  }

  try {
    const normalized = input.startsWith('http') ? input : `https://${input}`;
    const url = new URL(normalized);
    const listParam = url.searchParams.get('list');
    const vParam = url.searchParams.get('v');

    if (vParam && /^[a-zA-Z0-9_-]{11}$/.test(vParam)) {
      return { videoId: vParam, listId: listParam ?? undefined };
    }
    if (url.hostname.includes('youtu.be')) {
      const seg = url.pathname.replace(/^\/+/, '').split('/')[0];
      if (/^[a-zA-Z0-9_-]{11}$/.test(seg)) {
        return { videoId: seg, listId: listParam ?? undefined };
      }
    }
    const pathMatch = url.pathname.match(/\/(?:embed|shorts|live)\/([a-zA-Z0-9_-]{11})/);
    if (pathMatch) {
      return { videoId: pathMatch[1], listId: listParam ?? undefined };
    }
    if (listParam && /^[a-zA-Z0-9_-]{12,}$/.test(listParam)) {
      return { listId: listParam };
    }
  } catch {
    return null;
  }
  return null;
}

function loadSavedTracks(): YouTubeTrack[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as YouTubeTrack[];
    return Array.isArray(parsed) ? parsed.slice(0, 6) : [];
  } catch {
    return [];
  }
}

interface CarPlayModalProps {
  isOpen: boolean;
  minimized: boolean;
  activeTrack: YouTubeTrack | null;
  spatialVolume?: number;
  masterVolume?: number;
  musicMuted?: boolean;
  onMasterVolumeChange?: (vol01: number) => void;
  onToggleMute?: () => void;
  onSelectTrack: (track: YouTubeTrack | null) => void;
  onMinimize: () => void;
  onCloseAll: () => void;
  onRegisterScreenHost?: (el: HTMLDivElement | null) => void;
}

export const CarPlayModal = memo(function CarPlayModal({
  isOpen,
  minimized,
  activeTrack,
  spatialVolume = 80,
  masterVolume = 80,
  musicMuted = false,
  onMasterVolumeChange,
  onToggleMute,
  onSelectTrack,
  onMinimize,
  onCloseAll,
  onRegisterScreenHost,
}: CarPlayModalProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<SearchVideoItem[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [hasSearched, setHasSearched] = useState(false);

  const [showLinkForm, setShowLinkForm] = useState(false);
  const [urlInput, setUrlInput] = useState('');
  const [customTitle, setCustomTitle] = useState('');
  const [inputError, setInputError] = useState<string | null>(null);

  const [savedTracks, setSavedTracks] = useState<YouTubeTrack[]>(loadSavedTracks);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const videoSlotRef = useRef<HTMLDivElement | null>(null);
  const screenHostRef = useRef<HTMLDivElement | null>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const latestSpatialVolRef = useRef(spatialVolume);
  latestSpatialVolRef.current = musicMuted ? 0 : spatialVolume;
  const [slotRect, setSlotRect] = useState<{
    top: number;
    left: number;
    width: number;
    height: number;
    clipPath: string;
  } | null>(null);
  const [clockText, setClockText] = useState(() => {
    const d = new Date();
    return `${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}`;
  });

  useEffect(() => {
    const timer = window.setInterval(() => {
      const d = new Date();
      setClockText(
        `${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}`
      );
    }, 30000);
    return () => window.clearInterval(timer);
  }, []);

  const showFullModal = isOpen && !minimized;
  const hasEmbed = Boolean(activeTrack && (activeTrack.videoId || activeTrack.listId));

  useLayoutEffect(() => {
    if (!showFullModal || !hasEmbed) {
      setSlotRect(null);
      return;
    }
    const updateRect = () => {
      const el = videoSlotRef.current;
      const scroller = scrollRef.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const s = scroller?.getBoundingClientRect();
      const clipTop = s ? Math.max(0, s.top - r.top) : 0;
      const clipBottom = s ? Math.max(0, r.bottom - s.bottom) : 0;
      setSlotRect({
        top: r.top,
        left: r.left,
        width: r.width,
        height: r.height,
        clipPath: `inset(${clipTop}px 0px ${clipBottom}px 0px round 12px)`,
      });
    };
    updateRect();
    const scroller = scrollRef.current;
    window.addEventListener('resize', updateRect);
    scroller?.addEventListener('scroll', updateRect, { passive: true });
    const raf = requestAnimationFrame(updateRect);
    return () => {
      window.removeEventListener('resize', updateRect);
      scroller?.removeEventListener('scroll', updateRect);
      cancelAnimationFrame(raf);
    };
  }, [showFullModal, hasEmbed, showLinkForm, activeTrack?.videoId, activeTrack?.listId]);

  useEffect(() => {
    if (!onRegisterScreenHost) return;
    const isProjected = (!isOpen || minimized) && hasEmbed;
    onRegisterScreenHost(isProjected ? screenHostRef.current : null);
    return () => {
      onRegisterScreenHost(null);
    };
  }, [isOpen, minimized, hasEmbed, onRegisterScreenHost, activeTrack?.videoId, activeTrack?.listId]);

  const sendIframeVolume = (vol: number) => {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    const clamped = Math.max(0, Math.min(100, Math.round(vol)));
    win.postMessage(
      JSON.stringify({ event: 'command', func: 'setVolume', args: [clamped] }),
      '*'
    );
  };

  useEffect(() => {
    if (!hasEmbed) return;
    sendIframeVolume(musicMuted ? 0 : spatialVolume);
  }, [spatialVolume, musicMuted, hasEmbed]);

  if (!isOpen && !activeTrack) {
    return null;
  }

  const originParam =
    typeof window !== 'undefined' && window.location.origin
      ? `&origin=${encodeURIComponent(window.location.origin)}`
      : '';

  const embedSrc = activeTrack
    ? activeTrack.videoId
      ? `https://www.youtube-nocookie.com/embed/${activeTrack.videoId}?autoplay=1&rel=0&modestbranding=1&enablejsapi=1${originParam}${activeTrack.listId ? `&list=${encodeURIComponent(activeTrack.listId)}` : ''}`
      : activeTrack.listId
        ? `https://www.youtube-nocookie.com/embed/videoseries?list=${encodeURIComponent(activeTrack.listId)}&autoplay=1&rel=0&enablejsapi=1${originParam}`
        : null
    : null;

  const pushHistory = (track: YouTubeTrack) => {
    const nextHistory = [
      track,
      ...savedTracks.filter(
        (t) => t.videoId !== track.videoId || t.listId !== track.listId
      ),
    ].slice(0, 6);
    setSavedTracks(nextHistory);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(nextHistory));
    } catch {
      // Ignore storage quota errors
    }
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    if (!q) return;

    // Allow pasting a direct link into the search box too!
    const direct = parseYouTubeInput(q);
    if (direct && (q.includes('youtu') || /^[a-zA-Z0-9_-]{11}$/.test(q))) {
      const track: YouTubeTrack = {
        id: `link-${Date.now()}`,
        title: direct.videoId ? `YouTube (${direct.videoId.slice(0, 6)})` : 'YouTube Liste',
        artist: 'Doğrudan Link',
        videoId: direct.videoId,
        listId: direct.listId,
        accent: '#dc2626',
      };
      pushHistory(track);
      onSelectTrack(track);
      setSearchQuery('');
      return;
    }

    setSearching(true);
    setSearchError(null);
    setHasSearched(true);
    try {
      const res = await fetch(`/api/youtube/search?q=${encodeURIComponent(q)}`);
      const data = (await res.json()) as { results?: SearchVideoItem[]; error?: string };
      if (!res.ok) {
        setSearchResults([]);
        setSearchError(
          data.error ?? 'YouTube aramasına şu an ulaşılamıyor. Link yapıştırabilirsin.'
        );
      } else {
        const list = Array.isArray(data.results) ? data.results : [];
        setSearchResults(list);
        if (list.length === 0) {
          setSearchError('Sonuç bulunamadı, farklı bir şarkı adı deneyebilirsin.');
        }
      }
    } catch {
      setSearchResults([]);
      setSearchError('Arama sunucusuna bağlanılamadı. Link yapıştırabilirsin.');
    } finally {
      setSearching(false);
    }
  };

  const handlePlaySearchItem = (item: SearchVideoItem) => {
    const track: YouTubeTrack = {
      id: `yt-${item.videoId}`,
      title: item.title,
      artist: `${item.channel} · ${item.duration}`,
      videoId: item.videoId,
      thumbnail: item.thumbnail,
      accent: '#dc2626',
    };
    pushHistory(track);
    onSelectTrack(track);
  };

  const handlePlayCustomUrl = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseYouTubeInput(urlInput);
    if (!parsed) {
      setInputError('Geçerli bir YouTube video veya çalma listesi linki yapıştır.');
      return;
    }
    setInputError(null);
    const label =
      customTitle.trim() ||
      (parsed.videoId ? `YouTube (${parsed.videoId.slice(0, 6)})` : 'YouTube Çalma Listesi');
    const newTrack: YouTubeTrack = {
      id: `custom-${Date.now()}`,
      title: label,
      artist: 'Özel YouTube Bağlantısı',
      videoId: parsed.videoId,
      listId: parsed.listId,
      accent: '#dc2626',
    };
    pushHistory(newTrack);
    onSelectTrack(newTrack);
    setUrlInput('');
    setCustomTitle('');
    setShowLinkForm(false);
  };

  const handleDeleteSaved = (id: string) => {
    const next = savedTracks.filter((t) => t.id !== id);
    setSavedTracks(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore
    }
  };

  const isProjectedTo3D = (!isOpen || minimized) && Boolean(embedSrc);

  // Single persistent iframe host: switches smoothly between full modal slot and 3D dashboard tablet glass without reload!
  const iframeWrapperClass = !embedSrc
    ? 'hidden'
    : showFullModal
      ? 'fixed z-50 overflow-hidden rounded-xl border border-white/20 bg-black shadow-xl'
      : 'pointer-events-none fixed left-0 top-0 z-[5] h-[245px] w-[480px] overflow-hidden rounded-[2px] bg-black';

  const iframeWrapperStyle = showFullModal
    ? slotRect
      ? {
          top: `${slotRect.top}px`,
          left: `${slotRect.left}px`,
          width: `${slotRect.width}px`,
          height: `${slotRect.height}px`,
          clipPath: slotRect.clipPath,
          maskImage: 'none',
          WebkitMaskImage: 'none',
          transform: 'none',
          transformOrigin: '0 0',
          opacity: 1,
          visibility: 'visible' as const,
        }
      : {
          opacity: 0,
          visibility: 'hidden' as const,
          transform: 'none',
          clipPath: 'none',
          maskImage: 'none',
          WebkitMaskImage: 'none',
        }
    : isProjectedTo3D
      ? {
          top: 0,
          left: 0,
          width: '480px',
          height: '245px',
          clipPath: 'none',
          maskRepeat: 'no-repeat',
          WebkitMaskRepeat: 'no-repeat',
          maskSize: '100% 100%',
          WebkitMaskSize: '100% 100%',
          isolation: 'isolate' as const,
          transformOrigin: '0 0',
          opacity: 0,
          visibility: 'hidden' as const,
        }
      : undefined;

  return (
    <>
      {/* Persistent Single YouTube Iframe Host (projected onto 3D dashboard tablet via CSS matrix3d when driving!) */}
      {embedSrc && (
        <div
          ref={screenHostRef}
          className={iframeWrapperClass}
          style={iframeWrapperStyle}
        >
          <iframe
            ref={iframeRef}
            key={embedSrc}
            src={embedSrc}
            title={activeTrack?.title ?? 'YouTube Player'}
            className="h-full w-full border-0"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
            onLoad={() => {
              const win = iframeRef.current?.contentWindow;
              if (!win) return;
              win.postMessage(JSON.stringify({ event: 'listening', id: 1 }), '*');
              sendIframeVolume(latestSpatialVolRef.current);
              window.setTimeout(() => sendIframeVolume(latestSpatialVolRef.current), 400);
              window.setTimeout(() => sendIframeVolume(latestSpatialVolRef.current), 1100);
              window.setTimeout(() => sendIframeVolume(latestSpatialVolRef.current), 2000);
            }}
          />
        </div>
      )}

      {/* Main CarPlay Tablet Frame */}
      {showFullModal && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-black/55 p-3 sm:p-6"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              if (activeTrack) {
                onMinimize();
              } else {
                onCloseAll();
              }
            }
          }}
        >
          <div
            className="flex h-[min(600px,88vh)] w-[min(920px,96vw)] overflow-hidden border-[6px] border-[#1f242c] bg-[#0b0e14] text-slate-100 shadow-[0_24px_80px_rgba(0,0,0,0.85)]"
            style={{ borderRadius: '20px' }}
          >
            {/* Left Apple CarPlay Dock */}
            <aside className="flex w-[64px] shrink-0 flex-col items-center justify-between border-r border-white/10 bg-[#05070a] py-4">
              <div className="flex flex-col items-center gap-1">
                <span className="font-mono-num text-sm font-bold text-white">{clockText}</span>
                <div className="flex items-center gap-1 text-[10px] font-semibold text-sky-400">
                  <Wifi className="h-3 w-3" />
                  <span>5G</span>
                </div>
              </div>

              <div className="flex flex-col items-center gap-3">
                <button
                  type="button"
                  onClick={() => onSelectTrack(null)}
                  className={`flex h-10 w-10 items-center justify-center rounded-xl transition-colors ${
                    !activeTrack
                      ? 'bg-red-600 text-white'
                      : 'bg-white/10 text-slate-300 hover:bg-white/20'
                  }`}
                  title="Ana Liste"
                >
                  <Youtube className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  onClick={() => onSelectTrack(PRESET_TRACKS[0])}
                  className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-emerald-400 transition-colors hover:bg-white/20"
                  title="Hızlı Müzik Başlat"
                >
                  <Music2 className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  onClick={activeTrack ? onMinimize : onCloseAll}
                  className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-slate-200 transition-colors hover:bg-white/20"
                  title="Sürüşe Dön"
                >
                  <Home className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  onClick={() => onToggleMute?.()}
                  className={`flex h-10 w-10 flex-col items-center justify-center rounded-xl transition-colors ${
                    musicMuted || masterVolume === 0
                      ? 'bg-red-600/80 text-white'
                      : 'bg-white/10 text-sky-300 hover:bg-white/20'
                  }`}
                  title={musicMuted ? 'Sesi Aç' : 'Sessize Al'}
                >
                  {musicMuted || masterVolume === 0 ? (
                    <VolumeX className="h-4 w-4" />
                  ) : (
                    <Volume2 className="h-4 w-4" />
                  )}
                  <span className="font-mono-num text-[9px] font-bold leading-none mt-0.5">
                    {musicMuted ? '0' : Math.round(masterVolume)}
                  </span>
                </button>
              </div>

              <div className="h-5 w-5 rounded-full border-2 border-white/25" aria-hidden="true" />
            </aside>

            {/* Right CarPlay Main Display */}
            <div className="flex min-w-0 flex-1 flex-col">
              {/* Top Bar */}
              <div className="flex items-center justify-between border-b border-white/10 bg-[#10151d] px-4 py-2.5">
                <div className="flex min-w-0 items-center gap-2">
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-red-600 text-white">
                    <Youtube className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="truncate text-sm font-bold text-white">
                      {activeTrack ? activeTrack.title : 'Axor CarPlay · YouTube Arama'}
                    </h2>
                    <p className="truncate text-[11px] text-slate-400">
                      {activeTrack
                        ? activeTrack.artist
                        : 'Şarkı adı yazıp doğrudan arat veya hazır listeden aç'}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <div className="hidden items-center gap-1.5 rounded-md border border-white/10 bg-white/5 px-2 py-1 sm:flex">
                    <button
                      type="button"
                      onClick={() => onToggleMute?.()}
                      className="text-slate-300 hover:text-white"
                      title={musicMuted ? 'Sesi Aç' : 'Sessize Al'}
                    >
                      {musicMuted || masterVolume === 0 ? (
                        <VolumeX className="h-3.5 w-3.5 text-red-400" />
                      ) : (
                        <Volume2 className="h-3.5 w-3.5 text-sky-400" />
                      )}
                    </button>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={1}
                      value={musicMuted ? 0 : Math.round(masterVolume)}
                      onChange={(e) => onMasterVolumeChange?.(Number(e.target.value) / 100)}
                      className="h-1 w-16 cursor-pointer accent-sky-400"
                      aria-label="Müzik Ses Seviyesi"
                    />
                    <span className="font-mono-num w-7 text-right text-[10px] font-semibold text-slate-300">
                      {musicMuted ? '0%' : `${Math.round(masterVolume)}%`}
                    </span>
                  </div>
                  {activeTrack && (
                    <button
                      type="button"
                      onClick={onMinimize}
                      className="flex items-center gap-1 rounded-md bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-500"
                      title="Videoyu doğrudan araç içi CarPlay ekranına yansıt"
                    >
                      <Minimize2 className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">Ekrana Yansıt</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onCloseAll}
                    className="flex h-8 w-8 items-center justify-center rounded-md bg-white/10 text-slate-200 transition-colors hover:bg-red-600 hover:text-white"
                    aria-label="Kapat"
                  >
                    {activeTrack ? <X className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {/* Content Area */}
              <div
                ref={scrollRef}
                className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-3.5 sm:p-4"
              >
                {/* Direct YouTube Search Bar */}
                <div className="flex flex-col gap-2">
                  <form
                    onSubmit={handleSearch}
                    className="flex flex-wrap items-center gap-2 rounded-xl border border-white/10 bg-[#141a24] p-2 sm:flex-nowrap"
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-2 rounded-lg border border-white/10 bg-[#0b0f16] px-3 py-2 focus-within:border-red-500">
                      <Search className="h-4 w-4 shrink-0 text-slate-400" />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="YouTube'da şarkı, sanatçı veya mix ara..."
                        className="min-w-0 flex-1 bg-transparent text-xs text-white placeholder-slate-500 outline-none"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={searching}
                      className="flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-red-600 px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-red-500 disabled:opacity-60"
                    >
                      {searching ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Search className="h-3.5 w-3.5" />
                      )}
                      Ara
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowLinkForm((v) => !v)}
                      className={`flex shrink-0 items-center gap-1 rounded-lg border px-2.5 py-2 text-[11px] font-semibold transition-colors ${
                        showLinkForm
                          ? 'border-amber-400/60 bg-amber-500/20 text-amber-300'
                          : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                      }`}
                      title="İstersen doğrudan YouTube linki yapıştır"
                    >
                      <Link2 className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">Link</span>
                    </button>
                  </form>

                  {/* Optional Secondary Direct Link Form */}
                  {showLinkForm && (
                    <form
                      onSubmit={handlePlayCustomUrl}
                      className="flex flex-col gap-2 rounded-xl border border-amber-500/25 bg-[#141a24] p-2.5 sm:flex-row sm:items-center"
                    >
                      <input
                        type="text"
                        value={urlInput}
                        onChange={(e) => {
                          setUrlInput(e.target.value);
                          if (inputError) setInputError(null);
                        }}
                        placeholder="YouTube linki yapıştır (youtube.com/watch?v=...)"
                        className="min-w-0 flex-1 rounded-lg border border-white/10 bg-[#0b0f16] px-3 py-2 text-xs text-white placeholder-slate-500 outline-none focus:border-amber-400"
                      />
                      <input
                        type="text"
                        value={customTitle}
                        onChange={(e) => setCustomTitle(e.target.value)}
                        placeholder="İsim (isteğe bağlı)"
                        className="w-full rounded-lg border border-white/10 bg-[#0b0f16] px-3 py-2 text-xs text-white placeholder-slate-500 outline-none focus:border-amber-400 sm:w-36"
                      />
                      <button
                        type="submit"
                        className="flex shrink-0 items-center justify-center gap-1 rounded-lg bg-amber-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400"
                      >
                        <Play className="h-3.5 w-3.5 fill-current" />
                        Aç
                      </button>
                    </form>
                  )}
                  {inputError && (
                    <p className="px-1 text-[11px] font-medium text-red-400">{inputError}</p>
                  )}
                </div>

                {/* Non-scrolling dedicated video slot anchored directly under search bar */}
                {embedSrc && (
                  <div
                    ref={videoSlotRef}
                    className="h-[min(248px,36vh)] w-full shrink-0 rounded-xl border border-white/10 bg-black/50"
                    aria-hidden="true"
                  />
                )}

                {/* YouTube Search Results Grid */}
                {hasSearched && (
                  <div>
                    <div className="mb-2 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      <span className="flex items-center gap-1.5">
                        <Search className="h-3.5 w-3.5 text-red-400" />
                        Arama Sonuçları
                      </span>
                      {searchResults.length > 0 && (
                        <span className="text-[10px] text-slate-500">
                          {searchResults.length} video
                        </span>
                      )}
                    </div>

                    {searchError && (
                      <div className="rounded-xl border border-red-500/30 bg-red-950/35 px-3 py-2.5 text-xs text-red-200">
                        {searchError}
                      </div>
                    )}

                    {searchResults.length > 0 && (
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                        {searchResults.map((item) => {
                          const isCurrent = activeTrack?.videoId === item.videoId;
                          return (
                            <button
                              key={item.videoId}
                              type="button"
                              onClick={() => handlePlaySearchItem(item)}
                              className={`flex flex-col overflow-hidden rounded-xl border text-left transition-colors ${
                                isCurrent
                                  ? 'border-red-500 bg-red-600/20'
                                  : 'border-white/10 bg-[#141a24] hover:border-white/25 hover:bg-[#1a2230]'
                              }`}
                            >
                              <div className="relative aspect-video w-full bg-black">
                                <img
                                  src={item.thumbnail}
                                  alt={item.title}
                                  className="h-full w-full object-cover"
                                  loading="lazy"
                                />
                                <span className="absolute bottom-1 right-1 rounded bg-black/80 px-1.5 py-0.5 text-[10px] font-bold text-white">
                                  {item.duration}
                                </span>
                              </div>
                              <div className="p-2">
                                <div className="line-clamp-2 text-[11px] font-bold leading-snug text-white">
                                  {item.title}
                                </div>
                                <div className="mt-0.5 truncate text-[10px] text-slate-400">
                                  {item.channel}
                                  {item.views ? ` · ${item.views}` : ''}
                                </div>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {/* Quick Pick Presets */}
                <div>
                  <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    <Disc3 className="h-3.5 w-3.5 text-red-400" />
                    <span>Hazır Yol Şarkıları</span>
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {PRESET_TRACKS.map((track) => {
                      const isActive = activeTrack?.videoId === track.videoId;
                      return (
                        <button
                          key={track.id}
                          type="button"
                          onClick={() => onSelectTrack(track)}
                          className={`flex items-center gap-2.5 rounded-xl border p-2.5 text-left transition-colors ${
                            isActive
                              ? 'border-red-500/70 bg-red-600/20'
                              : 'border-white/10 bg-[#141a24] hover:border-white/25 hover:bg-[#1a2230]'
                          }`}
                        >
                          <div
                            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-white"
                            style={{ backgroundColor: track.accent }}
                          >
                            <Play className="h-4 w-4 fill-current" />
                          </div>
                          <div className="min-w-0">
                            <div className="truncate text-xs font-bold text-white">
                              {track.title}
                            </div>
                            <div className="truncate text-[10px] text-slate-400">
                              {track.artist}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Saved History */}
                {savedTracks.length > 0 && (
                  <div>
                    <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      <Clock className="h-3.5 w-3.5 text-amber-400" />
                      <span>Son Çalınanlar</span>
                    </div>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {savedTracks.map((track) => (
                        <div
                          key={track.id}
                          className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#141a24] px-3 py-2"
                        >
                          <button
                            type="button"
                            onClick={() => onSelectTrack(track)}
                            className="flex min-w-0 flex-1 items-center gap-2 text-left"
                          >
                            <Youtube className="h-4 w-4 shrink-0 text-red-500" />
                            <span className="truncate text-xs font-semibold text-white">
                              {track.title}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteSaved(track.id)}
                            className="rounded p-1 text-slate-500 hover:bg-white/10 hover:text-red-400"
                            title="Sil"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
});
