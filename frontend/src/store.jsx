import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { parseJd } from './api';
import { applySuggestion, hasPlaceholder, revertSuggestion } from './lib/resume';
import { FIXES, runAts } from './lib/ats';
import * as H from './lib/history';
import * as P from './lib/profiles';
import { tap } from './lib/fx';
import { sectionOrder } from './lib/sections';

const SESSION_KEY = 'resume_tailor_session_v1';
const LAST_PROFILE_KEY = 'resume_tailor_last_profile_v1';
const AUTO_KEY = 'resume_tailor_auto_v1';

function loadSession() {
  try {
    const s = JSON.parse(localStorage.getItem(SESSION_KEY));
    return s && s.resume && s.analysis ? s : null;
  } catch { return null; }
}

const Ctx = createContext(null);
export const useApp = () => useContext(Ctx);

export function AppProvider({ children }) {
  const restored = useRef(loadSession()).current;
  const [screen, setScreen] = useState(restored?.screen || 'upload');
  const [file, setFile] = useState(null);
  const [jd, setJd] = useState(restored?.jd || '');
  const [company, setCompany] = useState(restored?.company || '');
  const [role, setRole] = useState(restored?.role || '');
  const [resume, setResume] = useState(restored?.resume || null);
  const [analysis, setAnalysis] = useState(restored?.analysis || null);
  const [applied, setApplied] = useState(restored?.applied || {});
  const [discarded, setDiscarded] = useState(restored?.discarded || []);
  const [note, setNote] = useState(restored?.note || '');
  const [savedId, setSavedId] = useState(restored?.savedId || null);
  const [history, setHistory] = useState(H.loadHistory);
  const [autoAdd, setAutoAddState] = useState(() => localStorage.getItem(AUTO_KEY) !== 'off');
  const setAutoAdd = (on) => {
    setAutoAddState(on);
    try { localStorage.setItem(AUTO_KEY, on ? 'on' : 'off'); } catch { /* storage blocked */ }
  };
  const [toasts, setToasts] = useState([]);
  const [base, setBase] = useState(restored?.base || null);
  const [atsBefore, setAtsBefore] = useState(restored?.atsBefore || 0);
  const [profiles, setProfiles] = useState(P.loadProfiles);
  const [profile, setProfileState] = useState(() => {
    const id = localStorage.getItem(LAST_PROFILE_KEY);
    return restored ? null : P.loadProfiles().find((p) => p.id === id) || null;
  });
  const setProfile = (p) => {
    setProfileState(p);
    try { p ? localStorage.setItem(LAST_PROFILE_KEY, p.id) : localStorage.removeItem(LAST_PROFILE_KEY); } catch { /* storage blocked */ }
  };
  const toast = useCallback((msg, type = 'info', action = null) => {
    const id = crypto.randomUUID();
    setToasts((t) => [...t, { id, msg, type, action }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), action ? 6000 : 3800);
    return id;
  }, []);
  const closeToast = useCallback((id) => setToasts((t) => t.filter((x) => x.id !== id)), []);

  useEffect(() => {
    if (restored) toast('Restored your last session.', 'success');
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Keep the work in progress so a refresh or a closed phone tab does not lose it.
  useEffect(() => {
    try {
      if (!resume || !analysis) return localStorage.removeItem(SESSION_KEY);
      localStorage.setItem(SESSION_KEY, JSON.stringify({ screen, jd, company, role, resume, analysis, applied, discarded, note, savedId, base, atsBefore }));
    } catch { /* storage full or blocked */ }
  }, [screen, jd, company, role, resume, analysis, applied, discarded, note, savedId, base, atsBefore]);

  // Warn before leaving with accepted changes that were never downloaded or saved to history.
  const unsaved = !savedId && Object.keys(applied).length > 0;
  useEffect(() => {
    if (!unsaved) return undefined;
    const warn = (e) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [unsaved]);

  // Starts a review. With auto-add (or quick mode) every verified suggestion that needs no numbers goes in right away.
  // Returns how many were added so the caller can tell the user.
  const begin = (r, a, { quick = false } = {}) => {
    let cur = r;
    const records = {};
    if (autoAdd || quick) {
      a.suggestions.forEach((s) => {
        if (s.verified === false || (s.needs_metric && hasPlaceholder(s.text))) return;
        const res = applySuggestion(cur, s, s.text);
        if (!res) return;
        cur = res.resume;
        records[s.id] = { text: s.text, prev: res.prev, suggestion: s };
      });
    }
    setResume(cur); setBase(r); setAnalysis(a); setAtsBefore(runAts(r, { keywords: a.keywords, jd, role }).score);
    setApplied(records); setDiscarded([]); setNote(''); setSavedId(null);
    setScreen(quick ? 'download' : 'review');
    return Object.keys(records).length;
  };

  const accept = (s, text) => {
    const res = applySuggestion(resume, s, text);
    if (!res) return toast("Couldn't apply that suggestion", 'error');
    setResume(res.resume);
    setApplied((a) => ({ ...a, [s.id]: { text, prev: res.prev, suggestion: s } }));
    tap();
  };
  const undo = (s) => {
    const rec = applied[s.id];
    if (!rec) return;
    setResume((r) => revertSuggestion(r, s, rec));
    setApplied(({ [s.id]: _gone, ...rest }) => rest);
    tap();
  };
  const discard = (s) => {
    setDiscarded((d) => [...d, s.id]);
    const id = toast('Dismissed', 'info', { label: 'Undo', fn: () => { setDiscarded((d) => d.filter((x) => x !== s.id)); closeToast(id); } });
  };
  // Applies every suggestion that needs no extra input. Returns { added, skipped }.
  const acceptAll = (list) => {
    let cur = resume;
    const records = {};
    let skipped = 0;
    list.forEach((s) => {
      if (s.needs_metric && hasPlaceholder(s.text)) { skipped += 1; return; }
      const res = applySuggestion(cur, s, s.text);
      if (!res) { skipped += 1; return; }
      cur = res.resume;
      records[s.id] = { text: s.text, prev: res.prev, suggestion: s };
    });
    setResume(cur);
    setApplied((a) => ({ ...a, ...records }));
    return { added: Object.keys(records).length, skipped };
  };

  const editBullet = (section, i, bi, text) =>
    setResume((r) => { const c = structuredClone(r); c[section][i].bullets[bi] = text; return c; });
  const removeBullet = (section, i, bi) =>
    setResume((r) => { const c = structuredClone(r); c[section][i].bullets.splice(bi, 1); return c; });
  const addBullet = (section, i, text) =>
    setResume((r) => {
      if (!r?.[section]?.[i] || !text.trim()) return r;
      const c = structuredClone(r);
      c[section][i].bullets = [...(c[section][i].bullets || []), text.trim()];
      return c;
    });
  const updateResume = (updater) => {
    setResume((current) => {
      if (!current) return current;
      const updated = structuredClone(current);
      updater(updated);
      return updated;
    });
  };

  const applyFix = (name) => setResume((r) => FIXES[name](r));
  const patchBullets = (updates) =>
    setResume((r) => {
      const c = structuredClone(r);
      updates.forEach((u) => { if (u.text && c[u.section]?.[u.i]?.bullets[u.bi] != null) c[u.section][u.i].bullets[u.bi] = u.text; });
      return c;
    });
  const saveProfile = (name) => {
    setProfiles(P.addProfile({ id: crypto.randomUUID(), name: name.trim() || 'My profile', date: new Date().toISOString(), resume: base }));
    toast('Saved. You can start from it next time instead of uploading.', 'success');
  };
  const deleteProfile = (id) => setProfiles(P.removeProfile(id));
  const addKeywordToSkills = (term) => {
    setResume((r) => {
      if (!r) return r;
      const c = structuredClone(r);
      if (!Array.isArray(c.skills)) c.skills = [{ name: 'Skills', items: [] }];
      const have = new Set(c.skills.flatMap((g) => (g.items || []).map((i) => String(i).toLowerCase())));
      if (have.has(String(term).toLowerCase())) return c;
      if (c.skills[0]) c.skills[0].items = [...(c.skills[0].items || []), term];
      else c.skills.push({ name: 'Skills', items: [term] });
      return c;
    });
    toast('Added "' + term + '" to Skills', 'success');
  };

  // Puts the skills this job asks for first, inside each group and across groups. Same skills, new order.
  const sortSkills = () => {
    const terms = (analysis?.keywords || []).map((k) => String(k.term).toLowerCase());
    const hit = (i) => terms.some((t) => String(i).toLowerCase() === t || String(i).toLowerCase().includes(t) || t.includes(String(i).toLowerCase()));
    const before = resume.skills;
    const sorted = before.map((g) => ({ ...g, items: [...g.items.filter(hit), ...g.items.filter((i) => !hit(i))] }))
      .map((g, n) => ({ g, n, score: g.items.filter(hit).length }))
      .sort((a, b) => b.score - a.score || a.n - b.n).map((x) => x.g);
    if (JSON.stringify(sorted) === JSON.stringify(before)) return toast('Skills already lead with what this job asks for', 'info');
    setResume((r) => ({ ...r, skills: sorted }));
    const id = toast('Skills reordered for this job', 'success', { label: 'Undo', fn: () => { setResume((r) => ({ ...r, skills: before })); closeToast(id); } });
  };
  const toggleSection = (key) => updateResume((c) => { const h = new Set(c.hidden || []); h.has(key) ? h.delete(key) : h.add(key); c.hidden = [...h]; });
  const moveSection = (key, dir) => updateResume((c) => {
    const order = sectionOrder(c); const i = order.indexOf(key); const j = i + dir;
    if (j < 0 || j >= order.length) return;
    [order[i], order[j]] = [order[j], order[i]]; c.order = order;
  });
  const setDensity = (d) => updateResume((c) => { c.density = d; });

  const recordHistory = async (score) => {
    let parsed = {};
    if (jd.trim() && (!company.trim() || !role.trim())) {
      try {
        parsed = await parseJd(jd.trim());
      } catch {
        parsed = {};
      }
    }
    const finalCompany = (company.trim() || parsed.company || 'Untitled company').trim();
    const finalRole = (role.trim() || parsed.role || 'Role').trim();

    if (!company.trim() && parsed.company) setCompany(parsed.company);
    if (!role.trim() && parsed.role) setRole(parsed.role);

    if (savedId) return setHistory(H.patchEntry(savedId, { resume, score, company: finalCompany, role: finalRole }));
    const entry = {
      id: crypto.randomUUID(), company: finalCompany, role: finalRole,
      date: new Date().toISOString(), score, status: 'Applied', resume,
    };
    setHistory(H.addEntry(entry));
    setSavedId(entry.id);
  };
  const setStatus = (id, status) => setHistory(H.patchEntry(id, { status }));
  const markFollowedUp = (id) => setHistory(H.patchEntry(id, { followedUp: true }));
  const deleteEntry = (id) => setHistory(H.removeEntry(id));

  const startOver = () => {
    setFile(null); setJd(''); setCompany(''); setRole(''); setResume(null); setAnalysis(null);
    setApplied({}); setDiscarded([]); setNote(''); setSavedId(null); setProfileState(null); setBase(null); setScreen('upload');
  };

  // Begins a fresh tailoring for a job picked elsewhere (the Scout list). Keeps the remembered profile.
  const startFromJob = (job) => {
    setFile(null); setResume(null); setAnalysis(null); setApplied({}); setDiscarded([]); setNote(''); setSavedId(null); setBase(null);
    setJd(job.jd || ''); setCompany(job.company || ''); setRole(job.role || '');
    const id = localStorage.getItem(LAST_PROFILE_KEY);
    setProfileState(profiles.find((p) => p.id === id) || null);
    setScreen('upload');
  };

  const value = {
    screen, setScreen, file, setFile, jd, setJd, company, setCompany, role, setRole, resume, analysis, applied, discarded,
    note, setNote, history, toasts, toast, closeToast, begin, accept, acceptAll, undo, discard, editBullet, removeBullet, recordHistory, setStatus,
    deleteEntry, markFollowedUp, startOver, base, atsBefore, applyFix, patchBullets, profiles, profile, setProfile, saveProfile, deleteProfile,
    addKeywordToSkills, addBullet, sortSkills, toggleSection, moveSection, setDensity, updateResume, startFromJob, unsaved, autoAdd, setAutoAdd,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
