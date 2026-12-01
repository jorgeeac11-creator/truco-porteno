import React, { useState } from 'react';
import { CheckCircle2, ChevronRight } from 'lucide-react';
import { Card } from '../shared/trucoEngine';
import { ExtendedDeckId } from '../lib/rewards';
import { SpanishCard } from './SpanishCard';
import { TranslationKey } from '../i18n/translations';

interface TutorialViewProps {
  deckTheme: ExtendedDeckId;
  tutorialCompleted: boolean;
  onCompleteTutorial: () => void;
  onStartPractice: () => void;
  t: (key: TranslationKey) => string;
}

const RANK_EXERCISES: {
  prompt: string;
  cards: Card[];
  winnerId: string;
  explanation: string;
}[] = [
  {
    prompt: 'Elegí cuál de estas dos cartas tiene mayor jerarquía en el Truco Argentino:',
    cards: [
      { id: '7_espada', rank: 7, suit: 'espada' },
      { id: '3_oro', rank: 3, suit: 'oro' },
    ],
    winnerId: '7_espada',
    explanation: '¡Exacto! El 7 de Espada es la 3ª carta más fuerte del mazo, solo superada por el 1 de Espada y el 1 de Basto.',
  },
  {
    prompt: '¿Qué carta gana en esta mano: el 1 de Oro o un 2 de Copas?',
    cards: [
      { id: '1_oro', rank: 1, suit: 'oro' },
      { id: '2_copa', rank: 2, suit: 'copa' },
    ],
    winnerId: '2_copa',
    explanation: '¡Correcto! Todos los 3 y todos los 2 le ganan a los "anchos falsos" (1 de Oro y 1 de Copa).',
  },
];

const ENVIDO_HAND: Card[] = [
  { id: '7_copa', rank: 7, suit: 'copa' },
  { id: '6_copa', rank: 6, suit: 'copa' },
  { id: '1_espada', rank: 1, suit: 'espada' },
];

export const TutorialView: React.FC<TutorialViewProps> = ({
  deckTheme,
  tutorialCompleted,
  onCompleteTutorial,
  onStartPractice,
  t,
}) => {
  const [step, setStep] = useState(0);
  const [completedSteps, setCompletedSteps] = useState<number[]>([]);

  // Step 0 state
  const [rankIdx, setRankIdx] = useState(0);
  const [rankFeedback, setRankFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  // Step 1 state (Envido)
  const [envidoGuess, setEnvidoGuess] = useState<number | null>(null);

  // Step 2 state (Truco & Parda)
  const [trucoAnswer, setTrucoAnswer] = useState<string | null>(null);

  // Step 3 state (Señas)
  const [signalAnswer, setSignalAnswer] = useState<string | null>(null);

  const markStepDone = (idx: number) => {
    setCompletedSteps((prev) => {
      const next = prev.includes(idx) ? prev : [...prev, idx];
      if (next.length === 4 && !tutorialCompleted) {
        onCompleteTutorial();
      }
      return next;
    });
  };

  const handleRankPick = (cardId: string) => {
    const ex = RANK_EXERCISES[rankIdx];
    if (cardId === ex.winnerId) {
      setRankFeedback({ ok: true, text: ex.explanation });
      if (rankIdx === RANK_EXERCISES.length - 1) {
        markStepDone(0);
      }
    } else {
      setRankFeedback({
        ok: false,
        text: 'Esa carta pierde. Recordá el orden: 1 Espada > 1 Basto > 7 Espada > 7 Oro > 3 > 2 > Anchos falsos.',
      });
    }
  };

  const handleEnvidoPick = (val: number) => {
    setEnvidoGuess(val);
    if (val === 33) {
      markStepDone(1);
    }
  };

  const handleTrucoPick = (opt: string) => {
    setTrucoAnswer(opt);
    if (opt === 'primera') {
      markStepDone(2);
    }
  };

  const handleSignalPick = (opt: string) => {
    setSignalAnswer(opt);
    if (opt === '1_espada') {
      markStepDone(3);
    }
  };

  const lessons = [
    '01. Jerarquía de Cartas',
    '02. Envido y Flor',
    '03. Truco y Parda',
    '04. Señas en Parejas',
  ];

  return (
    <section className="max-w-[1100px] mx-auto px-6 py-10 space-y-8">
      <div className="border-b border-[#433123] pb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#f3e9d2]">
            {t('tutorial_title')}
          </h1>
          <p className="mt-2 text-sm sm:text-base text-[#bfa98c]">
            {t('tutorial_subtitle')}
          </p>
        </div>
        <div className="text-xs text-[#c8964b] font-mono tabular-nums">
          Progreso: {completedSteps.length}/4 lecciones
          {tutorialCompleted && ' · Logro desbloqueado'}
        </div>
      </div>

      {/* Lesson Navigation Tabs */}
      <div className="flex flex-wrap gap-2">
        {lessons.map((title, idx) => {
          const done = completedSteps.includes(idx);
          return (
            <button
              key={title}
              type="button"
              onClick={() => setStep(idx)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-medium border transition-all whitespace-nowrap ${
                step === idx
                  ? 'quincho-btn-gold border-[#c8964b] font-semibold'
                  : 'quincho-btn-leather text-[#d6c5a7]'
              }`}
            >
              {done && <CheckCircle2 className="w-4 h-4 shrink-0" />}
              {title}
            </button>
          );
        })}
      </div>

      {/* Lesson Content Panel */}
      <div className="quincho-panel rounded-2xl overflow-hidden">
        <div className="guarda-pampa-thin border-b border-[#3f2e21]" aria-hidden="true" />
        <div className="p-6 sm:p-8 space-y-6">
          {step === 0 && (
            <div className="space-y-6">
              <div>
                <h2 className="font-display text-2xl font-bold text-[#f3e9d2]">
                  01. El orden de poder en la baraja española
                </h2>
                <p className="mt-2 text-sm text-[#d6c5a7] leading-relaxed max-w-3xl">
                  En el Truco Argentino se juega con 40 cartas (sin 8 ni 9). Las cuatro cartas más poderosas son únicas:
                  <strong> 1 de Espada</strong> (el Ancho), <strong>1 de Basto</strong>, <strong>7 de Espada</strong> y <strong>7 de Oro</strong>.
                  Luego siguen todos los 3, todos los 2, los anchos falsos (1 de Oro y Copa), 12, 11, 10, los sietes falsos, 6, 5 y 4.
                </p>
              </div>

              <div className="truco-wood-rail rounded-2xl p-2.5">
                <div className="truco-felt rounded-xl border border-[#c8964b]/35 p-6 flex flex-col items-center gap-5">
                  <p className="text-sm font-medium text-[#f3e9d2] text-center">
                    {RANK_EXERCISES[rankIdx].prompt}
                  </p>
                  <div className="flex items-center justify-center gap-6">
                    {RANK_EXERCISES[rankIdx].cards.map((c) => (
                      <SpanishCard
                        key={c.id}
                        card={c}
                        deckTheme={deckTheme}
                        size="lg"
                        playable
                        onClick={() => handleRankPick(c.id)}
                      />
                    ))}
                  </div>
                  {rankFeedback && (
                    <div
                      className={`text-sm px-4 py-2.5 rounded-xl border max-w-xl text-center ${
                        rankFeedback.ok
                          ? 'bg-[#213320]/90 border-[#6ea36a] text-[#d9f2d7]'
                          : 'bg-rose-950/80 border-rose-500/60 text-rose-200'
                      }`}
                    >
                      {rankFeedback.text}
                    </div>
                  )}
                  {rankFeedback?.ok && rankIdx < RANK_EXERCISES.length - 1 && (
                    <button
                      type="button"
                      onClick={() => {
                        setRankIdx((i) => i + 1);
                        setRankFeedback(null);
                      }}
                      className="quincho-btn-gold inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold"
                    >
                      Siguiente desafío <ChevronRight className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-6">
              <div>
                <h2 className="font-display text-2xl font-bold text-[#f3e9d2]">
                  02. Cómo calcular tu Envido (y cuándo hay Flor)
                </h2>
                <p className="mt-2 text-sm text-[#d6c5a7] leading-relaxed max-w-3xl">
                  El Envido se canta solo en la primera mano. Si tenés <strong>dos cartas del mismo palo</strong>, sumás sus valores más <strong>20 puntos</strong> (las figuras 10, 11 y 12 valen 0). El máximo puntaje posible es <strong>33</strong> (7 y 6 del mismo palo). Si tenés las <strong>tres cartas del mismo palo</strong>, tenés <strong>Flor</strong>.
                </p>
              </div>

              <div className="truco-wood-rail rounded-2xl p-2.5">
                <div className="truco-felt rounded-xl border border-[#c8964b]/35 p-6 flex flex-col items-center gap-5">
                  <p className="text-sm font-medium text-[#f3e9d2]">
                    Calculá el puntaje de Envido de esta mano:
                  </p>
                  <div className="flex items-center justify-center gap-4">
                    {ENVIDO_HAND.map((c) => (
                      <SpanishCard key={c.id} card={c} deckTheme={deckTheme} size="md" />
                    ))}
                  </div>
                  <div className="flex flex-wrap justify-center gap-3">
                    {[14, 27, 33, 34].map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => handleEnvidoPick(opt)}
                        className={`px-5 py-2.5 rounded-xl font-mono tabular-nums text-sm font-semibold border transition-all ${
                          envidoGuess === opt
                            ? opt === 33
                              ? 'quincho-btn-mate'
                              : 'bg-rose-800 text-white border-rose-500'
                            : 'quincho-btn-leather'
                        }`}
                      >
                        {opt} puntos
                      </button>
                    ))}
                  </div>
                  {envidoGuess !== null && (
                    <p className="text-sm text-[#f3e9d2] text-center max-w-lg">
                      {envidoGuess === 33
                        ? '¡Impecable! 7 de Copa + 6 de Copa + 20 = 33 de mano. ¡Envido insuperable!'
                        : 'Revisá las cartas de Copa: dos cartas del mismo palo suman 20 + 7 + 6.'}
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-6">
              <div>
                <h2 className="font-display text-2xl font-bold text-[#f3e9d2]">
                  03. Truco, Retruco, Vale Cuatro y la Parda
                </h2>
                <p className="mt-2 text-sm text-[#d6c5a7] leading-relaxed max-w-3xl">
                  Cada mano se define al mejor de 3 bazas (Primera, Segunda y Tercera). Si nadie canta Truco vale 1 punto; <strong>Truco</strong> vale 2, <strong>Retruco</strong> vale 3 y <strong>Vale Cuatro</strong> vale 4. Solo el equipo que dijo &ldquo;Quiero&rdquo; tiene el derecho a subir el siguiente nivel.
                </p>
              </div>

              <div className="rounded-xl bg-[#211710] border border-[#433123] p-5 space-y-4">
                <p className="text-sm font-semibold text-[#f3e9d2]">
                  Desafío de Parda: Ganaste la 1ª mano, perdiste la 2ª y empataron (&ldquo;parda&rdquo;) la 3ª. ¿Quién gana la mano?
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {[
                    { id: 'primera', label: 'El que ganó Primera (vos)' },
                    { id: 'segunda', label: 'El que ganó Segunda' },
                    { id: 'reparte', label: 'Se anula y se reparte otra vez' },
                  ].map((choice) => (
                    <button
                      key={choice.id}
                      type="button"
                      onClick={() => handleTrucoPick(choice.id)}
                      className={`p-3.5 rounded-xl text-left text-xs sm:text-sm font-medium border transition-all ${
                        trucoAnswer === choice.id
                          ? choice.id === 'primera'
                            ? 'bg-[#243723] border-[#6ea36a] text-[#d9f2d7]'
                            : 'bg-rose-950/75 border-rose-500 text-rose-200'
                          : 'bg-[#2c1f16] border-[#4a3728] text-[#d6c5a7] hover:border-[#c8964b]'
                      }`}
                    >
                      {choice.label}
                    </button>
                  ))}
                </div>
                {trucoAnswer && (
                  <p className="text-xs sm:text-sm text-[#d6c5a7]">
                    {trucoAnswer === 'primera'
                      ? '¡Exacto! "Primera vale oro": si empatan Tercera, siempre gana quien se llevó Primera.'
                      : 'Recordá la regla de oro del Truco: ante parda en Tercera, siempre define quien ganó la Primera mano.'}
                  </p>
                )}
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-6">
              <div>
                <h2 className="font-display text-2xl font-bold text-[#f3e9d2]">
                  04. Juego en equipo (2v2 / 3v3) y Señas Criollas
                </h2>
                <p className="mt-2 text-sm text-[#d6c5a7] leading-relaxed max-w-3xl">
                  En mesas de 4 o 6 jugadores, tu compañero se sienta enfrentado y el juego se vuelve táctico. Podés enviar señas discretas desde la pestaña <strong>Señas</strong> del chat en tiempo real para avisar qué cartas altas tenés sin que los rivales las vean.
                </p>
              </div>

              <div className="rounded-xl bg-[#211710] border border-[#433123] p-5 space-y-4">
                <p className="text-sm font-semibold text-[#f3e9d2]">
                  Si tu compañero te levanta las cejas al recibir las cartas, ¿qué carta te está indicando?
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {[
                    { id: '1_espada', label: '1 de Espada (Ancho de Espada)' },
                    { id: '7_oro', label: '7 de Oro' },
                    { id: 'nada', label: 'Que no tiene cartas altas' },
                  ].map((choice) => (
                    <button
                      key={choice.id}
                      type="button"
                      onClick={() => handleSignalPick(choice.id)}
                      className={`p-3.5 rounded-xl text-left text-xs sm:text-sm font-medium border transition-all ${
                        signalAnswer === choice.id
                          ? choice.id === '1_espada'
                            ? 'bg-[#243723] border-[#6ea36a] text-[#d9f2d7]'
                            : 'bg-rose-950/75 border-rose-500 text-rose-200'
                          : 'bg-[#2c1f16] border-[#4a3728] text-[#d6c5a7] hover:border-[#c8964b]'
                      }`}
                    >
                      {choice.label}
                    </button>
                  ))}
                </div>
                {signalAnswer === '1_espada' && (
                  <p className="text-xs sm:text-sm text-[#9fd19b]">
                    ¡Perfecto! Levantar las cejas es la seña universal del 1 de Espada. Ya estás listo para sentarte a la mesa.
                  </p>
                )}
              </div>
            </div>
          )}

          <div className="pt-4 border-t border-[#433123] flex flex-wrap items-center justify-between gap-3">
            <div className="flex gap-2">
              {step > 0 && (
                <button
                  type="button"
                  onClick={() => setStep((s) => s - 1)}
                  className="quincho-btn-leather px-4 py-2 rounded-xl text-xs font-medium"
                >
                  Anterior
                </button>
              )}
              {step < lessons.length - 1 && (
                <button
                  type="button"
                  onClick={() => setStep((s) => s + 1)}
                  className="quincho-btn-leather px-4 py-2 rounded-xl text-xs font-semibold hover:text-[#f0c77c]"
                >
                  Siguiente lección
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={onStartPractice}
              className="quincho-btn-mate px-5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold active:scale-[0.98] transition-all whitespace-nowrap"
            >
              Practicar ahora en Modo Offline
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
