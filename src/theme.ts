import { useCallback, useEffect, useRef, useState } from 'react';

export type Theme = 'light' | 'dark';

/** Kept in sync with the pre-paint script in index.html. */
const STORAGE_KEY = 'algoviz-theme';

/** Browser chrome colour per theme; matches --bg in styles.css. */
const META_COLORS: Record<Theme, string> = { light: '#f5f1ff', dark: '#150e33' };

function storedTheme(): Theme | null {
  try {
    const value = window.localStorage.getItem(STORAGE_KEY);
    return value === 'light' || value === 'dark' ? value : null;
  } catch {
    return null;
  }
}

function systemTheme(): Theme {
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function currentTheme(): Theme {
  const applied = document.documentElement.dataset.theme;
  if (applied === 'light' || applied === 'dark') return applied;
  return storedTheme() ?? systemTheme();
}

/** Applies a theme to <html> and to the mobile browser chrome. */
function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', META_COLORS[theme]);
}

/** Theme lives on <html data-theme>, so every route and stylesheet follows it. */
export function useTheme() {
  const [theme, setTheme] = useState<Theme>(currentTheme);
  // Follow the OS only until a theme has been picked, here or in another tab.
  const followSystem = useRef(storedTheme() === null);

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const onSystemChange = (event: MediaQueryListEvent) => {
      if (followSystem.current) setTheme(event.matches ? 'dark' : 'light');
    };

    media.addEventListener('change', onSystemChange);
    return () => media.removeEventListener('change', onSystemChange);
  }, []);

  // Another tab changed the theme: adopt it here without a reload.
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key !== STORAGE_KEY) return;
      if (event.newValue !== 'light' && event.newValue !== 'dark') return;
      followSystem.current = false;
      setTheme(event.newValue);
    };

    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const toggle = useCallback(() => {
    followSystem.current = false;
    setTheme((value) => {
      const next: Theme = value === 'dark' ? 'light' : 'dark';
      try {
        window.localStorage.setItem(STORAGE_KEY, next);
      } catch {
        /* Private mode can refuse storage; the choice still holds for this visit. */
      }
      return next;
    });
  }, []);

  return { theme, toggle };
}
