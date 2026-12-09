import { scoreColor } from './ScoreRing';

export function ScoreRingMini({ value }) {
  return (
    <span className="sticker inline-flex -rotate-2 items-center rounded-full px-3 py-1 text-sm font-extrabold tabular-nums" style={{ boxShadow: `2px 2px 0 0 ${scoreColor(value)}` }}>
      {value}% match
    </span>
  );
}
