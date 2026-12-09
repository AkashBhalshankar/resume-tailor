import { useEffect, useState } from 'react';
import { FileText } from 'lucide-react';
import { renderPdf } from '../api';

// Renders the real PDF a moment after the resume stops changing, so the page count is exact, not guessed.
export default function PageFit({ resume }) {
  const [pages, setPages] = useState(null);
  const [busy, setBusy] = useState(true);
  useEffect(() => {
    let dead = false;
    setBusy(true);
    const t = setTimeout(() => {
      renderPdf(resume).then((r) => !dead && setPages(r.pages)).catch(() => !dead && setPages(null)).finally(() => !dead && setBusy(false));
    }, 1200);
    return () => { dead = true; clearTimeout(t); };
  }, [resume]);
  if (pages == null && !busy) return null;
  const ok = pages === 1;
  const tone = pages == null ? 'text-ink/50' : ok ? 'text-ok' : 'text-warn';
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-2.5 py-1 text-xs font-semibold transition-colors ${tone}`} aria-live="polite">
      <FileText size={13} className={busy ? 'animate-pulse' : ''} />
      {pages == null ? 'Checking page fit' : ok ? 'Fits one page' : `${pages} pages, trim a few bullets`}
    </span>
  );
}
