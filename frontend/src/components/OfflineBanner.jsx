import { useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';

export default function OfflineBanner() {
  const [off, setOff] = useState(typeof navigator !== 'undefined' && navigator.onLine === false);
  useEffect(() => {
    const on = () => setOff(false), offf = () => setOff(true);
    window.addEventListener('online', on); window.addEventListener('offline', offf);
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', offf); };
  }, []);
  if (!off) return null;
  return <div role="status" className="animate-fade-up fixed inset-x-3 top-3 z-50 mx-auto flex max-w-md items-center gap-2 rounded-xl border border-line bg-surface px-3 py-2 text-sm shadow-soft"><WifiOff size={15} className="text-warn" /> You are offline. Saved profiles and history still work. Analysis and PDFs need a connection.</div>;
}
