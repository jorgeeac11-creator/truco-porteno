import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, LayoutGroup, PanInfo, motion } from 'motion/react';
import {
  Check,
  Coffee,
  Coins,
  Copy,
  Download,
  Equal,
  LogOut,
  MessageSquare,
  Send,
  Share2,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  EnvidoCallType,
  TeamId,
  TrucoAction,
  TrucoGameState,
  calculateEnvidoPoints,
  canSeatCallFlor,
  canSeatPlayCard,
  canSeatRespondCall,
  getAllowedEnvidoCalls,
  getAllowedTrucoCall,
  getFullPlayerCards,
} from '../shared/trucoEngine';
import { TranslationKey } from '../i18n/translations';
import { ExtendedDeckId, TABLE_FELTS, TableFeltId } from '../lib/rewards';
import { SpanishCard } from './SpanishCard';
import { MatchstickScoreboard } from './MatchstickScoreboard';
import {
  FirstPersonLeftHandBack,
  FirstPersonLeftHandThumb,
  FirstPersonRightThrowHand,
  OpponentCharacter,
  OpponentMood,
} from './TableCharacters';
import { soundFx } from '../lib/sound';
import {
  buildTwitterShareUrl,
  buildWhatsAppShareUrl,
  downloadAchievementCardPng,
  nativeShare,
} from '../lib/shareAchievement';

export interface TableChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  team?: TeamId;
  channel: 'table' | 'team' | 'signal';
  text: string;
  signalCode?: string;
  timestamp: number;
}

const TRUCO_SIGNALS = [
  { code: '1E', label: 'Levantar cejas', meaning: '1 de Espada (Ancho)' },
  { code: '1B', label: 'Guiñar un ojo', meaning: '1 de Basto' },
  { code: '7E', label: 'Morder labio der.', meaning: '7 de Espada' },
  { code: '7O', label: 'Morder labio izq.', meaning: '7 de Oro' },
  { code: '3', label: 'Boca fruncida', meaning: 'Tengo un 3' },
  { code: '2', label: 'Beso al aire', meaning: 'Tengo un 2' },
  { code: 'ENV', label: 'Cabeceo suave', meaning: 'Buen Envido (29+)' },
  { code: 'MAL', label: 'Cerrar ojos', meaning: 'Voy mal / Sin puntos' },
];

const ARGENTINE_QUIPS = {
  ENVIDO: ['¡Envido! Cantá sin miedo', '¡Envido, maestro!', '¡Envido! A ver esos tantos'],
  REAL_ENVIDO: ['¡Real Envido, che!', '¡Real Envido! ¡Que se pudra!'],
  FALTA_ENVIDO: ['¡Falta Envido! ¡No me corrás con la vaina!', '¡Falta Envido, a todo o nada!'],
  TRUCO: ['¡Truco! ¡A ver si te la bancás!', '¡Truco, che!', '¡Truco! ¡No me corrás con la vaina!'],
  RETRUCO: ['¡Quiero Retruco, maestro!', '¡Retruco! ¡Poné las cartas!'],
  VALE_CUATRO: ['¡Quiero Vale Cuatro!', '¡Vale Cuatro! ¡Todo al paño!'],
  FLOR: ['¡Flor! ¡Qué jardincito!', '¡Flor, che!'],
  CONTRAFLOR: ['¡Contraflor! ¡A medirla!'],
  CONTRAFLOR_AL_RESTO: ['¡Contraflor al Resto!'],
  QUIERO: ['¡Quiero! ¡No me corrás con la vaina!', '¡Quiero, venga nomás!', '¡Quiero, che!'],
  NO_QUIERO: ['No quiero... te la regalo', 'Paso, no me da el cuero', 'No quiero, che'],
  SON_BUENAS: ['¡Son buenas!', '¡Buenas! Me ganaste de mano', '¡Son buenas, maestro!'],
  ENVIDO_WON: ['¡Buenas las mías!', '¡Adentro los tantos!', '¡Canté primero, son mías!'],
  MAZO: ['Me voy al mazo, che', 'Al mazo... ¡la próxima te agarro!'],
  PARDA: ['¡Parda! A definir en la que viene', '¡Parda la mano, qué partido!'],
  BIG_CARD: ['¡Mirá qué carta!', '¡Atajá esa, che!', '¡Con esta te acomodo!'],
};

function pickQuip(list: string[]): string {
  return list[Math.floor(Math.random() * list.length)];
}

interface TrucoTableProps {
  gameState: TrucoGameState;
  mySeatIndex: number;
  deckTheme: ExtendedDeckId;
  tableFelt: TableFeltId;
  coins: number;
  lastMatchCoins: number | null;
  isOffline: boolean;
  roomCode?: string;
  roomName?: string;
  pausedForReconnect?: boolean;
  reconnectingPlayerNames?: string[];
  chatMessages: TableChatMessage[];
  onAction: (action: TrucoAction) => void;
  onSendChat: (text: string, channel: 'table' | 'team' | 'signal', signalCode?: string) => void;
  onRematch: () => void;
  onLeave: () => void;
  t: (key: TranslationKey) => string;
  playerElo: number;
}

export const TrucoTable: React.FC<TrucoTableProps> = ({
  gameState,
  mySeatIndex,
  deckTheme,
  tableFelt,
  coins,
  lastMatchCoins,
  isOffline,
  roomCode,
  roomName,
  pausedForReconnect = false,
  reconnectingPlayerNames = [],
  chatMessages,
  onAction,
  onSendChat,
  onRematch,
  onLeave,
  t,
  playerElo,
}) => {
  const [chatTab, setChatTab] = useState<'table' | 'team' | 'signal'>('table');
  const [chatInput, setChatInput] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);
  const [showAbandonConfirm, setShowAbandonConfirm] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(soundFx.enabled);
  const [ambientEnabled, setAmbientEnabled] = useState(soundFx.ambientEnabled);
  const [mobileChatOpen, setMobileChatOpen] = useState(false);
  const [unreadChatCount, setUnreadChatCount] = useState(0);
  const [hoveredCardId, setHoveredCardId] = useState<string | null>(null);
  const [draggingCardId, setDraggingCardId] = useState<string | null>(null);
  const [isOverDropZone, setIsOverDropZone] = useState(false);
  const [opponentThrowing, setOpponentThrowing] = useState(false);
  const [opponentSpeech, setOpponentSpeech] = useState<string | null>(null);
  const [rightHandThrow, setRightHandThrow] = useState<{
    id: string;
    targetTrickIdx?: 0 | 1 | 2;
  } | null>(null);
  const [displayedTrickIdx, setDisplayedTrickIdx] = useState<0 | 1 | 2>(gameState.trickIndex);
  const [trickPhase, setTrickPhase] = useState<'active' | 'pausing' | 'sweeping'>('active');

  const chatEndRef = useRef<HTMLDivElement>(null);
  const lastBannerIdRef = useRef<string | null>(null);
  const activeTrickRef = useRef<HTMLDivElement | null>(null);
  const dragMovedRef = useRef(false);
  const prevTotalPlaysRef = useRef(0);
  const prevChatLenRef = useRef(chatMessages.length);
  const lastSelfPlayedIdRef = useRef<string | null>(null);
  const lastLogIdRef = useRef<string | null>(null);
  const pauseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sweepTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const prevHandKeyRef = useRef(`${gameState.matchId}_${gameState.handNumber}`);
  const scheduledTransitionKeyRef = useRef<string | null>(null);
  const cardLandingTransformsRef = useRef<Map<string, { rot: number; x: number; y: number }>>(
    new Map()
  );

  const feltMeta = TABLE_FELTS.find((f) => f.id === tableFelt) ?? TABLE_FELTS[0];

  const getLandingTransform = (handNumber: number, cardId: string, playIdx: number, totalPlays: number) => {
    const key = `${handNumber}_${cardId}`;
    let existing = cardLandingTransformsRef.current.get(key);
    if (!existing) {
      const randRot = (Math.random() - 0.5) * 18;
      const spreadRot = (playIdx - (totalPlays - 1) / 2) * 5;
      existing = {
        rot: Math.max(-14, Math.min(14, randRot + spreadRot)),
        x: (Math.random() - 0.5) * 8,
        y: (Math.random() - 0.5) * 8,
      };
      cardLandingTransformsRef.current.set(key, existing);
    }
    return existing;
  };

  const mySeat = gameState.seats[mySeatIndex];
  const myTeam = mySeat?.team ?? 'A';
  const isMyTurnToPlay = canSeatPlayCard(gameState, mySeatIndex);
  const canRespond = canSeatRespondCall(gameState, mySeatIndex);
  const allowedEnvidos = getAllowedEnvidoCalls(gameState, mySeatIndex);
  const allowedTruco = getAllowedTrucoCall(gameState, mySeatIndex);
  const canFlor = canSeatCallFlor(gameState, mySeatIndex);
  const myEnvidoPoints = mySeat ? calculateEnvidoPoints(getFullPlayerCards(mySeat)) : 0;

  // Arrange other seats clockwise starting after mySeatIndex
  const totalSeats = gameState.seats.length;
  const relativeOtherSeats = [];
  for (let offset = 1; offset < totalSeats; offset++) {
    const idx = (mySeatIndex + offset) % totalSeats;
    relativeOtherSeats.push(gameState.seats[idx]);
  }
  const facingIdx = Math.floor(relativeOtherSeats.length / 2);
  const facingSeat = relativeOtherSeats[facingIdx] ?? relativeOtherSeats[0];
  const leftSideSeats = relativeOtherSeats.slice(0, facingIdx);
  const rightSideSeats = relativeOtherSeats.slice(facingIdx + 1);

  // Stop ambient gracefully if user leaves the table component
  useEffect(() => {
    return () => {
      soundFx.stopAmbient();
      soundFx.ambientEnabled = false;
    };
  }, []);

  // Track unread chat messages for the floating mobile chat button badge
  useEffect(() => {
    if (chatMessages.length > prevChatLenRef.current) {
      const newItems = chatMessages.slice(prevChatLenRef.current);
      if (!mobileChatOpen) {
        const incomingCount = newItems.filter(
          (m) => m.senderId !== mySeat?.id && m.senderId !== 'system'
        ).length;
        if (incomingCount > 0) {
          setUnreadChatCount((c) => Math.min(99, c + incomingCount));
        }
      }
    }
    prevChatLenRef.current = chatMessages.length;
  }, [chatMessages, mobileChatOpen, mySeat?.id]);

  useEffect(() => {
    if (mobileChatOpen) {
      setUnreadChatCount(0);
    }
  }, [mobileChatOpen]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages.length, mobileChatOpen]);

  // Play slide & felt slap sound + trigger facing opponent reach-out throw animation & strong-card quip
  const totalPlayedCards = gameState.tricks.reduce((acc, tr) => acc + tr.length, 0);
  useEffect(() => {
    let throwTimer: ReturnType<typeof setTimeout> | undefined;
    let quipTimer: ReturnType<typeof setTimeout> | undefined;

    if (totalPlayedCards > prevTotalPlaysRef.current) {
      const latestTrick = gameState.tricks[gameState.trickIndex] || [];
      const fallbackTrick = gameState.tricks[Math.max(0, gameState.trickIndex - 1)] || [];
      const latestPlay =
        latestTrick[latestTrick.length - 1] ?? fallbackTrick[fallbackTrick.length - 1];
      const latestCardKey = latestPlay ? `${gameState.handNumber}_${latestPlay.card.id}` : null;
      if (latestCardKey !== lastSelfPlayedIdRef.current) {
        soundFx.playCardSlideAndSlap();
        if (latestPlay && facingSeat && latestPlay.seatIndex === facingSeat.seatIndex) {
          setOpponentThrowing(true);
          throwTimer = setTimeout(() => setOpponentThrowing(false), 580);

          // Occasional porteño remark if opponent drops an Ancho or 7 bravo
          const c = latestPlay.card;
          const isPowerCard =
            (c.rank === 1 && (c.suit === 'espada' || c.suit === 'basto')) ||
            (c.rank === 7 && (c.suit === 'espada' || c.suit === 'oro'));
          if (isPowerCard && !gameState.pendingCall) {
            setOpponentSpeech(pickQuip(ARGENTINE_QUIPS.BIG_CARD));
            quipTimer = setTimeout(() => setOpponentSpeech(null), 2000);
          }
        }
      }
    }
    prevTotalPlaysRef.current = totalPlayedCards;
    return () => {
      if (throwTimer) clearTimeout(throwTimer);
      if (quipTimer) clearTimeout(quipTimer);
    };
  }, [
    totalPlayedCards,
    gameState.handNumber,
    gameState.trickIndex,
    gameState.tricks,
    gameState.pendingCall,
    facingSeat,
  ]);

  // Trigger opponent Argentine speech bubble on calls, responses, Envido outcomes, and pardas
  useEffect(() => {
    let speechTimer: ReturnType<typeof setTimeout> | undefined;

    if (
      gameState.pendingCall &&
      facingSeat &&
      (gameState.pendingCall.fromSeat === facingSeat.seatIndex ||
        (totalSeats === 2 && gameState.pendingCall.fromTeam === facingSeat.team))
    ) {
      const lastCall = gameState.pendingCall.chain[gameState.pendingCall.chain.length - 1];
      const quipList = ARGENTINE_QUIPS[lastCall as keyof typeof ARGENTINE_QUIPS];
      setOpponentSpeech(quipList ? pickQuip(quipList) : `¡${lastCall}!`);
      return;
    }

    const latestLog = gameState.log[gameState.log.length - 1];
    if (latestLog && latestLog.id !== lastLogIdRef.current && facingSeat) {
      lastLogIdRef.current = latestLog.id;
      const act = latestLog.action;
      const fromFacing =
        latestLog.seatIndex === facingSeat.seatIndex ||
        (totalSeats === 2 && latestLog.team === facingSeat.team);

      // Player won Envido -> Don Osvaldo says "¡Son buenas!"
      if (act.includes('Ganó el Envido') && latestLog.team === myTeam) {
        setOpponentSpeech(pickQuip(ARGENTINE_QUIPS.SON_BUENAS));
        speechTimer = setTimeout(() => setOpponentSpeech(null), 2600);
        return () => {
          if (speechTimer) clearTimeout(speechTimer);
        };
      }

      if (fromFacing) {
        if (act.includes('Ganó el Envido')) {
          setOpponentSpeech(pickQuip(ARGENTINE_QUIPS.ENVIDO_WON));
          speechTimer = setTimeout(() => setOpponentSpeech(null), 2500);
          return () => {
            if (speechTimer) clearTimeout(speechTimer);
          };
        }
        if (act.includes('No quiso')) {
          setOpponentSpeech(pickQuip(ARGENTINE_QUIPS.NO_QUIERO));
          speechTimer = setTimeout(() => setOpponentSpeech(null), 2400);
          return () => {
            if (speechTimer) clearTimeout(speechTimer);
          };
        }
        if (act.includes('Quiero')) {
          setOpponentSpeech(pickQuip(ARGENTINE_QUIPS.QUIERO));
          speechTimer = setTimeout(() => setOpponentSpeech(null), 2300);
          return () => {
            if (speechTimer) clearTimeout(speechTimer);
          };
        }
        if (act.includes('mazo')) {
          setOpponentSpeech(pickQuip(ARGENTINE_QUIPS.MAZO));
          speechTimer = setTimeout(() => setOpponentSpeech(null), 2500);
          return () => {
            if (speechTimer) clearTimeout(speechTimer);
          };
        }
      }
    }

    // Comment on Parda!
    if (gameState.lastBanner?.text.startsWith('Parda') && !gameState.pendingCall) {
      setOpponentSpeech(pickQuip(ARGENTINE_QUIPS.PARDA));
      speechTimer = setTimeout(() => setOpponentSpeech(null), 2200);
      return () => {
        if (speechTimer) clearTimeout(speechTimer);
      };
    }

    if (!gameState.pendingCall) {
      speechTimer = setTimeout(() => setOpponentSpeech(null), 1100);
    }
    return () => {
      if (speechTimer) clearTimeout(speechTimer);
    };
  }, [gameState.pendingCall, gameState.log, gameState.lastBanner?.id, gameState.lastBanner?.text, facingSeat, totalSeats, myTeam]);

  // Determine facing opponent expression
  const opponentMood: OpponentMood = opponentSpeech
    ? 'calling'
    : gameState.phase === 'HAND_ENDED' && facingSeat && gameState.lastBanner?.team === facingSeat.team
    ? 'happy'
    : gameState.phase === 'PLAYING' && facingSeat && gameState.turnSeat === facingSeat.seatIndex
    ? 'thinking'
    : 'neutral';

  // Clear hover/drag states on new hand or turn change
  useEffect(() => {
    setHoveredCardId(null);
    setDraggingCardId(null);
    setIsOverDropZone(false);
  }, [gameState.handNumber, isMyTurnToPlay]);

  useEffect(() => {
    const bannerId = gameState.lastBanner?.id ?? null;
    if (bannerId && bannerId !== lastBannerIdRef.current) {
      lastBannerIdRef.current = bannerId;
      if (gameState.phase === 'MATCH_ENDED') {
        soundFx.playVictoryFanfare();
      } else if (gameState.phase === 'HAND_ENDED') {
        soundFx.playChipTick();
      } else if (
        gameState.phase === 'AWAITING_ENVIDO' ||
        gameState.phase === 'AWAITING_TRUCO' ||
        gameState.phase === 'AWAITING_FLOR'
      ) {
        soundFx.playCallChime();
      }
    }
  }, [gameState.lastBanner?.id, gameState.phase]);

  const clearTrickTimers = () => {
    if (pauseTimerRef.current) {
      clearTimeout(pauseTimerRef.current);
      pauseTimerRef.current = null;
    }
    if (sweepTimerRef.current) {
      clearTimeout(sweepTimerRef.current);
      sweepTimerRef.current = null;
    }
    scheduledTransitionKeyRef.current = null;
  };

  useEffect(() => () => clearTrickTimers(), []);

  const currentEngineTrickPlaysLen = gameState.tricks[gameState.trickIndex]?.length ?? 0;

  // Manage single-trick view transition: hold completed trick for 1.1s, then sweep off to side
  useEffect(() => {
    const handKey = `${gameState.matchId}_${gameState.handNumber}`;

    if (handKey !== prevHandKeyRef.current) {
      prevHandKeyRef.current = handKey;
      clearTrickTimers();
      setDisplayedTrickIdx(gameState.trickIndex);
      setTrickPhase('active');
      return;
    }

    if (gameState.phase === 'HAND_ENDED' || gameState.phase === 'MATCH_ENDED') {
      clearTrickTimers();
      setDisplayedTrickIdx(gameState.trickIndex);
      setTrickPhase('active');
      return;
    }

    if (gameState.trickIndex < displayedTrickIdx) {
      clearTrickTimers();
      setDisplayedTrickIdx(gameState.trickIndex);
      setTrickPhase('active');
      return;
    }

    if (gameState.trickIndex > displayedTrickIdx) {
      const targetIdx = gameState.trickIndex;
      const transitionKey = `${handKey}_${displayedTrickIdx}_to_${targetIdx}`;

      // If a card was already played into the new trick (e.g., fast online opponent), sweep quickly
      if (currentEngineTrickPlaysLen > 0) {
        const fastKey = `${transitionKey}_fast`;
        if (scheduledTransitionKeyRef.current !== fastKey) {
          clearTrickTimers();
          scheduledTransitionKeyRef.current = fastKey;
          setTrickPhase('sweeping');
          sweepTimerRef.current = setTimeout(() => {
            setDisplayedTrickIdx(targetIdx);
            setTrickPhase('active');
            scheduledTransitionKeyRef.current = null;
          }, 240);
        }
        return;
      }

      if (scheduledTransitionKeyRef.current !== transitionKey) {
        clearTrickTimers();
        scheduledTransitionKeyRef.current = transitionKey;
        setTrickPhase('pausing');
        pauseTimerRef.current = setTimeout(() => {
          setTrickPhase('sweeping');
          sweepTimerRef.current = setTimeout(() => {
            setDisplayedTrickIdx(targetIdx);
            setTrickPhase('active');
            scheduledTransitionKeyRef.current = null;
          }, 340);
        }, 1100);
      }
    }
  }, [
    gameState.matchId,
    gameState.handNumber,
    gameState.phase,
    gameState.trickIndex,
    currentEngineTrickPlaysLen,
    displayedTrickIdx,
  ]);

  const handlePlayCard = (cardId: string) => {
    if (!isMyTurnToPlay || pausedForReconnect) return;
    // If player plays into the next trick while previous trick is pausing/sweeping, advance immediately
    if (displayedTrickIdx !== gameState.trickIndex) {
      clearTrickTimers();
      setDisplayedTrickIdx(gameState.trickIndex);
      setTrickPhase('active');
    }

    const key = `${gameState.handNumber}_${cardId}`;
    lastSelfPlayedIdRef.current = key;
    if (!cardLandingTransformsRef.current.has(key)) {
      cardLandingTransformsRef.current.set(key, {
        rot: (Math.random() - 0.5) * 16,
        x: (Math.random() - 0.5) * 8,
        y: (Math.random() - 0.5) * 6,
      });
    }
    setHoveredCardId(null);
    setDraggingCardId(null);
    setIsOverDropZone(false);

    const throwId = `${Date.now()}_${cardId}`;
    setRightHandThrow({ id: throwId, targetTrickIdx: gameState.trickIndex });
    setTimeout(() => {
      setRightHandThrow((curr) => (curr?.id === throwId ? null : curr));
    }, 500);

    soundFx.playCardSlideAndSlap();
    onAction({ type: 'PLAY_CARD', cardId });
  };

  const isPointInActiveDropZone = (info: PanInfo): boolean => {
    if (info.offset.y < -80) return true;
    const rect = activeTrickRef.current?.getBoundingClientRect();
    if (!rect) return false;
    const pad = 48;
    const px = info.point.x;
    const py = info.point.y;
    return (
      px >= rect.left - pad &&
      px <= rect.right + pad &&
      py >= rect.top - pad &&
      py <= rect.bottom + pad
    );
  };

  const handleToggleSound = () => {
    const next = !soundEnabled;
    soundFx.enabled = next;
    setSoundEnabled(next);
  };

  const handleToggleAmbient = () => {
    const next = !ambientEnabled;
    soundFx.setAmbientEnabled(next);
    setAmbientEnabled(next);
  };

  const handleCopyInvite = () => {
    if (!roomCode) return;
    const url = `${window.location.origin}/?sala=${roomCode}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 1800);
  };

  const handleSubmitChat = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = chatInput.trim();
    if (!trimmed) return;
    onSendChat(trimmed, chatTab === 'team' ? 'team' : 'table');
    setChatInput('');
  };

  const handleSendSignal = (sig: (typeof TRUCO_SIGNALS)[number]) => {
    onSendChat(`${sig.label} (${sig.meaning})`, 'signal', sig.code);
  };

  const filteredChat = chatMessages.filter((m) => {
    if (chatTab === 'table') return m.channel === 'table';
    if (chatTab === 'team') return m.channel === 'team' || m.channel === 'signal';
    return m.channel === 'signal';
  });

  const wonMatch = gameState.phase === 'MATCH_ENDED' && gameState.winnerTeam === myTeam;
  const myScore = gameState.scores[myTeam];
  const oppScore = gameState.scores[myTeam === 'A' ? 'B' : 'A'];

  const shareMessage = wonMatch
    ? `¡Gané ${myScore} a ${oppScore} en Truco Porteño (${gameState.mode})! ELO actual: ${playerElo}.`
    : `Gran partida de Truco Argentino (${gameState.mode}) en Truco Porteño: ${myScore} a ${oppScore}.`;

  const envidoLabel = (call: EnvidoCallType) =>
    call === 'ENVIDO' ? t('envido') : call === 'REAL_ENVIDO' ? t('real_envido') : t('falta_envido');

  const trucoLabel = (call: 'TRUCO' | 'RETRUCO' | 'VALE_CUATRO') =>
    call === 'TRUCO' ? t('truco') : call === 'RETRUCO' ? t('retruco') : t('vale_cuatro');

  const handWonByMe = gameState.phase === 'HAND_ENDED' && gameState.lastBanner?.team === myTeam;
  const trucoLevelName =
    gameState.trucoLevel === 3
      ? 'Vale Cuatro'
      : gameState.trucoLevel === 2
      ? 'Retruco'
      : gameState.trucoLevel === 1
      ? 'Truco'
      : 'Ronda simple';

  // Shared chat panel renderer (used both in desktop sidebar and mobile slide-up bottom sheet)
  const renderChatContent = () => (
    <>
      <div className="guarda-pampa-thin border-b border-[#3f2e21] shrink-0" aria-hidden="true" />
      <div className="p-3.5 border-b border-[#433123] flex items-center justify-between gap-2 bg-[#2a1e15]">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-semibold text-[#f3e9d2]">{t('chat_title')}</h2>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="flex items-center gap-1 p-0.5 rounded-xl bg-[#1e1610] border border-[#433123]">
            <button
              type="button"
              onClick={() => setChatTab('table')}
              className={`px-2.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                chatTab === 'table'
                  ? 'bg-[#3c2b1e] text-[#f3e9d2] shadow-sm'
                  : 'text-[#bca98c] hover:text-[#f3e9d2]'
              }`}
            >
              {t('chat_table')}
            </button>
            {gameState.mode !== '1v1' && (
              <button
                type="button"
                onClick={() => setChatTab('team')}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                  chatTab === 'team'
                    ? 'bg-[#3c2b1e] text-[#f3e9d2] shadow-sm'
                    : 'text-[#bca98c] hover:text-[#f3e9d2]'
                }`}
              >
                {t('chat_team')}
              </button>
            )}
            <button
              type="button"
              onClick={() => setChatTab('signal')}
              className={`px-2.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                chatTab === 'signal'
                  ? 'bg-[#3c2b1e] text-[#c8964b] shadow-sm'
                  : 'text-[#bca98c] hover:text-[#f3e9d2]'
              }`}
            >
              {t('chat_signals')}
            </button>
          </div>
          {mobileChatOpen && (
            <button
              type="button"
              onClick={() => setMobileChatOpen(false)}
              className="lg:hidden min-w-[36px] min-h-[36px] rounded-xl border border-[#4a3728] bg-[#1e1610] text-[#d6c5a7] flex items-center justify-center"
              aria-label="Cerrar chat"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {chatTab === 'signal' ? (
        <div className="flex-1 overflow-y-auto p-3.5 space-y-2">
          <p className="text-xs text-[#bfa98c] pb-1">
            {gameState.mode === '1v1'
              ? 'Referencia rápida de señas criollas (en 2v2 y 3v3 se envían en privado a tu equipo).'
              : 'Tocá una seña para avisarle en privado a tu compañero.'}
          </p>
          {TRUCO_SIGNALS.map((sig) => (
            <button
              key={sig.code}
              type="button"
              onClick={() => handleSendSignal(sig)}
              className="w-full text-left px-3 py-2.5 min-h-[44px] rounded-xl border border-[#433123] bg-[#241a13] hover:border-[#c8964b]/70 hover:bg-[#332419] transition-colors flex items-center justify-between gap-2"
            >
              <div>
                <div className="text-xs font-semibold text-[#f3e9d2]">{sig.label}</div>
                <div className="text-[11px] text-[#bfa98c]">{sig.meaning}</div>
              </div>
              <span className="font-mono text-xs text-[#c8964b] shrink-0">{sig.code}</span>
            </button>
          ))}
        </div>
      ) : (
        <>
          <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5">
            {filteredChat.length === 0 && (
              <div className="text-xs text-[#bfa98c] text-center py-8">
                {isOffline
                  ? 'Chat local de práctica activo. Enviá mensajes o señas.'
                  : 'Escribí en la mesa para saludar a los jugadores.'}
              </div>
            )}
            {filteredChat.map((msg) => (
              <div key={msg.id} className="text-xs leading-relaxed">
                <div className="flex items-center gap-1.5 text-[11px] text-[#bfa98c]">
                  <span
                    className={
                      msg.channel === 'signal'
                        ? 'text-[#c8964b] font-semibold'
                        : msg.senderId === 'system'
                        ? 'text-[#96c492] font-medium'
                        : 'text-[#f3e9d2] font-semibold'
                    }
                  >
                    {msg.senderName}
                  </span>
                  {msg.channel === 'team' && <span>· Equipo</span>}
                  {msg.channel === 'signal' && <span>· Seña</span>}
                </div>
                <p className="text-[#dfd0b7] mt-0.5 break-words">{msg.text}</p>
              </div>
            ))}
            <div ref={chatEndRef} />
          </div>

          <div className="px-3.5 py-2 border-t border-[#433123] bg-[#211710] max-h-24 overflow-y-auto">
            <div className="text-[11px] font-medium text-[#bfa98c] mb-1">Registro de jugadas</div>
            {gameState.log.slice(-4).map((entry) => (
              <div key={entry.id} className="text-[11px] text-[#d6c5a7] truncate">
                <span className="text-[#f3e9d2]">{entry.actorName}:</span> {entry.action}
              </div>
            ))}
          </div>

          <form onSubmit={handleSubmitChat} className="p-3 border-t border-[#433123] bg-[#261b13] flex gap-2">
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              maxLength={200}
              placeholder={t('chat_placeholder')}
              className="flex-1 min-w-0 min-h-[42px] rounded-xl bg-[#1e1610] border border-[#4a3728] px-3 py-2 text-xs text-[#f3e9d2] placeholder:text-[#968065] focus:outline-none focus:border-[#c8964b]"
            />
            <button
              type="submit"
              className="quincho-btn-gold min-w-[44px] min-h-[42px] px-3 py-2 rounded-xl transition-all shrink-0 flex items-center justify-center active:scale-[0.97]"
              aria-label={t('send')}
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </>
      )}
    </>
  );

  return (
    <div className="max-w-[1400px] mx-auto px-2.5 sm:px-4 py-2.5 sm:py-4 pb-6">
      {/* Compact Match HUD Toolbar */}
      <div className="flex items-center justify-between gap-2 mb-2.5 sm:mb-4 pb-2.5 border-b border-[#433123]">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <button
            type="button"
            onClick={() => {
              if (gameState.phase === 'MATCH_ENDED') {
                onLeave();
              } else {
                setShowAbandonConfirm(true);
              }
            }}
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 min-h-[38px] rounded-xl border border-[#7d363e] bg-[#3f1c20]/90 text-rose-100 text-xs sm:text-sm font-semibold hover:bg-[#542429] active:scale-[0.98] transition-all whitespace-nowrap shrink-0"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Abandonar</span>
          </button>
          <div className="hidden sm:flex items-center gap-2 text-xs text-[#bfa98c] truncate">
            <span className="text-[#f3e9d2] font-semibold truncate">
              {roomName || (isOffline ? t('offline_ready') : 'Mesa Online')}
            </span>
            <span aria-hidden="true">·</span>
            <span>{gameState.mode}</span>
            <span aria-hidden="true">·</span>
            <span>{gameState.withFlor ? t('with_flor') : t('without_flor')}</span>
            {roomCode && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono text-[#c8964b]">{roomCode}</span>
              </>
            )}
          </div>
          {/* Compact mobile score pill-free readout */}
          <div className="sm:hidden flex items-center gap-1.5 text-xs font-mono tabular-nums text-[#d6c5a7] truncate">
            <span className="text-[#c8964b] font-bold">{myScore}</span>
            <span className="text-[#968065]">-</span>
            <span className="text-[#f3e9d2] font-bold">{oppScore}</span>
            <span className="text-[11px] text-[#bfa98c]">/{gameState.targetPoints}</span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Coin Balance Readout */}
          <div
            className="hidden md:flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-mono tabular-nums text-[#e1b164]"
            title="Monedas virtuales"
          >
            <Coins className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{coins}</span>
          </div>

          {roomCode && !isOffline && (
            <button
              type="button"
              onClick={handleCopyInvite}
              className="quincho-btn-leather inline-flex items-center gap-1.5 px-2.5 sm:px-3 min-h-[38px] rounded-xl text-xs font-medium hover:text-[#c8964b] transition-all whitespace-nowrap"
            >
              {copiedCode ? <Check className="w-3.5 h-3.5 text-[#8cc687]" /> : <Copy className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">{copiedCode ? t('copied') : t('copy_invite')}</span>
            </button>
          )}

          {/* Optional Subtle Argentine Café Ambient Audio Toggle */}
          <button
            type="button"
            onClick={handleToggleAmbient}
            className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 min-h-[38px] rounded-xl border text-xs font-medium transition-all whitespace-nowrap ${
              ambientEnabled
                ? 'border-[#c8964b] bg-[#3a2a1d] text-[#f0c77c] shadow-sm'
                : 'border-[#4a3728] bg-[#2c1f16] text-[#c4b093] hover:text-[#f3e9d2] hover:border-[#c8964b]/50'
            }`}
            title="Sonido ambiente suave de quincho y café"
            aria-pressed={ambientEnabled}
          >
            <Coffee className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">{ambientEnabled ? 'Café ON' : 'Café OFF'}</span>
          </button>

          {/* Card & Chip Sound Effects Toggle */}
          <button
            type="button"
            onClick={handleToggleSound}
            className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 min-h-[38px] rounded-xl border text-xs font-medium transition-all whitespace-nowrap ${
              soundEnabled
                ? 'border-[#4a3728] bg-[#2c1f16] text-[#d6c5a7] hover:text-[#f3e9d2] hover:border-[#c8964b]/50'
                : 'border-rose-900/60 bg-rose-950/35 text-rose-200'
            }`}
            aria-label={soundEnabled ? t('sound_on') : t('sound_off')}
          >
            {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{soundEnabled ? 'Efectos' : 'Silencio'}</span>
          </button>

          {/* Compact Mobile / Tablet Chat Icon Button in Top Bar (never covers table or cards) */}
          <button
            type="button"
            onClick={() => setMobileChatOpen(true)}
            className="lg:hidden relative inline-flex items-center justify-center min-w-[38px] min-h-[38px] px-2.5 rounded-xl border border-[#4a3728] bg-[#2c1f16] text-[#d6c5a7] hover:text-[#f3e9d2] hover:border-[#c8964b]/60 active:scale-95 transition-all"
            aria-label={t('chat_title')}
            title={t('chat_title')}
          >
            <MessageSquare className="w-4 h-4 text-[#c8964b]" aria-hidden="true" />
            {unreadChatCount > 0 && (
              <span
                className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold font-mono tabular-nums flex items-center justify-center border-2 border-[#1e1610] shadow-sm"
                aria-label={`${unreadChatCount} mensajes nuevos`}
              >
                {unreadChatCount > 9 ? '9+' : unreadChatCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Main Split: Felt Table (Left/Center) + Desktop Chat Sidebar (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 items-start">
        <div className="lg:col-span-8 xl:col-span-9 flex flex-col gap-3 sm:gap-4">
          {pausedForReconnect && (
            <div className="rounded-xl border border-[#c8964b]/65 bg-[#332419] px-3.5 py-2.5 text-xs sm:text-sm text-[#f3e9d2] flex items-center justify-between gap-2">
              <span>
                Partida en pausa: esperando reconexión de{' '}
                <strong className="text-[#f0c77c]">
                  {reconnectingPlayerNames.join(', ') || 'un jugador'}
                </strong>{' '}
                (hasta 60s)...
              </span>
            </div>
          )}

          {/* 2.5D First-Person Quincho Table Stage */}
          <LayoutGroup id={`truco-table-${gameState.matchId}`}>
            <div className="mobile-table-stage relative rounded-2xl border border-[#4d392a] bg-[radial-gradient(ellipse_at_top,_#38271b_0%,_#241911_58%,_#1a120c_100%)] px-2 sm:px-6 pt-3 sm:pt-4 pb-3 sm:pb-5 overflow-hidden shadow-[0_18px_46px_rgba(8,4,2,0.58)]">
              {/* Warm Overhead Quincho Lamp Glow (desktop only for mobile GPU performance) */}
              <div
                aria-hidden="true"
                className="hidden md:block pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 w-[520px] h-[220px] rounded-full bg-[#c8964b]/12 blur-3xl"
              />

              {/* Top Row: Matchstick Scoreboard (left on sm+) + Centered Illustrated Opponent */}
              <div className="relative flex flex-col sm:flex-row items-center justify-center min-h-[138px] sm:min-h-[168px] pt-5 sm:pt-0">
                <div className="hidden sm:block sm:absolute sm:left-0 sm:top-0 z-30">
                  <MatchstickScoreboard
                    scoreA={gameState.scores.A}
                    scoreB={gameState.scores.B}
                    targetPoints={gameState.targetPoints}
                    teamALabel={t('team_a')}
                    teamBLabel={t('team_b')}
                    malasLabel={t('malas')}
                    buenasLabel={t('buenas')}
                    myTeam={myTeam}
                  />
                </div>

                {/* Centered Illustrated Facing Opponent / Partner */}
                {facingSeat && (
                  <OpponentCharacter
                    name={facingSeat.name}
                    teamLabel={facingSeat.team === myTeam ? t('team_a') : t('team_b')}
                    cards={facingSeat.hand}
                    revealCards={
                      gameState.phase === 'HAND_ENDED' || gameState.phase === 'MATCH_ENDED'
                    }
                    deckTheme={deckTheme}
                    isTurn={
                      gameState.phase === 'PLAYING' && gameState.turnSeat === facingSeat.seatIndex
                    }
                    mood={opponentMood}
                    speechText={opponentSpeech}
                    isThrowing={opponentThrowing}
                  />
                )}
              </div>

              {/* Side Seats Strip for 2v2 and 3v3 */}
              {(leftSideSeats.length > 0 || rightSideSeats.length > 0) && (
                <div className="relative z-20 flex items-center justify-between gap-2 -mb-1 px-1">
                  <div className="flex flex-wrap gap-1.5">
                    {leftSideSeats.map((seat) => {
                      const isTurn =
                        gameState.phase === 'PLAYING' && gameState.turnSeat === seat.seatIndex;
                      return (
                        <div
                          key={seat.seatIndex}
                          className={`flex items-center gap-2 px-2.5 py-1.5 rounded-xl border text-xs ${
                            isTurn
                              ? 'bg-[#332419] border-[#c8964b]'
                              : 'bg-[#261b13]/92 border-[#473426]'
                          }`}
                        >
                          <div>
                            <div className="font-semibold text-[#f3e9d2] max-w-[82px] truncate">
                              {seat.name}
                            </div>
                            <div className="text-[10px] text-[#bfa98c]">
                              {seat.team === myTeam ? t('team_a') : t('team_b')} · {seat.hand.length}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  <div className="flex flex-wrap justify-end gap-1.5">
                    {rightSideSeats.map((seat) => {
                      const isTurn =
                        gameState.phase === 'PLAYING' && gameState.turnSeat === seat.seatIndex;
                      return (
                        <div
                          key={seat.seatIndex}
                          className={`flex items-center gap-2 px-2.5 py-1.5 rounded-xl border text-xs ${
                            isTurn
                              ? 'bg-[#332419] border-[#c8964b]'
                              : 'bg-[#261b13]/92 border-[#473426]'
                          }`}
                        >
                          <div>
                            <div className="font-semibold text-[#f3e9d2] max-w-[82px] truncate">
                              {seat.name}
                            </div>
                            <div className="text-[10px] text-[#bfa98c]">
                              {seat.team === myTeam ? t('team_a') : t('team_b')} · {seat.hand.length}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* 2.5D Tilted Tabletop Surface (Quebracho Wood Rail + Olive/Borravino Fine Felt) */}
              <div
                style={{ perspective: '1150px' }}
                className="relative z-10 -mt-1 sm:-mt-3 w-full"
              >
                <div
                  style={{
                    transform: 'rotateX(17deg)',
                    transformOrigin: 'center 74%',
                    transformStyle: 'preserve-3d',
                  }}
                  className={`${feltMeta.railClass} rounded-[22px] sm:rounded-[26px] p-2.5 sm:p-4 border-b-[9px] sm:border-b-[11px] border-[#150c07]`}
                >
                  <div
                    className={`${feltMeta.feltClass} relative overflow-hidden rounded-[16px] sm:rounded-[18px] border border-[#c8964b]/38 px-2 sm:px-6 py-3.5 sm:py-5 min-h-[245px] sm:min-h-[305px] flex flex-col items-center justify-center gap-2.5 sm:gap-3.5 shadow-[inset_0_18px_42px_rgba(0,0,0,0.44)]`}
                  >
                    {/* Live Status Banner + Glanceable 3-Trick Progress Summary */}
                    <div className="flex flex-col items-center gap-1.5 w-full">
                      {gameState.lastBanner && gameState.phase !== 'HAND_ENDED' && (
                        <div className="text-center px-3.5 sm:px-5 py-1.5 rounded-xl bg-[#1e1610]/86 border border-[#c8964b]/45 max-w-md shadow-md">
                          <div className="font-display text-sm sm:text-base font-semibold text-[#f3e9d2]">
                            {gameState.lastBanner.text}
                          </div>
                          {gameState.lastBanner.subtext && (
                            <div className="text-[11px] sm:text-xs text-[#d6c5a7]">
                              {gameState.lastBanner.subtext}
                            </div>
                          )}
                        </div>
                      )}

                      {/* Compact Top 3-Trick Progress Indicator (1ª · 2ª · 3ª with colored dots) */}
                      <div
                        className="flex items-center justify-center gap-2.5 sm:gap-3.5 text-xs"
                        aria-label="Resultado de las manos"
                      >
                        {[0, 1, 2].map((idx) => {
                          const w = gameState.trickWinners[idx];
                          const isMine = w === myTeam;
                          const isParda = w === 'TIE';
                          const isRival = w !== null && w !== 'TIE' && w !== myTeam;
                          const isActive =
                            w === null &&
                            gameState.phase === 'PLAYING' &&
                            displayedTrickIdx === idx;

                          return (
                            <React.Fragment key={idx}>
                              {idx > 0 && (
                                <span aria-hidden="true" className="text-[#c8964b]/45 select-none">
                                  ·
                                </span>
                              )}
                              <span
                                title={
                                  isMine
                                    ? `${idx + 1}ª mano: Ganaste`
                                    : isRival
                                    ? `${idx + 1}ª mano: Ganó el rival`
                                    : isParda
                                    ? `${idx + 1}ª mano: Parda`
                                    : isActive
                                    ? `${idx + 1}ª mano: En juego`
                                    : `${idx + 1}ª mano: Pendiente`
                                }
                                className={`inline-flex items-center gap-1.5 font-medium transition-colors ${
                                  isMine
                                    ? 'text-emerald-300'
                                    : isRival
                                    ? 'text-rose-300'
                                    : isParda
                                    ? 'text-amber-300'
                                    : isActive
                                    ? 'text-[#f3e9d2] font-semibold'
                                    : 'text-[#d6c5a7]/50'
                                }`}
                              >
                                <span
                                  aria-hidden="true"
                                  className={`w-2.5 h-2.5 rounded-full transition-all ${
                                    isMine
                                      ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.75)]'
                                      : isRival
                                      ? 'bg-rose-400 shadow-[0_0_8px_rgba(251,113,133,0.75)]'
                                      : isParda
                                      ? 'bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.75)]'
                                      : isActive
                                      ? 'bg-[#c8964b] ring-2 ring-[#c8964b]/35'
                                      : 'border border-[#d6c5a7]/35 bg-transparent'
                                  }`}
                                />
                                <span>{idx + 1}ª</span>
                                {isMine && <Check className="w-3 h-3" aria-label="Ganaste" />}
                                {isRival && <X className="w-3 h-3" aria-label="Ganó rival" />}
                                {isParda && <Equal className="w-3 h-3" aria-label="Parda" />}
                              </span>
                            </React.Fragment>
                          );
                        })}
                      </div>
                    </div>

                    {/* Unified Single Central Battle Zone (One Active Hand at a Time) */}
                    {(() => {
                      const displayedPlays = gameState.tricks[displayedTrickIdx] || [];
                      const displayedWinner = gameState.trickWinners[displayedTrickIdx];
                      const isDraggingActive =
                        draggingCardId !== null && isMyTurnToPlay;
                      const isTrickMine = displayedWinner === myTeam;
                      const isTrickParda = displayedWinner === 'TIE';
                      const isTrickRival =
                        displayedWinner !== null &&
                        displayedWinner !== 'TIE' &&
                        displayedWinner !== myTeam;

                      const enemyPlays = displayedPlays.filter((p) => p.team !== myTeam);
                      const myTeamPlays = displayedPlays.filter((p) => p.team === myTeam);
                      const isOneVsOne = totalSeats === 2;
                      const cardSize = isOneVsOne ? 'md' : 'sm';

                      // Sweep direction toward the side of the table when clearing completed trick
                      const sweepX = isTrickRival ? -230 : 230;
                      const sweepY = isTrickRival ? -32 : 12;
                      const sweepRot = isTrickRival ? -14 : 14;

                      return (
                        <div
                          ref={activeTrickRef}
                          className={`relative w-full max-w-lg min-h-[168px] sm:min-h-[208px] rounded-2xl flex flex-col items-center justify-center px-3 py-2.5 transition-all duration-150 ${
                            isDraggingActive && isOverDropZone
                              ? 'bg-[#c8964b]/20 border-2 border-[#e1b164] ring-2 ring-[#c8964b]/50 scale-[1.02]'
                              : isDraggingActive
                              ? 'bg-black/20 border-2 border-dashed border-[#c8964b]/80'
                              : 'border border-dashed border-[#c8964b]/22 bg-black/8'
                          }`}
                        >
                          {displayedPlays.length === 0 ? (
                            <div className="flex flex-col items-center justify-center text-center py-6 select-none pointer-events-none">
                              <div
                                className={`font-display text-sm sm:text-base font-semibold transition-colors ${
                                  isDraggingActive && isOverDropZone
                                    ? 'text-[#f0c77c]'
                                    : isDraggingActive
                                    ? 'text-[#f3e9d2]'
                                    : 'text-[#f3e9d2]/65'
                                }`}
                              >
                                {isDraggingActive && isOverDropZone
                                  ? 'Soltá tu carta acá'
                                  : isDraggingActive
                                  ? 'Arrastrá al centro del paño'
                                  : `${displayedTrickIdx + 1}ª Mano`}
                              </div>
                              <div className="mt-1 text-[11px] sm:text-xs text-[#d6c5a7]/65">
                                {isMyTurnToPlay
                                  ? 'Tocá o arrastrá una carta al paño'
                                  : gameState.phase === 'PLAYING'
                                  ? `Turno de ${gameState.seats[gameState.turnSeat]?.name.split(' ')[0] || 'rival'}`
                                  : 'Esperando jugada'}
                              </div>
                            </div>
                          ) : (
                            <motion.div
                              key={`${gameState.handNumber}_trick_${displayedTrickIdx}`}
                              animate={
                                trickPhase === 'sweeping'
                                  ? {
                                      x: sweepX,
                                      y: sweepY,
                                      rotate: sweepRot,
                                      scale: 0.85,
                                      opacity: 0,
                                    }
                                  : { x: 0, y: 0, rotate: 0, scale: 1, opacity: 1 }
                              }
                              transition={
                                trickPhase === 'sweeping'
                                  ? { duration: 0.34, ease: [0.4, 0, 0.2, 1] }
                                  : { duration: 0.16 }
                              }
                              className="gpu-card w-full flex flex-col items-center justify-center gap-2"
                            >
                              {isOneVsOne ? (
                                /* 1v1 Clean Face-Off: Rival's card (upper-left) vs My card (lower-right) */
                                <div className="flex items-center justify-center gap-5 sm:gap-10 py-1 min-h-[144px] sm:min-h-[168px]">
                                  {/* Rival Card Side */}
                                  {enemyPlays.map((play, idx) => {
                                    const landing = getLandingTransform(
                                      gameState.handNumber,
                                      play.card.id,
                                      idx,
                                      displayedPlays.length
                                    );
                                    return (
                                      <div
                                        key={`${play.seatIndex}_${play.card.id}`}
                                        className="flex flex-col items-center -translate-y-2.5 sm:-translate-y-3.5"
                                      >
                                        <span className="mb-1 text-[10px] sm:text-[11px] font-medium text-[#d6c5a7]/85 whitespace-nowrap">
                                          {gameState.seats[play.seatIndex]?.name.split(' ')[0]}
                                        </span>
                                        <motion.div
                                          initial={{
                                            opacity: 0,
                                            y: -85,
                                            scale: 0.84,
                                            rotate: landing.rot - 14,
                                          }}
                                          animate={{
                                            opacity: 1,
                                            x: landing.x * 0.6,
                                            y: landing.y * 0.6,
                                            scale: isTrickRival && trickPhase === 'pausing' ? 1.05 : 1,
                                            rotate: landing.rot * 0.75,
                                          }}
                                          transition={{
                                            type: 'spring',
                                            stiffness: 290,
                                            damping: 24,
                                            mass: 0.78,
                                          }}
                                          className={`gpu-card ${
                                            isTrickRival && trickPhase === 'pausing'
                                              ? 'rounded-xl ring-2 ring-rose-400/85 md:shadow-[0_0_24px_rgba(251,113,133,0.4)]'
                                              : ''
                                          }`}
                                        >
                                          <SpanishCard
                                            card={play.card}
                                            deckTheme={deckTheme}
                                            size={cardSize}
                                          />
                                        </motion.div>
                                      </div>
                                    );
                                  })}

                                  {/* My Card Side */}
                                  {myTeamPlays.map((play, idx) => {
                                    const landing = getLandingTransform(
                                      gameState.handNumber,
                                      play.card.id,
                                      idx,
                                      displayedPlays.length
                                    );
                                    const isFromMe = play.seatIndex === mySeatIndex;
                                    return (
                                      <div
                                        key={`${play.seatIndex}_${play.card.id}`}
                                        className="flex flex-col items-center translate-y-2.5 sm:translate-y-3.5"
                                      >
                                        <motion.div
                                          layoutId={
                                            isFromMe
                                              ? `card-${gameState.handNumber}-${play.card.id}`
                                              : undefined
                                          }
                                          initial={
                                            isFromMe
                                              ? false
                                              : {
                                                  opacity: 0,
                                                  y: 70,
                                                  scale: 0.86,
                                                  rotate: landing.rot + 10,
                                                }
                                          }
                                          animate={{
                                            opacity: 1,
                                            x: landing.x * 0.6,
                                            y: landing.y * 0.6,
                                            scale: isTrickMine && trickPhase === 'pausing' ? 1.05 : 1,
                                            rotate: landing.rot * 0.75,
                                          }}
                                          transition={{
                                            type: 'spring',
                                            stiffness: 290,
                                            damping: 24,
                                            mass: 0.78,
                                          }}
                                          className={`gpu-card ${
                                            isTrickMine && trickPhase === 'pausing'
                                              ? 'rounded-xl ring-2 ring-emerald-400/85 md:shadow-[0_0_24px_rgba(52,211,153,0.4)]'
                                              : ''
                                          }`}
                                        >
                                          <SpanishCard
                                            card={play.card}
                                            deckTheme={deckTheme}
                                            size={cardSize}
                                          />
                                        </motion.div>
                                        <span className="mt-1 text-[10px] sm:text-[11px] font-medium text-[#f3e9d2]/90 whitespace-nowrap">
                                          {isFromMe
                                            ? 'Vos'
                                            : gameState.seats[play.seatIndex]?.name.split(' ')[0]}
                                        </span>
                                      </div>
                                    );
                                  })}
                                </div>
                              ) : (
                                /* 2v2 & 3v3 Clean Team Face-Off: Rival team row above, My team row below */
                                <div className="flex flex-col items-center justify-center gap-2.5 py-1 w-full">
                                  {enemyPlays.length > 0 && (
                                    <div className="flex items-center justify-center -space-x-2 sm:space-x-2">
                                      {enemyPlays.map((play, idx) => {
                                        const landing = getLandingTransform(
                                          gameState.handNumber,
                                          play.card.id,
                                          idx,
                                          enemyPlays.length
                                        );
                                        return (
                                          <motion.div
                                            key={`${play.seatIndex}_${play.card.id}`}
                                            initial={{
                                              opacity: 0,
                                              y: -70,
                                              scale: 0.85,
                                              rotate: landing.rot - 10,
                                            }}
                                            animate={{
                                              opacity: 1,
                                              x: landing.x * 0.5,
                                              y: landing.y * 0.4,
                                              scale: 1,
                                              rotate: landing.rot * 0.65,
                                            }}
                                            transition={{
                                              type: 'spring',
                                              stiffness: 290,
                                              damping: 24,
                                              mass: 0.78,
                                            }}
                                            className="gpu-card flex flex-col items-center"
                                            style={{ zIndex: 5 + idx }}
                                          >
                                            <span className="mb-0.5 text-[10px] text-[#d6c5a7]/80">
                                              {gameState.seats[play.seatIndex]?.name.split(' ')[0]}
                                            </span>
                                            <SpanishCard
                                              card={play.card}
                                              deckTheme={deckTheme}
                                              size="sm"
                                            />
                                          </motion.div>
                                        );
                                      })}
                                    </div>
                                  )}
                                  {myTeamPlays.length > 0 && (
                                    <div className="flex items-center justify-center -space-x-2 sm:space-x-2">
                                      {myTeamPlays.map((play, idx) => {
                                        const landing = getLandingTransform(
                                          gameState.handNumber,
                                          play.card.id,
                                          idx,
                                          myTeamPlays.length
                                        );
                                        const isFromMe = play.seatIndex === mySeatIndex;
                                        return (
                                          <motion.div
                                            key={`${play.seatIndex}_${play.card.id}`}
                                            layoutId={
                                              isFromMe
                                                ? `card-${gameState.handNumber}-${play.card.id}`
                                                : undefined
                                            }
                                            initial={
                                              isFromMe
                                                ? false
                                                : {
                                                    opacity: 0,
                                                    y: 65,
                                                    scale: 0.85,
                                                    rotate: landing.rot + 10,
                                                  }
                                            }
                                            animate={{
                                              opacity: 1,
                                              x: landing.x * 0.5,
                                              y: landing.y * 0.4,
                                              scale: 1,
                                              rotate: landing.rot * 0.65,
                                            }}
                                            transition={{
                                              type: 'spring',
                                              stiffness: 290,
                                              damping: 24,
                                              mass: 0.78,
                                            }}
                                            className="gpu-card flex flex-col items-center"
                                            style={{ zIndex: 10 + idx }}
                                          >
                                            <SpanishCard
                                              card={play.card}
                                              deckTheme={deckTheme}
                                              size="sm"
                                            />
                                            <span className="mt-0.5 text-[10px] text-[#f3e9d2]/90">
                                              {isFromMe
                                                ? 'Vos'
                                                : gameState.seats[play.seatIndex]?.name.split(' ')[0]}
                                            </span>
                                          </motion.div>
                                        );
                                      })}
                                    </div>
                                  )}
                                </div>
                              )}

                              {/* Brief Trick Outcome Caption during the 1.1s pause before sweeping cards away */}
                              {trickPhase === 'pausing' && (isTrickMine || isTrickRival || isTrickParda) && (
                                <motion.div
                                  initial={{ opacity: 0, y: 6 }}
                                  animate={{ opacity: 1, y: 0 }}
                                  className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                                    isTrickMine
                                      ? 'text-emerald-300'
                                      : isTrickRival
                                      ? 'text-rose-300'
                                      : 'text-amber-300'
                                  }`}
                                >
                                  {isTrickMine && <Check className="w-3.5 h-3.5" />}
                                  {isTrickRival && <X className="w-3.5 h-3.5" />}
                                  {isTrickParda && <Equal className="w-3.5 h-3.5" />}
                                  <span>
                                    {isTrickMine
                                      ? `Ganaste la ${displayedTrickIdx + 1}ª mano`
                                      : isTrickRival
                                      ? `Ganó ${facingSeat?.name.split(' ')[0] || 'el rival'} la ${displayedTrickIdx + 1}ª mano`
                                      : `Parda en la ${displayedTrickIdx + 1}ª mano`}
                                  </span>
                                </motion.div>
                              )}
                            </motion.div>
                          )}
                        </div>
                      );
                    })()}

                    {/* Brief Round Summary Banner Overlay before dealing the next hand */}
                    <AnimatePresence>
                      {gameState.phase === 'HAND_ENDED' && gameState.lastBanner && (
                        <motion.div
                          key={`round-summary-${gameState.handNumber}`}
                          initial={{ opacity: 0, scale: 0.9, y: 12 }}
                          animate={{ opacity: 1, scale: 1, y: 0 }}
                          exit={{ opacity: 0, scale: 0.95 }}
                          transition={{ type: 'spring', stiffness: 360, damping: 26 }}
                          className={`absolute inset-x-3 sm:inset-x-auto bottom-3 sm:bottom-5 z-30 sm:min-w-[340px] max-w-md rounded-2xl border-2 px-4 py-3 shadow-2xl backdrop-blur-md ${
                            handWonByMe
                              ? 'bg-[#1c2b1b]/95 border-[#6ea36a]'
                              : 'bg-[#35171b]/95 border-rose-400/85'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-3">
                            <div>
                              <div
                                className={`font-display text-base sm:text-lg font-bold ${
                                  handWonByMe ? 'text-[#a8dba3]' : 'text-rose-200'
                                }`}
                              >
                                {handWonByMe
                                  ? '¡Ganaste la ronda!'
                                  : `Ganó ${facingSeat?.name.split(' ')[0] || 'el rival'} la ronda`}
                              </div>
                              <div className="text-xs text-[#f3e9d2] mt-0.5 flex flex-wrap items-center gap-1.5">
                                <span className="font-mono font-bold text-[#c8964b]">
                                  {gameState.lastBanner.subtext || '+1 punto'}
                                </span>
                                <span aria-hidden="true">·</span>
                                <span className="text-[#d6c5a7]">{trucoLevelName}</span>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono tabular-nums text-[#f3e9d2]">
                                  {myScore}–{oppScore}
                                </span>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => onAction({ type: 'NEXT_HAND' })}
                              className="quincho-btn-gold px-3.5 py-2 min-h-[40px] rounded-xl text-xs font-bold active:scale-[0.98] transition-all whitespace-nowrap shrink-0"
                            >
                              Repartir
                            </button>
                          </div>
                          {/* Subtle 3.3s countdown bar before automatic next deal */}
                          <div className="mt-2.5 h-1 w-full rounded-full bg-white/15 overflow-hidden">
                            <motion.div
                              initial={{ scaleX: 1 }}
                              animate={{ scaleX: 0 }}
                              transition={{ duration: 3.2, ease: 'linear' }}
                              style={{ transformOrigin: 'left center' }}
                              className={`h-full ${handWonByMe ? 'bg-[#7db878]' : 'bg-rose-400'}`}
                            />
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </div>
              </div>

              {/* Foreground First-Person Zone: Stylized Left Hand + Fanned Cards */}
              <div className="relative z-30 -mt-3 sm:-mt-6 flex flex-col items-center">
                {/* Fanned Cards Arc (Abanico) held in First-Person Left Hand */}
                <div
                  className="relative flex items-end justify-center pt-5 sm:pt-7 pb-4 sm:pb-5 min-h-[154px] sm:min-h-[192px] w-full"
                  onMouseLeave={() => {
                    if (!draggingCardId) setHoveredCardId(null);
                  }}
                >
                  <FirstPersonLeftHandBack hasCards={Boolean(mySeat && mySeat.hand.length > 0)} />

                  {mySeat?.hand.map((card, idx) => {
                    const handLen = mySeat.hand.length;
                    const offset = idx - (handLen - 1) / 2;
                    const baseRotate = offset * 10;
                    const baseY = Math.abs(offset) * 10;
                    const hoveredIdx = mySeat.hand.findIndex((c) => c.id === hoveredCardId);
                    const isHovered = hoveredCardId === card.id && !draggingCardId;
                    const isDragging = draggingCardId === card.id;
                    const spreadX =
                      !draggingCardId && hoveredIdx !== -1 && hoveredIdx !== idx
                        ? idx < hoveredIdx
                          ? -14
                          : 14
                        : 0;

                    return (
                      <motion.div
                        key={card.id}
                        layoutId={`card-${gameState.handNumber}-${card.id}`}
                        className="gpu-card -mx-2.5 sm:-mx-3.5 relative touch-none select-none"
                        style={{
                          zIndex: isDragging ? 80 : isHovered ? 50 : 12 + idx,
                          transformOrigin: 'bottom center',
                        }}
                        initial={{ opacity: 0, y: 40, scale: 0.9, rotate: baseRotate }}
                        animate={{
                          opacity: 1,
                          x: isHovered ? 0 : spreadX,
                          y: isHovered ? baseY - 26 : baseY,
                          rotate: isHovered ? baseRotate * 0.25 : baseRotate,
                          scale: isHovered ? 1.13 : 1,
                        }}
                        transition={{
                          type: 'spring',
                          stiffness: 400,
                          damping: 26,
                        }}
                        drag={isMyTurnToPlay && !pausedForReconnect}
                        dragSnapToOrigin
                        dragElastic={0.14}
                        dragMomentum={false}
                        whileDrag={{
                          scale: 1.14,
                          rotate: 0,
                          zIndex: 80,
                          cursor: 'grabbing',
                        }}
                        onHoverStart={() => {
                          if (!draggingCardId) {
                            setHoveredCardId(card.id);
                            if (isMyTurnToPlay) soundFx.playCardLift();
                          }
                        }}
                        onHoverEnd={() => {
                          if (!draggingCardId) {
                            setHoveredCardId((curr) => (curr === card.id ? null : curr));
                          }
                        }}
                        onTouchStart={() => {
                          if (!draggingCardId) {
                            setHoveredCardId(card.id);
                          }
                        }}
                        onDragStart={() => {
                          dragMovedRef.current = false;
                          setDraggingCardId(card.id);
                          setHoveredCardId(card.id);
                          soundFx.playCardLift();
                        }}
                        onDrag={(_e, info) => {
                          if (Math.hypot(info.offset.x, info.offset.y) > 8) {
                            dragMovedRef.current = true;
                          }
                          setIsOverDropZone(isPointInActiveDropZone(info));
                        }}
                        onDragEnd={(_e, info) => {
                          const dropped = isPointInActiveDropZone(info);
                          setDraggingCardId(null);
                          setIsOverDropZone(false);
                          if (dropped) {
                            handlePlayCard(card.id);
                          }
                          setTimeout(() => {
                            dragMovedRef.current = false;
                          }, 50);
                        }}
                        onClick={() => {
                          if (dragMovedRef.current) return;
                          handlePlayCard(card.id);
                        }}
                      >
                        <SpanishCard
                          card={card}
                          deckTheme={deckTheme}
                          size="md"
                          playable={isMyTurnToPlay}
                          disableHoverLift
                          disabled={!isMyTurnToPlay}
                        />
                      </motion.div>
                    );
                  })}

                  <FirstPersonLeftHandThumb hasCards={Boolean(mySeat && mySeat.hand.length > 0)} />

                  {mySeat && mySeat.hand.length === 0 && (
                    <div className="py-8 text-xs sm:text-sm text-[#D4C8B8]">
                      Todas tus cartas están en mesa.
                    </div>
                  )}
                </div>
              </div>

              {/* Animated First-Person Right Hand Throw Overlay */}
              <FirstPersonRightThrowHand throwEvent={rightHandThrow} />
            </div>
          </LayoutGroup>

          {/* Thumb-Friendly Action Control Dock (Warm Leather Panel & Organic Rounded Buttons) */}
          <div className="quincho-panel rounded-2xl p-3 sm:p-4">
            {/* Unobstructed Player Status Line above Action Controls (never covered by left hand SVG) */}
            <div className="mb-3 pb-2.5 border-b border-[#433123] flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs text-[#d6c5a7]">
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-semibold text-[#f3e9d2] truncate">{mySeat?.name}</span>
                <span aria-hidden="true" className="text-[#968065]">·</span>
                <span className="whitespace-nowrap">
                  Envido:{' '}
                  <strong className="font-mono text-[#c8964b] tabular-nums">
                    {myEnvidoPoints}
                  </strong>
                </span>
              </div>
              <span
                className={
                  isMyTurnToPlay || canRespond
                    ? 'text-[#9fd19b] font-semibold'
                    : 'text-[#bfa98c]'
                }
              >
                {canRespond
                  ? `${t('respond_call')}: ${gameState.pendingCall?.chain[gameState.pendingCall.chain.length - 1].replace(/_/g, ' ')}`
                  : isMyTurnToPlay
                  ? 'Tu turno — Tocá o arrastrá una carta'
                  : gameState.phase === 'HAND_ENDED'
                  ? 'Ronda finalizada'
                  : `${t('waiting_turn')} (${gameState.seats[gameState.turnSeat]?.name})`}
              </span>
            </div>

            {gameState.phase === 'HAND_ENDED' ? (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between w-full gap-3">
                <div className="text-sm text-[#d6c5a7]">
                  <strong className="text-[#f3e9d2]">{gameState.lastBanner?.text}</strong>
                  {gameState.lastBanner?.subtext && ` · ${gameState.lastBanner.subtext}`}
                </div>
                <button
                  type="button"
                  onClick={() => onAction({ type: 'NEXT_HAND' })}
                  className="quincho-btn-gold w-full sm:w-auto min-h-[50px] sm:min-h-[44px] px-6 py-3 rounded-xl text-base sm:text-sm font-bold active:scale-[0.98] transition-all whitespace-nowrap"
                >
                  {t('next_hand')}
                </button>
              </div>
            ) : canRespond && gameState.pendingCall ? (
              <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2.5 w-full">
                <button
                  type="button"
                  onClick={() => onAction({ type: 'RESPOND_CALL', accept: true })}
                  className="quincho-btn-mate min-h-[52px] sm:min-h-[44px] px-5 py-3 rounded-xl text-base sm:text-sm font-bold active:scale-[0.98] transition-all whitespace-nowrap"
                >
                  {t('quiero')}
                </button>
                <button
                  type="button"
                  onClick={() => onAction({ type: 'RESPOND_CALL', accept: false })}
                  className="min-h-[52px] sm:min-h-[44px] px-5 py-3 rounded-xl bg-gradient-to-b from-[#8b2f39] to-[#6d222b] border border-[#a8434e] text-[#f3e9d2] text-base sm:text-sm font-bold hover:from-[#9d3742] hover:to-[#7c2731] active:scale-[0.98] transition-all whitespace-nowrap shadow-md"
                >
                  {t('no_quiero')}
                </button>

                {allowedEnvidos.map((call) => (
                  <button
                    key={call}
                    type="button"
                    onClick={() => onAction({ type: 'CALL_ENVIDO', call })}
                    className="min-h-[48px] sm:min-h-[44px] px-4 py-2.5 rounded-xl border-2 border-[#c8964b]/80 bg-[#342419] text-[#f0c77c] text-sm font-bold hover:bg-[#c8964b] hover:text-[#1e1610] active:scale-[0.98] transition-all whitespace-nowrap shadow-sm"
                  >
                    {envidoLabel(call)}
                  </button>
                ))}
                {allowedTruco && (
                  <button
                    type="button"
                    onClick={() => onAction({ type: 'CALL_TRUCO', call: allowedTruco })}
                    className="min-h-[48px] sm:min-h-[44px] px-4 py-2.5 rounded-xl border-2 border-[#c8964b] bg-[#342419] text-[#f0c77c] text-sm font-bold hover:bg-[#c8964b] hover:text-[#1e1610] active:scale-[0.98] transition-all whitespace-nowrap shadow-sm"
                  >
                    {trucoLabel(allowedTruco)}
                  </button>
                )}
                {canFlor && (
                  <button
                    type="button"
                    onClick={() =>
                      onAction({
                        type: 'CALL_FLOR',
                        call: gameState.phase === 'AWAITING_FLOR' ? 'CONTRAFLOR' : 'FLOR',
                      })
                    }
                    className="col-span-2 sm:col-span-1 min-h-[48px] sm:min-h-[44px] px-4 py-2.5 rounded-xl bg-gradient-to-b from-[#b97331] to-[#985a22] border border-[#d69352] text-[#f3e9d2] text-sm font-bold hover:brightness-110 active:scale-[0.98] transition-all whitespace-nowrap shadow-md"
                  >
                    {gameState.phase === 'AWAITING_FLOR' ? t('contraflor') : t('flor')}
                  </button>
                )}
              </div>
            ) : (
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 w-full">
                <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2.5 w-full sm:w-auto">
                  {allowedTruco && (
                    <button
                      type="button"
                      onClick={() => onAction({ type: 'CALL_TRUCO', call: allowedTruco })}
                      className="quincho-btn-gold min-h-[50px] sm:min-h-[44px] px-5 py-3 rounded-xl text-sm font-bold active:scale-[0.98] transition-all whitespace-nowrap"
                    >
                      {trucoLabel(allowedTruco)}
                    </button>
                  )}

                  {allowedEnvidos.map((call) => (
                    <button
                      key={call}
                      type="button"
                      onClick={() => onAction({ type: 'CALL_ENVIDO', call })}
                      className="quincho-btn-leather min-h-[50px] sm:min-h-[44px] px-4 py-3 rounded-xl text-sm font-semibold hover:text-[#f0c77c] active:scale-[0.98] transition-all whitespace-nowrap"
                    >
                      {envidoLabel(call)}
                    </button>
                  ))}

                  {canFlor && (
                    <button
                      type="button"
                      onClick={() => onAction({ type: 'CALL_FLOR', call: 'FLOR' })}
                      className="min-h-[50px] sm:min-h-[44px] px-4 py-3 rounded-xl bg-gradient-to-b from-[#b97331] to-[#985a22] border border-[#d69352] text-[#f3e9d2] text-sm font-bold hover:brightness-110 active:scale-[0.98] transition-all whitespace-nowrap shadow-md"
                    >
                      {t('flor')}
                    </button>
                  )}

                  {!allowedTruco && allowedEnvidos.length === 0 && !canFlor && (
                    <span className="col-span-2 text-xs sm:text-sm text-[#bfa98c] py-2">
                      {isMyTurnToPlay
                        ? 'Elegí una carta de tu mano o arrastrala al paño.'
                        : 'Esperando jugada en la mesa...'}
                    </span>
                  )}
                </div>

                {isMyTurnToPlay && (
                  <button
                    type="button"
                    onClick={() => onAction({ type: 'GO_TO_DECK' })}
                    className="w-full sm:w-auto min-h-[48px] sm:min-h-[44px] px-4 py-2.5 rounded-xl border border-[#7d363e] bg-[#3f1c20]/80 text-rose-100 text-sm font-semibold hover:bg-[#542429] active:scale-[0.98] transition-all whitespace-nowrap shrink-0 shadow-sm"
                  >
                    {t('go_to_deck')}
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Desktop Right Sidebar: Real-Time Chat, Team Señas & Hand Log */}
        <aside className="hidden lg:flex lg:col-span-4 xl:col-span-3 quincho-panel rounded-2xl flex-col h-[620px] overflow-hidden">
          {renderChatContent()}
        </aside>
      </div>

      {/* Mobile Chat opens from compact icon button in top bar (never floating over cards) */}

      {/* Mobile Slide-Up Chat Bottom Sheet Drawer */}
      <AnimatePresence>
        {mobileChatOpen && (
          <div className="lg:hidden fixed inset-0 z-50 flex flex-col justify-end">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileChatOpen(false)}
              className="absolute inset-0 bg-black/65 backdrop-blur-xs"
            />
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', stiffness: 360, damping: 32 }}
              className="relative z-10 w-full h-[72vh] rounded-t-3xl bg-[#2c1f16] border-t border-[#c8964b]/50 flex flex-col shadow-2xl overflow-hidden"
            >
              <div className="w-10 h-1.5 rounded-full bg-[#5c4534] mx-auto my-2.5 shrink-0" />
              {renderChatContent()}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Abandon Match Confirmation Modal */}
      <AnimatePresence>
        {showAbandonConfirm && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 md:backdrop-blur-xs p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 6 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              className="w-full max-w-sm quincho-panel rounded-2xl overflow-hidden shadow-2xl"
              role="dialog"
              aria-modal="true"
              aria-labelledby="abandon-dialog-title"
            >
              <div className="guarda-pampa-thin border-b border-[#3f2e21]" aria-hidden="true" />
              <div className="p-5 sm:p-6">
                <h2
                  id="abandon-dialog-title"
                  className="font-display text-xl font-bold text-[#f3e9d2]"
                >
                  ¿Seguro que querés abandonar la partida?
                </h2>
                <p className="mt-2 text-xs sm:text-sm text-[#d6c5a7] leading-relaxed">
                  {isOffline
                    ? 'Se cerrará la partida actual y volverás al menú principal.'
                    : 'Si confirmás, saldrás definitivamente de la mesa y volverás al menú principal.'}
                </p>
                <div className="mt-5 flex items-center justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={() => setShowAbandonConfirm(false)}
                    className="quincho-btn-leather min-h-[42px] px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap"
                  >
                    Seguir jugando
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowAbandonConfirm(false);
                      onLeave();
                    }}
                    className="min-h-[42px] px-4 py-2 rounded-xl border border-[#a8434e] bg-gradient-to-b from-[#8b2f39] to-[#6d222b] text-[#f3e9d2] text-xs sm:text-sm font-bold hover:from-[#9d3742] hover:to-[#7c2731] active:scale-[0.98] transition-all whitespace-nowrap"
                  >
                    Sí, abandonar
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Match Ended Victory / Defeat Modal with Virtual Coin Reward & Social Sharing */}
      {gameState.phase === 'MATCH_ENDED' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 md:backdrop-blur-xs">
          <div className="w-full max-w-md quincho-panel rounded-2xl overflow-hidden shadow-2xl">
            <div className="guarda-pampa-strip border-b border-[#3f2e21]" aria-hidden="true" />
            <div className="p-6">
              <div className="text-xs text-[#c8964b] font-semibold">
                {gameState.mode} · {isOffline ? t('offline_ready') : 'Mesa Online'}
              </div>
              <h2 className="mt-1 font-display text-3xl font-bold text-[#f3e9d2]">
                {wonMatch ? t('victory') : t('defeat')}
              </h2>
              <p className="mt-2 text-sm text-[#d6c5a7]">
                Marcador final:{' '}
                <span className="font-mono tabular-nums font-semibold text-[#f3e9d2]">
                  {myScore} - {oppScore}
                </span>{' '}
                (a {gameState.targetPoints} puntos)
              </p>

              {/* Virtual Coin Reward Earned */}
              {lastMatchCoins !== null && (
                <div className="mt-4 flex items-center justify-between rounded-xl bg-[#241a13] border border-[#c8964b]/50 px-4 py-3">
                  <div className="flex items-center gap-2.5">
                    <Coins className="w-5 h-5 text-[#e1b164] shrink-0" />
                    <div>
                      <div className="text-sm font-bold text-[#f3e9d2] font-mono tabular-nums">
                        +{lastMatchCoins} monedas
                      </div>
                      <div className="text-[11px] text-[#bfa98c]">
                        {wonMatch ? 'Premio por victoria' : 'Recompensa por jugar'}
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-[11px] text-[#bfa98c]">Tu saldo</div>
                    <div className="text-sm font-bold font-mono tabular-nums text-[#e1b164]">
                      {coins}
                    </div>
                  </div>
                </div>
              )}

              <div className="mt-4 grid grid-cols-2 gap-3 py-3 border-y border-[#433123] text-xs">
                <div>
                  <div className="text-[#bfa98c]">{t('stat_envidos')}</div>
                  <div className="mt-0.5 font-mono tabular-nums text-lg font-semibold text-[#f3e9d2]">
                    {myTeam === 'A' ? gameState.stats.envidosWonA : gameState.stats.envidosWonB}
                  </div>
                </div>
                <div>
                  <div className="text-[#bfa98c]">{t('stat_trucos')}</div>
                  <div className="mt-0.5 font-mono tabular-nums text-lg font-semibold text-[#f3e9d2]">
                    {myTeam === 'A' ? gameState.stats.trucosWonA : gameState.stats.trucosWonB}
                  </div>
                </div>
              </div>

              {/* Social Sharing Integration */}
              <div className="mt-4 space-y-2">
                <div className="text-xs text-[#bfa98c]">{t('share_victory')}</div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => nativeShare({ title: 'Truco Porteño', text: shareMessage })}
                    className="quincho-btn-leather inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    Compartir
                  </button>
                  <a
                    href={buildWhatsAppShareUrl(shareMessage)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="quincho-btn-leather inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium hover:border-[#6ea36a]"
                  >
                    WhatsApp
                  </a>
                  <a
                    href={buildTwitterShareUrl(shareMessage)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="quincho-btn-leather inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium"
                  >
                    X / Twitter
                  </a>
                  <button
                    type="button"
                    onClick={() =>
                      downloadAchievementCardPng({
                        playerName: mySeat?.name || 'Jugador',
                        headline: wonMatch ? 'Victoria en el Paño' : 'Partida Disputada',
                        detail: `${gameState.mode} · Resultado ${myScore} a ${oppScore}`,
                        elo: playerElo,
                        badge: wonMatch ? '1E' : '7O',
                      })
                    }
                    className="quincho-btn-leather inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium text-[#e1b164]"
                  >
                    <Download className="w-3.5 h-3.5" />
                    {t('download_card')}
                  </button>
                </div>
              </div>

              <div className="mt-6 flex items-center gap-3">
                <button
                  type="button"
                  onClick={onRematch}
                  className="quincho-btn-gold flex-1 min-h-[46px] py-2.5 px-4 rounded-xl text-sm font-bold active:scale-[0.98] transition-all whitespace-nowrap"
                >
                  {t('play_again')}
                </button>
                <button
                  type="button"
                  onClick={onLeave}
                  className="quincho-btn-leather min-h-[46px] py-2.5 px-4 rounded-xl text-sm font-medium whitespace-nowrap"
                >
                  <Users className="w-4 h-4 inline mr-1.5" />
                  Lobby
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
