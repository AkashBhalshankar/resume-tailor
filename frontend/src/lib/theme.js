import { useEffect, useState } from 'react';

const isDark = () => document.documentElement.classList.contains('dark');

export function useTheme() {
  const [dark, setDark] = useState(isDark);
  // Follow the phone's setting until the user picks one by hand.
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => { if (!localStorage.getItem('theme')) apply(mq.matches); };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  function apply(next) {
    document.documentElement.classList.toggle('dark', next);
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', next ? '#12101C' : '#F6F3FF');
    setDark(next);
  }
  const toggle = () => {
    const next = !isDark();
    try { localStorage.setItem('theme', next ? 'dark' : 'light'); } catch { /* storage blocked */ }
    apply(next);
  };
  return [dark, toggle];
}
