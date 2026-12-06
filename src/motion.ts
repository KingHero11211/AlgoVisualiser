import { useCallback, useEffect, useRef, useState } from 'react';

/** Kept in sync with the pre-paint script in index.html. */
const STORAGE_KEY = 'algoviz-motion';

function storedMotion(): boolean | null {
  try {
    const value = window.localStorage.getItem(STORAGE_KEY);
    if (value === 'on') return true;
    if (value === 'off') return false;
    return null;
  } catch {
    return null;
  }
}

function systemMotion(): boolean {
  return !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Non-essential animation follows the OS until the reader picks a side in the
 * header; from then on the stored choice wins, so turning it on also animates
 * while the OS asks for reduced motion. <html data-motion> lets the stylesheet
 * switch every transition and keyframe at once — off leaves arrows static.
 */
export function useAnimations() {
  const [enabled, setEnabled] = useState(() => storedMotion() ?? systemMotion());
  // Follow the OS only until a choice has been made on this machine.
  const followSystem = useRef(storedMotion() === null);

  useEffect(() => {
    document.documentElement.dataset.motion = enabled ? 'on' : 'off';
  }, [enabled]);

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onSystemChange = (event: MediaQueryListEvent) => {
      if (followSystem.current) setEnabled(!event.matches);
    };

    media.addEventListener('change', onSystemChange);
    return () => media.removeEventListener('change', onSystemChange);
  }, []);

  const toggle = useCallback(() => {
    followSystem.current = false;
    setEnabled((value) => {
      const next = !value;
      try {
        window.localStorage.setItem(STORAGE_KEY, next ? 'on' : 'off');
      } catch {
        /* Private mode can refuse storage; the choice still holds for this visit. */
      }
      return next;
    });
  }, []);

  return { enabled, toggle };
}
