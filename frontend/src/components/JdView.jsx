import { useMemo, useState } from 'react';
import { ChevronDown } from 'lucide-react';

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// The job text with every keyword marked: green when your resume has it, red when it is missing.
export default function JdView({ jd, keywords }) {
  const [open, setOpen] = useState(false);
  const parts = useMemo(() => {
    const terms = keywords.filter((k) => k.term && k.term.length > 1).sort((a, b) => b.term.length - a.term.length);
    if (!terms.length || !jd) return [{ t: jd || '' }];
    const re = new RegExp(`(?<![\\w])(${terms.map((k) => esc(k.term)).join('|')})(?![\\w])`, 'gi');
    const state = new Map(terms.map((k) => [k.term.toLowerCase(), k.matched]));
    return jd.split(re).map((t, i) => (i % 2 ? { t, hit: true, ok: state.get(t.toLowerCase()) } : { t }));
  }, [jd, keywords]);
  if (!jd) return null;
  return (
    <section className="card p-4 sm:p-5">
      <button onClick={() => setOpen((o) => !o)} className="flex w-full items-center justify-between text-left" aria-expanded={open}>
        <h2 className="font-display text-lg font-extrabold">The job, <span className="marker">marked up</span></h2>
        <ChevronDown size={18} className={`transition-transform duration-300 ${open ? 'rotate-180' : ''}`} />
      </button>
      <div className={`grid transition-[grid-template-rows] duration-300 ease-out ${open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}>
        <div className="overflow-hidden">
          <p className="mt-3 max-h-72 overflow-y-auto whitespace-pre-line text-[13px] leading-relaxed text-ink/80">
            {parts.map((p, i) => p.hit
              ? <mark key={i} className={`rounded px-0.5 font-semibold ${p.ok ? 'bg-ok/25 text-ink' : 'bg-bad/25 text-ink'}`}>{p.t}</mark>
              : <span key={i}>{p.t}</span>)}
          </p>
          <p className="mt-2 text-xs text-ink/50"><span className="font-semibold text-ok">Green</span> is in your resume, <span className="font-semibold text-bad">red</span> is missing.</p>
        </div>
      </div>
    </section>
  );
}
