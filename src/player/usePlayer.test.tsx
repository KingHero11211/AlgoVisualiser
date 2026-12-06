// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { Step } from '../core/types';
import { usePlayer } from './usePlayer';

function makeSteps(total: number): Step[] {
  return Array.from({ length: total }, (_, index) => ({
    id: index,
    type: 'visit',
    line: index,
    message: `step ${index}`,
    state: { kind: 'array', values: [index] },
  }));
}

describe('usePlayer', () => {
  it('starts at the first step', () => {
    const steps = makeSteps(4);
    const { result } = renderHook(() => usePlayer(steps));

    expect(result.current.index).toBe(0);
    expect(result.current.total).toBe(4);
    expect(result.current.current?.id).toBe(0);
    expect(result.current.playing).toBe(false);
  });

  it('next advances one step and stops at the last step', () => {
    const steps = makeSteps(3);
    const { result } = renderHook(() => usePlayer(steps));

    act(() => result.current.next());
    expect(result.current.index).toBe(1);
    expect(result.current.current?.id).toBe(1);

    act(() => result.current.next());
    act(() => result.current.next());
    expect(result.current.index).toBe(2);
    expect(result.current.playing).toBe(false);
  });

  it('prev goes back one step and stops at the first step', () => {
    const steps = makeSteps(3);
    const { result } = renderHook(() => usePlayer(steps));

    act(() => result.current.jumpTo(2));
    act(() => result.current.prev());
    expect(result.current.index).toBe(1);

    act(() => result.current.prev());
    act(() => result.current.prev());
    expect(result.current.index).toBe(0);
    expect(result.current.current?.id).toBe(0);
  });

  it('jumpTo seeks inside the trace and clamps out-of-range targets', () => {
    const steps = makeSteps(5);
    const { result } = renderHook(() => usePlayer(steps));

    act(() => result.current.jumpTo(3));
    expect(result.current.index).toBe(3);
    expect(result.current.current?.id).toBe(3);

    act(() => result.current.jumpTo(99));
    expect(result.current.index).toBe(4);

    act(() => result.current.jumpTo(-5));
    expect(result.current.index).toBe(0);
  });

  it('restart returns to the first step and pauses playback', () => {
    const steps = makeSteps(4);
    const { result } = renderHook(() => usePlayer(steps));

    act(() => result.current.jumpTo(3));
    act(() => result.current.toggle());
    expect(result.current.playing).toBe(true);

    act(() => result.current.restart());
    expect(result.current.index).toBe(0);
    expect(result.current.playing).toBe(false);
  });

  it('stays at zero when the trace is empty', () => {
    const { result } = renderHook(() => usePlayer([]));

    expect(result.current.total).toBe(0);
    expect(result.current.current).toBeUndefined();

    act(() => result.current.next());
    expect(result.current.index).toBe(0);

    act(() => result.current.toggle());
    expect(result.current.playing).toBe(false);
  });
});
