// Keyword placement problems that read as weak or stuffed evidence.
const esc = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const count = (text, term) => (text.match(new RegExp(`(?<![A-Za-z0-9])${esc(term)}(?![A-Za-z0-9])`, 'gi')) || []).length;

export function keywordHealth(resume, keywords) {
  const bullets = [...resume.experience, ...resume.projects].flatMap((e) => e.bullets || []).join('\n') + '\n' + (resume.summary || '');
  const skills = (resume.skills || []).flatMap((g) => g.items || []).join('\n');
  const stuffed = [], listOnly = [];
  (keywords || []).forEach((k) => {
    const inBullets = count(bullets, k.term), inSkills = count(skills, k.term);
    if (inBullets + inSkills > 4) stuffed.push({ term: k.term, n: inBullets + inSkills });
    else if (k.tier === 'must' && inSkills > 0 && inBullets === 0) listOnly.push(k.term);
  });
  return { stuffed, listOnly };
}
