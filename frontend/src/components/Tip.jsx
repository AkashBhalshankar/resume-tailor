import { useState } from 'react';
import { Lightbulb, X } from 'lucide-react';

// One-time hint. Once closed it stays closed on this device.
export default function Tip({ id, children }) {
  const key = `tip_${id}`;
  const [open, setOpen] = useState(() => { try { return !localStorage.getItem(key); } catch { return false; } });
  if (!open) return null;
  const close = () => { setOpen(false); try { localStorage.setItem(key, '1'); } catch { /* storage blocked */ } };
  return (
    <div className="animate-fade-up mb-4 flex items-start gap-2.5 rounded-xl border border-primary/25 bg-primary/10 p-3 text-sm">
      <Lightbulb size={16} className="mt-0.5 shrink-0 text-accent" />
      <p className="min-w-0 flex-1 text-ink/80">{children}</p>
      <button onClick={close} aria-label="Dismiss tip" className="shrink-0 text-ink/50 hover:text-ink"><X size={15} /></button>
    </div>
  );
}
