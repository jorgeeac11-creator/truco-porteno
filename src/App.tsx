import React, { useCallback, useEffect, useRef, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import { User } from 'firebase/auth';
import { Music } from 'lucide-react';
import {
  GameMode,
  TrucoAction,
  TrucoGameState,
  applyTrucoAction,
  createInitialMatch,
  seatCountForMode,
} from './shared/trucoEngine';
import { decideBotAction, getActiveBotSeat } from './shared/trucoBot';
import { LanguageCode, TRANSLATIONS, TranslationKey } from './i18n/translations';
import {
  DAILY_BONUS_AMOUNT,
  ExtendedDeckId,
  RewardsWallet,
  TableFeltId,
  calculateMatchCoinReward,
  canClaimDailyBonus,
  isFirestoreDeckId,
  loadRewardsWallet,
  saveRewardsWallet,
} from './lib/rewards';
import {
  PlayerProfile,
  ensureUserProfile,
  loadLocalProfile,
  recordCompletedMatch,
  saveLocalProfile,
  signInWithGoogle,
  signOutUser,
  subscribeAuth,
  unlockProfileAchievement,
  updatePrivateSettings,
  updateProfilePreferences,
} from './lib/firebase';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { LobbyView, PublicRoomSummary } from './components/LobbyView';
import { ActiveRoomLobby, RoomWaitingView } from './components/RoomWaitingView';
import { TableChatMessage, TrucoTable } from './components/TrucoTable';
import { DeckStudioView } from './components/DeckStudioView';
import { TutorialView } from './components/TutorialView';
import { RankingView } from './components/RankingView';
import { ProfileView } from './components/ProfileView';
import { OfflineIndicator } from './components/PWAControls';
import { FloatingRadioPlayer } from './components/FloatingRadioPlayer';

type NavTab = 'play' | 'ranking' | 'tutorial' | 'decks' | 'profile';

const LANG_STORAGE_KEY = 'truco_porteno_lang_v1';
const PLAYER_ID_STORAGE_KEY = 'truco_porteno_player_id_v1';
const ACTIVE_ROOM_STORAGE_KEY = 'truco_porteno_active_room_v1';

function getOrCreatePersistentPlayerId(): string {
  try {
    const existing = localStorage.getItem(PLAYER_ID_STORAGE_KEY);
    if (existing && existing.trim().length >= 6) return existing.trim();
    const generated =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? `plr_${crypto.randomUUID()}`
        : `plr_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(PLAYER_ID_STORAGE_KEY, generated);
    return generated;
  } catch {
    return `plr_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  }
}

function loadSavedRoomCode(): string | null {
  try {
    const code = localStorage.getItem(ACTIVE_ROOM_STORAGE_KEY);
    return code && code.trim().length >= 4 ? code.trim().toUpperCase() : null;
  } catch {
    return null;
  }
}

function persistActiveRoomSession(code: string) {
  const cleanCode = code.trim().toUpperCase();
  if (!cleanCode) return;
  try {
    localStorage.setItem(ACTIVE_ROOM_STORAGE_KEY, cleanCode);
  } catch {
    // ignore storage errors
  }
  try {
    const url = new URL(window.location.href);
    url.searchParams.delete('room');
    if (url.searchParams.get('sala') !== cleanCode) {
      url.searchParams.set('sala', cleanCode);
      window.history.replaceState({}, '', `${url.pathname}?${url.searchParams.toString()}`);
    }
  } catch {
    // ignore history errors
  }
}

function clearActiveRoomSession() {
  try {
    localStorage.removeItem(ACTIVE_ROOM_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
  try {
    const url = new URL(window.location.href);
    if (url.searchParams.has('sala') || url.searchParams.has('room')) {
      url.searchParams.delete('sala');
      url.searchParams.delete('room');
      const nextSearch = url.searchParams.toString();
      window.history.replaceState({}, '', nextSearch ? `${url.pathname}?${nextSearch}` : url.pathname);
    }
  } catch {
    // ignore history errors
  }
}

function loadSavedLanguage(): LanguageCode {
  try {
    const val = localStorage.getItem(LANG_STORAGE_KEY);
    if (val === 'es' || val === 'en' || val === 'pt' || val === 'it') return val;
  } catch {
    // ignore
  }
  return 'es';
}

export default function App() {
  const isOnline = useOnlineStatus();
  const [activeTab, setActiveTab] = useState<NavTab>('play');
  const [language, setLanguage] = useState<LanguageCode>(loadSavedLanguage);

  // Auth & Profile state
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<PlayerProfile>(loadLocalProfile);
  const [wallet, setWallet] = useState<RewardsWallet>(() =>
    loadRewardsWallet(loadLocalProfile().favoriteDeck)
  );
  const [lastMatchCoins, setLastMatchCoins] = useState<number | null>(null);

  // Persistent client playerId (generated once & preserved across reloads for seamless reconnection)
  const persistentPlayerIdRef = useRef<string>(getOrCreatePersistentPlayerId());

  // Online multiplayer Socket.IO state
  const socketRef = useRef<Socket | null>(null);
  const [socketConnected, setSocketConnected] = useState(false);
  const [publicRooms, setPublicRooms] = useState<PublicRoomSummary[]>([]);
  const [activeRoom, setActiveRoom] = useState<ActiveRoomLobby | null>(null);
  const [onlineGameState, setOnlineGameState] = useState<TrucoGameState | null>(null);
  const [onlineMySeat, setOnlineMySeat] = useState<number>(0);
  const [roomError, setRoomError] = useState<string | null>(null);

  // Offline Practice state (zero server dependency)
  const [offlineGameState, setOfflineGameState] = useState<TrucoGameState | null>(null);
  const [offlineChat, setOfflineChat] = useState<TableChatMessage[]>([]);

  // Create room modal control (also triggered by Top Bar CTA "Sala Privada")
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [createDefaultPrivate, setCreateDefaultPrivate] = useState(false);

  // Mobile-only top-bar toggle for the persistent YouTube / Radio floating player
  const [mobileMusicOpen, setMobileMusicOpen] = useState(false);
  const [musicIsPlaying, setMusicIsPlaying] = useState(false);

  // Track which matchId has already been persisted to avoid double-recording
  const recordedMatchIdRef = useRef<string | null>(null);

  const t = useCallback(
    (key: TranslationKey) => TRANSLATIONS[language][key] ?? TRANSLATIONS.es[key],
    [language]
  );

  // Firebase Auth subscription
  useEffect(() => {
    const unsub = subscribeAuth(async (firebaseUser) => {
      setUser(firebaseUser);
      if (firebaseUser) {
        try {
          const synced = await ensureUserProfile(firebaseUser, language);
          setProfile(synced);
          saveLocalProfile(synced);
        } catch (err) {
          console.error('Failed to sync profile:', err);
        }
      }
    });
    return unsub;
  }, [language]);

  // Socket.IO connection for real-time rooms and live chat
  useEffect(() => {
    if (!isOnline) {
      setSocketConnected(false);
      return;
    }

    const socket = io(window.location.origin, {
      path: '/socket.io',
      transports: ['websocket', 'polling'],
      reconnection: true,
    });
    socketRef.current = socket;

    socket.on('connect', () => {
      setSocketConnected(true);
      socket.emit('rooms:get');

      // Auto-reconnect on reload or invite link (?sala=CODE, legacy ?room=CODE, or localStorage)
      const params = new URLSearchParams(window.location.search);
      const urlCode = (params.get('sala') || params.get('room') || '').trim().toUpperCase();
      const savedCode = loadSavedRoomCode();
      const targetCode = urlCode || savedCode || '';

      if (targetCode.length >= 4) {
        const local = loadLocalProfile();
        socket.emit(
          'room:reconnect',
          {
            code: targetCode,
            allowJoinIfWaiting: Boolean(urlCode),
            player: {
              id: persistentPlayerIdRef.current,
              name: local.displayName,
              photoURL: local.photoURL,
            },
          },
          (res: { ok: boolean; code?: string; expired?: boolean; error?: string }) => {
            if (res.ok && res.code) {
              persistActiveRoomSession(res.code);
              setActiveTab('play');
              setRoomError(null);
            } else {
              clearActiveRoomSession();
              // Only show error toast if the user explicitly followed an invite URL
              if (urlCode && res.error && targetCode !== savedCode) {
                setRoomError(res.error);
              }
            }
          }
        );
      }
    });

    socket.on('disconnect', () => {
      setSocketConnected(false);
    });

    socket.on('rooms:list', (list: PublicRoomSummary[]) => {
      setPublicRooms(list);
    });

    socket.on(
      'room:update',
      (payload: {
        room: ActiveRoomLobby;
        mySeatIndex: number;
        gameState: TrucoGameState | null;
      }) => {
        setActiveRoom(payload.room);
        setOnlineMySeat(payload.mySeatIndex);
        setOnlineGameState(payload.gameState);
        setRoomError(null);
        if (payload.room?.code) {
          persistActiveRoomSession(payload.room.code);
        }
      }
    );

    socket.on('chat:message', (msg: TableChatMessage) => {
      setActiveRoom((prev) => {
        if (!prev) return prev;
        if (prev.chat.some((m) => m.id === msg.id)) return prev;
        return { ...prev, chat: [...prev.chat.slice(-80), msg] };
      });
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [isOnline]);

  // Offline Practice Bot Turn Loop
  useEffect(() => {
    if (!offlineGameState) return;

    if (offlineGameState.phase === 'HAND_ENDED') {
      const timer = setTimeout(() => {
        setOfflineGameState((curr) => {
          if (!curr || curr.phase !== 'HAND_ENDED') return curr;
          return applyTrucoAction(curr, 0, { type: 'NEXT_HAND' }).state;
        });
      }, 3300);
      return () => clearTimeout(timer);
    }

    const botSeat = getActiveBotSeat(offlineGameState);
    if (botSeat === null) return;

    const isFreshTrickStart =
      offlineGameState.phase === 'PLAYING' &&
      offlineGameState.trickIndex > 0 &&
      (offlineGameState.tricks[offlineGameState.trickIndex]?.length ?? 0) === 0;

    const timer = setTimeout(() => {
      setOfflineGameState((curr) => {
        if (!curr) return curr;
        const action = decideBotAction(curr, botSeat);
        if (!action) return curr;
        const res = applyTrucoAction(curr, botSeat, action);
        return res.error ? curr : res.state;
      });
    }, isFreshTrickStart ? 1650 : 820);

    return () => clearTimeout(timer);
  }, [offlineGameState]);

  // Persist completed match stats automatically (Online or Offline)
  const activeGameState = offlineGameState ?? onlineGameState;
  const activeSeatIndex = offlineGameState ? 0 : onlineMySeat;
  const activeIsOffline = Boolean(offlineGameState);

  useEffect(() => {
    if (!activeGameState || activeGameState.phase !== 'MATCH_ENDED') return;
    if (recordedMatchIdRef.current === activeGameState.matchId) return;
    recordedMatchIdRef.current = activeGameState.matchId;

    const mySeat = activeGameState.seats[activeSeatIndex];
    const myTeam = mySeat?.team ?? 'A';
    const oppTeam = myTeam === 'A' ? 'B' : 'A';
    const won = activeGameState.winnerTeam === myTeam;
    const opponents = activeGameState.seats
      .filter((s) => s.team === oppTeam)
      .map((s) => s.name)
      .join(', ');

    const coinReward = calculateMatchCoinReward({
      won,
      isOffline: activeIsOffline,
      targetPoints: activeGameState.targetPoints,
    });
    setLastMatchCoins(coinReward);
    setWallet((prev) => {
      const next = { ...prev, coins: prev.coins + coinReward };
      saveRewardsWallet(next);
      return next;
    });

    recordCompletedMatch({
      profile,
      isAuthenticated: Boolean(user),
      mode: activeGameState.mode,
      targetPoints: activeGameState.targetPoints,
      isPrivate: Boolean(activeRoom?.isPrivate),
      isOffline: activeIsOffline,
      won,
      myScore: activeGameState.scores[myTeam],
      oppScore: activeGameState.scores[oppTeam],
      envidosWon:
        myTeam === 'A' ? activeGameState.stats.envidosWonA : activeGameState.stats.envidosWonB,
      trucosWon:
        myTeam === 'A' ? activeGameState.stats.trucosWonA : activeGameState.stats.trucosWonB,
      floresWon:
        myTeam === 'A' ? activeGameState.stats.floresWonA : activeGameState.stats.floresWonB,
      opponentSummary: opponents || 'Mesa de Truco',
    })
      .then(({ updatedProfile }) => {
        setProfile(updatedProfile);
      })
      .catch((err) => console.error('Failed to record match:', err));
  }, [activeGameState, activeSeatIndex, activeIsOffline, activeRoom?.isPrivate, profile, user]);

  // Handlers
  const handleChangeLanguage = (lang: LanguageCode) => {
    setLanguage(lang);
    try {
      localStorage.setItem(LANG_STORAGE_KEY, lang);
    } catch {
      // ignore
    }
    if (user && isOnline) {
      updatePrivateSettings(user.uid, { language: lang }).catch(() => {});
    }
  };

  const handleSelectDeck = (deck: ExtendedDeckId) => {
    setWallet((prev) => {
      if (!prev.unlockedDecks.includes(deck)) return prev;
      const next = { ...prev, activeDeck: deck };
      saveRewardsWallet(next);
      return next;
    });
    if (isFirestoreDeckId(deck)) {
      const next = { ...profile, favoriteDeck: deck };
      setProfile(next);
      saveLocalProfile(next);
      if (user && isOnline) {
        updateProfilePreferences(user.uid, { favoriteDeck: deck }).catch(() => {});
      }
    }
  };

  const handleUnlockDeck = (deck: ExtendedDeckId, price: number) => {
    setWallet((prev) => {
      if (prev.unlockedDecks.includes(deck) || prev.coins < price) return prev;
      const next: RewardsWallet = {
        ...prev,
        coins: prev.coins - price,
        unlockedDecks: [...prev.unlockedDecks, deck],
        activeDeck: deck,
      };
      saveRewardsWallet(next);
      return next;
    });
    if (isFirestoreDeckId(deck)) {
      const next = { ...profile, favoriteDeck: deck };
      setProfile(next);
      saveLocalProfile(next);
      if (user && isOnline) {
        updateProfilePreferences(user.uid, { favoriteDeck: deck }).catch(() => {});
      }
    }
  };

  const handleSelectFelt = (felt: TableFeltId) => {
    setWallet((prev) => {
      if (!prev.unlockedFelts.includes(felt)) return prev;
      const next = { ...prev, activeFelt: felt };
      saveRewardsWallet(next);
      return next;
    });
  };

  const handleUnlockFelt = (felt: TableFeltId, price: number) => {
    setWallet((prev) => {
      if (prev.unlockedFelts.includes(felt) || prev.coins < price) return prev;
      const next: RewardsWallet = {
        ...prev,
        coins: prev.coins - price,
        unlockedFelts: [...prev.unlockedFelts, felt],
        activeFelt: felt,
      };
      saveRewardsWallet(next);
      return next;
    });
  };

  const handleClaimDailyBonus = () => {
    setWallet((prev) => {
      if (!canClaimDailyBonus(prev)) return prev;
      const next: RewardsWallet = {
        ...prev,
        coins: prev.coins + DAILY_BONUS_AMOUNT,
        lastDailyBonusAt: Date.now(),
      };
      saveRewardsWallet(next);
      return next;
    });
  };

  const handleSaveProfile = async (updates: { displayName: string; country: string }) => {
    const next = { ...profile, ...updates };
    setProfile(next);
    saveLocalProfile(next);
    if (user && isOnline) {
      await updateProfilePreferences(user.uid, updates);
    }
  };

  const handleCompleteTutorial = async () => {
    const updated = await unlockProfileAchievement(profile, 'tutorial_grad', Boolean(user));
    setProfile(updated);
    setWallet((prev) => {
      if (prev.tutorialBonusClaimed) return prev;
      const next: RewardsWallet = {
        ...prev,
        coins: prev.coins + 50,
        tutorialBonusClaimed: true,
      };
      saveRewardsWallet(next);
      return next;
    });
  };

  const handleCreateOnlineRoom = (config: {
    name: string;
    mode: GameMode;
    targetPoints: 15 | 30;
    withFlor: boolean;
    isPrivate: boolean;
  }) => {
    const socket = socketRef.current;
    if (!socket || !socketConnected) {
      setRoomError('Conectate a internet para abrir una mesa online, o usá el Modo Offline.');
      return;
    }
    setOfflineGameState(null);
    socket.emit(
      'room:create',
      {
        ...config,
        player: {
          id: persistentPlayerIdRef.current,
          name: profile.displayName,
          photoURL: profile.photoURL,
        },
      },
      (res: { ok: boolean; code?: string; error?: string }) => {
        if (res.ok) {
          if (res.code) persistActiveRoomSession(res.code);
          setCreateModalOpen(false);
          setActiveTab('play');
          setRoomError(null);
        } else {
          setRoomError(res.error || 'No se pudo crear la sala.');
        }
      }
    );
  };

  const handleJoinByCode = (code: string) => {
    const socket = socketRef.current;
    if (!socket || !socketConnected) {
      setRoomError('Sin conexión al servidor de salas.');
      return;
    }
    setOfflineGameState(null);
    socket.emit(
      'room:join',
      {
        code,
        player: {
          id: persistentPlayerIdRef.current,
          name: profile.displayName,
          photoURL: profile.photoURL,
        },
      },
      (res: { ok: boolean; code?: string; error?: string }) => {
        if (res.ok) {
          persistActiveRoomSession(res.code || code);
          setActiveTab('play');
          setRoomError(null);
        } else {
          setRoomError(res.error || 'Sala no encontrada.');
        }
      }
    );
  };

  const handleStartOfflineMatch = (config: {
    mode: GameMode;
    targetPoints: 15 | 30;
    withFlor: boolean;
  }) => {
    if (activeRoom) {
      socketRef.current?.emit('room:leave');
      setActiveRoom(null);
      setOnlineGameState(null);
    }
    clearActiveRoomSession();

    const total = seatCountForMode(config.mode);
    const botRoster = ['Don Osvaldo', 'La Tana', 'El Paisano', 'Cacho', 'Marita'];
    const players = [
      {
        id: profile.uid,
        name: profile.displayName,
        photoURL: profile.photoURL,
        isBot: false,
      },
    ];
    for (let i = 1; i < total; i++) {
      players.push({
        id: `offline_bot_${i}`,
        name: `${botRoster[(i - 1) % botRoster.length]} (Bot)`,
        photoURL: '',
        isBot: true,
      });
    }

    const match = createInitialMatch({
      matchId: `offline_${Date.now()}`,
      mode: config.mode,
      targetPoints: config.targetPoints,
      withFlor: config.withFlor,
      players,
    });
    setOfflineGameState(match);
    setOfflineChat([
      {
        id: `off_sys_${Date.now()}`,
        senderId: 'system',
        senderName: 'Mesa Offline',
        channel: 'table',
        text: `Partida local ${config.mode} iniciada (a ${config.targetPoints} puntos). ¡Buena mano!`,
        timestamp: Date.now(),
      },
    ]);
    setActiveTab('play');
  };

  const handleGameAction = (action: TrucoAction) => {
    if (offlineGameState) {
      const res = applyTrucoAction(offlineGameState, 0, action);
      if (!res.error) setOfflineGameState(res.state);
      return;
    }
    socketRef.current?.emit('game:action', action);
  };

  const handleSendChat = (
    text: string,
    channel: 'table' | 'team' | 'signal' = 'table',
    signalCode?: string
  ) => {
    if (offlineGameState) {
      setOfflineChat((prev) => [
        ...prev.slice(-60),
        {
          id: `local_${Date.now()}`,
          senderId: profile.uid,
          senderName: profile.displayName,
          team: 'A',
          channel,
          text,
          signalCode,
          timestamp: Date.now(),
        },
      ]);
      return;
    }
    socketRef.current?.emit('chat:send', { text, channel, signalCode });
  };

  const handleRematch = () => {
    setLastMatchCoins(null);
    if (offlineGameState) {
      handleStartOfflineMatch({
        mode: offlineGameState.mode,
        targetPoints: offlineGameState.targetPoints,
        withFlor: offlineGameState.withFlor,
      });
      return;
    }
    socketRef.current?.emit('game:rematch');
  };

  const handleLeaveTable = () => {
    setLastMatchCoins(null);
    setRoomError(null);
    clearActiveRoomSession();
    if (offlineGameState) {
      setOfflineGameState(null);
      setActiveTab('play');
      return;
    }
    socketRef.current?.emit('room:leave');
    setActiveRoom(null);
    setOnlineGameState(null);
    setActiveTab('play');
  };

  const navItems: { id: NavTab; label: string }[] = [
    { id: 'play', label: t('nav_play') },
    { id: 'ranking', label: t('nav_ranking') },
    { id: 'tutorial', label: t('nav_tutorial') },
    { id: 'decks', label: t('nav_decks') },
    { id: 'profile', label: t('nav_profile') },
  ];

  return (
    <div className="min-h-screen bg-[#1e1610] text-[#f3e9d2] flex flex-col">
      {/* Strict 3-Zone Top Bar Contract + Subtle Guarda Pampa Criollo Border */}
      <header className="sticky top-0 z-30 bg-[#1e1610]/96 backdrop-blur-md border-b border-[#4a3728] shadow-[0_6px_22px_rgba(10,6,3,0.45)]">
        <div className="max-w-[1400px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('play')}
            className="font-display text-xl font-bold tracking-tight text-[#f3e9d2] hover:text-[#c8964b] transition-colors whitespace-nowrap shrink-0"
          >
            {t('brand')}
          </button>

          {/* Zone 2: 5 Clean Single-Line Nav Links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                  activeTab === item.id
                    ? 'border-[#c8964b] text-[#f3e9d2]'
                    : 'border-transparent text-[#bca98c] hover:text-[#f3e9d2]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Zone 3: Compact Mobile Music Toggle + Primary CTA Button */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setMobileMusicOpen((v) => !v)}
              className={`md:hidden relative inline-flex items-center justify-center w-9 h-9 rounded-xl border transition-all active:scale-95 ${
                mobileMusicOpen || musicIsPlaying
                  ? 'border-[#c8964b] bg-[#36261a] text-[#f0c77c]'
                  : 'border-[#4a3728] bg-[#2c1f16] text-[#d6c5a7]'
              }`}
              aria-label="Abrir reproductor de música"
              aria-expanded={mobileMusicOpen}
            >
              <Music className="w-4 h-4" aria-hidden="true" />
              {musicIsPlaying && (
                <span
                  className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-[#c8964b] border-2 border-[#1e1610]"
                  aria-hidden="true"
                />
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('play');
                setCreateDefaultPrivate(true);
                setCreateModalOpen(true);
              }}
              className="quincho-btn-gold px-3.5 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold active:scale-[0.98] transition-all whitespace-nowrap shrink-0"
            >
              {t('cta_private_room')}
            </button>
          </div>
        </div>

        {/* Mobile Compact Nav Row — hidden during active play so the vertical phone screen maximizes the card table */}
        {!(activeTab === 'play' && activeGameState) && (
          <nav className="md:hidden flex items-center justify-around border-t border-[#3b2b1f] bg-[#241a13] px-2 py-2 text-xs font-medium overflow-x-auto">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`px-2.5 py-1 whitespace-nowrap shrink-0 ${
                  activeTab === item.id ? 'text-[#c8964b] font-semibold' : 'text-[#bca98c]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>
        )}

        {/* Discreet Argentine Guarda Pampa Frieze */}
        <div className="guarda-pampa-strip border-t border-[#3a2a1e]/70" aria-hidden="true" />
      </header>

      {/* Main Content */}
      <main className="flex-1">
        {activeTab === 'play' && (
          <>
            {activeGameState ? (
              <TrucoTable
                gameState={activeGameState}
                mySeatIndex={activeSeatIndex}
                deckTheme={wallet.activeDeck}
                tableFelt={wallet.activeFelt}
                coins={wallet.coins}
                lastMatchCoins={lastMatchCoins}
                isOffline={activeIsOffline}
                roomCode={activeRoom?.code}
                roomName={activeRoom?.name}
                pausedForReconnect={Boolean(!activeIsOffline && activeRoom?.pausedForReconnect)}
                reconnectingPlayerNames={
                  !activeIsOffline && activeRoom
                    ? activeRoom.members.filter((m) => m.connected === false).map((m) => m.name)
                    : []
                }
                chatMessages={activeIsOffline ? offlineChat : activeRoom?.chat ?? []}
                onAction={handleGameAction}
                onSendChat={handleSendChat}
                onRematch={handleRematch}
                onLeave={handleLeaveTable}
                t={t}
                playerElo={profile.elo}
              />
            ) : activeRoom ? (
              <RoomWaitingView
                room={activeRoom}
                mySocketId={socketRef.current?.id || ''}
                onSwitchSeat={(seatIdx) =>
                  socketRef.current?.emit('room:switch_seat', { seatIndex: seatIdx })
                }
                onStartMatch={(fillWithBots) =>
                  socketRef.current?.emit(
                    'room:start',
                    { fillWithBots },
                    (res: { ok: boolean; error?: string }) => {
                      if (!res.ok && res.error) setRoomError(res.error);
                    }
                  )
                }
                onSendChat={(text) => handleSendChat(text, 'table')}
                onLeave={handleLeaveTable}
                startError={roomError}
                t={t}
              />
            ) : (
              <LobbyView
                publicRooms={publicRooms}
                isOnline={isOnline}
                socketConnected={socketConnected}
                language={language}
                onChangeLanguage={handleChangeLanguage}
                onCreateOnlineRoom={handleCreateOnlineRoom}
                onJoinByCode={handleJoinByCode}
                onStartOfflineMatch={handleStartOfflineMatch}
                createModalOpen={createModalOpen}
                defaultPrivate={createDefaultPrivate}
                onOpenCreateModal={(isPriv) => {
                  setCreateDefaultPrivate(isPriv);
                  setCreateModalOpen(true);
                }}
                onCloseCreateModal={() => setCreateModalOpen(false)}
                roomError={roomError}
                t={t}
              />
            )}
          </>
        )}

        {activeTab === 'ranking' && <RankingView currentProfile={profile} t={t} />}

        {activeTab === 'tutorial' && (
          <TutorialView
            deckTheme={wallet.activeDeck}
            tutorialCompleted={profile.achievements.includes('tutorial_grad')}
            onCompleteTutorial={handleCompleteTutorial}
            onStartPractice={() =>
              handleStartOfflineMatch({ mode: '1v1', targetPoints: 15, withFlor: true })
            }
            t={t}
          />
        )}

        {activeTab === 'decks' && (
          <DeckStudioView
            wallet={wallet}
            onSelectDeck={handleSelectDeck}
            onUnlockDeck={handleUnlockDeck}
            onSelectFelt={handleSelectFelt}
            onUnlockFelt={handleUnlockFelt}
            onClaimDailyBonus={handleClaimDailyBonus}
            t={t}
          />
        )}

        {activeTab === 'profile' && (
          <ProfileView
            user={user}
            profile={profile}
            language={language}
            onChangeLanguage={handleChangeLanguage}
            onSignIn={async () => {
              await signInWithGoogle();
            }}
            onSignOut={async () => {
              await signOutUser();
              setProfile(loadLocalProfile());
            }}
            onSaveProfile={handleSaveProfile}
            t={t}
          />
        )}
      </main>

      {/* Quiet Editorial Footer */}
      <footer className="border-t border-[#3b2b1f] bg-[#1a130d] py-6 px-6 text-xs text-[#9c876c]">
        <div className="max-w-[1400px] mx-auto flex flex-wrap items-center justify-between gap-4">
          <span>Truco Porteño · Reglamento Oficial Argentino</span>
          <span>1v1 · 2v2 · 3v3 · Salas Privadas · Modo Offline</span>
        </div>
      </footer>

      <FloatingRadioPlayer
        mobileOpen={mobileMusicOpen}
        onMobileOpenChange={setMobileMusicOpen}
        onPlayingChange={setMusicIsPlaying}
      />
      <OfflineIndicator text={t('offline_mode_banner')} />
    </div>
  );
}
