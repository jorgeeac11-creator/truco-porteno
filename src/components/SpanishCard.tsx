import React, { useId, useState } from 'react';
import { Card, Rank, Suit } from '../shared/trucoEngine';
import { DECK_PRICES, ExtendedDeckId } from '../lib/rewards';

export interface DeckThemeMeta {
  id: ExtendedDeckId;
  name: string;
  origin: string;
  description: string;
  price: number;
  backImage?: string;
}

export const DECK_THEMES: DeckThemeMeta[] = [
  {
    id: 'fileteado',
    name: 'Fileteado Porteño',
    origin: 'Buenos Aires · Edición Clásica',
    description: 'Dorso azul noche con filetes dorados de taller porteño y frente en cartulina marfil.',
    price: DECK_PRICES.fileteado,
    backImage: '/src/assets/images/deck_back_fileteado_1796152473257.jpg',
  },
  {
    id: 'clasico',
    name: 'Clásico de Bodegón',
    origin: 'Baraja Española Tradicional',
    description: 'Frente blanco nítido de máxima legibilidad con pinta tradicional y dorso reticulado.',
    price: DECK_PRICES.clasico,
  },
  {
    id: 'pampa',
    name: 'Guarda Pampa',
    origin: 'Llanura Pampeana · Textil',
    description: 'Trama geométrica borgoña y crema inspirada en telares criollos con marco artesanal.',
    price: DECK_PRICES.pampa,
    backImage: '/src/assets/images/deck_back_pampa_1796152474684.jpg',
  },
  {
    id: 'tango',
    name: 'Noche de Tango',
    origin: 'San Telmo · Alto Contraste',
    description: 'Estética nocturna en grafito mate y filigrana plateada para partidas largas.',
    price: DECK_PRICES.tango,
  },
  {
    id: 'oro_imperial',
    name: 'Sol de Mayo Oro',
    origin: 'Edición Coleccionista · Dorso Dorado',
    description: 'Dorso azul real con roseta solar grabada en oro viejo y frente de pergamino cálido.',
    price: DECK_PRICES.oro_imperial,
  },
  {
    id: 'malbec_club',
    name: 'Reserva Malbec',
    origin: 'Club de Mendoza · Terciopelo Borgoña',
    description: 'Dorso borgoña profundo con filigrana geométrica en latón y terminación artesanal.',
    price: DECK_PRICES.malbec_club,
  },
];

const SUIT_COLORS: Record<Suit, { main: string; deep: string; accent: string; gold: string; label: string }> = {
  espada: { main: '#1B3B82', deep: '#0E214F', accent: '#A8C9F8', gold: '#C8964B', label: 'Espada' },
  basto: { main: '#1C5E34', deep: '#0F381E', accent: '#8DD4A2', gold: '#B98334', label: 'Basto' },
  oro: { main: '#A65E14', deep: '#6B3808', accent: '#FDE08D', gold: '#D49B35', label: 'Oro' },
  copa: { main: '#A91E24', deep: '#691116', accent: '#F5A3A6', gold: '#C8964B', label: 'Copa' },
};

const TANGO_SUIT_COLORS: Record<Suit, { main: string; deep: string; accent: string; gold: string }> = {
  espada: { main: '#60A5FA', deep: '#1D4ED8', accent: '#DBEAFE', gold: '#E5B85B' },
  basto: { main: '#4ADE80', deep: '#15803D', accent: '#DCFCE7', gold: '#E5B85B' },
  oro: { main: '#FBBF24', deep: '#B45309', accent: '#FEF3C7', gold: '#FDE047' },
  copa: { main: '#F87171', deep: '#991B1B', accent: '#FEE2E2', gold: '#E5B85B' },
};

/**
 * Detailed classic Spanish deck suit engravings (Fournier / Baraja Española style)
 */
function ClassicSuitArt({
  suit,
  size = 24,
  darkFace = false,
  ornate = false,
  uidPrefix,
}: {
  suit: Suit;
  size?: number;
  darkFace?: boolean;
  ornate?: boolean;
  uidPrefix: string;
}) {
  const p = darkFace ? TANGO_SUIT_COLORS[suit] : SUIT_COLORS[suit];

  if (suit === 'espada') {
    const bladeId = `${uidPrefix}_eb`;
    const guardId = `${uidPrefix}_eg`;
    return (
      <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true" className="shrink-0 overflow-visible">
        <defs>
          <linearGradient id={bladeId} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor={p.deep} />
            <stop offset="48%" stopColor={p.main} />
            <stop offset="52%" stopColor={p.accent} />
            <stop offset="100%" stopColor={p.main} />
          </linearGradient>
          <linearGradient id={guardId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#F4CF6A" />
            <stop offset="55%" stopColor={p.gold} />
            <stop offset="100%" stopColor="#7C5113" />
          </linearGradient>
        </defs>
        {ornate && (
          <g opacity="0.72" fill="none" stroke={p.gold} strokeWidth="1.2">
            <path d="M9 12 C5 17 6 24 12 27" strokeLinecap="round" />
            <path d="M31 12 C35 17 34 24 28 27" strokeLinecap="round" />
            <circle cx="8" cy="17" r="1.1" fill={p.gold} />
            <circle cx="32" cy="17" r="1.1" fill={p.gold} />
          </g>
        )}
        {/* Toledo double-edged blade */}
        <path
          d="M20 2 L24.2 10.5 L22.8 25.5 L17.2 25.5 L15.8 10.5 Z"
          fill={`url(#${bladeId})`}
          stroke={p.deep}
          strokeWidth="0.9"
          strokeLinejoin="round"
        />
        {/* Central blood groove / fuller */}
        <line x1="20" y1="5.5" x2="20" y2="24.5" stroke={darkFace ? '#111827' : '#FFFFFF'} strokeWidth="0.9" opacity="0.65" />
        {/* Curved S-shaped Spanish gavilanes (crossguard) */}
        <path
          d="M9.5 23.8 C12.5 27.6 27.5 27.6 30.5 23.8 C31.5 22.6 32.5 24 31.3 25.8 C28.2 29.4 11.8 29.4 8.7 25.8 C7.5 24 8.5 22.6 9.5 23.8 Z"
          fill={`url(#${guardId})`}
          stroke="#6A430D"
          strokeWidth="0.8"
        />
        {/* Guard central medallion */}
        <circle cx="20" cy="26.5" r="2.3" fill="#B91C1C" stroke="#F4CF6A" strokeWidth="0.9" />
        {/* Spiraled leather grip */}
        <rect x="17.8" y="28.5" width="4.4" height="6.8" rx="1.2" fill="#5C2D12" stroke="#3B1B09" strokeWidth="0.7" />
        <path d="M18 30.2 L22 31.4 M18 32.3 L22 33.5" stroke="#D4A048" strokeWidth="0.9" />
        {/* Engraved brass pommel */}
        <circle cx="20" cy="36.6" r="2.6" fill={`url(#${guardId})`} stroke="#6A430D" strokeWidth="0.8" />
      </svg>
    );
  }

  if (suit === 'basto') {
    const woodId = `${uidPrefix}_bw`;
    return (
      <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true" className="shrink-0 overflow-visible">
        <defs>
          <linearGradient id={woodId} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor={p.deep} />
            <stop offset="38%" stopColor={p.main} />
            <stop offset="72%" stopColor="#2F855A" />
            <stop offset="100%" stopColor={p.deep} />
          </linearGradient>
        </defs>
        {/* Sprouting tiny Spanish deck oak leaves */}
        <path d="M14 14 C8.5 11.5 8 7.5 12.5 8.5 C14.5 9 15 11.5 14 14 Z" fill={p.main} stroke={p.deep} strokeWidth="0.7" />
        <path d="M26 20 C31.5 17 32 13 27.5 14 C25.5 14.5 25 17.5 26 20 Z" fill={p.main} stroke={p.deep} strokeWidth="0.7" />
        {ornate && (
          <path d="M13 26 C7.5 24 7 20 11.5 21 C13.5 21.5 14 24 13 26 Z" fill={p.main} stroke={p.deep} strokeWidth="0.7" />
        )}
        {/* Gnarled tapered wooden cudgel */}
        <path
          d="M17.2 4.5 C17.5 2.5 22.5 2.5 22.8 4.5 L25.6 32.5 C26 36.2 14 36.2 14.4 32.5 Z"
          fill={`url(#${woodId})`}
          stroke={p.deep}
          strokeWidth="1"
        />
        {/* Bark striations */}
        <path d="M18.6 7 L17.6 32 M21.8 9 L22.6 31" stroke="#A7F3D0" strokeWidth="0.7" opacity="0.4" />
        {/* Chopped branch knots with warm cream wood rings */}
        <ellipse cx="16.2" cy="13.5" rx="2.7" ry="1.8" transform="rotate(-18 16.2 13.5)" fill="#E7C98B" stroke={p.deep} strokeWidth="0.8" />
        <ellipse cx="23.8" cy="19.5" rx="2.8" ry="1.9" transform="rotate(16 23.8 19.5)" fill="#E7C98B" stroke={p.deep} strokeWidth="0.8" />
        <ellipse cx="16.5" cy="26.2" rx="2.9" ry="2" transform="rotate(-12 16.5 26.2)" fill="#E7C98B" stroke={p.deep} strokeWidth="0.8" />
        {/* Traditional red & gold ribbon band near top */}
        <path d="M16.2 9.5 Q20 11.2 23.8 9.5 L24 11.4 Q20 13 16 11.4 Z" fill="#B91C1C" stroke="#F4CF6A" strokeWidth="0.6" />
        {/* Bottom base oval */}
        <ellipse cx="20" cy="34.2" rx="5.4" ry="2.2" fill="#D9B36C" stroke={p.deep} strokeWidth="0.8" />
      </svg>
    );
  }

  if (suit === 'oro') {
    const goldId = `${uidPrefix}_og`;
    return (
      <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true" className="shrink-0 overflow-visible">
        <defs>
          <radialGradient id={goldId} cx="38%" cy="32%" r="68%">
            <stop offset="0%" stopColor="#FEF08A" />
            <stop offset="48%" stopColor="#F59E0B" />
            <stop offset="100%" stopColor="#92400E" />
          </radialGradient>
        </defs>
        {/* Outer beaded Spanish doubloon coin */}
        <circle cx="20" cy="20" r="15.2" fill={`url(#${goldId})`} stroke={p.deep} strokeWidth="1.3" />
        {/* Decorative milled edge ring */}
        <circle cx="20" cy="20" r="12.6" fill="none" stroke="#FEF9C3" strokeWidth="1" strokeDasharray="2 1.8" opacity="0.9" />
        {/* 8-point Sol de Mayo / Castilian rosette */}
        <path
          d="M20 8 L22.2 15.2 L28.5 11.5 L24.8 17.8 L32 20 L24.8 22.2 L28.5 28.5 L22.2 24.8 L20 32 L17.8 24.8 L11.5 28.5 L15.2 22.2 L8 20 L15.2 17.8 L11.5 11.5 L17.8 15.2 Z"
          fill="#B45309"
          opacity="0.72"
        />
        {/* Inner embossed medallion */}
        <circle cx="20" cy="20" r="6.4" fill="#FDE68A" stroke="#92400E" strokeWidth="1" />
        {ornate ? (
          /* Stylized Sol de Mayo center emblem for Ancho de Oros */
          <g fill="#92400E">
            <circle cx="18" cy="19" r="0.85" />
            <circle cx="22" cy="19" r="0.85" />
            <path d="M18 22 Q20 23.4 22 22" fill="none" stroke="#92400E" strokeWidth="0.9" strokeLinecap="round" />
          </g>
        ) : (
          <circle cx="20" cy="20" r="2.6" fill="#B45309" />
        )}
      </svg>
    );
  }

  // Copa — baroque Spanish chalice
  const cupId = `${uidPrefix}_cg`;
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true" className="shrink-0 overflow-visible">
      <defs>
        <linearGradient id={cupId} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor={p.deep} />
          <stop offset="35%" stopColor={p.main} />
          <stop offset="68%" stopColor={p.accent} />
          <stop offset="100%" stopColor={p.deep} />
        </linearGradient>
      </defs>
      {/* Flared upper chalice rim */}
      <ellipse cx="20" cy="7.5" rx="10.8" ry="2.6" fill="#F59E0B" stroke={p.deep} strokeWidth="0.9" />
      {/* Chalice bowl */}
      <path
        d="M9.5 7.8 C10 17.2 13.8 22 20 22 C26.2 22 30 17.2 30.5 7.8 Z"
        fill={`url(#${cupId})`}
        stroke={p.deep}
        strokeWidth="1"
      />
      {/* Embossed ornamental gold belt */}
      <path d="M11 12.6 Q20 15.2 29 12.6" fill="none" stroke="#FCD34D" strokeWidth="1.8" />
      <circle cx="20" cy="13.8" r="1.5" fill="#FEF08A" stroke={p.deep} strokeWidth="0.6" />
      {/* Gadrooned vertical flutes */}
      <path d="M14.5 14.5 Q16 19 18 21 M25.5 14.5 Q24 19 22 21" fill="none" stroke="#FEE2E2" strokeWidth="0.8" opacity="0.6" />
      {/* Baluster stem & central knop */}
      <rect x="17.8" y="21.5" width="4.4" height="9.2" fill="#D97706" stroke={p.deep} strokeWidth="0.8" />
      <ellipse cx="20" cy="25.8" rx="4.2" ry="2.2" fill="#FBBF24" stroke={p.deep} strokeWidth="0.8" />
      {/* Stepped pedestal base */}
      <path
        d="M11.5 31.2 C14.5 29.5 25.5 29.5 28.5 31.2 L31 35.4 C25 37 15 37 9 35.4 Z"
        fill={`url(#${cupId})`}
        stroke={p.deep}
        strokeWidth="1"
      />
      <path d="M12.5 33.4 Q20 35 27.5 33.4" fill="none" stroke="#FCD34D" strokeWidth="1.1" />
    </svg>
  );
}

/**
 * Rich Illustrated Spanish Court Figures: Sota (10), Caballo (11), Rey (12)
 */
function ClassicCourtIllustration({
  rank,
  suit,
  darkFace,
  size,
  uidPrefix,
}: {
  rank: Rank;
  suit: Suit;
  darkFace: boolean;
  size: 'sm' | 'md' | 'lg';
  uidPrefix: string;
}) {
  const p = darkFace ? TANGO_SUIT_COLORS[suit] : SUIT_COLORS[suit];
  const robeSecondary = suit === 'copa' || suit === 'oro' ? '#1E3A8A' : '#8F1D24';
  const dim =
    size === 'sm' ? { w: 42, h: 58 } : size === 'lg' ? { w: 74, h: 102 } : { w: 58, h: 80 };

  return (
    <div className="flex items-center justify-center">
      <svg
        width={dim.w}
        height={dim.h}
        viewBox="0 0 80 108"
        aria-hidden="true"
        className="overflow-visible"
      >
        {/* Classical Renaissance Arch Frame */}
        <path
          d="M8 98 L8 24 Q40 4 72 24 L72 98 Z"
          fill={darkFace ? 'rgba(212,160,72,0.08)' : 'rgba(212,160,72,0.12)'}
          stroke={p.gold}
          strokeWidth="1.2"
          opacity="0.85"
        />

        {rank === 12 ? (
          /* REY (12) — Bearded Spanish Monarch with Jeweled Crown & Royal Mantle */
          <g>
            {/* Crimson & gold royal cape */}
            <path d="M14 96 C15 66 25 56 40 56 C55 56 65 66 66 96 Z" fill={p.main} stroke={p.deep} strokeWidth="1.2" />
            {/* Ermine white & gold stole */}
            <path d="M26 57 L40 88 L54 57" fill="#FAF5E8" stroke="#B4792B" strokeWidth="1.1" />
            <path d="M32 62 L40 81 L48 62 Z" fill={robeSecondary} />
            <circle cx="32" cy="68" r="1.2" fill="#1C1917" />
            <circle cx="48" cy="68" r="1.2" fill="#1C1917" />
            <circle cx="35" cy="76" r="1.1" fill="#1C1917" />
            <circle cx="45" cy="76" r="1.1" fill="#1C1917" />
            {/* Royal collar */}
            <path d="M27 56 Q40 64 53 56" fill="none" stroke="#F59E0B" strokeWidth="3" strokeLinecap="round" />
            {/* Head */}
            <ellipse cx="40" cy="40" rx="12" ry="13.5" fill="#F1C39B" stroke="#8C5835" strokeWidth="1" />
            {/* Curly hair + noble royal beard */}
            <path d="M27 37 C25 46 31 56 40 57 C49 56 55 46 53 37 C50 45 45 48 40 48 C35 48 30 45 27 37 Z" fill="#5A3E2B" />
            <path d="M33 44 Q40 41 47 44 Q40 48 33 44 Z" fill="#462F20" />
            {/* Eyes & brows */}
            <circle cx="35.5" cy="38.5" r="1.4" fill="#1C1917" />
            <circle cx="44.5" cy="38.5" r="1.4" fill="#1C1917" />
            <path d="M32.5 35.5 Q35.5 34 38 35.5 M42 35.5 Q44.5 34 47.5 35.5" stroke="#462F20" strokeWidth="1.2" fill="none" />
            {/* Castilian Jeweled Crown */}
            <path
              d="M25 30 L28 16 L34.5 23 L40 12 L45.5 23 L52 16 L55 30 Z"
              fill="#F59E0B"
              stroke="#78350F"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            <rect x="25" y="28" width="30" height="4.2" rx="1.2" fill="#D97706" stroke="#78350F" strokeWidth="0.9" />
            <circle cx="40" cy="30.1" r="1.4" fill="#DC2626" />
            <circle cx="31" cy="30.1" r="1.1" fill="#2563EB" />
            <circle cx="49" cy="30.1" r="1.1" fill="#16A34A" />
          </g>
        ) : rank === 11 ? (
          /* CABALLO (11) — Rearing Spanish Charger Steed & Plumed Caballero Rider */
          <g>
            {/* Horse hindquarters & rearing body */}
            <path
              d="M15 95 C14 78 21 68 35 66 C48 64 56 54 58 41 C59 35 64 33 69 37 L72 44 L65 47 C62 49 61 56 61 65 C62 76 66 84 68 95 L56 95 L52 80 L30 82 L25 95 Z"
              fill="#FAF3E4"
              stroke="#6B4F3B"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            {/* Flowing chestnut mane */}
            <path d="M55 37 C50 42 49 50 53 56 C48 53 46 44 51 36 Z" fill="#7C3A1D" />
            {/* Bridle & eye */}
            <circle cx="64" cy="39" r="1.2" fill="#1C1917" />
            <path d="M59 41 L69 44" stroke="#B91C1C" strokeWidth="1.2" />
            {/* Ornamental Caparison saddlecloth */}
            <path d="M23 68 L50 64 L52 82 L22 83 Z" fill={p.main} stroke="#F59E0B" strokeWidth="1.3" />
            <path d="M26 74 L48 72" stroke="#FDE68A" strokeWidth="1.1" strokeDasharray="3 2" />
            {/* Caballero Rider Torso & Cape */}
            <path d="M22 66 C22 50 30 42 40 42 C48 42 52 50 51 65 Z" fill={robeSecondary} stroke="#1C1917" strokeWidth="1" />
            <path d="M16 58 Q24 44 33 48 L22 72 Z" fill={p.gold} opacity="0.9" />
            {/* Rider Head & Plumed Morion Helmet */}
            <circle cx="38" cy="33" r="8.5" fill="#F1C39B" stroke="#8C5835" strokeWidth="0.9" />
            <circle cx="40.5" cy="32.5" r="1.1" fill="#1C1917" />
            <path d="M28 29 C30 20 45 19 48 28 Z" fill="#334155" stroke="#0F172A" strokeWidth="1" />
            {/* Plume feather */}
            <path d="M35 21 C25 14 19 18 22 25 C25 22 30 22 35 21 Z" fill="#DC2626" />
          </g>
        ) : (
          /* SOTA (10) — Renaissance Page Boy with Plumed Beret & Puffed Tunic */
          <g>
            {/* Striped page tunic & puffed sleeves */}
            <path d="M18 96 L22 56 L58 56 L62 96 Z" fill={p.main} stroke={p.deep} strokeWidth="1.2" />
            <path d="M32 56 L32 96 M48 56 L48 96" stroke="#FDE68A" strokeWidth="1.8" opacity="0.75" />
            {/* Belt sash */}
            <rect x="20" y="74" width="40" height="5.5" fill={robeSecondary} stroke="#F59E0B" strokeWidth="0.9" />
            <rect x="36.5" y="73.5" width="7" height="6.5" rx="1" fill="#F59E0B" />
            {/* Ruffled white Renaissance collar */}
            <path
              d="M25 56 Q30 62 35 58 Q40 63 45 58 Q50 62 55 56 L50 51 L30 51 Z"
              fill="#FAF5E8"
              stroke="#B4792B"
              strokeWidth="0.9"
            />
            {/* Page Head & Hair */}
            <path d="M27 36 C25 46 28 52 33 52 L47 52 C52 52 55 46 53 36 Z" fill="#5C3A21" />
            <ellipse cx="40" cy="40" rx="11" ry="12" fill="#F4C7A1" stroke="#8C5835" strokeWidth="0.9" />
            <circle cx="36" cy="39" r="1.3" fill="#1C1917" />
            <circle cx="44" cy="39" r="1.3" fill="#1C1917" />
            <path d="M37 45 Q40 47.2 43 45" fill="none" stroke="#8C4834" strokeWidth="1.2" strokeLinecap="round" />
            {/* Velvet Renaissance Beret + Plume Feather */}
            <path
              d="M23 31 C24 19 42 15 56 23 C59 26 57 32 50 32 L26 32 Z"
              fill={robeSecondary}
              stroke="#F59E0B"
              strokeWidth="1.1"
            />
            <path d="M46 20 C56 11 66 13 62 21 C57 18 51 19 46 20 Z" fill="#F59E0B" />
          </g>
        )}

        {/* Suit Emblem Medallion cleanly tucked inside court arch */}
        <g transform="translate(46, 62)">
          <circle cx="14" cy="14" r="14" fill={darkFace ? '#1A191D' : '#FBF6EC'} stroke={p.gold} strokeWidth="1.25" />
          <g transform="translate(2.5, 2.5) scale(0.58)">
            <ClassicSuitArt suit={suit} size={40} darkFace={darkFace} uidPrefix={`${uidPrefix}_ce`} />
          </g>
        </g>
      </svg>
    </div>
  );
}

/**
 * Authentic Spanish deck pip coordinates (percentages inside the inner playfield)
 */
const PIP_LAYOUTS: Record<number, { x: number; y: number; flip?: boolean }[]> = {
  2: [
    { x: 50, y: 24 },
    { x: 50, y: 76, flip: true },
  ],
  3: [
    { x: 50, y: 20 },
    { x: 50, y: 50 },
    { x: 50, y: 80, flip: true },
  ],
  4: [
    { x: 30, y: 24 },
    { x: 70, y: 24 },
    { x: 30, y: 76, flip: true },
    { x: 70, y: 76, flip: true },
  ],
  5: [
    { x: 29, y: 22 },
    { x: 71, y: 22 },
    { x: 50, y: 50 },
    { x: 29, y: 78, flip: true },
    { x: 71, y: 78, flip: true },
  ],
  6: [
    { x: 30, y: 20 },
    { x: 70, y: 20 },
    { x: 30, y: 50 },
    { x: 70, y: 50 },
    { x: 30, y: 80, flip: true },
    { x: 70, y: 80, flip: true },
  ],
  7: [
    { x: 29, y: 19 },
    { x: 71, y: 19 },
    { x: 50, y: 35 },
    { x: 29, y: 51 },
    { x: 71, y: 51 },
    { x: 29, y: 81, flip: true },
    { x: 71, y: 81, flip: true },
  ],
};

interface SpanishCardProps {
  card?: Card;
  faceDown?: boolean;
  deckTheme?: ExtendedDeckId;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  playable?: boolean;
  disableHoverLift?: boolean;
  selected?: boolean;
  disabled?: boolean;
  onClick?: () => void;
  className?: string;
}

const SIZE_CLASSES = {
  xs: 'w-11 h-16 rounded-md',
  sm: 'w-16 h-24 rounded-lg',
  md: 'w-[84px] h-[126px] sm:w-24 sm:h-36 rounded-xl',
  lg: 'w-28 h-42 rounded-xl',
};

export const SpanishCard: React.FC<SpanishCardProps> = ({
  card,
  faceDown = false,
  deckTheme = 'fileteado',
  size = 'md',
  playable = false,
  disableHoverLift = false,
  selected = false,
  disabled = false,
  onClick,
  className = '',
}) => {
  const uidPrefix = useId().replace(/:/g, '');
  const [imgError, setImgError] = useState(false);
  const themeMeta = DECK_THEMES.find((d) => d.id === deckTheme) ?? DECK_THEMES[0];
  const sizeClass = SIZE_CLASSES[size];

  if (faceDown || !card) {
    return (
      <div
        className={`truco-card-surface relative overflow-hidden select-none border border-[#D4A048]/45 shadow-md ${sizeClass} ${className}`}
        aria-label="Carta boca abajo"
      >
        {themeMeta.backImage && !imgError ? (
          <img
            src={themeMeta.backImage}
            alt={`Dorso ${themeMeta.name}`}
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="w-full h-full object-cover"
          />
        ) : deckTheme === 'tango' ? (
          <div className="w-full h-full bg-[#17171A] p-1.5 flex items-center justify-center">
            <div className="w-full h-full rounded border border-zinc-400/50 bg-[radial-gradient(circle_at_center,_rgba(212,160,72,0.25),_transparent_70%)] flex items-center justify-center">
              <div className="w-6 h-6 rotate-45 border border-[#D4A048]/80 flex items-center justify-center">
                <div className="w-2.5 h-2.5 bg-[#D4A048]/70" />
              </div>
            </div>
          </div>
        ) : deckTheme === 'oro_imperial' ? (
          <div className="w-full h-full bg-[#122240] p-1.5 flex items-center justify-center">
            <div className="w-full h-full rounded border border-[#E5B85B]/80 bg-[radial-gradient(circle_at_center,_rgba(245,158,11,0.28)_0%,_rgba(18,34,64,0.96)_72%)] flex items-center justify-center relative overflow-hidden">
              <svg viewBox="0 0 60 90" className="w-full h-full p-1" aria-hidden="true">
                <rect x="3" y="3" width="54" height="84" rx="4" fill="none" stroke="#E5B85B" strokeWidth="1" strokeDasharray="3 2" opacity="0.7" />
                <circle cx="30" cy="45" r="14" fill="none" stroke="#F4CF6A" strokeWidth="1.2" />
                <path
                  d="M30 27 L32.5 39 L42 33 L36 42.5 L48 45 L36 47.5 L42 57 L32.5 51 L30 63 L27.5 51 L18 57 L24 47.5 L12 45 L24 42.5 L18 33 L27.5 39 Z"
                  fill="#E5B85B"
                  opacity="0.88"
                />
                <circle cx="30" cy="45" r="5" fill="#122240" stroke="#F4CF6A" strokeWidth="1" />
              </svg>
            </div>
          </div>
        ) : deckTheme === 'malbec_club' ? (
          <div className="w-full h-full bg-[#3D0F1E] p-1.5 flex items-center justify-center">
            <div className="w-full h-full rounded border border-[#E2B463]/75 bg-[repeating-linear-gradient(135deg,rgba(226,180,99,0.12)_0px,rgba(226,180,99,0.12)_2px,transparent_2px,transparent_7px)] flex items-center justify-center">
              <svg viewBox="0 0 60 90" className="w-full h-full p-1" aria-hidden="true">
                <rect x="4" y="4" width="52" height="82" rx="4" fill="none" stroke="#E2B463" strokeWidth="1.2" />
                <polygon points="30,18 46,45 30,72 14,45" fill="#5A142B" stroke="#E2B463" strokeWidth="1.3" />
                <polygon points="30,28 39,45 30,62 21,45" fill="none" stroke="#FDE68A" strokeWidth="0.9" />
                <circle cx="30" cy="45" r="3.5" fill="#E2B463" />
              </svg>
            </div>
          </div>
        ) : (
          <div className="w-full h-full bg-[#192844] p-1.5 flex items-center justify-center">
            <div className="w-full h-full rounded border border-[#D4A048]/70 bg-[repeating-linear-gradient(45deg,rgba(212,160,72,0.14)_0px,rgba(212,160,72,0.14)_2px,transparent_2px,transparent_6px)] flex items-center justify-center">
              <div className="w-5 h-5 rounded-full border border-[#D4A048] bg-[#881337]/80" />
            </div>
          </div>
        )}
      </div>
    );
  }

  const darkFace = deckTheme === 'tango';
  const palette = darkFace ? TANGO_SUIT_COLORS[card.suit] : SUIT_COLORS[card.suit];

  const faceBg =
    deckTheme === 'tango'
      ? 'bg-[#19171B] border-zinc-600/80'
      : deckTheme === 'pampa'
      ? 'bg-[#FAF3E6] border-[#7F2932]/45'
      : deckTheme === 'oro_imperial'
      ? 'bg-[#FDF6E4] border-[#C8964B]/75'
      : deckTheme === 'malbec_club'
      ? 'bg-[#FCF6EE] border-[#7F1D1D]/50'
      : deckTheme === 'fileteado'
      ? 'bg-[#FBF6EC] border-[#A87F43]/60'
      : 'bg-[#FDFBF7] border-[#B9A990]';

  const bgHex =
    darkFace
      ? '#19171B'
      : deckTheme === 'clasico'
      ? '#FDFBF7'
      : deckTheme === 'oro_imperial'
      ? '#FDF6E4'
      : deckTheme === 'pampa'
      ? '#FAF3E6'
      : '#FBF6EC';

  const isInteractive = Boolean(onClick) && !disabled;

  // Traditional Spanish deck "pinta" frame breaks: 0=Oro, 1=Copa, 2=Espada, 3=Basto
  const pintaBreaks =
    card.suit === 'oro' ? 0 : card.suit === 'copa' ? 1 : card.suit === 'espada' ? 2 : 3;

  const isAncho = card.rank === 1;
  const isCourt = card.rank >= 10;
  const showPipGrid = !isAncho && !isCourt && size !== 'xs';
  const pipPositions = PIP_LAYOUTS[card.rank] ?? [];
  const pipSize =
    size === 'sm'
      ? card.rank >= 6
        ? 11
        : 13
      : size === 'lg'
      ? card.rank >= 6
        ? 21
        : 24
      : card.rank >= 6
      ? 15
      : 18;

  const cornerRankClass =
    size === 'xs'
      ? 'text-[11px]'
      : size === 'sm'
      ? 'text-[11px]'
      : size === 'lg'
      ? 'text-base'
      : 'text-[13px] sm:text-[15px]';

  const cornerSuitSize = size === 'sm' ? 9 : size === 'lg' ? 13 : 11;

  const content = (
    <>
      {/* Inner classic Spanish pinta hairline frame */}
      <div
        className="absolute inset-[4px] rounded-[7px] pointer-events-none border"
        style={{
          borderColor: darkFace ? 'rgba(200,150,75,0.38)' : 'rgba(138,101,46,0.38)',
        }}
      >
        {pintaBreaks > 0 && size !== 'xs' && (
          <>
            <div className="absolute -top-[1.5px] left-1/2 -translate-x-1/2 flex gap-[3px]">
              {Array.from({ length: pintaBreaks }).map((_, i) => (
                <span
                  key={`t_${i}`}
                  className="block w-1.5 h-[3px]"
                  style={{ backgroundColor: bgHex }}
                />
              ))}
            </div>
            <div className="absolute -bottom-[1.5px] left-1/2 -translate-x-1/2 flex gap-[3px]">
              {Array.from({ length: pintaBreaks }).map((_, i) => (
                <span
                  key={`b_${i}`}
                  className="block w-1.5 h-[3px]"
                  style={{ backgroundColor: bgHex }}
                />
              ))}
            </div>
          </>
        )}
      </div>

      {/* Top-left crisp rank & mini suit */}
      <div className="absolute top-[6px] left-[6px] sm:top-[7px] sm:left-[7px] flex flex-col items-center gap-[1px] leading-none z-10">
        <span
          className={`font-display font-extrabold tabular-nums tracking-tight leading-none ${cornerRankClass}`}
          style={{ color: palette.main }}
        >
          {card.rank}
        </span>
        {size !== 'xs' && (
          <ClassicSuitArt
            suit={card.suit}
            size={cornerSuitSize}
            darkFace={darkFace}
            uidPrefix={`${uidPrefix}_tl`}
          />
        )}
      </div>

      {/* Center artwork: Ancho Hero, Classic Pip Layout (2–7), or Illustrated Court Figure (10–12) */}
      <div className="w-full h-full flex items-center justify-center relative">
        {isCourt && size !== 'xs' ? (
          <ClassicCourtIllustration
            rank={card.rank}
            suit={card.suit}
            darkFace={darkFace}
            size={size}
            uidPrefix={`${uidPrefix}_ct`}
          />
        ) : showPipGrid ? (
          <div className="relative w-[64%] h-[68%]">
            {pipPositions.map((pos, idx) => (
              <div
                key={idx}
                className="absolute -translate-x-1/2 -translate-y-1/2"
                style={{
                  left: `${pos.x}%`,
                  top: `${pos.y}%`,
                  transform: `translate(-50%, -50%) ${pos.flip ? 'rotate(180deg)' : ''}`,
                }}
              >
                <ClassicSuitArt
                  suit={card.suit}
                  size={pipSize}
                  darkFace={darkFace}
                  uidPrefix={`${uidPrefix}_p${idx}`}
                />
              </div>
            ))}
          </div>
        ) : (
          <ClassicSuitArt
            suit={card.suit}
            size={size === 'xs' ? 19 : size === 'sm' ? 30 : size === 'lg' ? 58 : 48}
            darkFace={darkFace}
            ornate={isAncho && size !== 'xs'}
            uidPrefix={`${uidPrefix}_an`}
          />
        )}
      </div>

      {/* Bottom-right inverted crisp rank & mini suit */}
      {size !== 'xs' && (
        <div className="absolute bottom-[6px] right-[6px] sm:bottom-[7px] sm:right-[7px] flex flex-col items-center gap-[1px] leading-none rotate-180 z-10">
          <span
            className={`font-display font-extrabold tabular-nums tracking-tight leading-none ${cornerRankClass}`}
            style={{ color: palette.main }}
          >
            {card.rank}
          </span>
          <ClassicSuitArt
            suit={card.suit}
            size={cornerSuitSize}
            darkFace={darkFace}
            uidPrefix={`${uidPrefix}_br`}
          />
        </div>
      )}
    </>
  );

  const baseClass = `truco-card-surface relative select-none border shadow-md transition-transform duration-150 ${sizeClass} ${faceBg} ${
    playable
      ? disableHoverLift
        ? 'cursor-grab active:cursor-grabbing md:hover:shadow-xl focus-visible:outline-2 focus-visible:outline-[#D4A048] focus-visible:outline-offset-2'
        : 'cursor-pointer hover:-translate-y-3 md:hover:shadow-xl focus-visible:outline-2 focus-visible:outline-[#D4A048] focus-visible:outline-offset-2'
      : ''
  } ${selected ? '-translate-y-3 ring-2 ring-[#D4A048]' : ''} ${
    disabled ? 'opacity-65 cursor-not-allowed' : ''
  } ${className}`;

  if (isInteractive) {
    return (
      <button
        type="button"
        onClick={onClick}
        className={`${baseClass} text-left`}
        aria-label={`${card.rank} de ${SUIT_COLORS[card.suit].label}`}
      >
        {content}
      </button>
    );
  }

  return (
    <div
      className={baseClass}
      aria-label={`${card.rank} de ${SUIT_COLORS[card.suit].label}`}
    >
      {content}
    </div>
  );
};
