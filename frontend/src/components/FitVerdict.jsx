import { Gauge } from 'lucide-react';

// Honest read of how well the resume matches before you spend time on it.
export function fitLevel(score, missingMust) {
  if (score >= 70 && missingMust <= 1) return { key: 'strong', label: 'Strong fit', tone: 'text-ok bg-ok/10', note: 'Worth applying. Fix the few gaps below.' };
  if (score >= 45) return { key: 'okay', label: 'Possible fit', tone: 'text-warn bg-warn/10', note: 'Apply if you can honestly cover the missing must-haves.' };
  return { key: 'weak', label: 'Weak fit', tone: 'text-bad bg-bad/10', note: 'Low chance of a shortlist. Consider skipping and saving your time for a closer match.' };
}

export default function FitVerdict({ score, missingMust }) {
  const f = fitLevel(score, missingMust);
  return (
    <section className="card animate-fade-up flex items-start gap-3 p-4">
      <span className={`grid size-9 shrink-0 place-items-center rounded-xl ${f.tone}`}><Gauge size={18} /></span>
      <div className="min-w-0">
        <p className="font-semibold">{f.label} <span className="font-normal text-ink/50">· {score}% match, {missingMust} must-have{missingMust === 1 ? '' : 's'} missing</span></p>
        <p className="text-sm text-ink/60">{f.note}</p>
      </div>
    </section>
  );
}
