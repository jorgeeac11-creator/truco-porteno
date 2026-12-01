import React from 'react';

function MatchstickSquare({ count }: { count: number }) {
  // Draws 1 to 5 matchsticks forming the classic Truco square + diagonal
  return (
    <svg width="24" height="24" viewBox="0 0 28 28" aria-hidden="true" className="shrink-0">
      {count >= 1 && (
        <>
          <line x1="5" y1="6" x2="5" y2="22" stroke="#E8D8B9" strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="5" cy="5.5" r="2" fill="#DC2626" />
        </>
      )}
      {count >= 2 && (
        <>
          <line x1="6" y1="5" x2="22" y2="5" stroke="#E8D8B9" strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="22.5" cy="5" r="2" fill="#DC2626" />
        </>
      )}
      {count >= 3 && (
        <>
          <line x1="23" y1="6" x2="23" y2="22" stroke="#E8D8B9" strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="23" cy="22.5" r="2" fill="#DC2626" />
        </>
      )}
      {count >= 4 && (
        <>
          <line x1="6" y1="23" x2="22" y2="23" stroke="#E8D8B9" strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="5.5" cy="23" r="2" fill="#DC2626" />
        </>
      )}
      {count >= 5 && (
        <>
          <line x1="7" y1="21" x2="21" y2="7" stroke="#c8964b" strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="21" cy="7" r="2" fill="#e5b365" />
        </>
      )}
    </svg>
  );
}

function ScoreColumn({
  label,
  score,
  targetPoints,
  malasLabel,
  buenasLabel,
  highlight,
}: {
  label: string;
  score: number;
  targetPoints: 15 | 30;
  malasLabel: string;
  buenasLabel: string;
  highlight?: boolean;
}) {
  const half = targetPoints === 30 ? 15 : 15;
  const inBuenas = targetPoints === 30 && score > half;
  const shownPoints = inBuenas ? score - half : score;
  const groups: number[] = [];
  let rem = shownPoints;
  for (let i = 0; i < 3; i++) {
    const take = Math.min(5, rem);
    groups.push(take);
    rem -= take;
  }

  return (
    <div className="flex flex-col items-center gap-1.5 min-w-[78px]">
      <div className="flex items-center gap-1.5">
        <span className={`text-xs font-semibold ${highlight ? 'text-[#c8964b]' : 'text-[#d6c5a7]'}`}>
          {label}
        </span>
      </div>
      <div className="font-mono tabular-nums text-xl font-semibold text-[#f3e9d2] leading-none">
        {score}
        <span className="text-xs text-[#bfa98c] font-normal">/{targetPoints}</span>
      </div>
      {targetPoints === 30 && (
        <span className="text-[11px] text-[#bfa98c]">
          {inBuenas ? buenasLabel : malasLabel}
        </span>
      )}
      <div className="flex items-center gap-1 pt-0.5 min-h-[26px]">
        {groups.map((cnt, idx) =>
          cnt > 0 ? <MatchstickSquare key={idx} count={cnt} /> : null
        )}
      </div>
    </div>
  );
}

interface MatchstickScoreboardProps {
  scoreA: number;
  scoreB: number;
  targetPoints: 15 | 30;
  teamALabel: string;
  teamBLabel: string;
  malasLabel: string;
  buenasLabel: string;
  myTeam: 'A' | 'B';
}

export const MatchstickScoreboard: React.FC<MatchstickScoreboardProps> = ({
  scoreA,
  scoreB,
  targetPoints,
  teamALabel,
  teamBLabel,
  malasLabel,
  buenasLabel,
  myTeam,
}) => {
  return (
    <div className="quincho-panel rounded-2xl overflow-hidden">
      <div className="guarda-pampa-thin border-b border-[#433123]" aria-hidden="true" />
      <div className="flex items-start justify-center gap-5 px-4 py-2.5">
        <ScoreColumn
          label={teamALabel}
          score={scoreA}
          targetPoints={targetPoints}
          malasLabel={malasLabel}
          buenasLabel={buenasLabel}
          highlight={myTeam === 'A'}
        />
        <div className="w-px self-stretch bg-[#4a3728]" aria-hidden="true" />
        <ScoreColumn
          label={teamBLabel}
          score={scoreB}
          targetPoints={targetPoints}
          malasLabel={malasLabel}
          buenasLabel={buenasLabel}
          highlight={myTeam === 'B'}
        />
      </div>
    </div>
  );
};
