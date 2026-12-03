const KEY = 'quick_links_v1';
const DEFAULTS = [
  { id: 'linkedin', label: 'LinkedIn', url: 'https://www.linkedin.com/in/akash-bhalshanakar' },
  { id: 'github', label: 'GitHub', url: 'https://github.com/AkashBhalshankar/AkashBhalshankar' },
  { id: 'website', label: 'Website', url: 'https://akashbhalshankar.com' },
  { id: 'portfolio', label: 'Portfolio', url: 'https://portfolio.akashbhalshankar.com' },
];

export function loadLinks() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    return Array.isArray(saved) && saved.length ? saved : DEFAULTS;
  } catch { return DEFAULTS; }
}
export function saveLinks(list) {
  try { localStorage.setItem(KEY, JSON.stringify(list)); } catch { /* storage blocked */ }
  return list;
}

// navigator.clipboard only exists on https or localhost. Phones opening the dev server over a LAN IP need the fallback.
export async function copyText(text) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch { /* fall through */ }
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
  document.body.appendChild(ta);
  ta.focus();
  ta.select();
  ta.setSelectionRange(0, text.length);
  let ok = false;
  try { ok = document.execCommand('copy'); } catch { ok = false; }
  ta.remove();
  return ok;
}
