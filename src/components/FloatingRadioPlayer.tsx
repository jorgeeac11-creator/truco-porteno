import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ChevronDown,
  ChevronUp,
  GripVertical,
  Link2,
  Loader2,
  Pause,
  Play,
  Radio,
  Search,
  Volume1,
  Volume2,
  VolumeX,
  X,
  Youtube,
} from 'lucide-react';

// Minimal typings for the official YouTube IFrame Player API
interface YTPlayerInstance {
  playVideo: () => void;
  pauseVideo: () => void;
  loadVideoById: (videoId: string) => void;
  cueVideoById: (videoId: string) => void;
  setVolume: (vol: number) => void;
  mute: () => void;
  unMute: () => void;
  getPlayerState: () => number;
  getVideoData?: () => { title?: string; author?: string; video_id?: string };
  destroy: () => void;
}

interface YTNamespace {
  Player: new (
    element: HTMLElement,
    options: {
      width?: string | number;
      height?: string | number;
      videoId?: string;
      playerVars?: Record<string, string | number>;
      events?: {
        onReady?: (event: { target: YTPlayerInstance }) => void;
        onStateChange?: (event: { data: number; target: YTPlayerInstance }) => void;
        onError?: (event: { data: number }) => void;
      };
    }
  ) => YTPlayerInstance;
  PlayerState?: {
    UNSTARTED: number;
    ENDED: number;
    PLAYING: number;
    PAUSED: number;
    BUFFERING: number;
    CUED: number;
  };
}

declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let ytApiPromise: Promise<YTNamespace> | null = null;

function loadYouTubeIframeAPI(): Promise<YTNamespace> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('No window'));
  }
  if (window.YT && window.YT.Player) {
    return Promise.resolve(window.YT);
  }
  if (ytApiPromise) return ytApiPromise;

  ytApiPromise = new Promise<YTNamespace>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://www.youtube.com/iframe_api"]'
    );
    const prevReady = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prevReady?.();
      if (window.YT && window.YT.Player) {
        resolve(window.YT);
      } else {
        reject(new Error('YT API unavailable'));
      }
    };

    if (!existing) {
      const script = document.createElement('script');
      script.src = 'https://www.youtube.com/iframe_api';
      script.async = true;
      script.onerror = () => {
        ytApiPromise = null;
        reject(new Error('Failed to load YouTube IFrame API'));
      };
      document.head.appendChild(script);
    }
  });

  return ytApiPromise;
}

const YT_ID_RE = /^[a-zA-Z0-9_-]{11}$/;
const ALLOWED_YT_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'music.youtube.com',
  'youtu.be',
  'www.youtu.be',
]);

/**
 * Extracts a strictly validated 11-character YouTube videoId from any standard YouTube URL
 * without consuming YouTube Data API search quota.
 */
function extractYouTubeVideoId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  // Support URLs pasted with or without protocol
  const maybeUrl = /^(https?:\/\/)/i.test(trimmed)
    ? trimmed
    : /^(www\.)?(youtube\.com|youtu\.be|music\.youtube\.com|m\.youtube\.com)\//i.test(trimmed)
    ? `https://${trimmed}`
    : null;

  if (!maybeUrl) return null;

  try {
    const parsed = new URL(maybeUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    if (!ALLOWED_YT_HOSTS.has(parsed.hostname.toLowerCase())) return null;

    if (parsed.hostname.toLowerCase().includes('youtu.be')) {
      const id = parsed.pathname.split('/').filter(Boolean)[0] || '';
      return YT_ID_RE.test(id) ? id : null;
    }

    const vParam = parsed.searchParams.get('v');
    if (vParam && YT_ID_RE.test(vParam)) return vParam;

    const segments = parsed.pathname.split('/').filter(Boolean);
    if (
      segments.length >= 2 &&
      (segments[0] === 'embed' || segments[0] === 'shorts' || segments[0] === 'live' || segments[0] === 'v')
    ) {
      const id = segments[1];
      return YT_ID_RE.test(id) ? id : null;
    }
    return null;
  } catch {
    return null;
  }
}

export interface YouTubeSearchItem {
  videoId: string;
  title: string;
  channel: string;
  thumbnail?: string;
}

export interface RadioStation {
  stationuuid: string;
  name: string;
  url_resolved: string;
  country: string;
  tags: string;
  bitrate: number;
  codec: string;
  lastcheckok?: number;
}

interface PresetGenre {
  id: string;
  label: string;
  endpoints: string[];
}

const RADIO_API_BASE = 'https://de1.api.radio-browser.info/json/stations/search';
const STORAGE_KEY = 'truco_porteno_music_player_v1';
const POS_STORAGE_KEY = 'truco_porteno_music_player_pos_v1';
const VIEWPORT_MARGIN = 10;

interface PlayerPos {
  x: number;
  y: number;
}

function loadSavedPlayerPos(): PlayerPos | null {
  try {
    const raw = localStorage.getItem(POS_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PlayerPos>;
    if (
      typeof parsed.x === 'number' &&
      Number.isFinite(parsed.x) &&
      typeof parsed.y === 'number' &&
      Number.isFinite(parsed.y)
    ) {
      return { x: parsed.x, y: parsed.y };
    }
    return null;
  } catch {
    return null;
  }
}

function savePlayerPos(pos: PlayerPos) {
  try {
    localStorage.setItem(POS_STORAGE_KEY, JSON.stringify({ x: Math.round(pos.x), y: Math.round(pos.y) }));
  } catch {
    // ignore storage errors
  }
}

function clampToViewport(x: number, y: number, width: number, height: number): PlayerPos {
  if (typeof window === 'undefined') return { x: VIEWPORT_MARGIN, y: VIEWPORT_MARGIN };
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const maxX = Math.max(VIEWPORT_MARGIN, vw - width - VIEWPORT_MARGIN);
  const maxY = Math.max(VIEWPORT_MARGIN, vh - height - VIEWPORT_MARGIN);
  return {
    x: Math.min(Math.max(VIEWPORT_MARGIN, Math.round(x)), maxX),
    y: Math.min(Math.max(VIEWPORT_MARGIN, Math.round(y)), maxY),
  };
}

const QUICK_RADIO_PRESETS: PresetGenre[] = [
  {
    id: 'tango',
    label: 'Tango',
    endpoints: [`${RADIO_API_BASE}?tag=tango&limit=14&hidebroken=true&order=clickcount&reverse=true`],
  },
  {
    id: 'folclore',
    label: 'Folclore',
    endpoints: [
      `${RADIO_API_BASE}?tag=folklore&countrycode=AR&limit=10&hidebroken=true&order=clickcount&reverse=true`,
      `${RADIO_API_BASE}?name=folclore&limit=10&hidebroken=true&order=clickcount&reverse=true`,
      `${RADIO_API_BASE}?tag=folklore&limit=10&hidebroken=true&order=clickcount&reverse=true`,
    ],
  },
  {
    id: 'rock_ar',
    label: 'Rock Nacional',
    endpoints: [
      `${RADIO_API_BASE}?tag=rock&countrycode=AR&limit=14&hidebroken=true&order=clickcount&reverse=true`,
    ],
  },
  {
    id: 'lofi',
    label: 'Lo-Fi',
    endpoints: [`${RADIO_API_BASE}?tag=lofi&limit=14&hidebroken=true&order=clickcount&reverse=true`],
  },
];

interface SavedMusicPrefs {
  volume: number;
  lastYtVideo: YouTubeSearchItem | null;
  lastRadioStation: RadioStation | null;
}

function loadMusicPrefs(): SavedMusicPrefs {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { volume: 0.45, lastYtVideo: null, lastRadioStation: null };
    const parsed = JSON.parse(raw) as Partial<SavedMusicPrefs>;
    const volume =
      typeof parsed.volume === 'number' && parsed.volume >= 0 && parsed.volume <= 1
        ? parsed.volume
        : 0.45;
    const lastYtVideo =
      parsed.lastYtVideo && YT_ID_RE.test(parsed.lastYtVideo.videoId)
        ? parsed.lastYtVideo
        : null;
    const lastRadioStation =
      parsed.lastRadioStation &&
      typeof parsed.lastRadioStation.url_resolved === 'string' &&
      parsed.lastRadioStation.url_resolved.startsWith('https://')
        ? parsed.lastRadioStation
        : null;
    return { volume, lastYtVideo, lastRadioStation };
  } catch {
    return { volume: 0.45, lastYtVideo: null, lastRadioStation: null };
  }
}

function saveMusicPrefs(prefs: SavedMusicPrefs) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // ignore storage errors
  }
}

function isPlayableHttpsStream(st: RadioStation): boolean {
  if (!st || typeof st.url_resolved !== 'string') return false;
  const url = st.url_resolved.trim();
  if (!url.startsWith('https://')) return false;
  if (st.lastcheckok === 0) return false;
  const lower = url.toLowerCase();
  if (lower.includes('.m3u8') || lower.includes('.pls')) return false;
  return true;
}

function cleanRadioStations(rawLists: RadioStation[][]): RadioStation[] {
  const seen = new Set<string>();
  const out: RadioStation[] = [];
  for (const list of rawLists) {
    for (const item of list) {
      if (!item?.stationuuid || seen.has(item.stationuuid)) continue;
      if (!isPlayableHttpsStream(item)) continue;
      seen.add(item.stationuuid);
      out.push({
        stationuuid: item.stationuuid,
        name: (item.name || 'Radio sin nombre').trim().slice(0, 64),
        url_resolved: item.url_resolved.trim(),
        country: (item.country || '').trim().slice(0, 32),
        tags: (item.tags || '').trim().slice(0, 60),
        bitrate: typeof item.bitrate === 'number' ? item.bitrate : 0,
        codec: (item.codec || '').trim().slice(0, 12),
        lastcheckok: item.lastcheckok,
      });
      if (out.length >= 6) return out;
    }
  }
  return out;
}

interface FloatingRadioPlayerProps {
  mobileOpen?: boolean;
  onMobileOpenChange?: (open: boolean) => void;
  onPlayingChange?: (playing: boolean) => void;
}

/**
 * Collapsible floating music player (YouTube IFrame Player API + Radio Browser)
 * Mounted permanently at the root of App.tsx so music never interrupts across hands, rounds, or views.
 * On mobile (<=768px), collapses cleanly to the top-bar icon button without unmounting playback.
 */
export const FloatingRadioPlayer: React.FC<FloatingRadioPlayerProps> = ({
  mobileOpen = false,
  onMobileOpenChange,
  onPlayingChange,
}) => {
  const saved = useRef<SavedMusicPrefs>(loadMusicPrefs());
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const ytHostRef = useRef<HTMLDivElement | null>(null);
  const ytPlayerRef = useRef<YTPlayerInstance | null>(null);
  const ytReadyRef = useRef(false);
  const pendingYtLoadRef = useRef<{ videoId: string; autoplay: boolean } | null>(null);

  // Draggable container & shell measurement refs (translate3d without React re-renders during drag)
  const containerRef = useRef<HTMLDivElement | null>(null);
  const shellRef = useRef<HTMLDivElement | null>(null);
  const [isMobileViewport, setIsMobileViewport] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );
  const [hasCustomPos, setHasCustomPos] = useState<boolean>(() => Boolean(loadSavedPlayerPos()));
  const [pos, setPos] = useState<PlayerPos>(() => {
    const savedPos = loadSavedPlayerPos();
    if (savedPos) return savedPos;
    if (typeof window === 'undefined') return { x: 20, y: 20 };
    return window.innerWidth < 768
      ? { x: 12, y: 72 }
      : { x: 20, y: Math.max(20, window.innerHeight - 76) };
  });
  const posRef = useRef<PlayerPos>(pos);
  posRef.current = pos;
  const [isDragging, setIsDragging] = useState(false);
  const dragStateRef = useRef<{
    pointerId: number;
    startClientX: number;
    startClientY: number;
    originX: number;
    originY: number;
    width: number;
    height: number;
    moved: boolean;
  } | null>(null);

  const [expanded, setExpanded] = useState(false);
  const [sourceTab, setSourceTab] = useState<'youtube' | 'radio'>('youtube');
  const [activeEngine, setActiveEngine] = useState<'youtube' | 'radio'>('youtube');

  // Shared independent music volume (0..1) persisted in localStorage
  const [volume, setVolume] = useState<number>(saved.current.volume);
  const [prevVolume, setPrevVolume] = useState<number>(saved.current.volume || 0.45);
  const volumeRef = useRef(volume);
  volumeRef.current = volume;

  // YouTube state (starts paused by default)
  const [ytQuery, setYtQuery] = useState('');
  const [ytResults, setYtResults] = useState<YouTubeSearchItem[]>([]);
  const [ytSearching, setYtSearching] = useState(false);
  const [ytError, setYtError] = useState<string | null>(null);
  const [currentYt, setCurrentYt] = useState<YouTubeSearchItem | null>(saved.current.lastYtVideo);
  const [ytPlaying, setYtPlaying] = useState(false);
  const [ytBuffering, setYtBuffering] = useState(false);

  // Radio state (starts paused by default)
  const [radioQuery, setRadioQuery] = useState('');
  const [activeRadioPreset, setActiveRadioPreset] = useState<string | null>('tango');
  const [radioStations, setRadioStations] = useState<RadioStation[]>([]);
  const [loadingRadios, setLoadingRadios] = useState(false);
  const [radioError, setRadioError] = useState<string | null>(null);
  const [currentRadio, setCurrentRadio] = useState<RadioStation | null>(
    saved.current.lastRadioStation
  );
  const [radioPlaying, setRadioPlaying] = useState(false);
  const [radioBuffering, setRadioBuffering] = useState(false);
  const loadedInitialRadiosRef = useRef(false);

  // Persist volume & last played references
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = volume;
    }
    if (ytPlayerRef.current && ytReadyRef.current) {
      try {
        ytPlayerRef.current.setVolume(Math.round(volume * 100));
        if (volume === 0) ytPlayerRef.current.mute();
        else ytPlayerRef.current.unMute();
      } catch {
        // ignore player not ready
      }
    }
    saveMusicPrefs({
      volume,
      lastYtVideo: currentYt,
      lastRadioStation: currentRadio,
    });
  }, [volume, currentYt, currentRadio]);

  // Lazily initialize official YouTube IFrame Player once (never destroyed on collapse/hand change!)
  const ensureYouTubePlayer = useCallback(
    async (videoId: string, autoplay: boolean) => {
      if (ytPlayerRef.current && ytReadyRef.current) {
        try {
          ytPlayerRef.current.setVolume(Math.round(volumeRef.current * 100));
          if (autoplay) {
            ytPlayerRef.current.loadVideoById(videoId);
          } else {
            ytPlayerRef.current.cueVideoById(videoId);
          }
        } catch {
          setYtError('No se pudo cargar el video de YouTube.');
        }
        return;
      }

      pendingYtLoadRef.current = { videoId, autoplay };
      if (ytPlayerRef.current) return; // already initializing

      setYtBuffering(true);
      try {
        const YT = await loadYouTubeIframeAPI();
        if (!ytHostRef.current) return;

        // Create inner mount node so React never conflicts with YouTube's iframe replacement
        const mountEl = document.createElement('div');
        mountEl.className = 'w-full h-full';
        ytHostRef.current.replaceChildren(mountEl);

        const initialPending = pendingYtLoadRef.current;
        ytPlayerRef.current = new YT.Player(mountEl, {
          width: '100%',
          height: '100%',
          videoId: initialPending?.videoId || videoId,
          playerVars: {
            autoplay: initialPending?.autoplay ? 1 : 0,
            controls: 1,
            modestbranding: 1,
            rel: 0,
            playsinline: 1,
            origin: window.location.origin,
          },
          events: {
            onReady: (e) => {
              ytReadyRef.current = true;
              const p = e.target;
              p.setVolume(Math.round(volumeRef.current * 100));
              if (volumeRef.current === 0) p.mute();
              else p.unMute();

              const pending = pendingYtLoadRef.current;
              pendingYtLoadRef.current = null;
              if (pending?.autoplay) {
                p.loadVideoById(pending.videoId);
                p.playVideo();
              }
              setYtBuffering(false);
            },
            onStateChange: (e) => {
              // 1 = PLAYING, 2 = PAUSED, 3 = BUFFERING, 0 = ENDED
              if (e.data === 1) {
                setYtPlaying(true);
                setYtBuffering(false);
                setYtError(null);
                // Grab official video title if user pasted a direct URL
                const vData = e.target.getVideoData?.();
                if (vData?.title) {
                  setCurrentYt((prev) =>
                    prev && prev.videoId === (vData.video_id || prev.videoId)
                      ? {
                          ...prev,
                          title: vData.title || prev.title,
                          channel: vData.author || prev.channel,
                        }
                      : prev
                  );
                }
              } else if (e.data === 2 || e.data === 0) {
                setYtPlaying(false);
                setYtBuffering(false);
              } else if (e.data === 3) {
                setYtBuffering(true);
              }
            },
            onError: () => {
              setYtPlaying(false);
              setYtBuffering(false);
              setYtError(
                'Este video no permite reproducción embebida o no está disponible. Probá otro.'
              );
            },
          },
        });
      } catch {
        setYtBuffering(false);
        setYtError('No se pudo cargar el reproductor oficial de YouTube.');
      }
    },
    []
  );

  // Clean up YouTube player only if the entire root App unmounts
  useEffect(() => {
    return () => {
      try {
        ytPlayerRef.current?.destroy();
      } catch {
        // ignore
      }
      ytPlayerRef.current = null;
      ytReadyRef.current = false;
    };
  }, []);

  const selectAndPlayYouTube = useCallback(
    (item: YouTubeSearchItem) => {
      // Pause radio if playing so streams don't overlap
      if (audioRef.current && !audioRef.current.paused) {
        audioRef.current.pause();
      }
      setRadioPlaying(false);
      setActiveEngine('youtube');
      setSourceTab('youtube');
      setYtError(null);
      setCurrentYt(item);
      setYtBuffering(true);
      ensureYouTubePlayer(item.videoId, true);
    },
    [ensureYouTubePlayer]
  );

  const handleYouTubeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const raw = ytQuery.trim();
    if (!raw) return;
    setYtError(null);

    // 1) Direct YouTube URL detection — instant playback with ZERO API calls!
    const directVideoId = extractYouTubeVideoId(raw);
    if (directVideoId) {
      selectAndPlayYouTube({
        videoId: directVideoId,
        title: 'Video de YouTube',
        channel: 'Link directo',
      });
      setYtQuery('');
      return;
    }

    // 2) Search by song/artist name via backend /api/youtube-search
    setYtSearching(true);
    try {
      const res = await fetch(`/api/youtube-search?q=${encodeURIComponent(raw)}`, {
        headers: { Accept: 'application/json' },
      });
      const data = (await res.json()) as { items?: YouTubeSearchItem[]; message?: string };
      if (!res.ok) {
        setYtResults([]);
        setYtError(
          data.message ||
            'No se pudo buscar en YouTube. Podés pegar directamente un link de YouTube.'
        );
        return;
      }
      const items = Array.isArray(data.items) ? data.items.slice(0, 5) : [];
      setYtResults(items);
      if (items.length === 0) {
        setYtError('No encontramos videos reproducibles con ese nombre.');
      }
    } catch {
      setYtError('Error de red al buscar. Igual podés pegar un link directo de YouTube.');
    } finally {
      setYtSearching(false);
    }
  };

  // Radio Browser helpers
  const fetchRadioEndpoints = useCallback(async (endpoints: string[]) => {
    setLoadingRadios(true);
    setRadioError(null);
    try {
      const results = await Promise.all(
        endpoints.map(async (url) => {
          const res = await fetch(url, { headers: { Accept: 'application/json' } });
          if (!res.ok) return [] as RadioStation[];
          const data = await res.json();
          return Array.isArray(data) ? (data as RadioStation[]) : [];
        })
      );
      const merged = cleanRadioStations(results);
      setRadioStations(merged);
      if (merged.length === 0) {
        setRadioError('No encontramos radios activas con esa búsqueda.');
      }
      return merged;
    } catch {
      setRadioError('No se pudo conectar con Radio Browser.');
      return [] as RadioStation[];
    } finally {
      setLoadingRadios(false);
    }
  }, []);

  useEffect(() => {
    if (expanded && sourceTab === 'radio' && !loadedInitialRadiosRef.current) {
      loadedInitialRadiosRef.current = true;
      fetchRadioEndpoints(QUICK_RADIO_PRESETS[0].endpoints);
    }
  }, [expanded, sourceTab, fetchRadioEndpoints]);

  const playRadioStation = useCallback(
    async (station: RadioStation) => {
      // Pause YouTube if active
      if (ytPlayerRef.current && ytReadyRef.current) {
        try {
          ytPlayerRef.current.pauseVideo();
        } catch {
          // ignore
        }
      }
      setYtPlaying(false);
      setActiveEngine('radio');
      setSourceTab('radio');

      const audio = audioRef.current;
      if (!audio) return;
      setRadioError(null);
      setCurrentRadio(station);
      setRadioBuffering(true);

      try {
        audio.pause();
        audio.src = station.url_resolved;
        audio.volume = volumeRef.current;
        audio.load();
        await audio.play();
        setRadioPlaying(true);
        setRadioBuffering(false);
      } catch {
        setRadioPlaying(false);
        setRadioBuffering(false);
        setRadioError('Esta señal no respondió. Probá otra estación.');
      }
    },
    []
  );

  const handleRadioSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = radioQuery.trim();
    if (!q) return;
    setActiveRadioPreset(null);
    const enc = encodeURIComponent(q);
    fetchRadioEndpoints([
      `${RADIO_API_BASE}?name=${enc}&limit=12&hidebroken=true&order=clickcount&reverse=true`,
      `${RADIO_API_BASE}?tag=${enc}&limit=12&hidebroken=true&order=clickcount&reverse=true`,
    ]);
  };

  // Unified Play / Pause toggle for whichever source is active
  const isPlaying = activeEngine === 'youtube' ? ytPlaying : radioPlaying;
  const isBuffering = activeEngine === 'youtube' ? ytBuffering : radioBuffering;

  useEffect(() => {
    onPlayingChange?.(isPlaying);
  }, [isPlaying, onPlayingChange]);

  useEffect(() => {
    if (mobileOpen) {
      setExpanded(true);
    }
  }, [mobileOpen]);

  const handleCollapse = () => {
    setExpanded(false);
    onMobileOpenChange?.(false);
  };

  const handleTogglePlayPause = async () => {
    if (activeEngine === 'youtube') {
      if (!currentYt) {
        setExpanded(true);
        setSourceTab('youtube');
        return;
      }
      if (ytPlaying) {
        ytPlayerRef.current?.pauseVideo();
        setYtPlaying(false);
      } else {
        await ensureYouTubePlayer(currentYt.videoId, true);
        if (ytReadyRef.current) {
          ytPlayerRef.current?.playVideo();
        }
      }
      return;
    }

    // Radio toggle
    const audio = audioRef.current;
    if (!audio) return;
    if (radioPlaying) {
      audio.pause();
      setRadioPlaying(false);
      return;
    }
    if (currentRadio) {
      playRadioStation(currentRadio);
    } else {
      setExpanded(true);
      setSourceTab('radio');
    }
  };

  const handleVolumeChange = (nextVol: number) => {
    setVolume(nextVol);
    if (nextVol > 0) setPrevVolume(nextVol);
  };

  const handleToggleMute = () => {
    if (volume > 0) {
      setPrevVolume(volume);
      setVolume(0);
    } else {
      setVolume(prevVolume > 0.05 ? prevVolume : 0.45);
    }
  };

  const isUrlTyped = Boolean(extractYouTubeVideoId(ytQuery));
  const activeTitle =
    activeEngine === 'youtube'
      ? currentYt?.title || 'Música YouTube'
      : currentRadio?.name || 'Radio';

  const isPanelExpanded = expanded || mobileOpen;
  const isHiddenOnMobile = isMobileViewport && !mobileOpen;

  // Track mobile/desktop breakpoint cleanly
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(max-width: 767px)');
    const sync = () => setIsMobileViewport(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  // Re-clamp player strictly inside visible viewport bounds (on mount, resize, rotate, expand/collapse)
  const reclampPosition = useCallback(() => {
    if (isHiddenOnMobile) return;
    const shell = shellRef.current;
    if (!shell) return;
    const rect = shell.getBoundingClientRect();
    if (rect.width < 20 || rect.height < 20) return;

    let targetX = posRef.current.x;
    let targetY = posRef.current.y;

    if (!hasCustomPos && typeof window !== 'undefined') {
      if (isMobileViewport) {
        targetX = Math.max(VIEWPORT_MARGIN, (window.innerWidth - rect.width) / 2);
        targetY = 72;
      } else {
        targetX = 20;
        targetY = window.innerHeight - rect.height - 20;
      }
    }

    const clamped = clampToViewport(targetX, targetY, rect.width, rect.height);
    if (clamped.x !== posRef.current.x || clamped.y !== posRef.current.y) {
      posRef.current = clamped;
      setPos(clamped);
    }
  }, [hasCustomPos, isHiddenOnMobile, isMobileViewport]);

  useLayoutEffect(() => {
    reclampPosition();
  }, [reclampPosition, isPanelExpanded, sourceTab, currentYt?.videoId, ytPlaying]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onViewportChange = () => {
      // Allow browser layout to settle after rotation/resize
      requestAnimationFrame(() => reclampPosition());
    };
    window.addEventListener('resize', onViewportChange);
    window.addEventListener('orientationchange', onViewportChange);

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && shellRef.current) {
      observer = new ResizeObserver(() => {
        if (!dragStateRef.current) {
          reclampPosition();
        }
      });
      observer.observe(shellRef.current);
    }

    return () => {
      window.removeEventListener('resize', onViewportChange);
      window.removeEventListener('orientationchange', onViewportChange);
      observer?.disconnect();
    };
  }, [reclampPosition]);

  // Smooth Pointer Events drag handlers (PC mouse + mobile touch, zero React re-renders while moving)
  const handleDragPointerDown = (e: React.PointerEvent<HTMLElement>) => {
    // Only primary mouse button or touch/pen; never hijack interactive child buttons/inputs
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const targetEl = e.target as HTMLElement | null;
    if (targetEl?.closest('button, input, a, select, textarea')) return;

    const shell = shellRef.current;
    const container = containerRef.current;
    if (!shell || !container) return;

    const rect = shell.getBoundingClientRect();
    dragStateRef.current = {
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      originX: posRef.current.x,
      originY: posRef.current.y,
      width: rect.width,
      height: rect.height,
      moved: false,
    };

    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore pointer capture failure on older webviews
    }
    setIsDragging(true);
  };

  const handleDragPointerMove = (e: React.PointerEvent<HTMLElement>) => {
    const drag = dragStateRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;

    const dx = e.clientX - drag.startClientX;
    const dy = e.clientY - drag.startClientY;
    if (!drag.moved && Math.hypot(dx, dy) > 2) {
      drag.moved = true;
    }

    const next = clampToViewport(
      drag.originX + dx,
      drag.originY + dy,
      drag.width,
      drag.height
    );
    posRef.current = next;

    // Direct GPU-composited transform update for butter-smooth mobile & desktop dragging
    if (containerRef.current) {
      containerRef.current.style.transform = `translate3d(${next.x}px, ${next.y}px, 0)`;
    }
  };

  const finishDrag = (e: React.PointerEvent<HTMLElement>) => {
    const drag = dragStateRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;

    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // ignore
    }

    const finalPos = posRef.current;
    dragStateRef.current = null;
    setIsDragging(false);

    if (drag.moved) {
      setHasCustomPos(true);
      setPos(finalPos);
      savePlayerPos(finalPos);
    }
  };

  return (
    <div
      ref={containerRef}
      style={
        isHiddenOnMobile
          ? undefined
          : { transform: `translate3d(${pos.x}px, ${pos.y}px, 0)` }
      }
      className={
        isHiddenOnMobile
          ? 'fixed top-0 left-0 z-[-1] w-px h-px overflow-hidden opacity-0 pointer-events-none'
          : `fixed top-0 left-0 z-50 md:z-40 flex flex-col items-start will-change-transform ${
              isDragging ? 'select-none' : ''
            }`
      }
    >
      {/* Persistent HTML5 Radio Audio Element */}
      <audio
        ref={audioRef}
        preload="none"
        onPlaying={() => {
          setRadioPlaying(true);
          setRadioBuffering(false);
          setRadioError(null);
        }}
        onWaiting={() => {
          if (radioPlaying) setRadioBuffering(true);
        }}
        onPause={() => {
          setRadioPlaying(false);
          setRadioBuffering(false);
        }}
        onError={() => {
          if (currentRadio) {
            setRadioPlaying(false);
            setRadioBuffering(false);
            setRadioError('Se cortó la transmisión de radio.');
          }
        }}
      />

      {/* Unified Persistent Shell: YouTube IFrame stays mounted across collapse/expand & dragging so playback NEVER stops */}
      <div
        ref={shellRef}
        className={`rounded-2xl bg-[#2c1f16]/96 md:backdrop-blur-md border transition-[box-shadow,border-color] duration-150 overflow-hidden ${
          isDragging
            ? 'border-[#c8964b] shadow-[0_24px_56px_rgba(6,3,1,0.82)]'
            : 'border-[#523d2c] shadow-[0_18px_46px_rgba(8,4,2,0.72)]'
        } ${
          isPanelExpanded
            ? 'w-[min(344px,calc(100vw-20px))] md:w-[356px]'
            : 'w-auto max-w-[calc(100vw-20px)]'
        }`}
      >
        {/* Subtle Guarda Pampa Criollo Edge */}
        <div className="guarda-pampa-thin border-b border-[#3f2e21]" aria-hidden="true" />

        {/* Expanded Panel Header (Dedicated Drag Handle Bar with 6-Dot Grip + Source Switcher) */}
        {isPanelExpanded && (
          <div
            onPointerDown={handleDragPointerDown}
            onPointerMove={handleDragPointerMove}
            onPointerUp={finishDrag}
            onPointerCancel={finishDrag}
            title="Arrastrá desde acá para mover el reproductor"
            className="touch-none select-none cursor-grab active:cursor-grabbing px-2.5 py-2 border-b border-[#433123] bg-[#2a1e15] flex items-center justify-between gap-2"
          >
            <div className="flex items-center gap-1.5 min-w-0">
              {/* Subtle 6-dot Drag Grip Indicator */}
              <span
                className="inline-flex items-center justify-center w-6 h-7 rounded-lg text-[#a48d71] hover:text-[#e1b164] transition-colors shrink-0"
                aria-hidden="true"
              >
                <GripVertical className="w-4 h-4" />
              </span>

              <div className="flex items-center gap-1 p-0.5 rounded-xl bg-[#1e1610] border border-[#433123]">
                <button
                  type="button"
                  onClick={() => setSourceTab('youtube')}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap cursor-pointer ${
                    sourceTab === 'youtube'
                      ? 'quincho-btn-gold'
                      : 'text-[#bca98c] hover:text-[#f3e9d2]'
                  }`}
                >
                  <Youtube className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>YouTube</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSourceTab('radio')}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap cursor-pointer ${
                    sourceTab === 'radio'
                      ? 'quincho-btn-gold'
                      : 'text-[#bca98c] hover:text-[#f3e9d2]'
                  }`}
                >
                  <Radio className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Radio</span>
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={handleCollapse}
              className="min-w-[34px] min-h-[34px] rounded-xl text-[#bca98c] hover:text-[#f3e9d2] hover:bg-[#3a2a1e] flex items-center justify-center transition-colors cursor-pointer shrink-0"
              aria-label="Minimizar reproductor"
            >
              <X className="w-4 h-4 md:hidden" />
              <ChevronDown className="w-4 h-4 hidden md:block" />
            </button>
          </div>
        )}

        {/* Persistent Official YouTube Video Box — visibly rendered when expanded, or compact visible thumbnail when minimized while playing */}
        <div
          className={
            isPanelExpanded && sourceTab === 'youtube' && currentYt
              ? 'px-3.5 pt-3 bg-[#231912]'
              : !isPanelExpanded && currentYt && activeEngine === 'youtube' && ytPlaying
              ? 'px-2 pt-2 bg-[#231912]'
              : 'h-0 overflow-hidden opacity-0 pointer-events-none'
          }
        >
          <div
            className={`relative rounded-xl overflow-hidden border border-[#4d392a] bg-black ${
              isPanelExpanded ? 'w-full aspect-video' : 'w-[128px] h-[72px]'
            } ${isDragging ? 'pointer-events-none' : ''}`}
          >
            <div ref={ytHostRef} className="w-full h-full" />
          </div>
        </div>

        {/* Expanded Body: YouTube Search / Direct URL Paste OR Radio Browser */}
        <AnimatePresence initial={false}>
          {isPanelExpanded && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
            >
              {/* Independent Volume Control Bar */}
              <div className="px-3.5 py-2.5 bg-[#231912] border-b border-[#433123] flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleToggleMute}
                  className="text-[#bca98c] hover:text-[#f3e9d2] transition-colors shrink-0"
                  aria-label={volume === 0 ? 'Activar volumen de música' : 'Silenciar música'}
                >
                  {volume === 0 ? (
                    <VolumeX className="w-4 h-4" />
                  ) : volume < 0.5 ? (
                    <Volume1 className="w-4 h-4" />
                  ) : (
                    <Volume2 className="w-4 h-4" />
                  )}
                </button>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(volume * 100)}
                  onChange={(e) => handleVolumeChange(Number(e.target.value) / 100)}
                  aria-label="Volumen de la música"
                  className="flex-1 h-1.5 accent-[#c8964b] cursor-pointer"
                />
                <span className="text-[11px] font-mono tabular-nums text-[#bca98c] w-8 text-right shrink-0">
                  {Math.round(volume * 100)}%
                </span>
              </div>

              {sourceTab === 'youtube' ? (
                <div className="p-3.5 space-y-2.5 bg-[#2c1f16]">
                  <form onSubmit={handleYouTubeSubmit} className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={ytQuery}
                      onChange={(e) => setYtQuery(e.target.value)}
                      maxLength={220}
                      placeholder="Buscar canción o pegar link de YouTube..."
                      className="flex-1 min-w-0 min-h-[40px] rounded-xl bg-[#1e1610] border border-[#4a3728] px-3 py-1.5 text-xs text-[#f3e9d2] placeholder:text-[#968065] focus:outline-none focus:border-[#c8964b]"
                    />
                    <button
                      type="submit"
                      className="quincho-btn-gold min-w-[40px] min-h-[40px] rounded-xl transition-all flex items-center justify-center shrink-0 active:scale-[0.97]"
                      aria-label={isUrlTyped ? 'Reproducir link de YouTube' : 'Buscar en YouTube'}
                      title={isUrlTyped ? 'Reproducir link al instante' : 'Buscar en YouTube'}
                    >
                      {isUrlTyped ? <Link2 className="w-4 h-4" /> : <Search className="w-4 h-4" />}
                    </button>
                  </form>

                  {isUrlTyped && (
                    <div className="text-[11px] text-[#9fd19b]">
                      Link detectado · Tocá el botón o Enter para reproducir al instante sin usar API.
                    </div>
                  )}

                  {ytError && (
                    <div className="rounded-xl bg-[#3a1f1c] border border-rose-900/55 px-3 py-2 text-[11px] text-rose-200 leading-snug">
                      {ytError}
                    </div>
                  )}

                  {/* Search Results (Top 5) */}
                  <div className="max-h-[195px] overflow-y-auto space-y-1">
                    {ytSearching ? (
                      <div className="py-5 flex items-center justify-center gap-2 text-xs text-[#bfa98c]">
                        <Loader2 className="w-4 h-4 animate-spin text-[#c8964b]" />
                        <span>Buscando en YouTube...</span>
                      </div>
                    ) : ytResults.length > 0 ? (
                      ytResults.map((item) => {
                        const isSelected = currentYt?.videoId === item.videoId;
                        const isThisPlaying = isSelected && ytPlaying && activeEngine === 'youtube';
                        return (
                          <button
                            key={item.videoId}
                            type="button"
                            onClick={() => {
                              if (isThisPlaying) {
                                handleTogglePlayPause();
                              } else {
                                selectAndPlayYouTube(item);
                              }
                            }}
                            className={`w-full text-left px-2.5 py-2 min-h-[46px] rounded-xl border transition-colors flex items-center gap-2.5 ${
                              isSelected
                                ? 'bg-[#38271b] border-[#c8964b]/75'
                                : 'bg-[#241a13] border-transparent hover:border-[#4d392a] hover:bg-[#322318]'
                            }`}
                          >
                            {item.thumbnail && (
                              <img
                                src={item.thumbnail}
                                alt={item.title}
                                referrerPolicy="no-referrer"
                                className="w-11 h-8 rounded-lg object-cover shrink-0 border border-[#f3e9d2]/15"
                              />
                            )}
                            <div className="min-w-0 flex-1">
                              <div
                                className={`text-xs font-semibold truncate ${
                                  isSelected ? 'text-[#f0c77c]' : 'text-[#f3e9d2]'
                                }`}
                              >
                                {item.title}
                              </div>
                              <div className="text-[10px] text-[#bfa98c] truncate">
                                {item.channel}
                              </div>
                            </div>
                            <span
                              className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                                isThisPlaying
                                  ? 'bg-[#c8964b] text-[#1e1610]'
                                  : 'bg-[#1e1610] text-[#d6c5a7]'
                              }`}
                            >
                              {isThisPlaying ? (
                                <Pause className="w-3.5 h-3.5 fill-current" />
                              ) : (
                                <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                              )}
                            </span>
                          </button>
                        );
                      })
                    ) : !currentYt ? (
                      <div className="py-3 text-[11px] text-[#bfa98c] leading-relaxed">
                        Escribí el nombre de una canción para buscar en YouTube o pegá cualquier link de YouTube para reproducir al instante.
                      </div>
                    ) : null}
                  </div>
                </div>
              ) : (
                /* Radio Browser Tab */
                <div className="p-3.5 space-y-2.5 bg-[#2c1f16]">
                  <div className="grid grid-cols-2 gap-1.5">
                    {QUICK_RADIO_PRESETS.map((preset) => {
                      const isActive = activeRadioPreset === preset.id;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => {
                            setActiveRadioPreset(preset.id);
                            setRadioQuery('');
                            fetchRadioEndpoints(preset.endpoints);
                          }}
                          className={`px-2.5 py-2 min-h-[36px] rounded-xl text-xs font-medium transition-all whitespace-nowrap ${
                            isActive
                              ? 'quincho-btn-mate font-semibold'
                              : 'bg-[#241a13] text-[#d6c5a7] border border-[#4a3728] hover:border-[#c8964b]/65'
                          }`}
                        >
                          {preset.label}
                        </button>
                      );
                    })}
                  </div>

                  <form onSubmit={handleRadioSearch} className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={radioQuery}
                      onChange={(e) => setRadioQuery(e.target.value)}
                      maxLength={60}
                      placeholder="Buscar radio o género..."
                      className="flex-1 min-w-0 min-h-[38px] rounded-xl bg-[#1e1610] border border-[#4a3728] px-3 py-1.5 text-xs text-[#f3e9d2] placeholder:text-[#968065] focus:outline-none focus:border-[#c8964b]"
                    />
                    <button
                      type="submit"
                      className="quincho-btn-leather min-w-[38px] min-h-[38px] rounded-xl text-[#c8964b] hover:bg-[#c8964b] hover:text-[#1e1610] transition-all flex items-center justify-center shrink-0"
                      aria-label="Buscar radios"
                    >
                      <Search className="w-3.5 h-3.5" />
                    </button>
                  </form>

                  <div className="max-h-[175px] overflow-y-auto space-y-1">
                    {loadingRadios ? (
                      <div className="py-5 flex items-center justify-center gap-2 text-xs text-[#bfa98c]">
                        <Loader2 className="w-4 h-4 animate-spin text-[#c8964b]" />
                        <span>Buscando radios...</span>
                      </div>
                    ) : radioError ? (
                      <div className="py-4 text-center text-xs text-[#bfa98c]">{radioError}</div>
                    ) : (
                      radioStations.map((station) => {
                        const isSelected = currentRadio?.stationuuid === station.stationuuid;
                        const isThisPlaying =
                          isSelected && radioPlaying && activeEngine === 'radio';
                        return (
                          <button
                            key={station.stationuuid}
                            type="button"
                            onClick={() => {
                              if (isThisPlaying) handleTogglePlayPause();
                              else playRadioStation(station);
                            }}
                            className={`w-full text-left px-2.5 py-2 min-h-[42px] rounded-xl border transition-colors flex items-center justify-between gap-2 ${
                              isSelected
                                ? 'bg-[#38271b] border-[#c8964b]/75'
                                : 'bg-[#241a13] border-transparent hover:border-[#4d392a]'
                            }`}
                          >
                            <div className="min-w-0 flex-1">
                              <div
                                className={`text-xs font-semibold truncate ${
                                  isSelected ? 'text-[#f0c77c]' : 'text-[#f3e9d2]'
                                }`}
                              >
                                {station.name}
                              </div>
                              <div className="text-[10px] text-[#bfa98c] truncate">
                                {[station.country || 'Internacional', station.bitrate ? `${station.bitrate}k` : null]
                                  .filter(Boolean)
                                  .join(' · ')}
                              </div>
                            </div>
                            <span
                              className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                                isThisPlaying
                                  ? 'bg-[#c8964b] text-[#1e1610]'
                                  : 'bg-[#1e1610] text-[#d6c5a7]'
                              }`}
                            >
                              {isThisPlaying ? (
                                <Pause className="w-3.5 h-3.5 fill-current" />
                              ) : (
                                <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                              )}
                            </span>
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Compact Bottom Control Bar (Always visible; includes 6-dot drag grip when minimized) */}
        <div className="flex items-center gap-1.5 pl-1 pr-2 py-1.5 border-t border-[#433123]/80 bg-[#271b13]">
          {!isPanelExpanded && (
            <div
              onPointerDown={handleDragPointerDown}
              onPointerMove={handleDragPointerMove}
              onPointerUp={finishDrag}
              onPointerCancel={finishDrag}
              title="Arrastrá para mover el reproductor"
              aria-label="Arrastrar reproductor"
              className="touch-none select-none cursor-grab active:cursor-grabbing flex items-center justify-center w-6 h-9 rounded-lg text-[#9c8669] hover:text-[#e1b164] hover:bg-[#35261b]/70 transition-colors shrink-0"
            >
              <GripVertical className="w-4 h-4" aria-hidden="true" />
            </div>
          )}

          <button
            type="button"
            onClick={handleTogglePlayPause}
            className={`w-9 h-9 rounded-xl flex items-center justify-center transition-all shrink-0 ${
              isPlaying
                ? 'quincho-btn-gold'
                : 'bg-[#35261b] border border-[#523d2c] text-[#e1b164] hover:bg-[#412f21]'
            }`}
            aria-label={isPlaying ? 'Pausar música' : 'Reproducir música'}
          >
            {isBuffering ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : isPlaying ? (
              <Pause className="w-4 h-4 fill-current" />
            ) : (
              <Play className="w-4 h-4 fill-current ml-0.5" />
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              if (isPanelExpanded) handleCollapse();
              else setExpanded(true);
            }}
            className="flex-1 flex items-center justify-between gap-2 pl-1 pr-1.5 py-1 text-left min-w-0 max-w-[180px] sm:max-w-[240px] rounded-xl hover:bg-[#35261b] transition-colors"
            aria-expanded={isPanelExpanded}
            aria-label={isPanelExpanded ? 'Minimizar reproductor' : 'Abrir reproductor de música'}
          >
            <div className="min-w-0">
              <div className="text-xs font-semibold text-[#f3e9d2] truncate leading-tight">
                {activeTitle}
              </div>
              <div className="text-[10px] text-[#bfa98c] truncate leading-tight">
                {isBuffering
                  ? 'Conectando...'
                  : isPlaying
                  ? `${activeEngine === 'youtube' ? 'YouTube' : 'Radio'} · ${Math.round(volume * 100)}%`
                  : 'En pausa · YouTube / Radio'}
              </div>
            </div>
            {isPanelExpanded ? (
              <ChevronDown className="w-4 h-4 text-[#bfa98c] shrink-0" />
            ) : (
              <ChevronUp className="w-4 h-4 text-[#c8964b] shrink-0" />
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
