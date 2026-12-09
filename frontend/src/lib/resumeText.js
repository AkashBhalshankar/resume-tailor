import { isHidden, sectionOrder } from './sections';

// Plain text version for portals that ask you to paste your resume.
export function resumeToText(r) {
  const c = r.contact || {};
  const out = [r.name, r.title, [c.location, c.phone, c.email, ...(c.links || []).map((l) => l.url || l.label)].filter(Boolean).join(' | ')].filter(Boolean);
  const head = (t) => out.push('', t.toUpperCase());
  const blocks = {
    summary: () => { const s = r.summary || r.profileSummary; if (s) { head('Summary'); out.push(s); } },
    skills: () => { if (r.skills?.length) { head('Technical Skills'); r.skills.forEach((g) => out.push(`${g.category ? g.category + ': ' : ''}${(g.items || []).join(', ')}`)); } },
    experience: () => { if (r.experience?.length) { head('Experience'); r.experience.forEach((e) => { out.push(`${e.role || e.company} | ${e.company && e.role ? e.company + ' | ' : ''}${e.dates || ''}`); (e.bullets || []).forEach((b) => out.push(`- ${b}`)); }); } },
    projects: () => { if (r.projects?.length) { head('Projects'); r.projects.forEach((p) => { out.push(`${p.name}${p.tech ? ' | ' + p.tech : ''} | ${p.dates || ''}`); (p.bullets || []).forEach((b) => out.push(`- ${b}`)); }); } },
    education: () => { if (r.education?.length) { head('Education'); r.education.forEach((e) => out.push(`${e.school} | ${e.degree} | ${e.dates || ''}`)); } },
    certifications: () => { if (r.certifications?.length) { head('Certifications'); r.certifications.forEach((x) => out.push(`- ${x}`)); } },
    additional: () => { const l = r.leadership || r.additional || []; if (l.length) { head('Leadership'); l.forEach((x) => out.push(`- ${x}`)); } },
  };
  sectionOrder(r).forEach((k) => { if (!isHidden(r, k)) blocks[k](); });
  return out.join('\n');
}
