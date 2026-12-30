'use client';

import { useEffect, useState } from 'react';

type Theme = 'light' | 'dark';

export function ThemeToggle() {
  const [theme, setTheme] = useState<Theme | null>(null);

  useEffect(() => {
    const current = document.documentElement.dataset.theme as Theme | undefined;
    setTheme(current ?? (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
  }, []);

  function flip() {
    const next: Theme = theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem('arzanyab:theme', next);
    } catch {}
    setTheme(next);
  }

  const dark = theme === 'dark';
  return (
    <button type="button" className="theme" onClick={flip} aria-label={dark ? 'حالت روشن' : 'حالت تیره'}>
      <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
        {dark ? (
          <path fill="currentColor" d="M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10Zm0-5a1 1 0 0 1 1 1v1.5a1 1 0 1 1-2 0V3a1 1 0 0 1 1-1Zm0 17.5a1 1 0 0 1 1 1V21a1 1 0 1 1-2 0v-.5a1 1 0 0 1 1-1ZM3 11h1.5a1 1 0 1 1 0 2H3a1 1 0 1 1 0-2Zm16.5 0H21a1 1 0 1 1 0 2h-1.5a1 1 0 1 1 0-2ZM5.6 4.2l1 1a1 1 0 0 1-1.4 1.4l-1-1a1 1 0 0 1 1.4-1.4Zm13.2 13.2 1 1a1 1 0 0 1-1.4 1.4l-1-1a1 1 0 0 1 1.4-1.4Zm1-13.2a1 1 0 0 1 0 1.4l-1 1a1 1 0 1 1-1.4-1.4l1-1a1 1 0 0 1 1.4 0ZM6.6 17.4a1 1 0 0 1 0 1.4l-1 1a1 1 0 0 1-1.4-1.4l1-1a1 1 0 0 1 1.4 0Z" />
        ) : (
          <path fill="currentColor" d="M20.3 14.6A8.5 8.5 0 0 1 9.4 3.7a1 1 0 0 0-1.3-1.2 10.5 10.5 0 1 0 13.4 13.4 1 1 0 0 0-1.2-1.3Z" />
        )}
      </svg>
      <span className="theme__txt">{dark ? 'روشن' : 'تیره'}</span>
    </button>
  );
}
