import { useEffect, useRef } from 'react';
import { Check, Circle } from 'lucide-react';
import { confetti } from '../lib/fx';
import { ScoreRingMini } from './ScoreMini';

export default function Checklist({ items, score, onDone }) {
  const open = items.filter((i) => !i.ok).length;
  const was = useRef(open);
  const box = useRef(null);
  useEffect(() => {
    if (was.current > 0 && open === 0 && box.current) {
      const r = box.current.getBoundingClientRect();
      confetti(r.left + r.width / 2, Math.max(120, r.top + 40));
    }
    was.current = open;
  }, [open]);
  return (
    <section ref={box} className="card animate-fade-up p-4 sm:p-5">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="font-display text-lg font-extrabold">{open ? <>What's <span className="marker">left</span></> : <>All <span className="marker">done</span></>}</h2>
        <ScoreRingMini value={score} />
      </div>
      <ul className="space-y-2">
        {items.map((it) => (
          <li key={it.label} className="flex items-center gap-2.5 text-sm">
            <span className={`grid size-5 shrink-0 place-items-center rounded-full border-2 border-line transition-all duration-300 [transition-timing-function:cubic-bezier(.34,1.56,.64,1)] ${it.ok ? 'scale-110 bg-primary text-ptext' : 'bg-surface text-transparent'}`}>
              {it.ok ? <Check size={12} strokeWidth={3} /> : <Circle size={0} />}
            </span>
            <span className={it.ok ? 'text-ink/50 line-through decoration-2' : 'font-medium'}>{it.label}</span>
          </li>
        ))}
      </ul>
      {open === 0 && onDone && <button onClick={onDone} className="btn-primary animate-pop mt-4 w-full">Edit and download</button>}
    </section>
  );
}
