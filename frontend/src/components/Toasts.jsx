import { AlertTriangle, Check, Info } from 'lucide-react';
import { useApp } from '../store';

const STYLE = {
  success: ['bg-ok', Check],
  error: ['bg-bad', AlertTriangle],
  info: ['bg-accent', Info],
};

export default function Toasts() {
  const { toasts, closeToast } = useApp();
  return (
    <div className="fixed bottom-24 right-4 z-[60] flex flex-col gap-2" aria-live="polite">
      {toasts.map((t) => {
        const [bg, Icon] = STYLE[t.type] || STYLE.info;
        return (
          <div key={t.id} className="animate-slide-in relative flex max-w-sm overflow-hidden items-start gap-3 rounded-xl border border-ink/10 bg-white px-4 py-3 text-sm shadow-lg">
            <span className={`mt-0.5 grid size-5 shrink-0 place-items-center rounded-full text-white ${bg}`}><Icon size={12} /></span>
            <span>{t.msg}</span>
            {t.action && <span aria-hidden className="absolute inset-x-0 bottom-0 h-1 origin-left bg-primary" style={{ animation: 'drain 6s linear forwards' }} />}
            {t.action && <button onClick={t.action.fn} className="ml-2 rounded-lg border-2 border-line bg-primary px-2.5 py-0.5 text-xs font-extrabold text-ptext transition-transform active:scale-90">{t.action.label}</button>}
          </div>
        );
      })}
    </div>
  );
}
