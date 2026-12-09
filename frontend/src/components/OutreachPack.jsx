import { useState } from 'react';
import { Check, Copy, Loader2, Package } from 'lucide-react';
import { coverLetter } from '../api';
import { copyText } from '../lib/links';

function Card({ title, text, setText }) {
  const [done, setDone] = useState(false);
  return (
    <div className="rounded-xl border border-line p-3">
      <div className="mb-1.5 flex items-center justify-between"><p className="text-sm font-semibold">{title}</p>
        <button onClick={async () => { if (await copyText(text)) { setDone(true); setTimeout(() => setDone(false), 1600); } }} className="btn-ghost !min-h-0 !px-2 !py-1 !text-xs">
          {done ? <><Check size={13} className="text-ok" /> Copied</> : <><Copy size={13} /> Copy</>}
        </button></div>
      <textarea value={text} onChange={(e) => setText(e.target.value)} rows={5} className="w-full resize-none bg-transparent text-sm leading-relaxed outline-none" />
    </div>
  );
}

// One tap for the two short messages you send after applying: a recruiter email and a LinkedIn connection note.
export default function OutreachPack({ resume, jd, company, role, highlights, toast }) {
  const [busy, setBusy] = useState(false);
  const [pack, setPack] = useState(null);
  const make = async () => {
    setBusy(true);
    try {
      const base = { resume, jd, company, role, tone: 'friendly', highlights };
      const [a, b] = await Promise.all([
        coverLetter({ ...base, format_type: 'Outreach Summary' }),
        coverLetter({ ...base, format_type: 'LinkedIn Note' }),
      ]);
      setPack({ recruiter: a.note, linkedin: b.note });
    } catch (e) { toast(e.message, 'error'); } finally { setBusy(false); }
  };
  return (
    <section className="card space-y-3 p-4 sm:p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 font-bold"><Package size={17} className="text-accent" /> Outreach pack</h2>
        <button onClick={make} disabled={busy || !resume || !jd} className="btn-outline !py-1.5 !text-xs">{busy ? <Loader2 size={14} className="animate-spin" /> : null} {pack ? 'Rewrite both' : 'Write both messages'}</button>
      </div>
      {!pack && <p className="text-sm text-ink/55">A short recruiter email and a LinkedIn note, written from this resume and job.</p>}
      {pack && <>
        <Card title="Recruiter email" text={pack.recruiter} setText={(t) => setPack((p) => ({ ...p, recruiter: t }))} />
        <Card title="LinkedIn note" text={pack.linkedin} setText={(t) => setPack((p) => ({ ...p, linkedin: t }))} />
      </>}
    </section>
  );
}
