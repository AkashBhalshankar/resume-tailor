// Small effects: confetti, a card flying to its target, and a phone vibration. All respect "reduce motion".
const reduced = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const cssVar = (n) => `rgb(${getComputedStyle(document.documentElement).getPropertyValue(n).trim().split(/\s+/).join(',')})`;

export function tap(ms = 10) {
  try { navigator.vibrate?.(ms); } catch { /* not supported */ }
}

export function confetti(x = window.innerWidth / 2, y = window.innerHeight * 0.4, count = 36) {
  if (reduced()) return;
  const colors = [cssVar('--primary'), cssVar('--hl'), cssVar('--ink'), '#FFFFFF'];
  for (let i = 0; i < count; i += 1) {
    const el = document.createElement('span');
    const size = 6 + Math.random() * 6;
    Object.assign(el.style, {
      position: 'fixed', left: `${x}px`, top: `${y}px`, width: `${size}px`, height: `${size * (Math.random() > 0.5 ? 1 : 0.5)}px`,
      background: colors[i % colors.length], border: '1.5px solid ' + cssVar('--ink'), borderRadius: Math.random() > 0.6 ? '50%' : '2px',
      pointerEvents: 'none', zIndex: 9999,
    });
    document.body.appendChild(el);
    const angle = Math.random() * Math.PI * 2, dist = 90 + Math.random() * 170;
    const dx = Math.cos(angle) * dist, dy = Math.sin(angle) * dist - 70;
    el.animate([
      { transform: 'translate(0,0) rotate(0deg) scale(1)', opacity: 1 },
      { transform: `translate(${dx}px, ${dy}px) rotate(${Math.random() * 540}deg) scale(1)`, opacity: 1, offset: 0.55 },
      { transform: `translate(${dx * 1.15}px, ${dy + 140}px) rotate(${Math.random() * 720}deg) scale(.6)`, opacity: 0 },
    ], { duration: 900 + Math.random() * 500, easing: 'cubic-bezier(.2,.7,.3,1)' }).onfinish = () => el.remove();
  }
}

// A small sticker copy of `from` flies to `to` and shrinks away, so you see where an added change went.
export function flyTo(from, to, label = '+1') {
  if (reduced() || !from || !to) return;
  const a = from.getBoundingClientRect(), b = to.getBoundingClientRect();
  const el = document.createElement('div');
  el.textContent = label;
  Object.assign(el.style, {
    position: 'fixed', left: `${a.left + a.width / 2 - 28}px`, top: `${a.top + Math.min(a.height / 2, 40) - 14}px`,
    padding: '4px 12px', borderRadius: '999px', font: '800 12px Inter, sans-serif', pointerEvents: 'none', zIndex: 9999,
    background: cssVar('--primary'), color: cssVar('--ptext'), border: '2px solid ' + cssVar('--ink'), boxShadow: '2px 2px 0 ' + cssVar('--ink'),
  });
  document.body.appendChild(el);
  const tx = Math.max(16, Math.min(window.innerWidth - 60, b.left + b.width / 2)) - (a.left + a.width / 2);
  const ty = Math.max(90, Math.min(window.innerHeight - 90, b.top + Math.min(b.height / 2, 160))) - (a.top + Math.min(a.height / 2, 40));
  el.animate([
    { transform: 'translate(0,0) scale(1.1)', opacity: 1 },
    { transform: `translate(${tx * 0.5}px, ${ty * 0.5 - 40}px) scale(1.2)`, opacity: 1, offset: 0.45 },
    { transform: `translate(${tx}px, ${ty}px) scale(.3)`, opacity: 0 },
  ], { duration: 520, easing: 'cubic-bezier(.5,0,.3,1)' }).onfinish = () => el.remove();
}
