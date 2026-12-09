import React, { useState, useEffect } from 'react';
import JobList from './components/JobList';
import { Briefcase, FileText } from 'lucide-react';
import { AppProvider, useApp } from './store';
import { addEntry } from './lib/history';
import Header from './components/Header';
import Toasts from './components/Toasts';
import OfflineBanner from './components/OfflineBanner';
import UploadScreen from './screens/UploadScreen';
import ReviewScreen from './screens/ReviewScreen';
import EditResumeScreen from './screens/EditResumeScreen';
import DownloadScreen from './screens/DownloadScreen';
import OutreachScreen from './screens/OutreachScreen';
import HistoryScreen from './screens/HistoryScreen';
import { getCuratedJobs, getRemovedJobs, deleteJob, markJobApplied, fetchJd } from './api';

const SCREENS = {
  upload: UploadScreen,
  review: ReviewScreen,
  edit: EditResumeScreen,
  download: DownloadScreen,
  outreach: OutreachScreen,
  history: HistoryScreen,
};

function TailorApp({ pendingJob, clearPending }) {
  const { screen, resume, applied, startFromJob, toast, unsaved } = useApp();

  useEffect(() => {
    if (!pendingJob) return;
    clearPending();
    if (unsaved && !window.confirm('Replace your current tailoring with this job?')) return;
    startFromJob({ jd: pendingJob.description, company: pendingJob.company, role: pendingJob.title });
    if (!pendingJob.description) {
      fetchJd(pendingJob.url)
        .then((r) => startFromJob({ jd: r.jd, company: pendingJob.company || r.company, role: pendingJob.title || r.role }))
        .catch(() => toast('Could not load the job description. Paste it on this screen.', 'info'));
    }
  }, [pendingJob]); // eslint-disable-line react-hooks/exhaustive-deps

  const ORDER = ['upload', 'review', 'edit', 'download', 'outreach', 'history'];
  const prev = React.useRef(screen);
  const dir = ORDER.indexOf(screen) >= ORDER.indexOf(prev.current) ? 'animate-slide-fwd' : 'animate-slide-back';
  useEffect(() => { prev.current = screen; }, [screen]);
  const needsResume = ['review', 'edit', 'download'].includes(screen);
  const Screen = SCREENS[!resume && needsResume ? 'upload' : screen];
  return (
    <div className="flex min-h-screen flex-col overflow-x-clip">
      <Header />
      <main key={screen} className={`${dir} mx-auto w-full max-w-[1200px] flex-1 px-4 pb-28 pt-8 sm:px-6`}>
        <Screen />
      </main>
      <Toasts />
      <OfflineBanner />
    </div>
  );
}

function ScoutApp({ onTailor }) {
  const [jobs, setJobs] = useState([]);
  const [removed, setRemoved] = useState(new Set());

  const fetchJobs = async () => {
    try {
      const [jobList, removedList] = await Promise.all([
        getCuratedJobs(),
        getRemovedJobs(),
      ]);

      if (Array.isArray(jobList)) {
        const removedSet = new Set(removedList || []);
        setRemoved(removedSet);
        setJobs(jobList.filter((j) => !removedSet.has(j.id)));
      }
    } catch (err) {
      console.log('Notice fetching jobs:', err);
    }
  };

  const handleRemove = async (jobId) => {
    try {
      await deleteJob(jobId);
      setRemoved((prev) => {
        const next = new Set(prev);
        next.add(jobId);
        return next;
      });
      setJobs((prev) => prev.filter((j) => j.id !== jobId));
    } catch (err) {
      console.log('Remove failed:', err);
    }
  };

  const handleApplied = async (job) => {
    try {
      await markJobApplied(job.id);
      addEntry({
        id: `applied-${job.id}`,
        company: job.company,
        role: job.title,
        url: job.url,
        status: 'Applied',
        score: job.match_score ?? job.score ?? 0,
        date: new Date().toISOString(),
      });
      setJobs((prev) => prev.filter((j) => j.id !== job.id));
    } catch (err) {
      console.log('Mark applied failed:', err);
    }
  };

  useEffect(() => {
    fetchJobs();
    const interval = setInterval(fetchJobs, 3600000); // auto-refresh every 1 hour
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-800 flex flex-col font-sans">
      <header className="h-16 bg-white border-b border-[#E2E8F0] px-4 sm:px-6 flex items-center justify-between sticky top-0 z-20 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-blue-700 text-white flex items-center justify-center font-bold text-sm">AI</div>
          <div>
            <h1 className="text-sm font-bold text-slate-900 leading-tight">Deep Research Job Agent</h1>
            <p className="hidden text-[11px] text-slate-500 sm:block">AI Roles � Early career (up to 8 years) � Indian hubs � No remote � Auto-refresh every 1 hour</p>
          </div>
        </div>
        <div className="hidden sm:flex items-center gap-2">
<span className="px-2.5 py-1 bg-emerald-50 text-emerald-800 rounded-full text-xs font-semibold border border-emerald-200">AI-Only Filter Active</span>
          <span className="px-2.5 py-1 bg-blue-50 text-blue-800 rounded-full text-xs font-semibold border border-blue-200">8 YoE Ceiling</span>
        </div>
      </header>
      <main className="flex-1 p-3 sm:p-5 max-w-[1600px] w-full mx-auto overflow-hidden">
        <JobList jobs={jobs} onRefresh={fetchJobs} onRemove={handleRemove} onApplied={handleApplied} onTailor={onTailor} />
      </main>
    </div>
  );
}

export default function App() {
  const [view, setView] = useState('tailor');
  const [pendingJob, setPendingJob] = useState(null);

  return (
    <>
      <button
        onClick={() => setView(view === 'tailor' ? 'scout' : 'tailor')}
        aria-label={view === 'tailor' ? 'Switch to job Scout' : 'Switch to Resume Tailor'}
        title={view === 'tailor' ? 'Switch to Scout' : 'Switch to Resume Tailor'}
        className="fixed right-2 top-[72px] z-50 grid size-10 place-items-center rounded-full border border-slate-200 bg-white/80 text-slate-600 shadow backdrop-blur transition hover:bg-white hover:text-blue-700 active:scale-95 cursor-pointer"
      >
        {view === 'tailor' ? <Briefcase className="w-4 h-4" /> : <FileText className="w-4 h-4" />}
      </button>

      {view === 'scout' && <ScoutApp onTailor={(job) => { setPendingJob(job); setView('tailor'); }} />}
      {/* Stays mounted while hidden so an in-progress resume is not lost when you peek at Scout. */}
      <div className={view === 'tailor' ? '' : 'hidden'}>
        <AppProvider>
          <TailorApp pendingJob={pendingJob} clearPending={() => setPendingJob(null)} />
        </AppProvider>
      </div>
    </>
  );
}
