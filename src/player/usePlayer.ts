import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Step } from '../core/types';

/** The minimum a trace needs to be replayable; `Step` and Python trace steps both fit. */
export interface PlaybackStep {
  id: number;
  line: number;
  message: string;
}

export interface Player<T extends PlaybackStep = Step> {
  index: number;
  total: number;
  current: T | undefined;
  playing: boolean;
  speed: number;
  toggle: () => void;
  next: () => void;
  prev: () => void;
  restart: () => void;
  jumpTo: (index: number) => void;
  setSpeed: (speed: number) => void;
}

/** Replays a precomputed trace. It never runs an algorithm itself. */
export function usePlayer<T extends PlaybackStep>(steps: readonly T[]): Player<T> {
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(2);
  const total = steps.length;

  useEffect(() => {
    setIndex(0);
    setPlaying(false);
  }, [steps]);

  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => {
      setIndex((current) => Math.min(current + 1, Math.max(total - 1, 0)));
    }, Math.max(50, 1000 / speed));
    return () => window.clearInterval(timer);
  }, [playing, speed, total]);

  const atEnd = total === 0 || index >= total - 1;

  useEffect(() => {
    if (playing && atEnd) setPlaying(false);
  }, [playing, atEnd]);

  const toggle = useCallback(() => {
    if (total === 0) return;
    if (playing) {
      setPlaying(false);
      return;
    }
    setIndex((current) => (current >= total - 1 ? 0 : current));
    setPlaying(true);
  }, [playing, total]);

  const next = useCallback(() => {
    setPlaying(false);
    setIndex((current) => Math.min(current + 1, Math.max(total - 1, 0)));
  }, [total]);

  const prev = useCallback(() => {
    setPlaying(false);
    setIndex((current) => Math.max(current - 1, 0));
  }, []);

  const restart = useCallback(() => {
    setPlaying(false);
    setIndex(0);
  }, []);

  const jumpTo = useCallback(
    (target: number) => {
      setPlaying(false);
      setIndex(Math.min(Math.max(target, 0), Math.max(total - 1, 0)));
    },
    [total],
  );

  const current = useMemo(() => steps[index], [steps, index]);

  return {
    index,
    total,
    current,
    playing,
    speed,
    toggle,
    next,
    prev,
    restart,
    jumpTo,
    setSpeed,
  };
}
