import { Sparkles } from 'lucide-react';

export default function OutreachForm({ onGenerate, busy, disabled }) {
  return (
    <div className="card space-y-2 p-4 sm:p-5">
      <button onClick={onGenerate} disabled={busy || disabled} className="btn-primary w-full"><Sparkles size={16} /> {busy ? 'Writing…' : 'Write note'}</button>
      {disabled && <p className="text-center text-xs text-ink/50">Analyze a resume against a job first to write a tailored note.</p>}
    </div>
  );
}
