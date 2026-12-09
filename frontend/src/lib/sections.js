export const SECTIONS = [
  ['summary', 'Summary'], ['skills', 'Technical skills'], ['experience', 'Experience'], ['projects', 'Projects'],
  ['education', 'Education'], ['certifications', 'Certifications'], ['additional', 'Leadership'],
];
const DEFAULT = SECTIONS.map(([k]) => k);

export function sectionOrder(resume) {
  const order = (resume.order || []).filter((k) => DEFAULT.includes(k));
  return [...order, ...DEFAULT.filter((k) => !order.includes(k))];
}
export const isHidden = (resume, key) => (resume.hidden || []).includes(key);
