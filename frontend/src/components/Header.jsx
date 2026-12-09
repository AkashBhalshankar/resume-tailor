import { Fragment } from 'react';
import { Check, FileText, History, Link2, Moon, Sun } from 'lucide-react';
import { useApp } from '../store';
import { useTheme } from '../lib/theme';

const STEPS = [['upload', 'Upload'], ['review', 'Review'], ['edit', 'Edit'], ['download', 'Download'], ['outreach', 'Outreach']];

export default function Header() {
  const { screen, setScreen, history, resume } = useApp();
  const [dark, toggleTheme] = useTheme();
  const idx = STEPS.findIndex(([k]) => k === screen);
  const canGo = (i, key) => i === 0 || key === 'outreach' || !!resume;

  return (
    <header className="sticky top-0 z-40 border-b-2 border-line bg-paper/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between gap-3 px-4 sm:px-6">
        <button onClick={() => setScreen('upload')} className="group flex items-center gap-2.5">
          <span className="sticker grid size-9 -rotate-3 place-items-center rounded-xl bg-primary text-ptext transition-transform duration-300 [transition-timing-function:cubic-bezier(.34,1.56,.64,1)] group-hover:rotate-6 group-active:scale-90">
            <FileText size={18} />
          </span>
          <span className="hidden font-display text-lg font-extrabold tracking-tight sm:inline">Resume Tailor</span>
        </button>

        <ol className="hidden items-center gap-2 md:flex">
          {STEPS.map(([key, label], i) => {
            const done = idx > i, cur = idx === i, can = canGo(i, key);
            return (
              <Fragment key={key}>
                <li>
                  <button disabled={!can} onClick={() => setScreen(key)} className="flex items-center gap-2 disabled:cursor-default">
                    <span className={`grid size-7 place-items-center rounded-full border-2 border-line text-xs font-bold transition-all duration-300 [transition-timing-function:cubic-bezier(.34,1.56,.64,1)] ${
                      cur ? 'scale-110 bg-primary text-ptext shadow-sticker-sm' : done ? 'bg-ink text-paper' : 'bg-surface text-ink/50'}`}>
                      {done ? <Check size={14} /> : i + 1}
                    </span>
                    <span className={`text-sm font-semibold transition-colors ${cur ? 'text-ink' : 'text-ink/50'}`}>{label}</span>
                  </button>
                </li>
                {i < STEPS.length - 1 && (
                  <li aria-hidden className="h-0.5 w-8 overflow-hidden rounded bg-ink/15">
                    <div className="h-full bg-ink transition-all duration-500" style={{ width: done ? '100%' : '0%' }} />
                  </li>
                )}
              </Fragment>
            );
          })}
        </ol>

        <div className="flex items-center gap-1.5">
          <button onClick={() => setScreen('outreach')} aria-label="Quick links and outreach" className={`btn-ghost !px-3 md:hidden ${screen === 'outreach' ? '!border-line !bg-primary !text-ptext' : ''}`}>
            <Link2 size={16} />
          </button>
          <button onClick={toggleTheme} aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'} className="btn-ghost !px-3">
            {dark ? <Sun size={16} /> : <Moon size={16} />}
          </button>
          <button onClick={() => setScreen('history')} aria-label="History" className={`btn-ghost relative !px-3 sm:!px-4 ${screen === 'history' ? '!border-line !bg-primary !text-ptext' : ''}`}>
            <History size={16} /> <span className="hidden sm:inline">History</span>
            {history.length > 0 && <span className="grid min-w-5 place-items-center rounded-full border-2 border-line bg-primary px-1 text-[11px] font-bold text-ptext">{history.length}</span>}
          </button>
        </div>
      </div>

      {idx >= 0 && (
        <nav aria-label="Steps" className="flex gap-1.5 border-t-2 border-line/10 py-2 pl-3 pr-14 md:hidden">
          {STEPS.map(([key, label], i) => {
            const cur = idx === i, done = idx > i;
            return (
              <button key={key} disabled={!canGo(i, key)} onClick={() => setScreen(key)}
                className={`min-w-0 flex-1 truncate rounded-full border-2 px-0.5 py-1 text-[10px] font-bold tracking-tight transition-all duration-200 [transition-timing-function:cubic-bezier(.34,1.56,.64,1)] ${
                  cur ? 'scale-105 border-line bg-primary text-ptext shadow-sticker-sm' : done ? 'border-line/60 bg-ink/10 text-ink' : 'border-transparent text-ink/45'}`}>
                {label}
              </button>
            );
          })}
        </nav>
      )}
    </header>
  );
}
