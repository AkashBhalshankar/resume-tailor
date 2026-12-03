import { useState } from 'react';
import { Copy, ExternalLink, Pencil, Check } from 'lucide-react';
import { copyText, loadLinks, saveLinks } from '../lib/links';

export default function QuickLinks({ toast }) {
  const [links, setLinks] = useState(loadLinks);
  const [editing, setEditing] = useState(false);

  const copy = async (label, url) => {
    if (!url.trim()) return toast(`No ${label} link set`, 'error');
    toast((await copyText(url)) ? `Copied ${label} link` : 'Copy failed. Press and hold the link to copy.', 'success');
  };
  const copyAll = async () => {
    const text = links.filter((l) => l.url.trim()).map((l) => `${l.label}: ${l.url}`).join('\n');
    toast((await copyText(text)) ? 'Copied all links' : 'Copy failed', 'success');
  };
  const change = (id, url) => setLinks(saveLinks(links.map((l) => (l.id === id ? { ...l, url } : l))));

  return (
    <section className="card p-4 sm:p-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="font-bold">Quick links</h2>
        <div className="flex gap-2">
          <button onClick={copyAll} className="btn-outline !px-3 !py-1.5 !text-xs"><Copy size={14} /> Copy all</button>
          <button onClick={() => setEditing((e) => !e)} className="btn-ghost !px-3 !py-1.5 !text-xs">
            {editing ? <><Check size={14} /> Done</> : <><Pencil size={14} /> Edit</>}
          </button>
        </div>
      </div>
      <ul className="space-y-2">
        {links.map((l) => (
          <li key={l.id} className="flex items-center gap-2">
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-ink/55">{l.label}</p>
              {editing ? (
                <input className="input !py-2" inputMode="url" value={l.url} onChange={(e) => change(l.id, e.target.value)} placeholder={`${l.label} URL`} aria-label={`${l.label} URL`} />
              ) : (
                <p className="truncate text-sm">{l.url || <span className="text-ink/40">Not set</span>}</p>
              )}
            </div>
            <button onClick={() => copy(l.label, l.url)} aria-label={`Copy ${l.label} link`} className="btn-outline !size-11 shrink-0 !p-0"><Copy size={16} /></button>
            {l.url && <a href={l.url} target="_blank" rel="noopener noreferrer" aria-label={`Open ${l.label}`} className="btn-ghost !size-11 shrink-0 !p-0"><ExternalLink size={16} /></a>}
          </li>
        ))}
      </ul>
    </section>
  );
}
