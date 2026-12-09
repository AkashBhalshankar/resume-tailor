import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowUpDown, BookmarkPlus, CheckCheck, PartyPopper } from 'lucide-react';
import Tip from '../components/Tip';
import Eligibility from '../components/Eligibility';
import KeywordHealth from '../components/KeywordHealth';
import { useApp } from '../store';
import { hasPlaceholder, keywordState, liveScore } from '../lib/resume';
import ScoreRing from '../components/ScoreRing';
import KeywordChips from '../components/KeywordChips';
import SuggestionCard from '../components/SuggestionCard';
import TweakModal from '../components/TweakModal';
import ResumePreview from '../components/ResumePreview';
import ActionBar from '../components/ActionBar';
import AtsPanel from '../components/AtsPanel';
import Checklist from '../components/Checklist';
import { ScoreRingMini } from '../components/ScoreMini';
import JdView from '../components/JdView';
import PageFit from '../components/PageFit';
import FitVerdict from '../components/FitVerdict';
import { countPlaceholders } from '../lib/resume';

export default function ReviewScreen() {
  const { resume, base, jd, analysis, applied, discarded, accept, acceptAll, undo, discard, setScreen, saveProfile, toast, sortSkills } = useApp();
  const [view, setView] = useState('tailored');
  const scoreCard = useRef(null);
  const [pill, setPill] = useState(false);
  // The score slides into view under the header once the big score card has scrolled away.
  useEffect(() => {
    const el = scoreCard.current;
    if (!el || typeof IntersectionObserver === 'undefined') return undefined;
    const io = new IntersectionObserver(([e]) => setPill(!e.isIntersecting && e.boundingClientRect.top < 0), { rootMargin: '-110px 0px 0px 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const [naming, setNaming] = useState(false);
  const [profileName, setProfileName] = useState('');
  const [tab, setTab] = useState('todo');
  const [editing, setEditing] = useState(null);

  const score = liveScore(analysis, resume);
  const keywords = keywordState(analysis, resume);
  const todo = analysis.suggestions.filter((s) => !applied[s.id] && !discarded.includes(s.id));
  const done = analysis.suggestions.filter((s) => applied[s.id]);
  const list = tab === 'todo' ? todo : done;
  const hotTexts = new Set(Object.values(applied).map((a) => a.text));
  const needNumbers = todo.filter((s) => s.needs_metric && hasPlaceholder(s.text)).length;
  const missing = keywords.filter((k) => k.tier === 'must' && !k.matched).length;
  const checklist = [
    { label: todo.length ? `${todo.length} suggestion${todo.length === 1 ? '' : 's'} to review` : 'All suggestions reviewed', ok: todo.length === 0 },
    { label: needNumbers ? `${needNumbers} need your numbers` : 'No numbers missing', ok: needNumbers === 0 && countPlaceholders(resume) === 0 },
    { label: missing ? `${missing} must-have keyword${missing === 1 ? '' : 's'} missing` : 'All must-have keywords in', ok: missing === 0 },
  ];

  const addAll = () => {
    const { added, skipped } = acceptAll(todo);
    toast(skipped ? `Added ${added}. ${skipped} need your numbers first.` : `Added ${added} suggestion${added === 1 ? '' : 's'}.`, 'success');
  };

  const tabs = [['todo', `To review (${todo.length})`], ['done', `Added (${done.length})`]];

  return (
    <>
      {pill && <div className="animate-slide-in fixed right-3 top-[7.4rem] z-30 md:top-[4.6rem]"><ScoreRingMini value={score} /></div>}
      <Tip id="review">Dots under each bullet show its strength: green has a number, amber could use one, red is vague. Fix the red ones first.</Tip>
      <div className="grid gap-6 lg:grid-cols-2">
        <section id="resume-preview" className="card order-2 p-4 sm:p-6 lg:order-1 lg:sticky lg:top-24 lg:max-h-[calc(100vh-11rem)] lg:self-start lg:overflow-y-auto">
          <div className="mb-3 flex items-start justify-between gap-3">
            <div className="space-y-2"><p className="text-xs text-ink/50">Click any line to edit it. Highlighted lines came from your accepted suggestions.</p><PageFit resume={resume} /></div>
            {naming ? (
              <form className="animate-fade flex shrink-0 gap-1.5" onSubmit={(e) => { e.preventDefault(); saveProfile(profileName); setNaming(false); setProfileName(''); }}>
                <input autoFocus className="input !w-36 !py-1.5" value={profileName} onChange={(e) => setProfileName(e.target.value)} placeholder="e.g. AI Engineer" aria-label="Profile name" />
                <button className="btn-primary !px-3 !py-1.5">Save</button>
              </form>
            ) : (
              <button onClick={() => setNaming(true)} className="btn-ghost shrink-0 !px-2.5 !py-1.5 !text-xs"><BookmarkPlus size={14} /> Save as profile</button>
            )}
          </div>
          <div className="mb-3 inline-flex rounded-xl border-2 border-line bg-surface p-0.5" role="tablist" aria-label="Resume version">
            {[['original', 'Original'], ['tailored', 'Tailored']].map(([k, label]) => (
              <button key={k} role="tab" aria-selected={view === k} onClick={() => setView(k)}
                className={`rounded-lg px-3 py-1 text-xs font-bold transition-all duration-200 [transition-timing-function:cubic-bezier(.34,1.56,.64,1)] ${view === k ? 'bg-primary text-ptext' : 'text-ink/60'}`}>{label}</button>
            ))}
          </div>
          <div key={view} className="animate-fade">
            <ResumePreview resume={view === 'original' && base ? base : resume} hotTexts={view === 'original' ? new Set() : hotTexts} tags={view === 'tailored'} />
          </div>
        </section>

        <div className="order-1 min-w-0 space-y-4 sm:space-y-5 lg:order-2">
          <FitVerdict score={score} missingMust={missing} />

          <section ref={scoreCard} className="card flex items-center gap-5 p-5">
            <ScoreRing value={score} />
            <div className="min-w-0">
              <h2 className="font-bold">Job match</h2>
              <p className="mt-1 text-sm leading-relaxed text-ink/60">{analysis.summary}</p>
            </div>
          </section>

          {jd.trim().length >= 40 && <Eligibility resume={base || resume} jd={jd} />}

          <Checklist items={checklist} score={score} onDone={() => setScreen('edit')} />

          <JdView jd={jd} keywords={keywords} />

          <AtsPanel />

          <section className="card p-5">
            <h2 className="mb-3 font-bold">Keywords from the job</h2>
            <KeywordChips keywords={keywords} />
            <KeywordHealth resume={resume} keywords={keywords} />
            <button onClick={sortSkills} className="btn-outline mt-3 !py-1.5 !text-xs"><ArrowUpDown size={14} /> Put matching skills first</button>
          </section>

          <section>
            <div className="mb-3 flex gap-1 rounded-xl bg-ink/5 p-1">
              {tabs.map(([k, label]) => (
                <button key={k} onClick={() => setTab(k)} className={`flex-1 rounded-lg py-2 text-sm font-medium transition-all ${tab === k ? 'bg-white text-accent shadow' : 'text-ink/60 hover:text-ink'}`}>{label}</button>
              ))}
            </div>
            {tab === 'todo' && todo.length > 0 && (
              <div className="mb-3 flex items-center justify-between gap-3">
                <p className="text-xs text-ink/50 sm:hidden">Swipe right to add, left to dismiss.</p>
                <button onClick={addAll} className="btn-outline ml-auto !py-1.5 !text-xs"><CheckCheck size={14} /> Add all ({todo.length})</button>
              </div>
            )}
            {list.map((s, i) => (
              <SuggestionCard key={s.id} s={s} index={i} applied={!!applied[s.id]}
                onAccept={() => accept(s, s.text)} onTweak={() => setEditing(s)} onDiscard={() => discard(s)} onUndo={() => undo(s)} />
            ))}
            {list.length === 0 && (
              <div className="card animate-fade-up grid place-items-center gap-2 p-8 text-center">
                <PartyPopper className="text-accent" />
                <p className="font-semibold">{tab === 'todo' ? 'Nothing left to review' : 'No changes added yet'}</p>
                <p className="text-sm text-ink/55">{tab === 'todo' ? 'Head to the download step when you are happy with your resume.' : 'Add suggestions from the other tab.'}</p>
              </div>
            )}
          </section>
        </div>
      </div>

      {editing && <TweakModal suggestion={editing} onClose={() => setEditing(null)} onConfirm={(t) => { accept(editing, t); setEditing(null); }} />}
      <ActionBar
        left={<button onClick={() => setScreen('upload')} className="btn-ghost"><ArrowLeft size={16} /> Back</button>}
        hint={`${done.length} change${done.length === 1 ? '' : 's'} added · draft saved on this device`}
        right={<button onClick={() => setScreen('edit')} className="btn-primary">Edit resume</button>} />
    </>
  );
}
