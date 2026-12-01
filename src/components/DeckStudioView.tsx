import React, { useState } from 'react';
import { Check, Coins, Gift, Lock, Unlock } from 'lucide-react';
import { Card } from '../shared/trucoEngine';
import {
  DAILY_BONUS_AMOUNT,
  ExtendedDeckId,
  RewardsWallet,
  TABLE_FELTS,
  TableFeltId,
  canClaimDailyBonus,
  formatRemainingCooldown,
} from '../lib/rewards';
import { DECK_THEMES, SpanishCard } from './SpanishCard';
import { TranslationKey } from '../i18n/translations';
import { soundFx } from '../lib/sound';

const SHOWCASE_CARDS: Card[] = [
  { id: '1_espada', rank: 1, suit: 'espada' },
  { id: '7_oro', rank: 7, suit: 'oro' },
  { id: '10_copa', rank: 10, suit: 'copa' },
  { id: '11_basto', rank: 11, suit: 'basto' },
  { id: '12_oro', rank: 12, suit: 'oro' },
];

interface DeckStudioViewProps {
  wallet: RewardsWallet;
  onSelectDeck: (deck: ExtendedDeckId) => void;
  onUnlockDeck: (deck: ExtendedDeckId, price: number) => void;
  onSelectFelt: (felt: TableFeltId) => void;
  onUnlockFelt: (felt: TableFeltId, price: number) => void;
  onClaimDailyBonus: () => void;
  t: (key: TranslationKey) => string;
}

export const DeckStudioView: React.FC<DeckStudioViewProps> = ({
  wallet,
  onSelectDeck,
  onUnlockDeck,
  onSelectFelt,
  onUnlockFelt,
  onClaimDailyBonus,
  t,
}) => {
  const [previewBack, setPreviewBack] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  const activeFeltMeta =
    TABLE_FELTS.find((f) => f.id === wallet.activeFelt) ?? TABLE_FELTS[0];
  const activeDeckMeta =
    DECK_THEMES.find((d) => d.id === wallet.activeDeck) ?? DECK_THEMES[0];
  const dailyReady = canClaimDailyBonus(wallet);

  const showToast = (msg: string) => {
    setFeedbackMsg(msg);
    setTimeout(() => {
      setFeedbackMsg((curr) => (curr === msg ? null : curr));
    }, 2800);
  };

  const handleUnlockDeckClick = (id: ExtendedDeckId, name: string, price: number) => {
    if (wallet.coins < price) {
      showToast(`Te faltan ${price - wallet.coins} monedas. ¡Ganá partidas para sumar!`);
      return;
    }
    onUnlockDeck(id, price);
    soundFx.playChipTick();
    showToast(`¡Desbloqueaste "${name}" y quedó equipado!`);
  };

  const handleUnlockFeltClick = (id: TableFeltId, name: string, price: number) => {
    if (wallet.coins < price) {
      showToast(`Te faltan ${price - wallet.coins} monedas. ¡Ganá partidas para sumar!`);
      return;
    }
    onUnlockFelt(id, price);
    soundFx.playChipTick();
    showToast(`¡Desbloqueaste el paño "${name}"!`);
  };

  const handleClaimDaily = () => {
    if (!dailyReady) return;
    onClaimDailyBonus();
    soundFx.playChipTick();
    showToast(`¡Sumaste +${DAILY_BONUS_AMOUNT} monedas por volver al bodegón!`);
  };

  return (
    <section className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-8">
      {/* Header + Virtual Coin Wallet & Daily Bonus */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 border-b border-[#433123] pb-6">
        <div className="max-w-2xl">
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#f3e9d2]">
            Mazos y Paños de Mesa
          </h1>
          <p className="mt-2 text-sm sm:text-base text-[#bfa98c] leading-relaxed">
            Ganá partidas online u offline para juntar monedas virtuales y desbloquear dorsos exclusivos y mesas de quincho.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          {/* Coin Balance */}
          <div className="quincho-panel flex items-center gap-2.5 px-4 py-2.5 rounded-xl border-[#c8964b]/50">
            <Coins className="w-5 h-5 text-[#e1b164] shrink-0" aria-hidden="true" />
            <div>
              <div className="text-[11px] text-[#bfa98c] leading-none">Tus monedas</div>
              <div className="font-mono tabular-nums text-lg font-bold text-[#f3e9d2] leading-tight">
                {wallet.coins}
              </div>
            </div>
          </div>

          {/* Daily Reward Button (hook ready for future Play Store rewarded ads) */}
          <button
            type="button"
            onClick={handleClaimDaily}
            disabled={!dailyReady}
            className={`inline-flex items-center gap-2 px-4 py-3 min-h-[46px] rounded-xl text-xs sm:text-sm font-semibold transition-all whitespace-nowrap ${
              dailyReady
                ? 'quincho-btn-gold active:scale-[0.98]'
                : 'bg-[#261b13] text-[#9c876c] border border-[#433123] cursor-not-allowed'
            }`}
          >
            <Gift className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>
              {dailyReady
                ? `Bono diario +${DAILY_BONUS_AMOUNT}`
                : `Próximo bono en ${formatRemainingCooldown(wallet)}`}
            </span>
          </button>
        </div>
      </div>

      {/* Inline Feedback Notice */}
      {feedbackMsg && (
        <div className="quincho-panel rounded-xl border-[#c8964b]/60 px-4 py-3 text-sm text-[#f3e9d2] flex items-center justify-between gap-3">
          <span>{feedbackMsg}</span>
          <span className="font-mono text-xs text-[#e1b164] tabular-nums shrink-0">
            Saldo: {wallet.coins}
          </span>
        </div>
      )}

      {/* Live Table + Deck Showcase Preview */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs sm:text-sm text-[#d6c5a7]">
            Vista previa en vivo ·{' '}
            <strong className="text-[#f3e9d2]">{activeDeckMeta.name}</strong>
            <span aria-hidden="true"> / </span>
            <strong className="text-[#c8964b]">{activeFeltMeta.name}</strong>
          </div>

          <div className="flex items-center gap-1 p-1 rounded-xl bg-[#261b13] border border-[#4a3728] shrink-0">
            <button
              type="button"
              onClick={() => setPreviewBack(false)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-all whitespace-nowrap ${
                !previewBack ? 'quincho-btn-gold' : 'text-[#bfa98c] hover:text-[#f3e9d2]'
              }`}
            >
              Frente clásico
            </button>
            <button
              type="button"
              onClick={() => setPreviewBack(true)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-all whitespace-nowrap ${
                previewBack ? 'quincho-btn-gold' : 'text-[#bfa98c] hover:text-[#f3e9d2]'
              }`}
            >
              Dorso del mazo
            </button>
          </div>
        </div>

        <div className={`${activeFeltMeta.railClass} rounded-2xl p-3`}>
          <div
            className={`${activeFeltMeta.feltClass} rounded-xl border border-[#c8964b]/35 p-5 sm:p-8 flex flex-col items-center gap-4`}
          >
            <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-5">
              <SpanishCard faceDown deckTheme={wallet.activeDeck} size="md" />
              {SHOWCASE_CARDS.map((card) => (
                <SpanishCard
                  key={card.id}
                  card={card}
                  faceDown={previewBack}
                  deckTheme={wallet.activeDeck}
                  size="md"
                />
              ))}
            </div>
            <div className="text-xs text-[#f3e9d2]/85 text-center">
              Naipes españoles ilustrados: Ancho de Espadas, 7 de Oro, Sota, Caballo y Rey.
            </div>
          </div>
        </div>
      </div>

      {/* Section 1: Unlockable Table Felts (Paños de Mesa) */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-display text-2xl font-bold text-[#f3e9d2]">Paños de Mesa</h2>
          <span className="text-xs text-[#bfa98c]">
            Victoria online +100 monedas · Victoria offline +60 monedas · Jugar +15 monedas
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {TABLE_FELTS.map((felt) => {
            const isUnlocked = wallet.unlockedFelts.includes(felt.id);
            const isSelected = wallet.activeFelt === felt.id;
            const canAfford = wallet.coins >= felt.price;

            return (
              <div
                key={felt.id}
                className={`quincho-panel rounded-2xl p-5 transition-colors flex flex-col justify-between gap-4 ${
                  isSelected
                    ? '!border-[#c8964b]'
                    : 'hover:!border-[#6c513b]'
                }`}
              >
                <div>
                  {/* Felt surface swatch preview */}
                  <div
                    className="h-24 rounded-xl border border-[#f3e9d2]/15 mb-4 shadow-inner flex items-end justify-between p-3"
                    style={{ background: felt.swatchBg }}
                  >
                    <span className="text-xs font-medium text-[#f3e9d2] drop-shadow">
                      {felt.origin}
                    </span>
                    {!isUnlocked && (
                      <span className="inline-flex items-center gap-1 text-xs font-mono font-bold text-[#f5d08a] drop-shadow">
                        <Lock className="w-3.5 h-3.5" />
                        {felt.price}
                      </span>
                    )}
                  </div>

                  <h3 className="font-display text-lg font-bold text-[#f3e9d2]">{felt.name}</h3>
                  <p className="mt-1.5 text-sm text-[#d6c5a7] leading-relaxed">
                    {felt.description}
                  </p>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-[#433123]">
                  <span className="text-xs font-mono tabular-nums text-[#bfa98c]">
                    {felt.price === 0 ? 'Gratis' : `${felt.price} monedas`}
                  </span>

                  {isUnlocked ? (
                    <button
                      type="button"
                      onClick={() => onSelectFelt(felt.id)}
                      className={`inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-xl text-xs font-semibold transition-all whitespace-nowrap ${
                        isSelected
                          ? 'quincho-btn-mate'
                          : 'quincho-btn-gold active:scale-[0.98]'
                      }`}
                    >
                      {isSelected && <Check className="w-3.5 h-3.5" />}
                      {isSelected ? 'En uso' : 'Usar paño'}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleUnlockFeltClick(felt.id, felt.name, felt.price)}
                      className={`inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-xl text-xs font-semibold transition-all whitespace-nowrap ${
                        canAfford
                          ? 'quincho-btn-gold active:scale-[0.98]'
                          : 'quincho-btn-leather text-[#bfa98c]'
                      }`}
                    >
                      {canAfford ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                      Desbloquear ({felt.price})
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Section 2: Unlockable Card Decks & Backs */}
      <div className="space-y-4">
        <h2 className="font-display text-2xl font-bold text-[#f3e9d2]">
          Dorsos y Mazos de Cartas
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {DECK_THEMES.map((theme) => {
            const isUnlocked = wallet.unlockedDecks.includes(theme.id);
            const isSelected = theme.id === wallet.activeDeck;
            const canAfford = wallet.coins >= theme.price;

            return (
              <div
                key={theme.id}
                className={`quincho-panel rounded-2xl p-6 transition-colors flex flex-col justify-between gap-5 ${
                  isSelected
                    ? '!border-[#c8964b]'
                    : 'hover:!border-[#6c513b]'
                }`}
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <div className="text-xs text-[#bfa98c]">{theme.origin}</div>
                    <h3 className="mt-1 font-display text-xl font-bold text-[#f3e9d2]">
                      {theme.name}
                    </h3>
                    <p className="mt-2 text-sm text-[#d6c5a7] leading-relaxed">
                      {theme.description}
                    </p>
                  </div>

                  <div className="flex items-center -space-x-6 shrink-0 pt-1">
                    <div className="-rotate-6">
                      <SpanishCard faceDown deckTheme={theme.id} size="sm" />
                    </div>
                    <div className="rotate-6">
                      <SpanishCard
                        card={{ id: '12_espada', rank: 12, suit: 'espada' }}
                        deckTheme={theme.id}
                        size="sm"
                      />
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-4 border-t border-[#433123]">
                  <span className="text-xs font-mono tabular-nums text-[#bfa98c]">
                    {theme.price === 0
                      ? 'Gratis · 40 naipes'
                      : isUnlocked
                      ? 'Desbloqueado · 40 naipes'
                      : `${theme.price} monedas`}
                  </span>

                  {isUnlocked ? (
                    <button
                      type="button"
                      onClick={() => onSelectDeck(theme.id)}
                      className={`inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-xl text-xs font-semibold transition-all whitespace-nowrap ${
                        isSelected
                          ? 'quincho-btn-mate'
                          : 'quincho-btn-gold active:scale-[0.98]'
                      }`}
                    >
                      {isSelected && <Check className="w-3.5 h-3.5" />}
                      {isSelected ? t('deck_active') : t('deck_select')}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleUnlockDeckClick(theme.id, theme.name, theme.price)}
                      className={`inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-xl text-xs font-semibold transition-all whitespace-nowrap ${
                        canAfford
                          ? 'quincho-btn-gold active:scale-[0.98]'
                          : 'quincho-btn-leather text-[#bfa98c]'
                      }`}
                    >
                      {canAfford ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                      Desbloquear ({theme.price})
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
