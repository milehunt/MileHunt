interface MatchRingProps {
  score: number;
}

export function MatchRing({ score }: MatchRingProps) {
  const r = 17;
  const c = 2 * Math.PI * r;
  const off = c - (score / 100) * c;
  const color = score >= 93 ? '#10B981' : '#F25C19';

  return (
    <div
      className="relative flex h-11 w-11 shrink-0 items-center justify-center"
      title={`${score}% Profile Complete`}
    >
      <svg className="h-11 w-11 -rotate-90" viewBox="0 0 42 42" aria-hidden="true">
        <circle
          cx="21"
          cy="21"
          r={r}
          fill="none"
          stroke="#E2E8F0"
          strokeWidth="3.5"
        />
        <circle
          cx="21"
          cy="21"
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={off}
        />
      </svg>
      <span className="absolute text-[10px] font-extrabold text-[#0E2239]">
        {score}%
      </span>
    </div>
  );
}
