import { useEffect, useState } from 'react';
import { Check, Loader2, ScanSearch, X } from 'lucide-react';
import { useApp } from '../store';
import { atsScan } from '../api';

// Reads the finished PDF back the way an applicant tracking system would, then reports what it could and could not see.
export default function PdfScan() {
  const { resume, analysis } = useApp();
  const [res, setRes] = useState(null);
  const [err, setErr] = useState(null);

  useEffect(() => {
    let dead = false;
    setRes(null); setErr(null);
    const t = setTimeout(() => {
      atsScan(resume, analysis.keywords)
        .then((r) => !dead && setRes(r))
        .catch((e) => !dead && setErr(e.message));
    }, 400);
    return () => { dead = true; clearTimeout(t); };
  }, [resume, analysis.keywords]);

  return (
    <section className="card p-4 sm:p-5">
      <h2 className="mb-1 flex items-center gap-2 font-bold"><ScanSearch size={18} className="text-accent" /> What an ATS reads from your PDF</h2>
      <p className="mb-3 text-xs text-ink/55">We extract the text from the finished PDF, the way a tracking system does.</p>
      {!res && !err && <p className="flex items-center gap-2 text-sm text-ink/55"><Loader2 size={14} className="animate-spin" /> Scanning…</p>}
      {err && <p className="text-sm text-bad">{err}</p>}
      {res && (
        <>
          <ul className="space-y-2">
            {res.checks.map((c) => (
              <li key={c.id} className="flex items-start gap-2.5 text-sm">
                <span className={`mt-0.5 grid size-5 shrink-0 place-items-center rounded-full text-white ${c.status === 'pass' ? 'bg-ok' : 'bg-bad'}`}>
                  {c.status === 'pass' ? <Check size={12} /> : <X size={12} />}
                </span>
                <span><span className="font-medium">{c.label}.</span> <span className="text-ink/60">{c.detail}</span></span>
              </li>
            ))}
          </ul>
          <p className="mt-3 border-t border-ink/10 pt-3 text-sm">
            <span className="font-semibold">{res.keywords_found} of {res.keywords_total}</span> job keywords found in the PDF text.
            {res.must_missing.length > 0 && <span className="block pt-1 text-xs text-ink/60">Must-haves missing: {res.must_missing.slice(0, 6).join(', ')}.</span>}
          </p>
        </>
      )}
    </section>
  );
}
