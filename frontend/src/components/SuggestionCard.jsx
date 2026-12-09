import { useRef, useState } from 'react';
import { Check, Pencil, ShieldAlert, ShieldCheck, Undo2, X } from 'lucide-react';
import { flyTo, tap } from '../lib/fx';
import Placeholder from './Placeholder';
import { hasPlaceholder } from '../lib/resume';

const KIND = { add: 'New bullet', swap: 'Rewrite', skill: 'Add skills' };

export default function SuggestionCard({ s, applied, index, onAccept, onTweak, onDiscard, onUndo }) {
  const [leaving, setLeaving] = useState(false);
  const [added, setAdded] = useState(false);
  const card = useRef(null);
  const leave = (fn, fly = false) => {
    tap();
    if (fly) { setAdded(true); flyTo(card.current, document.getElementById('resume-preview'), '+1 bullet'); }
    setLeaving(true);
    setTimeout(fn, fly ? 420 : 280);
  };
  const needsInput = s.needs_metric && hasPlaceholder(s.text);

  // Touch swipe: right adds (or opens the number form), left dismisses. Vertical scrolling is left alone.
  const [dx, setDx] = useState(0);
  const touch = useRef(null);
  const dxRef = useRef(0);
  const move = (v) => { dxRef.current = v; setDx(v); };
  const SWIPE = 90;
  const onTouchStart = (e) => { touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY, lock: null }; };
  const onTouchMove = (e) => {
    const t = touch.current;
    if (!t || t.lock === 'y') return;
    const mx = e.touches[0].clientX - t.x, my = e.touches[0].clientY - t.y;
    if (!t.lock) {
      if (Math.abs(my) > 8 && Math.abs(my) > Math.abs(mx)) { t.lock = 'y'; return; }
      if (Math.abs(mx) > 8) t.lock = 'x';
    }
    if (t.lock === 'x') move(Math.max(-140, Math.min(140, mx)));
  };
  const onTouchEnd = () => {
    const moved = dxRef.current;
    touch.current = null;
    move(0);
    if (moved > SWIPE) (needsInput ? onTweak() : leave(onAccept, true));
    else if (moved < -SWIPE) leave(onDiscard);
  };
  const swipeProps = applied ? {} : { onTouchStart, onTouchMove, onTouchEnd, onTouchCancel: () => { touch.current = null; move(0); } };

  return (
    <div className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out ${leaving ? 'grid-rows-[0fr] opacity-0' : 'grid-rows-[1fr] opacity-100'}`}>
      <div className="overflow-hidden">
        <article ref={card} {...swipeProps} className={`card animate-fade-up mb-3 p-4 ${dx ? '' : 'transition-[colors,transform]'} ${applied ? 'border-ok/30 bg-ok/[.03]' : dx > 20 ? 'border-ok/50 bg-ok/10' : dx < -20 ? 'border-bad/50 bg-bad/10' : 'hover:border-accent/30'}`}
          style={{ animationDelay: `${Math.min(index, 6) * 50}ms`, transform: dx ? `translateX(${dx}px)` : undefined, touchAction: 'pan-y' }}>
          <div className="mb-2.5 flex flex-wrap items-center gap-2 text-xs">
            <span className="rounded-md bg-accent/10 px-2 py-1 font-semibold text-accent">{KIND[s.kind]}</span>
            {s.verified
              ? <span className="inline-flex items-center gap-1 text-ok"><ShieldCheck size={13} /> Based on your resume</span>
              : <span className="inline-flex items-center gap-1 text-warn"><ShieldAlert size={13} /> Add only if this is true</span>}
            <span className="ml-auto font-semibold tabular-nums text-ink/60">+{s.impact} pts</span>
          </div>

          {s.original && <p className="mb-1.5 text-[13px] leading-snug text-ink/40 line-through">{s.original}</p>}
          <p className="text-sm leading-relaxed"><Placeholder text={s.text} /></p>

          {s.jd_line && (
            <p className="mt-3 border-l-2 border-ink/15 pl-3 text-xs leading-relaxed text-ink/55">
              <span className="font-semibold text-ink/70">The job asks for: </span>“{s.jd_line}”
              {s.why && <span className="block pt-1">{s.why}</span>}
            </p>
          )}

          <div className="mt-3.5 flex items-center gap-2">
            {applied ? (
              <>
                <span className="animate-pop inline-flex items-center gap-1.5 text-sm font-semibold text-ok"><Check size={16} /> Added</span>
                <button onClick={onUndo} className="btn-ghost ml-auto !px-2.5 !py-1.5"><Undo2 size={14} /> Undo</button>
              </>
            ) : (
              <>
                <button onClick={() => (needsInput ? onTweak() : leave(onAccept, true))} className="btn-primary !px-3.5 !py-2">
                  {added ? <><Check size={16} strokeWidth={3} className="animate-pop" /> Added</> : needsInput ? 'Fill in numbers' : 'Add'}
                </button>
                {!needsInput && <button onClick={onTweak} className="btn-outline !px-3 !py-2"><Pencil size={14} /> Edit</button>}
                <button onClick={() => leave(onDiscard)} className="btn-ghost ml-auto !px-2.5 !py-2" aria-label="Dismiss suggestion"><X size={16} /> Dismiss</button>
              </>
            )}
          </div>
        </article>
      </div>
    </div>
  );
}
