import { useRef, useState } from 'react';
import { Check, FileText, UploadCloud, X } from 'lucide-react';
import { useApp } from '../store';

export default function UploadZone({ file, onFile }) {
  const [drag, setDrag] = useState(false);
  const input = useRef();
  const { toast } = useApp();

  const take = (f) => {
    if (!f) return;
    if (!/\.pdf$/i.test(f.name)) return toast('Please choose a PDF file.', 'error');
    if (f.size > 5 * 1024 * 1024) return toast('That PDF is over 5 MB.', 'error');
    onFile(f);
  };

  if (file) {
    return (
      <div className="animate-pop flex min-h-[180px] flex-col items-center justify-center gap-3 rounded-2xl border-2 border-line bg-primary/10 p-6 text-center sm:min-h-[300px]">
        <span className="sticker relative grid size-14 -rotate-3 place-items-center rounded-2xl bg-primary text-ptext"><FileText size={26} />
          <span className="animate-pop absolute -right-2 -top-2 grid size-6 place-items-center rounded-full border-2 border-line bg-primary text-ptext [animation-delay:.25s]"><Check size={13} strokeWidth={3} /></span>
        </span>
        <div>
          <p className="max-w-[260px] truncate font-semibold">{file.name}</p>
          <p className="text-xs text-ink/50">{(file.size / 1024).toFixed(0)} KB, ready to analyze</p>
        </div>
        <button onClick={() => onFile(null)} className="btn-ghost !py-1.5"><X size={14} /> Replace file</button>
      </div>
    );
  }

  return (
    <div role="button" tabIndex={0} aria-label="Upload resume PDF"
      onClick={() => input.current.click()}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && input.current.click()}
      onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
      onDragLeave={() => setDrag(false)}
      onDrop={(e) => { e.preventDefault(); setDrag(false); take(e.dataTransfer.files[0]); }}
      className={`flex min-h-[180px] cursor-pointer sm:min-h-[300px] flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed p-6 text-center transition-all duration-200 ${
        drag ? 'scale-[1.03] border-solid border-line bg-primary/15' : 'border-ink/30 hover:border-line hover:bg-primary/5'}`}>
      <span className={`sticker grid size-14 place-items-center rounded-2xl transition-transform duration-300 ${drag ? 'animate-wiggle text-accent' : 'text-ink/60'}`}>
        <UploadCloud size={26} />
      </span>
      <div>
        <p className="font-semibold">Drop your resume here</p>
        <p className="text-sm text-ink/55">or click to browse. PDF only, up to 5 MB.</p>
      </div>
      <input ref={input} type="file" accept="application/pdf,.pdf" className="hidden" onChange={(e) => { take(e.target.files[0]); e.target.value = ''; }} />
    </div>
  );
}
