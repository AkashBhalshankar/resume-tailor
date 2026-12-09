import { useRef } from 'react';
import { useApp } from '../store';

const SPARKS = [[-18, -16], [20, -14], [-12, 16], [18, 14], [0, -22]];

function Group({ title, items }) {
  if (!items.length) return null;
  const hit = items.filter((k) => k.matched).length;
  const { addKeywordToSkills, resume } = useApp();
  const has = new Set((resume?.skills || []).flatMap((g) => (g.items || []).map((i) => String(i).toLowerCase())));
  const seen = useRef(null);
  const nowMatched = new Set(items.filter((k) => k.matched || has.has(k.term.toLowerCase())).map((k) => k.term));
  const fresh = seen.current ? [...nowMatched].filter((t) => !seen.current.has(t)) : [];
  seen.current = nowMatched;
  return (
    <div>
      <div className="mb-2 flex items-center justify-between text-xs text-ink/55">
        <span className="font-semibold text-ink/70">{title}</span>
        <span className="tabular-nums">{hit}/{items.length} matched</span>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {items.map((k) => {
          const matched = k.matched || has.has(k.term.toLowerCase());
          if (matched) {
            return (
              <span key={k.term} className={`relative rounded-full border px-2.5 py-1 text-xs font-medium border-ok/25 bg-ok/10 text-ok ${fresh.includes(k.term) ? 'animate-flip' : ''}`}>
                {k.term}
                {fresh.includes(k.term) && SPARKS.map(([x, y], i) => <i key={i} className="spark" style={{ '--sx': `${x}px`, '--sy': `${y}px`, animationDelay: `${i * 30}ms` }} />)}
              </span>
            );
          }
          return (
            <button
              key={k.term}
              onClick={() => addKeywordToSkills(k.term)}
              className="rounded-full border px-2.5 py-1 text-xs font-medium transition-[colors,transform] active:scale-90 border-bad/25 bg-bad/10 text-bad hover:bg-bad/20 hover:border-bad/40 cursor-pointer"
              title="Add to resume skills"
            >
              {k.term}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default function KeywordChips({ keywords }) {
  return (
    <div className="space-y-4">
      <Group title="Must-have" items={keywords.filter((k) => k.tier === 'must')} />
      <Group title="Nice-to-have" items={keywords.filter((k) => k.tier === 'nice')} />
    </div>
  );
}
