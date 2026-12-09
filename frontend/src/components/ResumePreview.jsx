import { Fragment, useEffect, useRef, useState } from 'react';
import { Check, Copy, Plus, X } from 'lucide-react';
import { bulletStrength, STRENGTH_TONE } from '../lib/strength';
import { copyText } from '../lib/links';
import { isHidden, sectionOrder } from '../lib/sections';
import Placeholder from './Placeholder';
import { useApp } from '../store';

function Bullet({ text, hot, onSave, onRemove, showControls, tags }) {
  const { toast } = useApp();
  const st = tags ? bulletStrength(text) : null;
  const [edit, setEdit] = useState(false);
  const [v, setV] = useState(text);
  const ref = useRef();
  useEffect(() => setV(text), [text]);
  const fit = (el) => { el.style.height = 'auto'; el.style.height = `${el.scrollHeight}px`; };
  useEffect(() => { if (edit && ref.current) { ref.current.focus(); fit(ref.current); } }, [edit]);
  const commit = () => {
    setEdit(false);
    const t = v.trim();
    if (!t) return onRemove();
    if (t !== text) onSave(t);
  };
  return (
    <li className={`group relative rounded-md py-0.5 pl-1.5 pr-6 transition-colors duration-500 ${hot ? 'animate-flash bg-accent/10 ring-1 ring-accent/20' : 'hover:bg-ink/5'}`}>
      {edit ? (
        <textarea ref={ref} value={v} rows={1} onChange={(e) => { setV(e.target.value); fit(e.target); }} onBlur={commit}
          onKeyDown={(e) => { if (e.key === 'Escape') { setV(text); setEdit(false); } if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); commit(); } }}
          className="w-full resize-none rounded border border-accent/40 bg-white px-1.5 py-1 text-[13px] leading-snug outline-none" />
      ) : (
        <button onClick={() => setEdit(true)} className="w-full text-left" title="Click to edit"><Placeholder text={text} /></button>
      )}
      {!edit && st && (
        <span className={`mt-0.5 inline-flex items-center gap-1 rounded-full px-1.5 py-px font-sans text-[10px] font-semibold leading-none text-ink/60`} title={st.tip}>
          <i className={`size-1.5 rounded-full ${STRENGTH_TONE[st.key]}`} />{st.label}
        </span>
      )}
      {!edit && (
        <span className={`absolute right-1 top-1 flex gap-1.5 text-ink/40 transition focus-within:opacity-100 ${showControls ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}`}>
          <button onClick={async () => toast((await copyText(text)) ? 'Bullet copied' : 'Copy failed', 'success')} aria-label="Copy bullet" className="hover:text-accent"><Copy size={13} /></button>
          <button onClick={onRemove} aria-label="Remove bullet" className="hover:text-bad"><X size={14} /></button>
        </span>
      )}
    </li>
  );
}

function AddBullet({ onAdd }) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState('');
  const commit = () => {
    const text = value.trim();
    if (text) onAdd(text);
    setValue('');
    setEditing(false);
  };

  if (!editing) {
    return (
      <button onClick={() => setEditing(true)} className="ml-1 inline-flex items-center gap-1 rounded py-1 text-xs text-accent hover:underline">
        <Plus size={12} /> Add your own bullet
      </button>
    );
  }

  return (
    <div className="ml-1 flex gap-1 py-1">
      <input autoFocus value={value} onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') { e.preventDefault(); commit(); }
          if (e.key === 'Escape') { setValue(''); setEditing(false); }
        }}
        placeholder="Add your experience or achievement"
        className="min-w-0 flex-1 rounded border border-accent/40 bg-white px-1.5 py-1 text-xs outline-none" />
      <button onClick={commit} aria-label="Save bullet" className="text-ok"><Check size={14} /></button>
      <button onClick={() => { setValue(''); setEditing(false); }} aria-label="Cancel" className="text-ink/40"><X size={14} /></button>
    </div>
  );
}

function Heading({ children }) {
  return <h3 className="mb-1.5 mt-4 border-b border-ink/80 pb-0.5 text-[13px] font-bold uppercase">{children}</h3>;
}

function Row({ left, right, sub, subRight }) {
  return (
    <div>
      <div className="flex justify-between gap-3"><span className="font-bold">{left}</span><span>{right}</span></div>
      {(sub || subRight) && <div className="flex justify-between gap-3 italic"><span>{sub}</span><span>{subRight}</span></div>}
    </div>
  );
}

export default function ResumePreview({ resume, hotTexts, showControls = false, tags = false }) {
  const { editBullet, removeBullet, addBullet, toast } = useApp();
  const c = resume.contact;
  const contact = [c.email, c.phone, c.location, ...c.links.map((l) => l.label || l.url)].filter(Boolean);

  const bullets = (section, i, items) => (
    <>
      <ul className="mb-0 ml-4 mt-0.5 list-disc space-y-0.5 marker:text-ink/60">
        {items.map((b, bi) => (
          <Bullet key={`${bi}-${b}`} text={b} hot={hotTexts.has(b)} onSave={(t) => editBullet(section, i, bi, t)} onRemove={() => removeBullet(section, i, bi)} showControls={showControls} tags={tags} />
        ))}
      </ul>
      <AddBullet onAdd={(text) => addBullet(section, i, text)} />
    </>
  );

  const summary = resume.summary || resume.profileSummary;
  const certs = resume.certifications || [];
  const leadership = resume.leadership || resume.additional || [];

  const sections = {
    summary: (
      <>{summary && <><Heading>Summary</Heading>
        <p className="group mb-1 whitespace-pre-wrap leading-tight">{summary} <button onClick={async () => toast((await copyText(summary)) ? 'Summary copied' : 'Copy failed', 'success')} aria-label="Copy summary" className="inline-block align-middle text-ink/35 hover:text-accent"><Copy size={12} /></button></p></>}</>
    ),
    skills: (
      <>{resume.skills.length > 0 && <><Heading>Technical Skills</Heading>
        {resume.skills.map((g, i) => <p key={i} className="mb-0.5 pl-3"><b>{g.category}:</b> {g.items.join(', ')}</p>)}</>}</>
    ),
    experience: (
      <>{resume.experience.length > 0 && <><Heading>Experience</Heading>
        {resume.experience.map((e, i) => <div key={i} className="mb-0.5"><Row left={e.role || e.company} right={e.dates} sub={e.role ? e.company : ''} subRight={e.location} />{bullets('experience', i, e.bullets)}</div>)}</>}</>
    ),
    projects: (
      <>{resume.projects.length > 0 && <><Heading>Projects</Heading>
        {resume.projects.map((p, i) => (
          <div key={i} className="mb-0.5"><Row left={<>{p.name}{p.tech && <span className="font-normal italic"> | {p.tech}</span>}</>} right={p.dates} />{bullets('projects', i, p.bullets)}</div>
        ))}</>}</>
    ),
    education: (
      <>{resume.education.length > 0 && <><Heading>Education</Heading>
        {resume.education.map((e, i) => <div key={i} className="mb-0.5"><Row left={e.school} right={e.location} sub={e.degree} subRight={e.dates} /></div>)}</>}</>
    ),
    certifications: (
      <>{certs.length > 0 && <><Heading>Certifications</Heading>
        <ul className="ml-4 list-disc space-y-0">{certs.map((a, i) => <li key={i}>{a}</li>)}</ul></>}</>
    ),
    additional: (
      <>{leadership.length > 0 && <><Heading>Leadership</Heading>
        <ul className="ml-4 list-disc space-y-0">{leadership.map((a, i) => <li key={i}>{a}</li>)}</ul></>}</>
    ),
  };

  return (
    <div className="font-serif text-[13px] leading-snug">
      <h2 className="text-center text-2xl font-bold leading-tight">{resume.name}</h2>
      {resume.title && <p className="text-center">{resume.title}</p>}
      <p className="mb-0 mt-0 text-center text-xs">{contact.join('  |  ')}</p>

      {sectionOrder(resume).map((key) => (isHidden(resume, key) ? null : <Fragment key={key}>{sections[key]}</Fragment>))}
    </div>
  );
}