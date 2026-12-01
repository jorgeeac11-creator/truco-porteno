import { DeckThemeId } from '../shared/trucoEngine';

export type ExtendedDeckId = DeckThemeId | 'oro_imperial' | 'malbec_club';
export type TableFeltId = 'verde_clasico' | 'borravino' | 'madera_bar' | 'azul_oscuro';

export interface TableFeltMeta {
  id: TableFeltId;
  name: string;
  origin: string;
  description: string;
  price: number;
  feltClass: string;
  railClass: string;
  accentHex: string;
  swatchBg: string;
}

export const TABLE_FELTS: TableFeltMeta[] = [
  {
    id: 'verde_clasico',
    name: 'Verde Oliva de Quincho',
    origin: 'Paño Criollo · Gratis',
    description: 'Paño verde oliva oscuro con trama fina de fieltro y marco de quebracho lustrada.',
    price: 0,
    feltClass: 'truco-felt-verde',
    railClass: 'truco-wood-rail',
    accentHex: '#c8964b',
    swatchBg: 'linear-gradient(135deg, #3d5a3b 0%, #243822 58%, #152214 100%)',
  },
  {
    id: 'borravino',
    name: 'Borravino Tradicional',
    origin: 'Estancia y Pulpería · Gratis',
    description: 'Fieltro borravino profundo de sobremesa criolla con borde de roble y bronce mate.',
    price: 0,
    feltClass: 'truco-felt-borravino',
    railClass: 'truco-wood-rail',
    accentHex: '#c8964b',
    swatchBg: 'linear-gradient(135deg, #6e2736 0%, #481822 58%, #2a0d13 100%)',
  },
  {
    id: 'madera_bar',
    name: 'Quebracho de Estancia',
    origin: 'Quincho Pampeano · Desbloqueable',
    description: 'Tablones de quebracho colorado y roble con veta rústica y filete de cobre.',
    price: 180,
    feltClass: 'truco-felt-madera',
    railClass: 'truco-rail-bar',
    accentHex: '#c8964b',
    swatchBg: 'linear-gradient(135deg, #724527 0%, #4e2f1b 55%, #2f1a0d 100%)',
  },
  {
    id: 'azul_oscuro',
    name: 'Paño Nocturno de Club',
    origin: 'Salón de Invierno · Desbloqueable',
    description: 'Terciopelo azul profundo de alta nitidez con marco oscuro de madera envejecida.',
    price: 240,
    feltClass: 'truco-felt-azul',
    railClass: 'truco-rail-navy',
    accentHex: '#c8964b',
    swatchBg: 'linear-gradient(135deg, #254060 0%, #15273e 58%, #0b1625 100%)',
  },
];

export const DECK_PRICES: Record<ExtendedDeckId, number> = {
  fileteado: 0,
  clasico: 0,
  pampa: 150,
  tango: 220,
  oro_imperial: 320,
  malbec_club: 400,
};

export interface RewardsWallet {
  coins: number;
  unlockedDecks: ExtendedDeckId[];
  unlockedFelts: TableFeltId[];
  activeDeck: ExtendedDeckId;
  activeFelt: TableFeltId;
  lastDailyBonusAt: number;
  tutorialBonusClaimed: boolean;
}

const WALLET_STORAGE_KEY = 'truco_porteno_wallet_v1';
const DAILY_BONUS_COOLDOWN_MS = 24 * 60 * 60 * 1000;
export const DAILY_BONUS_AMOUNT = 50;

export function createDefaultWallet(initialDeck: DeckThemeId = 'fileteado'): RewardsWallet {
  return {
    coins: 120,
    unlockedDecks: ['fileteado', 'clasico'],
    unlockedFelts: ['verde_clasico', 'borravino'],
    activeDeck: initialDeck === 'pampa' || initialDeck === 'tango' ? 'fileteado' : initialDeck,
    activeFelt: 'verde_clasico',
    lastDailyBonusAt: 0,
    tutorialBonusClaimed: false,
  };
}

export function loadRewardsWallet(fallbackDeck: DeckThemeId = 'fileteado'): RewardsWallet {
  try {
    const raw = localStorage.getItem(WALLET_STORAGE_KEY);
    if (!raw) return createDefaultWallet(fallbackDeck);
    const parsed = JSON.parse(raw) as Partial<RewardsWallet>;
    const defaults = createDefaultWallet(fallbackDeck);
    const unlockedDecks = Array.from(
      new Set<ExtendedDeckId>([
        'fileteado',
        'clasico',
        ...(Array.isArray(parsed.unlockedDecks) ? parsed.unlockedDecks : []),
      ])
    );
    const unlockedFelts = Array.from(
      new Set<TableFeltId>([
        'verde_clasico',
        'borravino',
        ...(Array.isArray(parsed.unlockedFelts) ? parsed.unlockedFelts : []),
      ])
    );
    const activeDeck =
      parsed.activeDeck && unlockedDecks.includes(parsed.activeDeck)
        ? parsed.activeDeck
        : defaults.activeDeck;
    const activeFelt =
      parsed.activeFelt && unlockedFelts.includes(parsed.activeFelt)
        ? parsed.activeFelt
        : defaults.activeFelt;

    return {
      coins: typeof parsed.coins === 'number' && parsed.coins >= 0 ? Math.floor(parsed.coins) : defaults.coins,
      unlockedDecks,
      unlockedFelts,
      activeDeck,
      activeFelt,
      lastDailyBonusAt: typeof parsed.lastDailyBonusAt === 'number' ? parsed.lastDailyBonusAt : 0,
      tutorialBonusClaimed: Boolean(parsed.tutorialBonusClaimed),
    };
  } catch {
    return createDefaultWallet(fallbackDeck);
  }
}

export function saveRewardsWallet(wallet: RewardsWallet): void {
  try {
    localStorage.setItem(WALLET_STORAGE_KEY, JSON.stringify(wallet));
  } catch {
    // ignore storage quota errors
  }
}

export function calculateMatchCoinReward(params: {
  won: boolean;
  isOffline: boolean;
  targetPoints: 15 | 30;
}): number {
  if (!params.won) return 15;
  const base = params.isOffline ? 60 : 100;
  return params.targetPoints === 30 ? base + 20 : base;
}

export function canClaimDailyBonus(wallet: RewardsWallet, now = Date.now()): boolean {
  return now - wallet.lastDailyBonusAt >= DAILY_BONUS_COOLDOWN_MS;
}

export function formatRemainingCooldown(wallet: RewardsWallet, now = Date.now()): string {
  const remaining = Math.max(0, DAILY_BONUS_COOLDOWN_MS - (now - wallet.lastDailyBonusAt));
  const hours = Math.floor(remaining / (60 * 60 * 1000));
  const mins = Math.floor((remaining % (60 * 60 * 1000)) / (60 * 1000));
  if (hours > 0) return `${hours}h ${mins}m`;
  return `${Math.max(1, mins)}m`;
}

export function isFirestoreDeckId(deck: ExtendedDeckId): deck is DeckThemeId {
  return deck === 'fileteado' || deck === 'pampa' || deck === 'clasico' || deck === 'tango';
}
