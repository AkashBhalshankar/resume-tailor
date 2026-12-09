import { Check, Loader2 } from 'lucide-react';

export default function LoadingOverlay({ steps, current }) {
  return (
    <div className="animate-fade fixed inset-0 z-50 grid place-items-center bg-paper/80 backdrop-blur-sm">
      <div className="card animate-pop w-full max-w-xs p-6">
        <p className="mb-3 font-display text-lg font-extrabold">Working on it<span className="dots" /></p>
        <div className="mb-5 h-3 overflow-hidden rounded-full border-2 border-line bg-surface" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(((current + 0.5) / steps.length) * 100)}>
          <div className="h-full rounded-full bg-primary transition-[width] duration-700 ease-out" style={{ width: `${((current + 0.5) / steps.length) * 100}%` }} />
        </div>
        <ul className="space-y-3.5">
          {steps.map((label, i) => (
            <li key={label} className={`flex items-center gap-3 text-sm transition-opacity ${i > current ? 'opacity-35' : ''}`}>
              <span className={`grid size-6 place-items-center rounded-full border-2 border-line ${i < current ? 'animate-pop bg-primary text-ptext' : 'bg-surface text-accent'}`}>
                {i < current ? <Check size={13} /> : i === current ? <Loader2 size={14} className="animate-spin" /> : null}
              </span>
              <span className={i === current ? 'font-semibold' : ''}>{label}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
