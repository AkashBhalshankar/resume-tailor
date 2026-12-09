const WEAK_START = /^(responsible for|worked on|worked with|helped|assisted|involved in|tasked with|duties|participated|handled|exposure to)\b/i;
const NUM = /\d/;

// Quick read on one bullet. strong = verb + a number, okay = specific but no number, weak = filler or too thin.
export function bulletStrength(text) {
  const t = (text || '').trim();
  const words = t.split(/\s+/).filter(Boolean).length;
  if (!t || /\[[^\]]+\]/.test(t)) return null;
  if (WEAK_START.test(t)) return { key: 'weak', label: 'Vague opener', tip: 'Start with a strong verb like Built, Cut, Led.' };
  if (words < 6) return { key: 'weak', label: 'Too short', tip: 'Say what you did and the result.' };
  if (words > 34) return { key: 'okay', label: 'Long', tip: 'Trim to one or two lines.' };
  if (!NUM.test(t)) return { key: 'okay', label: 'No number', tip: 'Add a number: users, %, time saved, scale.' };
  return { key: 'strong', label: 'Strong', tip: 'Verb plus a measurable result.' };
}

export const STRENGTH_TONE = { strong: 'bg-ok', okay: 'bg-warn', weak: 'bg-bad' };
