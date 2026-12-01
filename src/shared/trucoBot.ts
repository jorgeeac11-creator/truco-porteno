import {
  TrucoAction,
  TrucoGameState,
  calculateEnvidoPoints,
  canSeatCallEnvido,
  canSeatCallFlor,
  canSeatPlayCard,
  canSeatRespondCall,
  getAllowedEnvidoCalls,
  getAllowedTrucoCall,
  getCardTrucoPower,
  getFullPlayerCards,
} from './trucoEngine';

/**
 * Determines which bot seat (if any) needs to act right now.
 */
export function getActiveBotSeat(state: TrucoGameState): number | null {
  if (state.phase === 'HAND_ENDED' || state.phase === 'MATCH_ENDED') {
    return null;
  }

  if (
    (state.phase === 'AWAITING_ENVIDO' ||
      state.phase === 'AWAITING_TRUCO' ||
      state.phase === 'AWAITING_FLOR') &&
    state.pendingCall
  ) {
    const respondingTeam = state.pendingCall.respondingTeam;
    // Prefer a human on the responding team if one is connected; only let a bot respond if ALL seats on respondingTeam are bots
    const teamSeats = state.seats.filter((s) => s.team === respondingTeam);
    const hasHuman = teamSeats.some((s) => !s.isBot);
    if (hasHuman) return null;
    return teamSeats[0]?.seatIndex ?? null;
  }

  if (state.phase === 'PLAYING') {
    const current = state.seats[state.turnSeat];
    if (current?.isBot) {
      return current.seatIndex;
    }
  }

  return null;
}

/**
 * Heuristic Argentine Truco Bot AI for offline practice and online bot seats.
 */
export function decideBotAction(state: TrucoGameState, seatIndex: number): TrucoAction | null {
  const seat = state.seats[seatIndex];
  if (!seat) return null;

  const fullCards = getFullPlayerCards(seat);
  const envidoPts = calculateEnvidoPoints(fullCards);
  const handPowers = seat.hand.map((c) => ({ card: c, power: getCardTrucoPower(c) }));
  handPowers.sort((a, b) => a.power - b.power);

  const avgPower =
    handPowers.length > 0
      ? handPowers.reduce((acc, x) => acc + x.power, 0) / handPowers.length
      : 5;
  const maxPower = handPowers.length > 0 ? handPowers[handPowers.length - 1].power : 0;

  // 1. Responding to pending calls
  if (canSeatRespondCall(state, seatIndex) && state.pendingCall) {
    const pending = state.pendingCall;

    if (pending.kind === 'FLOR') {
      if (seat.hasFlor && !pending.isFalta && envidoPts >= 28 && Math.random() < 0.5) {
        return { type: 'CALL_FLOR', call: 'CONTRAFLOR' };
      }
      return { type: 'RESPOND_CALL', accept: seat.hasFlor };
    }

    if (pending.kind === 'ENVIDO') {
      if (canSeatCallFlor(state, seatIndex)) {
        return { type: 'CALL_FLOR', call: 'FLOR' };
      }
      const allowedRaises = getAllowedEnvidoCalls(state, seatIndex);
      if (envidoPts >= 31 && allowedRaises.includes('FALTA_ENVIDO') && Math.random() < 0.55) {
        return { type: 'CALL_ENVIDO', call: 'FALTA_ENVIDO' };
      }
      if (envidoPts >= 29 && allowedRaises.includes('REAL_ENVIDO') && Math.random() < 0.6) {
        return { type: 'CALL_ENVIDO', call: 'REAL_ENVIDO' };
      }
      if (envidoPts >= 27 && allowedRaises.includes('ENVIDO') && Math.random() < 0.45) {
        return { type: 'CALL_ENVIDO', call: 'ENVIDO' };
      }

      const threshold = pending.isFalta ? 29 : pending.acceptedPoints >= 4 ? 26 : 23;
      return { type: 'RESPOND_CALL', accept: envidoPts >= threshold };
    }

    if (pending.kind === 'TRUCO') {
      // Counter with Envido if strong Envido on first trick
      if (canSeatCallEnvido(state, seatIndex) && envidoPts >= 27) {
        return { type: 'CALL_ENVIDO', call: envidoPts >= 30 ? 'REAL_ENVIDO' : 'ENVIDO' };
      }
      const raiseCall = getAllowedTrucoCall(state, seatIndex);
      const wonFirst = state.trickWinners[0] === seat.team;

      if (raiseCall && ((maxPower >= 13 && avgPower >= 9) || (wonFirst && maxPower >= 12))) {
        if (Math.random() < 0.6) {
          return { type: 'CALL_TRUCO', call: raiseCall };
        }
      }

      const acceptScore =
        avgPower + (wonFirst ? 2.5 : 0) + (maxPower >= 12 ? 2 : 0) + (Math.random() * 2 - 1);
      const needed = pending.acceptedPoints === 2 ? 7.2 : pending.acceptedPoints === 3 ? 9.2 : 10.5;
      return { type: 'RESPOND_CALL', accept: acceptScore >= needed };
    }
  }

  // 2. Active turn during PLAYING
  if (!canSeatPlayCard(state, seatIndex)) return null;

  // Call Flor if we have it
  if (canSeatCallFlor(state, seatIndex)) {
    return { type: 'CALL_FLOR', call: 'FLOR' };
  }

  // Consider calling Envido on trick 0
  if (canSeatCallEnvido(state, seatIndex)) {
    if (envidoPts >= 31 && Math.random() < 0.4) {
      return { type: 'CALL_ENVIDO', call: 'REAL_ENVIDO' };
    }
    if (envidoPts >= 26 && Math.random() < 0.72) {
      return { type: 'CALL_ENVIDO', call: 'ENVIDO' };
    }
  }

  // Consider calling Truco / Retruco / Vale Cuatro
  const trucoCall = getAllowedTrucoCall(state, seatIndex);
  if (trucoCall) {
    const wonFirst = state.trickWinners[0] === seat.team;
    const strongHand =
      (state.trickIndex === 0 && maxPower >= 13 && avgPower >= 8.5) ||
      (state.trickIndex >= 1 && wonFirst && maxPower >= 10) ||
      (state.trickIndex === 2 && maxPower >= 11);
    const bluff = state.trickIndex === 2 && maxPower <= 4 && Math.random() < 0.14;
    if ((strongHand && Math.random() < 0.55) || bluff) {
      return { type: 'CALL_TRUCO', call: trucoCall };
    }
  }

  // Decide which card to play
  const currentTrick = state.tricks[state.trickIndex];
  if (currentTrick.length === 0) {
    // Leading the trick: play strongest on trick 0 if moderate, or medium card
    const chosen =
      state.trickIndex === 0 && handPowers.length === 3
        ? handPowers[1].card // save absolute highest or lowest strategically
        : handPowers[handPowers.length - 1].card;
    return { type: 'PLAY_CARD', cardId: chosen.id };
  }

  // Find highest opponent card currently on the trick
  let highestOppPower = -1;
  let highestAllyPower = -1;
  for (const play of currentTrick) {
    const p = getCardTrucoPower(play.card);
    if (play.team === seat.team) {
      if (p > highestAllyPower) highestAllyPower = p;
    } else {
      if (p > highestOppPower) highestOppPower = p;
    }
  }

  // If ally is already winning clearly in 2v2 / 3v3, play lowest card ("ir abajo")
  if (highestAllyPower > highestOppPower && highestAllyPower >= 10) {
    return { type: 'PLAY_CARD', cardId: handPowers[0].card.id };
  }

  // Find cheapest card that strictly beats highestOppPower ("matar con la justa")
  const winningCard = handPowers.find((h) => h.power > highestOppPower);
  if (winningCard) {
    return { type: 'PLAY_CARD', cardId: winningCard.card.id };
  }

  // Can we tie ("empardar") on trick 0?
  if (state.trickIndex === 0) {
    const tieCard = handPowers.find((h) => h.power === highestOppPower);
    if (tieCard) {
      return { type: 'PLAY_CARD', cardId: tieCard.card.id };
    }
  }

  // Cannot win trick: fold if hopelessly lost on last trick with Truco 0, else discard lowest card
  if (state.trickIndex === 2 && state.trucoLevel === 0 && handPowers[0].power < highestOppPower) {
    return { type: 'GO_TO_DECK' };
  }

  return { type: 'PLAY_CARD', cardId: handPowers[0].card.id };
}
