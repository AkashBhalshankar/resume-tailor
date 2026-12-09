import { useEffect, useState } from 'react';
import { CheckCircle2, CircleHelp, Loader2, ShieldAlert, XCircle } from 'lucide-react';
import { eligibility } from '../api';

const ICON = { met: [CheckCircle2, 'text-ok'], unmet: [XCircle, 'text-bad'], unknown: [CircleHelp, 'text-warn'] };

// Hard requirements are what filters reject on before anyone reads the resume. Check them first.
export default function Eligibility({ resume, jd }) {
  const [reqs, setReqs] = useState(null);
  const [err, setErr] = useState(false);
  useEffect(() => {
    let dead = false;
    setReqs(null); setErr(false);
    eligibility(resume, jd).then((r) => !dead && setReqs(r.requirements)).catch(() => !dead && setErr(true));
    return () => { dead = true; };
  }, [jd]); // eslint-disable-line react-hooks/exhaustive-deps
  if (err) return null;
  const unmet = reqs?.filter((r) => r.status === 'unmet').length || 0;
  return (
    <section className="card animate-fade-up p-5">
      <h2 className="mb-1 flex items-center gap-2 font-bold"><ShieldAlert size={17} className={unmet ? 'text-bad' : 'text-accent'} /> Hard requirements</h2>
      {reqs === null && <p className="flex items-center gap-2 text-sm text-ink/55"><Loader2 size={14} className="animate-spin" /> Checking what the job requires</p>}
      {reqs?.length === 0 && <p className="text-sm text-ink/60">The job lists no hard requirements.</p>}
      {unmet > 0 && <p className="mb-2 text-sm text-bad">{unmet} requirement{unmet === 1 ? '' : 's'} not met. Filters may reject this application before a person reads it.</p>}
      <ul className="space-y-2">
        {reqs?.map((r, i) => {
          const [Icon, tone] = ICON[r.status];
          return (
            <li key={i} className="flex items-start gap-2.5 text-sm">
              <Icon size={17} className={`mt-0.5 shrink-0 ${tone}`} />
              <span className="min-w-0"><span className="font-medium">{r.text}</span>{r.detail && <span className="block text-ink/55">{r.detail}</span>}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
