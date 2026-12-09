import { Lightbulb, MessageSquareReply } from 'lucide-react';
import { useApp } from '../store';
import { copyText } from '../lib/links';

const DAY = 86400000;
export const staleCount = (rows) => rows.filter((r) => r.status === 'Applied' && Date.now() - new Date(r.date).getTime() > 14 * DAY).length;

const avg = (xs) => (xs.length ? Math.round(xs.reduce((s, r) => s + r.score, 0) / xs.length) : null);

// Turns the status log into plain advice, so each regret mail teaches something.
export const followUps = (rows) => rows.filter((r) => r.status === 'Applied' && !r.followedUp && Date.now() - new Date(r.date).getTime() > 7 * DAY);
const followText = (r) => `Hi ${r.company} team,\n\nI applied for the ${r.role} role on ${new Date(r.date).toLocaleDateString()} and wanted to check in. I am still very interested and happy to share anything that helps your review. Could you tell me where the process stands?\n\nThank you for your time.`;

export default function Insights({ rows, onMarkStale }) {
  const { markFollowedUp, toast } = useApp();
  const due = followUps(rows).slice(0, 3);
  const won = rows.filter((r) => r.status === 'Interview' || r.status === 'Offer');
  const lost = rows.filter((r) => r.status === 'Rejected' || r.status === 'No reply');
  const stale = staleCount(rows);
  const decided = won.length + lost.length;
  const lines = [];
  if (decided >= 3) lines.push(`Interview rate so far: ${Math.round((won.length / decided) * 100)}% of ${decided} answered or closed applications.`);
  const aw = avg(won), al = avg(lost);
  if (aw != null && al != null) lines.push(aw > al ? `Matches that got interviews averaged ${aw}%, against ${al}% for the rest. Aim above ${aw}%.` : `Match score did not separate wins (${aw}%) from losses (${al}%). Role fit or seniority may matter more.`);
  else if (al != null && decided >= 3 && won.length === 0) lines.push(`No interviews yet and closed applications averaged ${al}% match. Apply only when the match is higher.`);
  if (!lines.length && !stale && !due.length) return null;
  return (
    <section className="card animate-fade-up space-y-2 p-4">
      <p className="flex items-center gap-2 text-sm font-semibold"><Lightbulb size={16} className="text-accent" /> What your log says</p>
      {lines.map((l) => <p key={l} className="text-sm text-ink/70">{l}</p>)}
      {due.length > 0 && (
        <div className="space-y-1.5 pt-1">
          <p className="flex items-center gap-2 text-sm font-semibold"><MessageSquareReply size={16} className="text-accent" /> Time to follow up</p>
          {due.map((r) => (
            <div key={r.id} className="flex items-center justify-between gap-2 rounded-xl border border-line px-3 py-2 text-sm">
              <span className="min-w-0 truncate">{r.company} <span className="text-ink/50">· {r.role}</span></span>
              <button onClick={async () => { toast((await copyText(followText(r))) ? 'Follow-up copied. Send it to the recruiter.' : 'Copy failed', 'success'); markFollowedUp(r.id); }} className="btn-outline !min-h-0 shrink-0 !px-3 !py-1 !text-xs">Copy message</button>
            </div>
          ))}
        </div>
      )}
      {stale > 0 && (
        <p className="flex flex-wrap items-center gap-2 text-sm text-ink/70">
          {stale} application{stale === 1 ? ' is' : 's are'} older than 14 days with no update.
          <button onClick={onMarkStale} className="btn-outline !min-h-0 !px-3 !py-1 !text-xs">Mark as no reply</button>
        </p>
      )}
    </section>
  );
}
