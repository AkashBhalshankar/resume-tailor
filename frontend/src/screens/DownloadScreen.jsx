import { useEffect, useState } from 'react';
import { AlertTriangle, ArrowLeft, Check, ClipboardCopy, Download, FileType2, Loader2, Mail, ScrollText, Share2 } from 'lucide-react';
import { useApp } from '../store';
import { coverLetter, renderDocx, renderPdf, renderTextToPdf } from '../api';
import { resumeToText } from '../lib/resumeText';
import { copyText } from '../lib/links';
import { countPlaceholders, liveScore, slug } from '../lib/resume';
import ScoreRing from '../components/ScoreRing';
import Skeleton from '../components/Skeleton';
import AtsPanel from '../components/AtsPanel';
import PdfScan from '../components/PdfScan';
import ActionBar from '../components/ActionBar';
import { confetti, tap } from '../lib/fx';

function Stat({ ok, children }) {
  return (
    <li className="flex items-start gap-2.5 text-sm">
      <span className={`mt-0.5 grid size-5 shrink-0 place-items-center rounded-full text-white ${ok ? 'bg-ok' : 'bg-warn'}`}>{ok ? <Check size={12} /> : <AlertTriangle size={11} />}</span>
      <span>{children}</span>
    </li>
  );
}

export default function DownloadScreen() {
  const { resume, analysis, applied, company, role, jd, note, setNote, setScreen, recordHistory, toast } = useApp();
  const [letterBusy, setLetterBusy] = useState(false);
  const [pdf, setPdf] = useState(null);
  const [error, setError] = useState(null);
  const [saved, setSaved] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let dead = false, url;
    setPdf(null); setError(null);
    renderPdf(resume)
      .then((r) => { if (!dead) { url = URL.createObjectURL(r.blob); setPdf({ ...r, url }); } })
      .catch((e) => !dead && setError(e.message));
    return () => { dead = true; if (url) URL.revokeObjectURL(url); };
  }, [resume, attempt]);

  const score = liveScore(analysis, resume);
  const left = countPlaceholders(resume);
  const count = Object.keys(applied).length;

  const fileName = `${slug(resume.name) || 'Resume'}_Resume${company ? `_${slug(company)}` : ''}.pdf`;
  const canShare = typeof navigator !== 'undefined' && !!navigator.canShare && navigator.canShare({ files: [new File([], 'x.pdf', { type: 'application/pdf' })] });

  const share = async () => {
    try {
      await navigator.share({ files: [new File([pdf.blob], fileName, { type: 'application/pdf' })], title: fileName });
    } catch (e) {
      if (e?.name === 'AbortError') return;
      return toast('Sharing failed. Use Download instead.', 'error');
    }
    await recordHistory(score);
    setSaved(true);
    confetti();
    toast('Shared and saved to your history', 'success');
  };

  const downloadDocx = async () => {
    try {
      const blob = await renderDocx(resume);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = fileName.replace(/\.pdf$/, '.docx'); a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      await recordHistory(score); setSaved(true);
    } catch (e) { toast(e.message, 'error'); }
  };
  // Uses the note from the Outreach screen if there is one, otherwise writes it now. Saved next to the resume with a matching name.
  const downloadLetter = async () => {
    setLetterBusy(true);
    try {
      let text = note;
      if (!text.trim()) {
        const highlights = Object.values(applied).filter((a) => a.suggestion.kind !== 'skill').map((a) => a.text);
        text = (await coverLetter({ resume, jd, company, role, tone: 'formal', highlights, format_type: 'Cover Letter' })).note;
        setNote(text);
      }
      const blob = await (await renderTextToPdf(text)).blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = fileName.replace('_Resume', '_Cover_Letter'); a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) { toast(e.message, 'error'); } finally { setLetterBusy(false); }
  };
  const copyPlain = async () => toast((await copyText(resumeToText(resume))) ? 'Plain text copied. Paste it into the portal.' : 'Copy failed', 'success');

  const download = async () => {
    const a = document.createElement('a');
    a.href = pdf.url;
    a.download = fileName;
    a.click();
    await recordHistory(score);
    setSaved(true);
    confetti();
    tap(25);
    toast('Downloaded and saved to your history', 'success');
  };

  return (
    <>
      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <section className="card overflow-hidden p-2">
          {pdf ? (
            <iframe title="Resume preview" src={`${pdf.url}#toolbar=0&navpanes=0&view=FitH`} className="animate-fade h-[75vh] w-full rounded-xl bg-white" />
          ) : error ? (
            <div className="grid h-[60vh] place-content-center gap-3 text-center">
              <p className="max-w-sm text-sm text-ink/70">{error}</p>
              <button onClick={() => setAttempt((n) => n + 1)} className="btn-outline mx-auto">Try again</button>
            </div>
          ) : (
            <div className="space-y-3 p-8"><p className="text-center font-display text-lg font-extrabold">Building your PDF<span className="dots" /></p><Skeleton className="mx-auto h-7 w-1/2" /><Skeleton className="mx-auto h-3 w-2/3" />
              {Array.from({ length: 12 }).map((_, i) => <Skeleton key={i} className="h-3" />)}</div>
          )}
        </section>

        <aside className="space-y-5 lg:sticky lg:top-24 lg:self-start">
          <div className="card flex items-center gap-4 p-5">
            <ScoreRing value={score} size={96} />
            <div><p className="font-bold">Final match</p><p className="text-sm text-ink/55">{count} change{count === 1 ? '' : 's'} added</p></div>
          </div>
          <ul className="card space-y-3 p-5">
            {pdf && <Stat ok={pdf.pages === 1}>{pdf.pages === 1 ? 'Fits on one page' : `Runs to ${pdf.pages} pages. Remove a few bullets in the review step.`}</Stat>}
            <Stat ok={left === 0}>
              {left === 0 ? 'No placeholders left' : (
                <>{left} bullet{left === 1 ? '' : 's'} still contain [placeholders]. <button onClick={() => setScreen('edit')} className="font-semibold text-accent underline">Fill them in</button></>
              )}
            </Stat>
            <Stat ok>Plain text layout that applicant systems can read</Stat>
          </ul>
          <div className="card flex flex-wrap gap-2 p-4">
            <p className="w-full text-sm font-semibold">Other formats</p>
            <button onClick={downloadDocx} disabled={left > 0} className="btn-outline !py-1.5 !text-xs"><FileType2 size={14} /> Word (.docx)</button>
            <button onClick={downloadLetter} disabled={letterBusy || jd.trim().length < 40} className="btn-outline !py-1.5 !text-xs" title={jd.trim().length < 40 ? 'Needs a job description' : undefined}>
              {letterBusy ? <Loader2 size={14} className="animate-spin" /> : <ScrollText size={14} />} Cover letter PDF
            </button>
            <button onClick={copyPlain} className="btn-outline !py-1.5 !text-xs"><ClipboardCopy size={14} /> Copy as plain text</button>
          </div>
          <PdfScan />
          <AtsPanel pages={pdf ? pdf.pages : null} />
        </aside>
      </div>

      <ActionBar
        hint={left > 0 ? `Fill in ${left} [placeholder${left === 1 ? '' : 's'}] to download` : undefined}
        left={<button onClick={() => setScreen('edit')} className="btn-ghost"><ArrowLeft size={16} /> Back</button>}
        right={<>
          <button onClick={() => setScreen('outreach')} className="btn-outline"><Mail size={16} /><span className="hidden sm:inline"> Outreach</span></button>
          {canShare && <button onClick={share} disabled={!pdf || left > 0} className="btn-outline" aria-label="Share PDF"><Share2 size={16} /><span className="hidden sm:inline"> Share</span></button>}
          <button onClick={download} disabled={!pdf || left > 0} title={left > 0 ? 'Fill in the [placeholders] first' : undefined} className="btn-primary">
            {saved ? <Check size={16} className="animate-pop" /> : <Download size={16} />} {saved ? 'Download again' : 'Download PDF'}
          </button>
        </>} />
    </>
  );
}
