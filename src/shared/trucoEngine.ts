export type Suit = 'espada' | 'basto' | 'oro' | 'copa';
export type Rank = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 10 | 11 | 12;

export interface Card {
  id: string;
  suit: Suit;
  rank: Rank;
}

export type GameMode = '1v1' | '2v2' | '3v3';
export type TeamId = 'A' | 'B';
export type DeckThemeId = 'fileteado' | 'pampa' | 'clasico' | 'tango';

export type EnvidoCallType = 'ENVIDO' | 'REAL_ENVIDO' | 'FALTA_ENVIDO';
export type TrucoCallType = 'TRUCO' | 'RETRUCO' | 'VALE_CUATRO';
export type FlorCallType = 'FLOR' | 'CONTRAFLOR' | 'CONTRAFLOR_AL_RESTO';

export type HandPhase =
  | 'PLAYING'
  | 'AWAITING_ENVIDO'
  | 'AWAITING_FLOR'
  | 'AWAITING_TRUCO'
  | 'HAND_ENDED'
  | 'MATCH_ENDED';

export interface PlayerSeat {
  seatIndex: number;
  team: TeamId;
  id: string;
  name: string;
  photoURL?: string;
  isBot: boolean;
  connected: boolean;
  hand: Card[];
  playedCards: (Card | null)[]; // length 3, one per trick
  hasFlor: boolean;
  declaredFlor: boolean;
}

export interface PlayedTrickCard {
  seatIndex: number;
  team: TeamId;
  card: Card;
}

export interface PendingCall {
  kind: 'ENVIDO' | 'TRUCO' | 'FLOR';
  chain: (EnvidoCallType | TrucoCallType | FlorCallType)[];
  fromTeam: TeamId;
  fromSeat: number;
  respondingTeam: TeamId;
  previousPoints: number; // points awarded if declined
  acceptedPoints: number; // points awarded if accepted (or dynamic for Falta Envido)
  isFalta?: boolean;
}

export interface HandLogItem {
  id: string;
  timestamp: number;
  seatIndex?: number;
  actorName: string;
  action: string;
  detail?: string;
  team?: TeamId;
}

export interface MatchStatsDelta {
  envidosWonA: number;
  envidosWonB: number;
  trucosWonA: number;
  trucosWonB: number;
  floresWonA: number;
  floresWonB: number;
}

export interface TrucoGameState {
  matchId: string;
  mode: GameMode;
  targetPoints: 15 | 30;
  withFlor: boolean;
  scores: Record<TeamId, number>;
  seats: PlayerSeat[];
  manoSeat: number; // rotates every hand
  turnSeat: number;
  trickIndex: 0 | 1 | 2;
  tricks: PlayedTrickCard[][]; // 3 tricks
  trickWinners: (TeamId | 'TIE' | null)[];
  phase: HandPhase;
  pendingCall: PendingCall | null;
  trucoLevel: 0 | 1 | 2 | 3; // 0=none(1pt), 1=Truco(2pt), 2=Retruco(3pt), 3=ValeCuatro(4pt)
  trucoOwnerTeam: TeamId | null; // team holding "el quiero" (can raise next)
  envidoResolved: boolean;
  envidoDisabled: boolean; // disabled after trick 0 completes or Flor declared
  florResolved: boolean;
  lastBanner: {
    text: string;
    subtext?: string;
    team?: TeamId;
    id: string;
  } | null;
  winnerTeam: TeamId | null;
  handNumber: number;
  log: HandLogItem[];
  stats: MatchStatsDelta;
}

export type TrucoAction =
  | { type: 'PLAY_CARD'; cardId: string }
  | { type: 'CALL_ENVIDO'; call: EnvidoCallType }
  | { type: 'CALL_FLOR'; call: FlorCallType }
  | { type: 'CALL_TRUCO'; call: TrucoCallType }
  | { type: 'RESPOND_CALL'; accept: boolean }
  | { type: 'GO_TO_DECK' }
  | { type: 'NEXT_HAND' };

export const SUITS: Suit[] = ['espada', 'basto', 'oro', 'copa'];
export const RANKS: Rank[] = [1, 2, 3, 4, 5, 6, 7, 10, 11, 12];

export function createDeck(): Card[] {
  const deck: Card[] = [];
  for (const suit of SUITS) {
    for (const rank of RANKS) {
      deck.push({ id: `${rank}_${suit}`, suit, rank });
    }
  }
  return deck;
}

export function shuffleDeck(deck: Card[]): Card[] {
  const copy = [...deck];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Authentic Argentine Truco card hierarchy (14 = highest, 1 = lowest).
 */
export function getCardTrucoPower(card: Card): number {
  if (card.rank === 1 && card.suit === 'espada') return 14;
  if (card.rank === 1 && card.suit === 'basto') return 13;
  if (card.rank === 7 && card.suit === 'espada') return 12;
  if (card.rank === 7 && card.suit === 'oro') return 11;
  if (card.rank === 3) return 10;
  if (card.rank === 2) return 9;
  if (card.rank === 1 && (card.suit === 'oro' || card.suit === 'copa')) return 8;
  if (card.rank === 12) return 7;
  if (card.rank === 11) return 6;
  if (card.rank === 10) return 5;
  if (card.rank === 7 && (card.suit === 'copa' || card.suit === 'basto')) return 4;
  if (card.rank === 6) return 3;
  if (card.rank === 5) return 2;
  return 1; // 4s
}

export function getCardEnvidoValue(card: Card): number {
  return card.rank >= 10 ? 0 : card.rank;
}

export function hasFlor(cards: Card[]): boolean {
  if (cards.length < 3) return false;
  return cards[0].suit === cards[1].suit && cards[1].suit === cards[2].suit;
}

export function calculateEnvidoPoints(cards: Card[]): number {
  const bySuit: Record<Suit, number[]> = {
    espada: [],
    basto: [],
    oro: [],
    copa: [],
  };
  for (const c of cards) {
    bySuit[c.suit].push(getCardEnvidoValue(c));
  }
  let best = 0;
  for (const suit of SUITS) {
    const vals = bySuit[suit].sort((a, b) => b - a);
    if (vals.length >= 2) {
      const score = 20 + vals[0] + vals[1];
      if (score > best) best = score;
    } else if (vals.length === 1) {
      if (vals[0] > best) best = vals[0];
    }
  }
  return best;
}

export function calculateFlorPoints(cards: Card[]): number {
  if (!hasFlor(cards)) return 0;
  return 20 + cards.reduce((acc, c) => acc + getCardEnvidoValue(c), 0);
}

export function seatCountForMode(mode: GameMode): number {
  return mode === '1v1' ? 2 : mode === '2v2' ? 4 : 6;
}

export function otherTeam(team: TeamId): TeamId {
  return team === 'A' ? 'B' : 'A';
}

export function getFullPlayerCards(seat: PlayerSeat): Card[] {
  const played = seat.playedCards.filter((c): c is Card => c !== null);
  return [...seat.hand, ...played];
}

export function computeFaltaEnvidoPoints(state: TrucoGameState): number {
  const leaderScore = Math.max(state.scores.A, state.scores.B);
  const remaining = Math.max(1, state.targetPoints - leaderScore);
  return remaining;
}

function uid(): string {
  return `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export interface SeatInitInput {
  id: string;
  name: string;
  photoURL?: string;
  isBot: boolean;
  team?: TeamId;
}

export function createInitialMatch(params: {
  matchId: string;
  mode: GameMode;
  targetPoints: 15 | 30;
  withFlor: boolean;
  players: SeatInitInput[];
}): TrucoGameState {
  const count = seatCountForMode(params.mode);
  const seats: PlayerSeat[] = [];

  for (let i = 0; i < count; i++) {
    const p = params.players[i];
    const team: TeamId = i % 2 === 0 ? 'A' : 'B';
    seats.push({
      seatIndex: i,
      team,
      id: p?.id ?? `bot_${i}`,
      name: p?.name ?? `Bot ${i + 1}`,
      photoURL: p?.photoURL,
      isBot: p?.isBot ?? true,
      connected: true,
      hand: [],
      playedCards: [null, null, null],
      hasFlor: false,
      declaredFlor: false,
    });
  }

  const baseState: TrucoGameState = {
    matchId: params.matchId,
    mode: params.mode,
    targetPoints: params.targetPoints,
    withFlor: params.withFlor,
    scores: { A: 0, B: 0 },
    seats,
    manoSeat: 0,
    turnSeat: 0,
    trickIndex: 0,
    tricks: [[], [], []],
    trickWinners: [null, null, null],
    phase: 'PLAYING',
    pendingCall: null,
    trucoLevel: 0,
    trucoOwnerTeam: null,
    envidoResolved: false,
    envidoDisabled: false,
    florResolved: false,
    lastBanner: null,
    winnerTeam: null,
    handNumber: 0,
    log: [],
    stats: {
      envidosWonA: 0,
      envidosWonB: 0,
      trucosWonA: 0,
      trucosWonB: 0,
      floresWonA: 0,
      floresWonB: 0,
    },
  };

  return dealNewHand(baseState, true);
}

export function dealNewHand(state: TrucoGameState, isFirstHand = false): TrucoGameState {
  const count = state.seats.length;
  const nextMano = isFirstHand ? 0 : (state.manoSeat + 1) % count;
  const deck = shuffleDeck(createDeck());
  const seats: PlayerSeat[] = state.seats.map((seat, idx) => {
    const hand = deck.slice(idx * 3, idx * 3 + 3);
    return {
      ...seat,
      hand,
      playedCards: [null, null, null],
      hasFlor: state.withFlor && hasFlor(hand),
      declaredFlor: false,
    };
  });

  const handNumber = state.handNumber + 1;
  return {
    ...state,
    seats,
    manoSeat: nextMano,
    turnSeat: nextMano,
    trickIndex: 0,
    tricks: [[], [], []],
    trickWinners: [null, null, null],
    phase: 'PLAYING',
    pendingCall: null,
    trucoLevel: 0,
    trucoOwnerTeam: null,
    envidoResolved: false,
    envidoDisabled: false,
    florResolved: false,
    handNumber,
    lastBanner: {
      id: uid(),
      text: `Mano #${handNumber}`,
      subtext: `Mano: ${seats[nextMano].name}`,
      team: seats[nextMano].team,
    },
    log: [
      ...state.log.slice(-24),
      {
        id: uid(),
        timestamp: Date.now(),
        actorName: seats[nextMano].name,
        action: `Mano #${handNumber}`,
        detail: 'Se repartieron las cartas',
        team: seats[nextMano].team,
      },
    ],
  };
}

function awardPoints(state: TrucoGameState, team: TeamId, pts: number): TrucoGameState {
  const nextScore = Math.min(state.targetPoints, state.scores[team] + pts);
  const scores: Record<TeamId, number> = {
    ...state.scores,
    [team]: nextScore,
  };
  if (nextScore >= state.targetPoints) {
    return {
      ...state,
      scores,
      phase: 'MATCH_ENDED',
      winnerTeam: team,
      pendingCall: null,
    };
  }
  return {
    ...state,
    scores,
  };
}

function getSeatOrderFromMano(state: TrucoGameState): number[] {
  const count = state.seats.length;
  const order: number[] = [];
  for (let i = 0; i < count; i++) {
    order.push((state.manoSeat + i) % count);
  }
  return order;
}

export function canSeatCallEnvido(state: TrucoGameState, seatIndex: number): boolean {
  if (state.envidoResolved || state.envidoDisabled) return false;
  if (state.trickIndex > 0) return false;
  if (state.phase === 'PLAYING') {
    if (state.turnSeat !== seatIndex) return false;
    // In Argentine Truco, Envido is called during the first trick before your team plays its last card
    const seat = state.seats[seatIndex];
    if (seat.playedCards[0] !== null) return false;
    return true;
  }
  if (state.phase === 'AWAITING_ENVIDO' && state.pendingCall) {
    const seat = state.seats[seatIndex];
    if (seat.team !== state.pendingCall.respondingTeam) return false;
    if (state.pendingCall.isFalta) return false;
    return true;
  }
  // Envido is first! If Truco was called on trick 0 before Envido was resolved, responding team can counter with Envido!
  if (
    state.phase === 'AWAITING_TRUCO' &&
    state.pendingCall &&
    state.trucoLevel === 0 &&
    state.trickIndex === 0 &&
    !state.envidoResolved &&
    !state.envidoDisabled
  ) {
    const seat = state.seats[seatIndex];
    return seat.team === state.pendingCall.respondingTeam;
  }
  return false;
}

export function getAllowedEnvidoCalls(state: TrucoGameState, seatIndex: number): EnvidoCallType[] {
  if (!canSeatCallEnvido(state, seatIndex)) return [];
  if (state.phase === 'PLAYING' || state.phase === 'AWAITING_TRUCO') {
    return ['ENVIDO', 'REAL_ENVIDO', 'FALTA_ENVIDO'];
  }
  if (state.phase === 'AWAITING_ENVIDO' && state.pendingCall) {
    const chain = state.pendingCall.chain as EnvidoCallType[];
    const last = chain[chain.length - 1];
    if (last === 'FALTA_ENVIDO') return [];
    if (last === 'REAL_ENVIDO') return ['FALTA_ENVIDO'];
    // last === 'ENVIDO'
    const envidoCount = chain.filter((c) => c === 'ENVIDO').length;
    if (envidoCount === 1) {
      return ['ENVIDO', 'REAL_ENVIDO', 'FALTA_ENVIDO'];
    }
    return ['REAL_ENVIDO', 'FALTA_ENVIDO'];
  }
  return [];
}

export function canSeatCallFlor(state: TrucoGameState, seatIndex: number): boolean {
  if (!state.withFlor || state.florResolved) return false;
  if (state.trickIndex > 0) return false;
  const seat = state.seats[seatIndex];
  if (!seat.hasFlor) return false;
  if (state.phase === 'PLAYING') {
    return state.turnSeat === seatIndex && seat.playedCards[0] === null;
  }
  if (state.phase === 'AWAITING_ENVIDO' && state.pendingCall) {
    return seat.team === state.pendingCall.respondingTeam;
  }
  if (state.phase === 'AWAITING_FLOR' && state.pendingCall) {
    return seat.team === state.pendingCall.respondingTeam && !state.pendingCall.isFalta;
  }
  return false;
}

export function getAllowedTrucoCall(state: TrucoGameState, seatIndex: number): TrucoCallType | null {
  const seat = state.seats[seatIndex];
  if (state.phase === 'PLAYING') {
    if (state.turnSeat !== seatIndex) return null;
    if (state.trucoLevel === 0) return 'TRUCO';
    if (state.trucoLevel === 1 && state.trucoOwnerTeam === seat.team) return 'RETRUCO';
    if (state.trucoLevel === 2 && state.trucoOwnerTeam === seat.team) return 'VALE_CUATRO';
    return null;
  }
  if (state.phase === 'AWAITING_TRUCO' && state.pendingCall) {
    if (seat.team !== state.pendingCall.respondingTeam) return null;
    const currentCall = state.pendingCall.chain[state.pendingCall.chain.length - 1] as TrucoCallType;
    if (currentCall === 'TRUCO') return 'RETRUCO';
    if (currentCall === 'RETRUCO') return 'VALE_CUATRO';
    return null;
  }
  return null;
}

export function canSeatRespondCall(state: TrucoGameState, seatIndex: number): boolean {
  if (!state.pendingCall) return false;
  if (state.phase !== 'AWAITING_ENVIDO' && state.phase !== 'AWAITING_TRUCO' && state.phase !== 'AWAITING_FLOR') {
    return false;
  }
  const seat = state.seats[seatIndex];
  return seat.team === state.pendingCall.respondingTeam;
}

export function canSeatPlayCard(state: TrucoGameState, seatIndex: number): boolean {
  if (state.phase !== 'PLAYING') return false;
  if (state.turnSeat !== seatIndex) return false;
  return state.seats[seatIndex].hand.length > 0;
}

function evaluateTrickWinner(trick: PlayedTrickCard[]): { winnerTeam: TeamId | 'TIE'; winningSeat: number } {
  let maxPower = -1;
  let winningTeams = new Set<TeamId>();
  let winningSeat = trick[0].seatIndex;

  for (const play of trick) {
    const power = getCardTrucoPower(play.card);
    if (power > maxPower) {
      maxPower = power;
      winningTeams = new Set([play.team]);
      winningSeat = play.seatIndex;
    } else if (power === maxPower) {
      winningTeams.add(play.team);
    }
  }

  if (winningTeams.size > 1) {
    return { winnerTeam: 'TIE', winningSeat: trick[0].seatIndex };
  }
  const winnerTeam = Array.from(winningTeams)[0];
  return { winnerTeam, winningSeat };
}

function checkHandOutcome(
  trickWinners: (TeamId | 'TIE' | null)[],
  manoTeam: TeamId
): TeamId | null {
  const [t0, t1, t2] = trickWinners;
  if (t0 === null) return null;

  // After trick 2 (index 1)
  if (t1 !== null && t2 === null) {
    if (t0 === 'TIE' && t1 !== 'TIE') return t1;
    if (t0 !== 'TIE' && t1 === 'TIE') return t0;
    if (t0 !== 'TIE' && t1 === t0) return t0;
    return null; // need trick 3
  }

  // After trick 3 (index 2)
  if (t2 !== null) {
    if (t2 !== 'TIE') return t2;
    // Trick 3 is TIE (Parda)
    if (t0 !== 'TIE') return t0;
    if (t1 !== 'TIE' && t1 !== null) return t1;
    return manoTeam; // All 3 ties -> Mano wins
  }

  return null;
}

function trucoPointsForLevel(level: 0 | 1 | 2 | 3): number {
  return level === 0 ? 1 : level === 1 ? 2 : level === 2 ? 3 : 4;
}

function resolveEnvidoShowdown(state: TrucoGameState, acceptedPoints: number): TrucoGameState {
  const order = getSeatOrderFromMano(state);
  let bestTeam: TeamId = state.seats[order[0]].team;
  let bestScore = -1;
  let bestSeatName = state.seats[order[0]].name;
  let teamABest = -1;
  let teamBBest = -1;

  for (const seatIdx of order) {
    const seat = state.seats[seatIdx];
    const pts = calculateEnvidoPoints(getFullPlayerCards(seat));
    if (seat.team === 'A' && pts > teamABest) teamABest = pts;
    if (seat.team === 'B' && pts > teamBBest) teamBBest = pts;
    // Strictly greater so ties are won by Mano (earlier in seat order)
    if (pts > bestScore) {
      bestScore = pts;
      bestTeam = seat.team;
      bestSeatName = seat.name;
    }
  }

  const nextStats = {
    ...state.stats,
    envidosWonA: state.stats.envidosWonA + (bestTeam === 'A' ? 1 : 0),
    envidosWonB: state.stats.envidosWonB + (bestTeam === 'B' ? 1 : 0),
  };

  let next = awardPoints(
    {
      ...state,
      envidoResolved: true,
      pendingCall: null,
      phase: 'PLAYING',
      stats: nextStats,
      lastBanner: {
        id: uid(),
        text: `Envido: ${bestScore} (${bestSeatName})`,
        subtext: `+${acceptedPoints} pts · Nosotros ${teamABest} vs Ellos ${teamBBest}`,
        team: bestTeam,
      },
      log: [
        ...state.log.slice(-24),
        {
          id: uid(),
          timestamp: Date.now(),
          actorName: bestSeatName,
          action: `Ganó el Envido (${bestScore})`,
          detail: `+${acceptedPoints} pts (A: ${teamABest} · B: ${teamBBest})`,
          team: bestTeam,
        },
      ],
    },
    bestTeam,
    acceptedPoints
  );

  return next;
}

export function applyTrucoAction(
  state: TrucoGameState,
  seatIndex: number,
  action: TrucoAction
): { state: TrucoGameState; error?: string } {
  if (seatIndex < 0 || seatIndex >= state.seats.length) {
    return { state, error: 'Asiento inválido' };
  }

  const seat = state.seats[seatIndex];

  if (action.type === 'NEXT_HAND') {
    if (state.phase !== 'HAND_ENDED') {
      return { state, error: 'La mano todavía no terminó' };
    }
    return { state: dealNewHand(state, false) };
  }

  if (state.phase === 'MATCH_ENDED' || state.phase === 'HAND_ENDED') {
    return { state, error: 'La mano ya finalizó' };
  }

  if (action.type === 'PLAY_CARD') {
    if (!canSeatPlayCard(state, seatIndex)) {
      return { state, error: 'No es tu turno para jugar una carta' };
    }
    const cardIdx = seat.hand.findIndex((c) => c.id === action.cardId);
    if (cardIdx === -1) {
      return { state, error: 'Carta no encontrada en tu mano' };
    }
    const card = seat.hand[cardIdx];
    const newHand = [...seat.hand];
    newHand.splice(cardIdx, 1);

    const newPlayed = [...seat.playedCards];
    newPlayed[state.trickIndex] = card;

    const newSeats = state.seats.map((s, idx) =>
      idx === seatIndex ? { ...s, hand: newHand, playedCards: newPlayed } : s
    );

    const newTricks = state.tricks.map((tr, idx) =>
      idx === state.trickIndex ? [...tr, { seatIndex, team: seat.team, card }] : tr
    );

    let nextState: TrucoGameState = {
      ...state,
      seats: newSeats,
      tricks: newTricks,
      log: [
        ...state.log.slice(-24),
        {
          id: uid(),
          timestamp: Date.now(),
          seatIndex,
          actorName: seat.name,
          action: `Jugó ${card.rank} de ${card.suit}`,
          team: seat.team,
        },
      ],
    };

    const currentTrick = newTricks[state.trickIndex];
    const count = state.seats.length;

    // Trick complete?
    if (currentTrick.length === count) {
      const { winnerTeam, winningSeat } = evaluateTrickWinner(currentTrick);
      const nextTrickWinners = [...state.trickWinners];
      nextTrickWinners[state.trickIndex] = winnerTeam;

      const manoTeam = state.seats[state.manoSeat].team;
      const handWinner = checkHandOutcome(nextTrickWinners, manoTeam);

      if (handWinner) {
        const pts = trucoPointsForLevel(state.trucoLevel);
        const nextStats = {
          ...nextState.stats,
          trucosWonA: nextState.stats.trucosWonA + (handWinner === 'A' ? 1 : 0),
          trucosWonB: nextState.stats.trucosWonB + (handWinner === 'B' ? 1 : 0),
        };
        const afterAward = awardPoints(
          {
            ...nextState,
            trickWinners: nextTrickWinners,
            envidoDisabled: true,
            phase: 'HAND_ENDED',
            stats: nextStats,
            lastBanner: {
              id: uid(),
              text: handWinner === 'A' ? 'Mano para Nosotros' : 'Mano para Ellos',
              subtext: `+${pts} ${pts === 1 ? 'punto' : 'puntos'}`,
              team: handWinner,
            },
            log: [
              ...nextState.log.slice(-24),
              {
                id: uid(),
                timestamp: Date.now(),
                actorName: handWinner === 'A' ? 'Nosotros' : 'Ellos',
                action: `Ganó la mano (+${pts} pts)`,
                team: handWinner,
              },
            ],
          },
          handWinner,
          pts
        );
        return { state: afterAward };
      }

      // Move to next trick
      const nextTrickIdx = Math.min(2, state.trickIndex + 1) as 0 | 1 | 2;
      const nextTurnSeat = winnerTeam === 'TIE' ? state.manoSeat : winningSeat;
      return {
        state: {
          ...nextState,
          trickWinners: nextTrickWinners,
          trickIndex: nextTrickIdx,
          turnSeat: nextTurnSeat,
          envidoDisabled: true,
          lastBanner: {
            id: uid(),
            text:
              winnerTeam === 'TIE'
                ? `Parda en ${state.trickIndex === 0 ? 'Primera' : 'Segunda'}`
                : `${winnerTeam === 'A' ? 'Nosotros' : 'Ellos'} gana ${state.trickIndex === 0 ? 'Primera' : 'Segunda'}`,
            subtext: `Sale ${newSeats[nextTurnSeat].name}`,
            team: winnerTeam === 'TIE' ? undefined : winnerTeam,
          },
        },
      };
    }

    // Next seat in clockwise order
    const nextSeat = (seatIndex + 1) % count;
    return {
      state: {
        ...nextState,
        turnSeat: nextSeat,
      },
    };
  }

  if (action.type === 'CALL_ENVIDO') {
    const allowed = getAllowedEnvidoCalls(state, seatIndex);
    if (!allowed.includes(action.call)) {
      return { state, error: 'No podés cantar ese Envido ahora' };
    }
    const existingChain =
      state.phase === 'AWAITING_ENVIDO' && state.pendingCall
        ? (state.pendingCall.chain as EnvidoCallType[])
        : [];
    const chain: EnvidoCallType[] = [...existingChain, action.call];
    const prevPoints =
      state.phase === 'AWAITING_ENVIDO' && state.pendingCall
        ? state.pendingCall.acceptedPoints
        : 1;
    const isFalta = action.call === 'FALTA_ENVIDO';
    const addPts = action.call === 'ENVIDO' ? 2 : action.call === 'REAL_ENVIDO' ? 3 : 0;
    const acceptedPoints = isFalta
      ? computeFaltaEnvidoPoints(state)
      : (state.phase === 'AWAITING_ENVIDO' && state.pendingCall
          ? state.pendingCall.acceptedPoints
          : 0) + addPts;

    const callLabel =
      action.call === 'ENVIDO'
        ? '¡Envido!'
        : action.call === 'REAL_ENVIDO'
        ? '¡Real Envido!'
        : '¡Falta Envido!';

    return {
      state: {
        ...state,
        phase: 'AWAITING_ENVIDO',
        pendingCall: {
          kind: 'ENVIDO',
          chain,
          fromTeam: seat.team,
          fromSeat: seatIndex,
          respondingTeam: otherTeam(seat.team),
          previousPoints: prevPoints,
          acceptedPoints,
          isFalta,
        },
        lastBanner: {
          id: uid(),
          text: callLabel,
          subtext: `${seat.name} canta · ${isFalta ? `${acceptedPoints} pts (Falta)` : `${acceptedPoints} pts en juego`}`,
          team: seat.team,
        },
        log: [
          ...state.log.slice(-24),
          {
            id: uid(),
            timestamp: Date.now(),
            seatIndex,
            actorName: seat.name,
            action: callLabel,
            team: seat.team,
          },
        ],
      },
    };
  }

  if (action.type === 'CALL_FLOR') {
    if (!canSeatCallFlor(state, seatIndex)) {
      return { state, error: 'No tenés Flor disponible para cantar' };
    }

    const updatedSeats = state.seats.map((s, idx) =>
      idx === seatIndex ? { ...s, declaredFlor: true } : s
    );
    const opponentHasFlor = updatedSeats.some((s) => s.team !== seat.team && s.hasFlor);

    if (state.phase === 'AWAITING_FLOR' && state.pendingCall) {
      // Contraflor!
      const isAlResto = action.call === 'CONTRAFLOR_AL_RESTO';
      const acceptedPoints = isAlResto ? computeFaltaEnvidoPoints(state) : 6;
      const callLabel = isAlResto ? '¡Contraflor al Resto!' : '¡Contraflor!';
      return {
        state: {
          ...state,
          seats: updatedSeats,
          envidoDisabled: true,
          phase: 'AWAITING_FLOR',
          pendingCall: {
            kind: 'FLOR',
            chain: [...state.pendingCall.chain, action.call],
            fromTeam: seat.team,
            fromSeat: seatIndex,
            respondingTeam: otherTeam(seat.team),
            previousPoints: 4,
            acceptedPoints,
            isFalta: isAlResto,
          },
          lastBanner: {
            id: uid(),
            text: callLabel,
            subtext: `${seat.name} responde con Flor`,
            team: seat.team,
          },
        },
      };
    }

    // Immediate Flor if opponent doesn't have Flor
    if (!opponentHasFlor) {
      const nextStats = {
        ...state.stats,
        floresWonA: state.stats.floresWonA + (seat.team === 'A' ? 1 : 0),
        floresWonB: state.stats.floresWonB + (seat.team === 'B' ? 1 : 0),
      };
      const florPts = calculateFlorPoints(getFullPlayerCards(seat));
      const next = awardPoints(
        {
          ...state,
          seats: updatedSeats,
          florResolved: true,
          envidoDisabled: true,
          envidoResolved: true,
          pendingCall: null,
          phase: 'PLAYING',
          stats: nextStats,
          lastBanner: {
            id: uid(),
            text: `¡Flor! (${florPts})`,
            subtext: `${seat.name} suma +3 puntos`,
            team: seat.team,
          },
          log: [
            ...state.log.slice(-24),
            {
              id: uid(),
              timestamp: Date.now(),
              seatIndex,
              actorName: seat.name,
              action: `Cantó Flor (${florPts}) · +3 pts`,
              team: seat.team,
            },
          ],
        },
        seat.team,
        3
      );
      return { state: next };
    }

    return {
      state: {
        ...state,
        seats: updatedSeats,
        envidoDisabled: true,
        phase: 'AWAITING_FLOR',
        pendingCall: {
          kind: 'FLOR',
          chain: ['FLOR'],
          fromTeam: seat.team,
          fromSeat: seatIndex,
          respondingTeam: otherTeam(seat.team),
          previousPoints: 3,
          acceptedPoints: 6,
        },
        lastBanner: {
          id: uid(),
          text: '¡Flor!',
          subtext: `${seat.name} canta Flor`,
          team: seat.team,
        },
      },
    };
  }

  if (action.type === 'CALL_TRUCO') {
    const allowed = getAllowedTrucoCall(state, seatIndex);
    if (allowed !== action.call) {
      return { state, error: 'No podés cantar ese nivel de Truco ahora' };
    }

    const prevPts = action.call === 'TRUCO' ? 1 : action.call === 'RETRUCO' ? 2 : 3;
    const accPts = action.call === 'TRUCO' ? 2 : action.call === 'RETRUCO' ? 3 : 4;
    const label =
      action.call === 'TRUCO'
        ? '¡Truco!'
        : action.call === 'RETRUCO'
        ? '¡Quiero Retruco!'
        : '¡Quiero Vale Cuatro!';

    // If countering an existing Truco call with Retruco/Vale Cuatro, accept previous level implicitly
    const updatedLevel: 0 | 1 | 2 | 3 =
      action.call === 'TRUCO' ? 0 : action.call === 'RETRUCO' ? 1 : 2;

    return {
      state: {
        ...state,
        phase: 'AWAITING_TRUCO',
        trucoLevel: updatedLevel,
        pendingCall: {
          kind: 'TRUCO',
          chain: [action.call],
          fromTeam: seat.team,
          fromSeat: seatIndex,
          respondingTeam: otherTeam(seat.team),
          previousPoints: prevPts,
          acceptedPoints: accPts,
        },
        lastBanner: {
          id: uid(),
          text: label,
          subtext: `${seat.name} desafía por ${accPts} puntos`,
          team: seat.team,
        },
        log: [
          ...state.log.slice(-24),
          {
            id: uid(),
            timestamp: Date.now(),
            seatIndex,
            actorName: seat.name,
            action: label,
            team: seat.team,
          },
        ],
      },
    };
  }

  if (action.type === 'RESPOND_CALL') {
    if (!canSeatRespondCall(state, seatIndex) || !state.pendingCall) {
      return { state, error: 'No te corresponde responder ahora' };
    }

    const pending = state.pendingCall;

    if (pending.kind === 'ENVIDO') {
      if (action.accept) {
        return { state: resolveEnvidoShowdown(state, pending.acceptedPoints) };
      } else {
        const nextStats = {
          ...state.stats,
          envidosWonA: state.stats.envidosWonA + (pending.fromTeam === 'A' ? 1 : 0),
          envidosWonB: state.stats.envidosWonB + (pending.fromTeam === 'B' ? 1 : 0),
        };
        const next = awardPoints(
          {
            ...state,
            envidoResolved: true,
            pendingCall: null,
            phase: 'PLAYING',
            stats: nextStats,
            lastBanner: {
              id: uid(),
              text: 'No Quiero (Envido)',
              subtext: `${pending.fromTeam === 'A' ? 'Nosotros' : 'Ellos'} suma +${pending.previousPoints} pts`,
              team: pending.fromTeam,
            },
            log: [
              ...state.log.slice(-24),
              {
                id: uid(),
                timestamp: Date.now(),
                seatIndex,
                actorName: seat.name,
                action: `No quiso el Envido (+${pending.previousPoints} pts rival)`,
                team: seat.team,
              },
            ],
          },
          pending.fromTeam,
          pending.previousPoints
        );
        return { state: next };
      }
    }

    if (pending.kind === 'FLOR') {
      if (action.accept) {
        // Showdown of Flores
        const order = getSeatOrderFromMano(state);
        let bestTeam = pending.fromTeam;
        let bestScore = -1;
        let bestName = '';
        for (const sIdx of order) {
          const s = state.seats[sIdx];
          if (!s.hasFlor) continue;
          const pts = calculateFlorPoints(getFullPlayerCards(s));
          if (pts > bestScore) {
            bestScore = pts;
            bestTeam = s.team;
            bestName = s.name;
          }
        }
        const next = awardPoints(
          {
            ...state,
            florResolved: true,
            envidoDisabled: true,
            envidoResolved: true,
            pendingCall: null,
            phase: 'PLAYING',
            stats: {
              ...state.stats,
              floresWonA: state.stats.floresWonA + (bestTeam === 'A' ? 1 : 0),
              floresWonB: state.stats.floresWonB + (bestTeam === 'B' ? 1 : 0),
            },
            lastBanner: {
              id: uid(),
              text: `Flor ganadora: ${bestScore} (${bestName})`,
              subtext: `+${pending.acceptedPoints} puntos`,
              team: bestTeam,
            },
          },
          bestTeam,
          pending.acceptedPoints
        );
        return { state: next };
      } else {
        const next = awardPoints(
          {
            ...state,
            florResolved: true,
            envidoDisabled: true,
            envidoResolved: true,
            pendingCall: null,
            phase: 'PLAYING',
            lastBanner: {
              id: uid(),
              text: 'Con Flor me achico',
              subtext: `+${pending.previousPoints} puntos`,
              team: pending.fromTeam,
            },
          },
          pending.fromTeam,
          pending.previousPoints
        );
        return { state: next };
      }
    }

    if (pending.kind === 'TRUCO') {
      if (action.accept) {
        const call = pending.chain[pending.chain.length - 1] as TrucoCallType;
        const nextLevel: 1 | 2 | 3 = call === 'TRUCO' ? 1 : call === 'RETRUCO' ? 2 : 3;
        return {
          state: {
            ...state,
            phase: 'PLAYING',
            pendingCall: null,
            trucoLevel: nextLevel,
            trucoOwnerTeam: seat.team, // team that accepted holds "el quiero"
            envidoDisabled: true,
            lastBanner: {
              id: uid(),
              text: '¡Quiero!',
              subtext: `Mano por ${trucoPointsForLevel(nextLevel)} puntos`,
              team: seat.team,
            },
            log: [
              ...state.log.slice(-24),
              {
                id: uid(),
                timestamp: Date.now(),
                seatIndex,
                actorName: seat.name,
                action: `¡Quiero! (${trucoPointsForLevel(nextLevel)} pts)`,
                team: seat.team,
              },
            ],
          },
        };
      } else {
        // Declined Truco -> caller wins previousPoints and hand ends
        const nextStats = {
          ...state.stats,
          trucosWonA: state.stats.trucosWonA + (pending.fromTeam === 'A' ? 1 : 0),
          trucosWonB: state.stats.trucosWonB + (pending.fromTeam === 'B' ? 1 : 0),
        };
        const next = awardPoints(
          {
            ...state,
            phase: 'HAND_ENDED',
            pendingCall: null,
            stats: nextStats,
            lastBanner: {
              id: uid(),
              text: 'No Quiero',
              subtext: `${pending.fromTeam === 'A' ? 'Nosotros' : 'Ellos'} suma +${pending.previousPoints} pts`,
              team: pending.fromTeam,
            },
            log: [
              ...state.log.slice(-24),
              {
                id: uid(),
                timestamp: Date.now(),
                seatIndex,
                actorName: seat.name,
                action: `No quiso (+${pending.previousPoints} pts rival)`,
                team: seat.team,
              },
            ],
          },
          pending.fromTeam,
          pending.previousPoints
        );
        return { state: next };
      }
    }
  }

  if (action.type === 'GO_TO_DECK') {
    if (state.phase !== 'PLAYING' || state.turnSeat !== seatIndex) {
      return { state, error: 'Solo podés irte al mazo en tu turno' };
    }
    const winner = otherTeam(seat.team);
    const extraForNoEnvido =
      state.trickIndex === 0 && !state.envidoResolved && !state.envidoDisabled && state.trucoLevel === 0
        ? 1
        : 0;
    const pts = trucoPointsForLevel(state.trucoLevel) + extraForNoEnvido;
    const next = awardPoints(
      {
        ...state,
        phase: 'HAND_ENDED',
        pendingCall: null,
        lastBanner: {
          id: uid(),
          text: `${seat.name} se fue al mazo`,
          subtext: `${winner === 'A' ? 'Nosotros' : 'Ellos'} suma +${pts} ${pts === 1 ? 'punto' : 'puntos'}`,
          team: winner,
        },
        log: [
          ...state.log.slice(-24),
          {
            id: uid(),
            timestamp: Date.now(),
            seatIndex,
            actorName: seat.name,
            action: `Se fue al mazo (+${pts} pts rival)`,
            team: seat.team,
          },
        ],
      },
      winner,
      pts
    );
    return { state: next };
  }

  return { state, error: 'Acción no reconocida' };
}

/**
 * Sanitize game state for a specific seat so opponents' unplayed cards cannot be inspected.
 */
export function sanitizeStateForSeat(state: TrucoGameState, viewerSeatIndex: number): TrucoGameState {
  const revealAll = state.phase === 'HAND_ENDED' || state.phase === 'MATCH_ENDED';
  return {
    ...state,
    seats: state.seats.map((seat) => {
      if (revealAll || seat.seatIndex === viewerSeatIndex) {
        return seat;
      }
      return {
        ...seat,
        hand: seat.hand.map((_, idx) => ({
          id: `hidden_${seat.seatIndex}_${idx}`,
          suit: 'espada',
          rank: 4,
        })),
        hasFlor: seat.declaredFlor ? seat.hasFlor : false,
      };
    }),
  };
}
