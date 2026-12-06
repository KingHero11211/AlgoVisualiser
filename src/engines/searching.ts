import type { AlgorithmEngine, AlgorithmInput, Highlight } from '../core/types';
import { markIndex, markRange } from './marks';
import { createRecorder } from './recorder';
import { asArrayInput } from './sorting';

export function validateSearchInput(input: AlgorithmInput): string | null {
  const { values, target } = asArrayInput(input);
  if (values.length === 0) return 'Add at least one value to search.';
  if (values.length > 64) return 'Keep the array at 64 values or fewer.';
  if (values.some((v) => !Number.isFinite(v))) return 'Every entry must be a finite number.';
  if (target === undefined) return 'Enter a target value to search for.';
  return null;
}

export const linearSearch: AlgorithmEngine = {
  meta: {
    id: 'linear-search',
    name: 'Linear Search',
    category: 'Searching',
    summary: 'Checks each value in turn from the left until it finds the target.',
    time: 'O(n)',
    space: 'O(1)',
    inputKind: 'arrayWithTarget',
    pseudocode: [
      'for i from 0 to n - 1:',
      '    if a[i] == target: return i',
      'return -1',
    ],
  },
  validate: validateSearchInput,
  run(input) {
    const { values: sourceValues, target = 0 } = asArrayInput(input);
    const values = [...sourceValues];
    const n = values.length;
    const rec = createRecorder(() => ({ kind: 'array', values: [...values] }));
    rec.add('visit', 0, `Linear search for ${target}.`, markRange(0, n - 1));
    for (let i = 0; i < n; i += 1) {
      rec.count('comparisons');
      rec.add('compare', 1, `Compare ${values[i]} with ${target}.`, [markIndex(i, 'compare')]);
      if (values[i] === target) {
        rec.add('done', 1, `Found ${target} at index ${i} after ${i + 1} comparison${i === 0 ? '' : 's'}.`, [markIndex(i, 'done')]);
        return rec.steps;
      }
    }
    rec.add('done', 2, `${target} is not in the array.`, markRange(0, n - 1, 'muted'));
    return rec.steps;
  },
};

export const binarySearch: AlgorithmEngine = {
  meta: {
    id: 'binary-search',
    name: 'Binary Search',
    category: 'Searching',
    summary: 'Halves a sorted range on every comparison. The visualizer sorts a copy of your input first.',
    time: 'O(log n)',
    space: 'O(1)',
    inputKind: 'arrayWithTarget',
    pseudocode: [
      'sort a copy of the array',
      'lo = 0, hi = n - 1',
      'while lo <= hi:',
      '    mid = (lo + hi) / 2',
      '    if a[mid] == target: return mid',
      '    if a[mid] < target: lo = mid + 1',
      '    else: hi = mid - 1',
      'return -1',
    ],
  },
  validate: validateSearchInput,
  run(input) {
    const { values: sourceValues, target = 0 } = asArrayInput(input);
    const values = [...sourceValues].sort((a, b) => a - b);
    const n = values.length;
    const rec = createRecorder(() => ({ kind: 'array', values: [...values] }));
    rec.add('visit', 1, `Binary search for ${target} on a sorted copy of your array.`, markRange(0, n - 1, 'muted'));
    let lo = 0;
    let hi = n - 1;
    while (lo <= hi) {
      const mid = Math.floor((lo + hi) / 2);
      const current: Highlight[] = [markIndex(mid, 'pivot'), ...markRange(lo, mid - 1, 'muted'), ...markRange(mid + 1, hi, 'muted')];
      rec.count('comparisons');
      rec.add('compare', 4, `Compare middle value ${values[mid]} at index ${mid} with ${target}.`, current);
      if (values[mid] === target) {
        rec.add('done', 4, `Found ${target} at index ${mid} of the sorted array.`, [markIndex(mid, 'done')]);
        return rec.steps;
      }
      if (values[mid] < target) {
        rec.add('visit', 5, `${values[mid]} is too small, search the right half.`, [markIndex(mid, 'compare'), ...markRange(mid + 1, hi, 'active')]);
        lo = mid + 1;
      } else {
        rec.add('visit', 6, `${values[mid]} is too large, search the left half.`, [markIndex(mid, 'compare'), ...markRange(lo, mid - 1, 'active')]);
        hi = mid - 1;
      }
    }
    rec.add('done', 7, `${target} is not in the array.`, markRange(0, n - 1, 'muted'));
    return rec.steps;
  },
};
