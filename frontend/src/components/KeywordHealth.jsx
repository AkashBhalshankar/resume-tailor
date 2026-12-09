import { keywordHealth } from '../lib/density';

export default function KeywordHealth({ resume, keywords }) {
  const { stuffed, listOnly } = keywordHealth(resume, keywords);
  if (!stuffed.length && !listOnly.length) return null;
  return (
    <div className="mt-3 space-y-1.5 rounded-xl bg-warn/10 p-3 text-sm text-warn">
      {listOnly.length > 0 && <p><b>Only in your skills list:</b> {listOnly.join(', ')}. Show each in a bullet too, as proof you used it.</p>}
      {stuffed.length > 0 && <p><b>Repeated too often:</b> {stuffed.map((s) => `${s.term} (${s.n}x)`).join(', ')}. Cut some so it does not look stuffed.</p>}
    </div>
  );
}
