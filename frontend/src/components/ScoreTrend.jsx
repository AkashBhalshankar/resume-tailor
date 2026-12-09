import { TrendingUp } from 'lucide-react';

const TONE = { Interview: 'rgb(var(--ok))', Offer: 'rgb(var(--ok))', Rejected: 'rgb(var(--bad))', 'No reply': 'rgb(var(--muted))', Applied: 'rgb(var(--primary))' };
const LEGEND = [['Interview or offer', 'Interview'], ['Rejected', 'Rejected'], ['No reply', 'No reply'], ['Waiting', 'Applied']];

// Each dot is one application: how well it matched, and what came back. Shows whether a higher match really gets replies.
export default function ScoreTrend({ rows }) {
  const pts = [...rows].filter((r) => typeof r.score === 'number').sort((a, b) => new Date(a.date) - new Date(b.date));
  if (pts.length < 3) return null;
  const W = 320, H = 120, P = 18;
  const x = (i) => P + (pts.length === 1 ? 0 : (i / (pts.length - 1)) * (W - 2 * P));
  const y = (s) => H - P - (Math.max(0, Math.min(100, s)) / 100) * (H - 2 * P);
  return (
    <section className="card animate-fade-up p-4">
      <p className="mb-2 flex items-center gap-2 text-sm font-semibold"><TrendingUp size={16} className="text-accent" /> Match score and outcome</p>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Match score of each application over time, colored by outcome">
        {[0, 50, 100].map((v) => (
          <g key={v}><line x1={P} x2={W - P} y1={y(v)} y2={y(v)} stroke="rgb(var(--line))" strokeWidth="1" />
            <text x={2} y={y(v) + 3} fontSize="9" fill="rgb(var(--muted))">{v}</text></g>
        ))}
        <polyline fill="none" stroke="rgb(var(--line))" strokeWidth="1.5" points={pts.map((r, i) => `${x(i)},${y(r.score)}`).join(' ')} />
        {pts.map((r, i) => (
          <circle key={r.id} cx={x(i)} cy={y(r.score)} r="5" fill={TONE[r.status] || TONE.Applied} stroke="rgb(var(--surface))" strokeWidth="2">
            <title>{`${r.company}: ${r.score}% match, ${r.status}`}</title>
          </circle>
        ))}
      </svg>
      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink/60">
        {LEGEND.map(([label, k]) => <span key={k} className="inline-flex items-center gap-1.5"><i className="size-2 rounded-full" style={{ background: TONE[k] }} />{label}</span>)}
      </div>
    </section>
  );
}
