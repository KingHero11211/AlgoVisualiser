import { useEffect, useMemo, useState } from 'react';
import { bubbleSort } from '../engines/sorting';

const BAR_COUNT = 10;
const STEP_MS = 260;
const HOLD_MS = 1800;

function randomValues(): number[] {
  const values: number[] = [];
  while (values.length < BAR_COUNT) {
    const value = 18 + Math.floor(Math.random() * 82);
    if (!values.includes(value)) values.push(value);
  }
  return values;
}

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(
    () => window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );

  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => setReduced(query.matches);
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);

  return reduced;
}

/**
 * The hero demo. It replays the real bubble-sort trace from the engine registry,
 * mapping step highlights onto the design's bar colours.
 */
export function HeroBars() {
  const reduced = usePrefersReducedMotion();
  const [round, setRound] = useState(0);
  const [index, setIndex] = useState(0);
  const steps = useMemo(() => bubbleSort.run({ kind: 'array', values: randomValues() }), [round]);

  const lastIndex = steps.length - 1;

  useEffect(() => {
    if (!reduced) return;
    setIndex(lastIndex);
  }, [lastIndex, reduced]);

  useEffect(() => {
    if (reduced) return;
    const atEnd = index >= lastIndex;
    const timer = window.setTimeout(() => {
      if (atEnd) {
        setRound((value) => value + 1);
        setIndex(0);
      } else {
        setIndex((value) => value + 1);
      }
    }, atEnd ? HOLD_MS : STEP_MS);
    return () => window.clearTimeout(timer);
  }, [index, lastIndex, reduced]);

  const step = steps[Math.min(index, lastIndex)];
  const values = step.state.kind === 'array' ? step.state.values : [];
  const passes = steps.slice(0, index + 1).filter((entry) => entry.type === 'visit' && entry.line === 6).length;
  const sortedFrom = step.type === 'done' ? 0 : Math.max(0, values.length - passes);
  const comparisons = steps.slice(0, index + 1).filter((entry) => entry.type === 'compare').length;
  const roles = new Map<number, string>();
  for (const highlight of step.highlights ?? []) {
    if (highlight.target === 'index' && typeof highlight.id === 'number') {
      roles.set(highlight.id, highlight.role ?? '');
    }
  }

  return (
    <div className="stage" role="img" aria-label="Animated bubble sort on ten bars">
      <div className="bars">
        {values.map((value, position) => {
          const role = roles.get(position);
          const className =
            position >= sortedFrom
              ? 'ok'
              : role === 'compare'
                ? 'cmp'
                : role === 'active'
                  ? 'swp'
                  : role === 'done'
                    ? 'ok'
                    : '';
          return <div key={position} className={className} style={{ height: `${value}%` }} />;
        })}
      </div>
      <div className="cap">
        <strong>Bubble sort</strong>
        <span>
          Comparisons: <output>{comparisons}</output>
        </span>
      </div>
    </div>
  );
}
