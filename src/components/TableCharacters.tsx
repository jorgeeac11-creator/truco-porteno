import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Card } from '../shared/trucoEngine';
import { ExtendedDeckId } from '../lib/rewards';
import { SpanishCard } from './SpanishCard';

export type OpponentMood = 'neutral' | 'thinking' | 'calling' | 'happy';

interface OpponentCharacterProps {
  name: string;
  teamLabel: string;
  cards: Card[];
  revealCards: boolean;
  deckTheme: ExtendedDeckId;
  isTurn: boolean;
  mood: OpponentMood;
  speechText: string | null;
  isThrowing: boolean;
}

/**
 * Illustrated Argentine café opponent seated centered across the 2.5D table,
 * complete with idle breathing, expressive eyebrows/mouth, speech bubble on calls,
 * both SVG hands cradling their remaining cards, and an animated reach-forward throw.
 */
export const OpponentCharacter: React.FC<OpponentCharacterProps> = ({
  name,
  teamLabel,
  cards,
  revealCards,
  deckTheme,
  isTurn,
  mood,
  speechText,
  isThrowing,
}) => {
  const isCalling = mood === 'calling';
  const isThinking = mood === 'thinking' || isTurn;
  const isHappy = mood === 'happy';

  return (
    <div className="relative flex flex-col items-center select-none z-20">
      {/* Speech Bubble (Globo de diálogo) — stays inside viewport on narrow portrait phones */}
      <AnimatePresence>
        {speechText && (
          <motion.div
            key={speechText}
            initial={{ opacity: 0, scale: 0.72, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.85, y: -6 }}
            transition={{ type: 'spring', stiffness: 460, damping: 24 }}
            className="absolute left-1/2 -translate-x-1/2 -top-9 sm:left-auto sm:translate-x-0 sm:-right-44 sm:top-2 z-40 max-w-[230px] sm:max-w-[225px] rounded-2xl bg-[#f3e9d2] text-[#1e1610] px-3.5 py-2 shadow-xl border-2 border-[#c8964b] text-center sm:text-left"
          >
            <div className="font-display font-bold text-xs sm:text-sm leading-snug">
              {speechText}
            </div>
            {/* Desktop left-pointing tail */}
            <svg
              width="14"
              height="14"
              viewBox="0 0 14 14"
              className="hidden sm:block absolute -left-[12px] top-4"
              aria-hidden="true"
            >
              <path d="M14 1 L1 7 L14 13 Z" fill="#f3e9d2" stroke="#c8964b" strokeWidth="2" strokeLinejoin="round" />
              <path d="M13 2.5 L13 11.5" stroke="#f3e9d2" strokeWidth="3" />
            </svg>
            {/* Mobile bottom-pointing tail */}
            <svg
              width="14"
              height="10"
              viewBox="0 0 14 10"
              className="sm:hidden absolute left-1/2 -translate-x-1/2 -bottom-[9px]"
              aria-hidden="true"
            >
              <path d="M1 0 L7 9 L13 0 Z" fill="#f3e9d2" stroke="#c8964b" strokeWidth="2" strokeLinejoin="round" />
              <path d="M2 0 L12 0" stroke="#f3e9d2" strokeWidth="3" />
            </svg>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Character Bust + Breathing Animation */}
      <motion.div
        animate={
          isCalling
            ? { y: [0, -5, -2], scale: 1.03 }
            : isThrowing
            ? { y: 4, scale: 1.02 }
            : { y: [0, -2.5, 0], rotate: [-0.7, 0.7, -0.7] }
        }
        transition={
          isCalling || isThrowing
            ? { duration: 0.28, ease: 'easeOut' }
            : { duration: 3.8, repeat: Infinity, ease: 'easeInOut' }
        }
        className="gpu-card relative w-[178px] h-[116px] sm:w-[220px] sm:h-[142px] flex items-end justify-center pointer-events-none"
      >
        <svg
          viewBox="0 0 240 160"
          className="w-full h-full overflow-visible drop-shadow-[0_10px_18px_rgba(0,0,0,0.48)]"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="oppSkin" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#F0C29B" />
              <stop offset="65%" stopColor="#DCA279" />
              <stop offset="100%" stopColor="#C18259" />
            </linearGradient>
            <linearGradient id="oppJacket" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#3B2E26" />
              <stop offset="100%" stopColor="#1E1713" />
            </linearGradient>
            <linearGradient id="oppShirt" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#EFE6D5" />
              <stop offset="100%" stopColor="#CBBCA5" />
            </linearGradient>
            <linearGradient id="oppBoina" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#3A4252" />
              <stop offset="100%" stopColor="#1C222C" />
            </linearGradient>
          </defs>

          {/* Warm ambient halo behind turn-active opponent */}
          {isTurn && (
            <ellipse cx="120" cy="78" rx="74" ry="62" fill="#c8964b" opacity="0.16" />
          )}

          {/* Shoulders & Porteño Cardigan / Jacket */}
          <path
            d="M36 158 C38 118 68 102 120 102 C172 102 202 118 204 158 Z"
            fill="url(#oppJacket)"
            stroke="#514036"
            strokeWidth="1.5"
          />
          {/* Collared shirt V-neck */}
          <path d="M98 103 L120 132 L142 103 Z" fill="url(#oppShirt)" />
          <path d="M97 103 L111 119 L120 109 L129 119 L143 103" fill="none" stroke="#9A8A76" strokeWidth="1.5" />
          {/* Scarf / Pañuelo detail */}
          <path d="M107 112 Q120 120 133 112 L127 128 Q120 132 113 128 Z" fill="#881337" opacity="0.9" />

          {/* Neck */}
          <rect x="108" y="84" width="24" height="24" rx="8" fill="#C98D66" />

          {/* Ears */}
          <ellipse cx="83" cy="64" rx="6.5" ry="10" fill="#D89D75" />
          <ellipse cx="157" cy="64" rx="6.5" ry="10" fill="#D89D75" />

          {/* Head */}
          <rect x="85" y="26" width="70" height="72" rx="32" fill="url(#oppSkin)" />
          {/* Cheekbone soft shading */}
          <ellipse cx="99" cy="71" rx="7" ry="4" fill="#B96E4B" opacity="0.22" />
          <ellipse cx="141" cy="71" rx="7" ry="4" fill="#B96E4B" opacity="0.22" />

          {/* Silver-streaked temples / side hair */}
          <path d="M84 52 C84 38 92 32 98 34 L94 56 Z" fill="#5A534E" />
          <path d="M156 52 C156 38 148 32 142 34 L146 56 Z" fill="#5A534E" />

          {/* Classic Porteño Boina (Flat Cap) */}
          <path
            d="M74 41 C76 19 102 12 126 14 C150 16 168 27 166 42 C151 35 95 34 74 41 Z"
            fill="url(#oppBoina)"
            stroke="#596378"
            strokeWidth="1.2"
          />
          <path d="M82 39 Q120 33 158 40" fill="none" stroke="#11151C" strokeWidth="3.5" strokeLinecap="round" />

          {/* Expressive Eyebrows */}
          <motion.path
            d={
              isCalling
                ? 'M95 50 Q104 43 113 48'
                : isThinking
                ? 'M96 51 Q104 50 113 53'
                : 'M96 51 Q104 47 113 50'
            }
            fill="none"
            stroke="#3C322C"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <motion.path
            d={
              isCalling
                ? 'M127 48 Q136 41 145 47'
                : isThinking
                ? 'M127 53 Q136 49 144 51'
                : 'M127 50 Q136 47 144 51'
            }
            fill="none"
            stroke="#3C322C"
            strokeWidth="3"
            strokeLinecap="round"
          />

          {/* Eyes */}
          <g>
            <ellipse cx="105" cy="59" rx="4.5" ry={isThinking ? 3.2 : 4.2} fill="#FAF7F2" />
            <ellipse cx="135" cy="59" rx="4.5" ry={isThinking ? 3.2 : 4.2} fill="#FAF7F2" />
            <circle cx={isCalling ? 105 : 105.5} cy={isCalling ? 59 : 60.2} r="2.2" fill="#1C1714" />
            <circle cx={isCalling ? 135 : 135.5} cy={isCalling ? 59 : 60.2} r="2.2" fill="#1C1714" />
            <circle cx="106.4" cy="58.4" r="0.7" fill="#FFFFFF" />
            <circle cx="136.4" cy="58.4" r="0.7" fill="#FFFFFF" />
          </g>

          {/* Nose */}
          <path d="M120 56 L117 69 Q120 71 124 69" fill="none" stroke="#B67752" strokeWidth="2.1" strokeLinecap="round" />

          {/* Classic Mustache */}
          <path
            d="M104 78 Q112 72 120 75 Q128 72 136 78 Q128 81 120 79 Q112 81 104 78 Z"
            fill="#4B433E"
          />

          {/* Dynamic Mouth */}
          {isCalling ? (
            <ellipse cx="120" cy="84" rx="7" ry="4.5" fill="#5A1E1E" stroke="#9C5D41" strokeWidth="1" />
          ) : isHappy ? (
            <path d="M111 82 Q120 89 129 82" fill="none" stroke="#6E3929" strokeWidth="2.4" strokeLinecap="round" />
          ) : (
            <path d="M113 83 Q120 85 127 83" fill="none" stroke="#7A4431" strokeWidth="2" strokeLinecap="round" />
          )}
        </svg>

        {/* Opponent's Fanned Cards + Left & Right Hands Cradling Them */}
        <div className="absolute -bottom-3 left-1/2 -translate-x-1/2 flex items-end justify-center scale-[0.86] sm:scale-100">
          {/* Opponent Left Hand (viewer's left) holding the fan */}
          <svg
            width="44"
            height="46"
            viewBox="0 0 44 46"
            className="relative -mr-3.5 mb-0.5 z-20 drop-shadow-md"
            aria-hidden="true"
          >
            <path
              d="M6 12 C4 26 11 40 24 41 C33 41 39 34 38 24 C37 18 32 16 28 19 L25 11 C23 6 16 7 15 13 L13 10 C10 7 6 8 6 12 Z"
              fill="#E5AF85"
              stroke="#9D6642"
              strokeWidth="1.4"
            />
            <path d="M16 24 Q24 27 32 23" fill="none" stroke="#B87D57" strokeWidth="1.4" strokeLinecap="round" />
          </svg>

          {/* Opponent's Face-Down Cards Fan */}
          <div className="flex items-end justify-center -space-x-3 pb-1 z-10 min-w-[78px] min-h-[58px]">
            {cards.map((c, idx) => {
              const offset = idx - (cards.length - 1) / 2;
              return (
                <motion.div
                  key={c.id}
                  animate={{
                    rotate: offset * 10,
                    y: Math.abs(offset) * 3,
                  }}
                  transition={{ type: 'spring', stiffness: 320, damping: 24 }}
                >
                  <SpanishCard
                    card={c}
                    faceDown={!revealCards}
                    deckTheme={deckTheme}
                    size="xs"
                  />
                </motion.div>
              );
            })}
            {cards.length === 0 && (
              <span className="text-[10px] text-[#D4C8B8]/70 pb-3">Sin cartas</span>
            )}
          </div>

          {/* Opponent Right Hand (viewer's right) — reaches forward onto table when playing a card */}
          <motion.svg
            width="48"
            height="54"
            viewBox="0 0 48 54"
            className="gpu-card relative -ml-3.5 mb-0.5 z-30 drop-shadow-lg"
            aria-hidden="true"
            animate={
              isThrowing
                ? {
                    y: [0, 70, 78, 0],
                    x: [0, -16, -12, 0],
                    scale: [1, 1.22, 1.16, 1],
                    rotate: [0, -18, -8, 0],
                  }
                : { y: 0, x: 0, scale: 1, rotate: 0 }
            }
            transition={{
              duration: isThrowing ? 0.56 : 0.25,
              times: isThrowing ? [0, 0.45, 0.65, 1] : undefined,
              ease: 'easeInOut',
            }}
          >
            {isThrowing && (
              <path
                d="M22 -24 L36 -24 L38 14 L20 14 Z"
                fill="#2C221C"
                stroke="#4D3D33"
                strokeWidth="1.2"
              />
            )}
            <path
              d="M40 12 C42 26 35 42 22 43 C13 43 7 35 8 25 C9 19 14 17 18 20 L21 11 C23 6 30 7 31 13 L33 10 C36 7 40 8 40 12 Z"
              fill="#E5AF85"
              stroke="#9D6642"
              strokeWidth="1.4"
            />
            <path d="M16 24 Q24 27 32 23" fill="none" stroke="#B87D57" strokeWidth="1.4" strokeLinecap="round" />
          </motion.svg>
        </div>
      </motion.div>

      {/* Clean Unboxed Nameplate Under Character */}
      <div className="mt-4 sm:mt-5 flex items-center gap-2 text-[11px] sm:text-xs">
        <span className={`font-semibold ${isTurn ? 'text-[#c8964b]' : 'text-[#f3e9d2]'}`}>
          {name}
        </span>
        <span aria-hidden="true" className="text-[#a48d71]">·</span>
        <span className="text-[#d6c5a7]">{teamLabel}</span>
      </div>
    </div>
  );
};

/**
 * First-Person Left Hand (Back palm + fingers behind the player's card fan)
 */
export const FirstPersonLeftHandBack: React.FC<{ hasCards: boolean }> = ({ hasCards }) => {
  return (
    <motion.svg
      viewBox="0 0 220 130"
      className="gpu-card pointer-events-none absolute -bottom-10 sm:-bottom-9 left-1/2 -translate-x-[64%] w-[168px] sm:w-[222px] h-[98px] sm:h-[116px] z-[5] select-none drop-shadow-[0_10px_18px_rgba(0,0,0,0.6)]"
      aria-hidden="true"
      animate={hasCards ? { y: [0, 2, 0], rotate: [-0.6, 0.4, -0.6] } : { y: 18, opacity: 0.4 }}
      transition={{ duration: 4.2, repeat: Infinity, ease: 'easeInOut' }}
    >
      <defs>
        <linearGradient id="fpPalm" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#EBB890" />
          <stop offset="55%" stopColor="#D3946B" />
          <stop offset="100%" stopColor="#A96B45" />
        </linearGradient>
        <linearGradient id="fpSleeve" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#2A221D" />
          <stop offset="100%" stopColor="#14100E" />
        </linearGradient>
      </defs>
      <path d="M4 130 L34 74 L92 92 L74 130 Z" fill="url(#fpSleeve)" stroke="#463830" strokeWidth="1.5" />
      <path d="M32 76 L90 93 L95 85 L37 68 Z" fill="#E6DCCB" />
      <path
        d="M44 74 C52 46 82 32 122 36 C158 40 176 58 172 82 C168 106 136 116 92 108 C64 103 44 92 44 74 Z"
        fill="url(#fpPalm)"
        stroke="#8F5736"
        strokeWidth="1.5"
      />
      <ellipse cx="164" cy="48" rx="13" ry="8" transform="rotate(-16 164 48)" fill="#DBA078" stroke="#8F5736" strokeWidth="1.2" />
      <ellipse cx="174" cy="64" rx="13" ry="8" transform="rotate(-8 174 64)" fill="#D3946B" stroke="#8F5736" strokeWidth="1.2" />
    </motion.svg>
  );
};

/**
 * First-Person Left Thumb (Foreground overlay gripping the front-left edge of the card fan)
 */
export const FirstPersonLeftHandThumb: React.FC<{ hasCards: boolean }> = ({ hasCards }) => {
  if (!hasCards) return null;
  return (
    <motion.svg
      viewBox="0 0 150 95"
      className="gpu-card pointer-events-none absolute -bottom-6 sm:-bottom-5 left-1/2 -translate-x-[112%] w-[98px] sm:w-[126px] h-[64px] sm:h-[74px] z-[45] select-none drop-shadow-[0_6px_12px_rgba(0,0,0,0.45)]"
      aria-hidden="true"
      animate={{ y: [0, 1.8, 0], rotate: [-0.8, 0.4, -0.8] }}
      transition={{ duration: 4.2, repeat: Infinity, ease: 'easeInOut' }}
    >
      <defs>
        <linearGradient id="fpThumb" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#F4C59E" />
          <stop offset="60%" stopColor="#DC9E74" />
          <stop offset="100%" stopColor="#B6764E" />
        </linearGradient>
      </defs>
      <path
        d="M12 88 C22 52 54 34 94 26 C112 22 126 30 124 44 C122 56 106 64 84 69 C60 75 44 82 32 94 Z"
        fill="url(#fpThumb)"
        stroke="#8C5434"
        strokeWidth="1.5"
      />
      <path d="M74 44 Q82 48 80 57" fill="none" stroke="#A66A46" strokeWidth="1.5" strokeLinecap="round" opacity="0.7" />
      <path
        d="M104 30 C113 29 120 33 119 41 C118 46 111 49 104 47 C101 42 101 34 104 30 Z"
        fill="#FBE1CB"
        opacity="0.78"
      />
    </motion.svg>
  );
};

interface FirstPersonRightThrowHandProps {
  throwEvent: { id: string; targetTrickIdx?: 0 | 1 | 2 } | null;
}

/**
 * Animated First-Person Right Hand that swoops in from bottom-right,
 * grips the played card, and slams it firmly onto the single central zone on the felt.
 */
export const FirstPersonRightThrowHand: React.FC<FirstPersonRightThrowHandProps> = ({
  throwEvent,
}) => {
  const targetX = 0;

  return (
    <AnimatePresence>
      {throwEvent && (
        <motion.div
          key={throwEvent.id}
          className="pointer-events-none absolute inset-0 z-[90] flex items-end justify-center overflow-visible"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          {/* Felt impact ripple ring at slam moment */}
          <motion.div
            initial={{ opacity: 0, scale: 0.35, x: targetX, y: -210 }}
            animate={{
              opacity: [0, 0, 0.55, 0],
              scale: [0.35, 0.4, 1.45, 1.8],
              x: targetX,
              y: -215,
            }}
            transition={{ duration: 0.44, times: [0, 0.38, 0.55, 1], ease: 'easeOut' }}
            className="absolute w-24 h-16 rounded-full border-2 border-[#c8964b]/75 bg-[#c8964b]/12"
          />

          {/* Stylized First-Person Right Hand & Forearm */}
          <motion.svg
            viewBox="0 0 210 260"
            className="gpu-card w-[155px] sm:w-[210px] h-[200px] sm:h-[260px] drop-shadow-[0_18px_28px_rgba(0,0,0,0.62)]"
            aria-hidden="true"
            initial={{ x: 190, y: 120, rotate: 24, scale: 1.05, opacity: 0 }}
            animate={{
              x: [190, targetX * 0.45 + 32, targetX + 16, targetX + 20, 210],
              y: [110, 12, -162, -152, 130],
              rotate: [24, 10, -8, -4, 28],
              scale: [1.05, 1.08, 0.88, 0.92, 1.05],
              opacity: [0, 1, 1, 0.95, 0],
            }}
            transition={{
              duration: 0.48,
              times: [0, 0.24, 0.5, 0.68, 1],
              ease: [0.16, 1, 0.3, 1],
            }}
          >
            <defs>
              <linearGradient id="fpRightSkin" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#F5C9A3" />
                <stop offset="55%" stopColor="#DC9D73" />
                <stop offset="100%" stopColor="#B0714B" />
              </linearGradient>
              <linearGradient id="fpRightSleeve" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#2B231E" />
                <stop offset="100%" stopColor="#120E0C" />
              </linearGradient>
            </defs>

            <path d="M112 260 L96 146 L160 134 L198 260 Z" fill="url(#fpRightSleeve)" stroke="#483A32" strokeWidth="1.5" />
            <path d="M95 152 L162 140 L158 130 L92 142 Z" fill="#E6DCCB" />
            <path
              d="M84 142 C66 122 52 94 56 68 C60 44 78 30 94 34 C104 37 110 46 112 58 L122 36 C128 24 144 26 146 42 L152 62 C164 70 168 90 160 116 L154 138 Z"
              fill="url(#fpRightSkin)"
              stroke="#8C5434"
              strokeWidth="1.6"
            />
            <path
              d="M72 68 C70 40 78 18 92 16 C105 15 112 32 108 62 Z"
              fill="url(#fpRightSkin)"
              stroke="#8C5434"
              strokeWidth="1.5"
            />
            <path
              d="M66 106 C42 98 28 84 34 70 C40 58 58 62 74 78 Z"
              fill="#E8B289"
              stroke="#8C5434"
              strokeWidth="1.5"
            />
            <path d="M84 82 Q112 76 142 84" fill="none" stroke="#A66B47" strokeWidth="1.6" strokeLinecap="round" opacity="0.65" />
            <ellipse cx="92" cy="24" rx="6.5" ry="7.5" fill="#FCE2CD" opacity="0.72" />
          </motion.svg>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
