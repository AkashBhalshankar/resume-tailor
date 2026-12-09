import { useEffect, useState } from 'react';
import { FileText, Link2, Loader2, Sparkles, X, Zap } from 'lucide-react';
import { useApp } from '../store';
import { analyze, fetchJd, parseJd, parseResume } from '../api';
import UploadZone from '../components/UploadZone';
import LoadingOverlay from '../components/LoadingOverlay';
import ActionBar from '../components/ActionBar';
import { keywordState, liveScore } from '../lib/resume';
import { fitLevel } from '../components/FitVerdict';
import Tip from '../components/Tip';
import { AlertTriangle } from 'lucide-react';

const MIN_JD = 40;

export default function UploadScreen() {
  const { file, setFile, jd, setJd, company, setCompany, role, setRole, begin, toast, profiles, profile, setProfile, deleteProfile, autoAdd, setAutoAdd, history } = useApp();
  const norm = (s) => (s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  // Suggests the saved profile whose skills and titles overlap the job description the most.
  const bestProfile = (() => {
    if (profile || file || profiles.length < 1 || jd.trim().length < MIN_JD) return null;
    const jdl = ` ${jd.toLowerCase()} `;
    const scored = profiles.map((p) => {
      const terms = new Set([p.resume.title, ...(p.resume.skills || []).flatMap((g) => g.items || []), ...(p.resume.experience || []).map((e) => e.role)].filter(Boolean).map((t) => t.toLowerCase()));
      return { p, n: [...terms].filter((t) => t.length > 1 && jdl.includes(t)).length };
    }).sort((a, b) => b.n - a.n);
    return scored[0].n >= 2 && (scored.length === 1 || scored[0].n > scored[1].n) ? scored[0] : null;
  })();
  const dupe = company.trim() && history.find((h) => norm(h.company) === norm(company) && (!role.trim() || norm(h.role) === norm(role) || Date.now() - new Date(h.date).getTime() < 30 * 86400000));
  const [phase, setPhase] = useState(-1);
  const [link, setLink] = useState('');
  const [fetching, setFetching] = useState(false);
  const ready = (file || profile) && jd.trim().length >= MIN_JD;

  useEffect(() => {
    if (jd.trim().length < MIN_JD || (company.trim() && role.trim())) return;

    const timer = setTimeout(async () => {
      try {
        const parsed = await parseJd(jd.trim());
        if (parsed.company && !company.trim()) setCompany(parsed.company);
        if (parsed.role && !role.trim()) setRole(parsed.role);
      } catch {
        // Ignore parse failures; the user can still fill the fields manually.
      }
    }, 450);

    return () => clearTimeout(timer);
  }, [jd, company, role, setCompany, setRole]);

  const loadLink = async (raw = link) => {
    const url = raw.trim();
    if (!url) return;
    setLink(url);
    setFetching(true);
    try {
      const r = await fetchJd(url);
      setJd(r.jd);
      if (r.company) setCompany(r.company);
      if (r.role) setRole(r.role);
      toast('Job details loaded from the link.', 'success');
    } catch (e) {
      toast(e.message, 'error');
    } finally {
      setFetching(false);
    }
  };

  // A link pasted anywhere (link box, description box) or shared from the phone loads the job on its own.
  const asUrl = (t) => { const m = (t || '').trim().match(/^https?:\/\/\S+$/); return m ? m[0] : null; };
  const onPasteLink = (e) => {
    const url = asUrl(e.clipboardData.getData('text'));
    if (url) { e.preventDefault(); loadLink(url); }
  };
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const shared = asUrl(q.get('shared_url')) || (q.get('shared_text') || '').match(/https?:\/\/\S+/)?.[0];
    if (shared) { window.history.replaceState({}, '', window.location.pathname); loadLink(shared); }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const run = async (quick = false) => {
    setPhase(profile ? 1 : 0);
    try {
      const resume = profile ? structuredClone(profile.resume) : (await parseResume(file)).resume;
      setPhase(1);
      const analysis = await analyze(resume, jd.trim());
      const added = begin(resume, analysis, { quick });
      if (quick) {
        const fit = fitLevel(liveScore(analysis, resume), keywordState(analysis, resume).filter((k) => k.tier === 'must' && !k.matched).length);
        if (fit.key === 'weak') toast('Weak fit for this job. Consider skipping it.', 'info');
      }
      if (added) toast(`${added} safe change${added === 1 ? '' : 's'} added for you. Review the rest.`, 'success');
      if (analysis.jd_truncated) toast('Job description is very long. Only the first 8,000 characters were analyzed.', 'info');
    } catch (e) {
      toast(e.message, 'error');
    } finally {
      setPhase(-1);
    }
  };

  return (
    <>
      <div className="mb-5 max-w-2xl pr-12 sm:mb-8 sm:pr-0">
        <h1 className="text-3xl font-extrabold leading-[1.05] sm:text-5xl">Match your <span className="marker">resume</span> to the job</h1>
        <p className="mt-2 text-ink/60">Upload your resume and paste the job description. You decide which changes go in.</p>
      </div>

      <Tip id="upload">Paste a job link and it fills the description. Quick tailor adds the safe changes and jumps straight to the PDF.</Tip>
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card p-4 sm:p-5">
          <h2 className="mb-3 font-semibold">Your resume</h2>
          {profile ? (
            <div className="animate-pop flex min-h-[300px] flex-col items-center justify-center gap-3 rounded-2xl border border-accent/30 bg-accent/5 p-6 text-center">
              <span className="grid size-14 place-items-center rounded-2xl bg-accent text-white shadow-lg shadow-accent/25"><FileText size={26} /></span>
              <div><p className="font-semibold">{profile.name}</p><p className="text-xs text-ink/50">Saved profile, no upload needed</p></div>
              <button onClick={() => setProfile(null)} className="btn-ghost !py-1.5"><X size={14} /> Use a PDF instead</button>
            </div>
          ) : (
            <UploadZone file={file} onFile={(f) => { setFile(f); if (f) setProfile(null); }} />
          )}
          {bestProfile && (
            <button onClick={() => { setProfile(bestProfile.p); setFile(null); }} className="animate-pop mt-3 flex w-full items-center gap-2 rounded-xl border border-primary/30 bg-primary/10 p-3 text-left text-sm">
              <Sparkles size={16} className="shrink-0 text-accent" />
              <span>Best saved profile for this job: <b>{bestProfile.p.name}</b> ({bestProfile.n} matching skills). Tap to use it.</span>
            </button>
          )}
          {profiles.length > 0 && !profile && (
            <div className="mt-4 border-t border-ink/10 pt-4">
              <p className="mb-2 text-sm font-semibold">Or start from a saved profile</p>
              <div className="flex flex-wrap gap-2">
                {profiles.map((p) => (
                  <span key={p.id} className="animate-pop inline-flex items-center rounded-full border border-ink/15 bg-white text-sm transition hover:border-accent">
                    <button onClick={() => { setProfile(p); setFile(null); }} className="rounded-l-full py-1.5 pl-3.5 pr-2 font-medium hover:text-accent">{p.name}</button>
                    <button onClick={() => deleteProfile(p.id)} aria-label={`Delete ${p.name}`} className="rounded-r-full py-1.5 pl-1 pr-2.5 text-ink/40 hover:text-bad"><X size={13} /></button>
                  </span>
                ))}
              </div>
            </div>
          )}
        </section>

        <section className="card flex flex-col p-4 sm:p-5">
          <label htmlFor="jd" className="mb-3 font-semibold">Job description</label>
          <form className="mb-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); loadLink(); }}>
            <div className="relative min-w-0 flex-1">
              <Link2 size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink/40" />
              <input className="input !pl-9" type="url" inputMode="url" value={link} onChange={(e) => setLink(e.target.value)} placeholder="Paste the job link" aria-label="Job link" onPaste={onPasteLink} />
            </div>
            <button type="submit" disabled={!link.trim() || fetching} className="btn-outline shrink-0">
              {fetching ? <Loader2 size={16} className="animate-spin" /> : 'Fetch'}
            </button>
          </form>
          <textarea id="jd" value={jd} onChange={(e) => setJd(e.target.value)} onPaste={onPasteLink} placeholder="…or paste the full job description here"
            className="input min-h-[160px] flex-1 sm:min-h-[220px] resize-none leading-relaxed" />
          <p className={`mt-1.5 text-xs transition-colors ${jd && jd.trim().length < MIN_JD ? 'text-warn' : 'text-ink/45'}`}>
            {jd.trim().length < MIN_JD ? `Add a little more, at least ${MIN_JD} characters.` : `${jd.trim().length.toLocaleString()} characters`}
          </p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <input className="input" value={company} onChange={(e) => setCompany(e.target.value)} placeholder="Company (optional)" aria-label="Company" />
            <input className="input" value={role} onChange={(e) => setRole(e.target.value)} placeholder="Role (optional)" aria-label="Role" />
          </div>
          {dupe && (
            <p className="animate-fade-up mt-3 flex items-start gap-2 rounded-xl bg-warn/10 p-3 text-sm text-warn">
              <AlertTriangle size={16} className="mt-0.5 shrink-0" />
              <span>You already applied to {dupe.company} ({dupe.role}) on {new Date(dupe.date).toLocaleDateString()}. Two near-identical applications can look careless.</span>
            </p>
          )}
          <label className="mt-4 flex cursor-pointer items-center gap-2 text-sm text-ink/70">
            <input type="checkbox" checked={autoAdd} onChange={(e) => setAutoAdd(e.target.checked)} className="size-4 accent-blue-700" />
            Auto-add safe changes (checked against your resume, no missing numbers)
          </label>
        </section>
      </div>

      <ActionBar hint="Quick tailor adds the safe changes and takes you straight to the download." right={
        <>
          <button onClick={() => run(true)} disabled={!ready || phase >= 0} className="btn-outline"><Zap size={16} /> Quick tailor</button>
          <button onClick={() => run(false)} disabled={!ready || phase >= 0} className="btn-primary"><Sparkles size={16} /> Analyze match</button>
        </>
      } />
      {phase >= 0 && <LoadingOverlay steps={profile ? ['Loading your profile', 'Matching against the job'] : ['Reading your PDF', 'Matching against the job']} current={phase} />}
    </>
  );
}
