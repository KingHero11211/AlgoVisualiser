import type { AlgorithmEngine, AlgorithmInput, ArrayInput, NumberInput, TextInput } from '../core/types';
import { markIndex, markRange } from './marks';
import { createRecorder } from './recorder';

export function asArrayInput(input: AlgorithmInput): ArrayInput {
  return input.kind === 'array' ? input : { kind: 'array', values: [] };
}

export function asNumberInput(input: AlgorithmInput): NumberInput {
  return input.kind === 'number' ? input : { kind: 'number', n: 0 };
}

export function asTextInput(input: AlgorithmInput): TextInput {
  return input.kind === 'text' ? input : { kind: 'text', text: '' };
}

export function validateArrayInput(input: AlgorithmInput): string | null {
  const values = asArrayInput(input).values;
  if (values.length === 0) return 'Add at least one value before running.';
  if (values.length > 64) return 'Keep the array at 64 values or fewer.';
  if (values.some((v) => !Number.isFinite(v))) return 'Every entry must be a finite number.';
  return null;
}

export const bubbleSort: AlgorithmEngine = {
  meta: {
    id: 'bubble-sort',
    name: 'Bubble Sort',
    category: 'Sorting',
    summary: 'Repeatedly swaps neighbouring values that are out of order, bubbling the largest to the end of each pass.',
    time: 'O(n²)',
    space: 'O(1)',
    inputKind: 'array',
    pseudocode: [
      'for pass from 0 to n - 2:',
      '    swapped = false',
      '    for i from 0 to n - 2 - pass:',
      '        if a[i] > a[i + 1]:',
      '            swap a[i], a[i + 1]',
      '            swapped = true',
      '    if not swapped: break',
      'return a',
    ],
  },
  validate: validateArrayInput,
  run(input) {
    const values = [...asArrayInput(input).values];
    const n = values.length;
    const rec = createRecorder(() => ({ kind: 'array', values: [...values] }));
    rec.add('visit', 0, `Bubble sort: ${n} value${n === 1 ? '' : 's'}.`, markRange(0, n - 1, 'muted'));
    for (let pass = 0; pass < n - 1; pass += 1) {
      let swapped = false;
      for (let i = 0; i < n - 1 - pass; i += 1) {
        rec.count('comparisons');
        rec.add('compare', 3, `Compare ${values[i]} and ${values[i + 1]}.`, [markIndex(i, 'compare'), markIndex(i + 1, 'compare')]);
        if (values[i] > values[i + 1]) {
          const left = values[i];
          values[i] = values[i + 1];
          values[i + 1] = left;
          swapped = true;
          rec.count('swaps');
          rec.count('writes', 2);
          rec.add('swap', 4, `Swap ${values[i + 1]} and ${values[i]}.`, [markIndex(i, 'active'), markIndex(i + 1, 'active')]);
        }
      }
      rec.add('visit', 6, `Index ${n - 1 - pass} now holds ${values[n - 1 - pass]}.`, [markIndex(n - 1 - pass, 'done')]);
      if (!swapped) {
        rec.add('visit', 6, 'No swaps in this pass, the array is sorted.');
        break;
      }
    }
    rec.add('done', 7, 'Sorted.', markRange(0, n - 1, 'done'));
    return rec.steps;
  },
};

export const selectionSort: AlgorithmEngine = {
  meta: {
    id: 'selection-sort',
    name: 'Selection Sort',
    category: 'Sorting',
    summary: 'Finds the smallest remaining value on every pass and moves it into the next position.',
    time: 'O(n²)',
    space: 'O(1)',
    inputKind: 'array',
    pseudocode: [
      'for i from 0 to n - 2:',
      '    min = i',
      '    for j from i + 1 to n - 1:',
      '        if a[j] < a[min]:',
      '            min = j',
      '    swap a[i], a[min]',
      'return a',
    ],
  },
  validate: validateArrayInput,
  run(input) {
    const values = [...asArrayInput(input).values];
    const n = values.length;
    const rec = createRecorder(() => ({ kind: 'array', values: [...values] }));
    rec.add('visit', 0, `Selection sort: ${n} value${n === 1 ? '' : 's'}.`, markRange(0, n - 1, 'muted'));
    for (let i = 0; i < n - 1; i += 1) {
      let min = i;
      rec.add('visit', 1, `Assume index ${i} (${values[i]}) is the smallest remaining value.`, [markIndex(i, 'pivot'), ...markRange(0, i - 1, 'done')]);
      for (let j = i + 1; j < n; j += 1) {
        rec.count('comparisons');
        rec.add('compare', 3, `Compare ${values[j]} with current minimum ${values[min]}.`, [markIndex(j, 'compare'), markIndex(min, 'pivot')]);
        if (values[j] < values[min]) {
          min = j;
          rec.add('visit', 4, `New minimum: ${values[min]} at index ${min}.`, [markIndex(min, 'pivot')]);
        }
      }
      if (min !== i) {
        const left = values[i];
        values[i] = values[min];
        values[min] = left;
        rec.count('swaps');
        rec.count('writes', 2);
        rec.add('swap', 5, `Swap ${values[min]} into index ${i}.`, [markIndex(i, 'active'), markIndex(min, 'active')]);
      }
      rec.add('visit', 5, `Index ${i} now holds ${values[i]}.`, [...markRange(0, i, 'done')]);
    }
    rec.add('done', 6, 'Sorted.', markRange(0, n - 1, 'done'));
    return rec.steps;
  },
};

export const insertionSort: AlgorithmEngine = {
  meta: {
    id: 'insertion-sort',
    name: 'Insertion Sort',
    category: 'Sorting',
    summary: 'Grows a sorted prefix one value at a time, shifting larger values right to make room.',
    time: 'O(n²)',
    space: 'O(1)',
    inputKind: 'array',
    pseudocode: [
      'for i from 1 to n - 1:',
      '    key = a[i]',
      '    j = i - 1',
      '    while j >= 0 and a[j] > key:',
      '        a[j + 1] = a[j]',
      '        j = j - 1',
      '    a[j + 1] = key',
      'return a',
    ],
  },
  validate: validateArrayInput,
  run(input) {
    const values = [...asArrayInput(input).values];
    const n = values.length;
    const rec = createRecorder(() => ({ kind: 'array', values: [...values] }));
    rec.add('visit', 0, `Insertion sort: ${n} value${n === 1 ? '' : 's'}.`, markRange(0, n - 1, 'muted'));
    for (let i = 1; i < n; i += 1) {
      const key = values[i];
      rec.add('visit', 1, `Take ${key} at index ${i} as the value to insert.`, [markIndex(i, 'active'), ...markRange(0, i - 1, 'done')]);
      let j = i - 1;
      while (j >= 0 && values[j] > key) {
        rec.count('comparisons');
        rec.add('compare', 3, `${values[j]} is greater than ${key}, shift it right.`, [markIndex(j, 'compare'), markIndex(j + 1, 'active')]);
        values[j + 1] = values[j];
        rec.count('writes');
        rec.add('set', 4, `Move ${values[j + 1]} from index ${j} to index ${j + 1}.`, [markIndex(j + 1, 'active')]);
        j -= 1;
      }
      if (j >= 0) rec.count('comparisons');
      values[j + 1] = key;
      rec.count('writes');
      rec.add('set', 6, `Place ${key} at index ${j + 1}.`, [markIndex(j + 1, 'active'), ...markRange(0, i, 'done')]);
    }
    rec.add('done', 7, 'Sorted.', markRange(0, n - 1, 'done'));
    return rec.steps;
  },
};

export const mergeSort: AlgorithmEngine = {
  meta: {
    id: 'merge-sort',
    name: 'Merge Sort',
    category: 'Sorting',
    summary: 'Splits the array in half until ranges are single values, then merges sorted ranges back together.',
    time: 'O(n log n)',
    space: 'O(n)',
    inputKind: 'array',
    pseudocode: [
      'mergeSort(lo, hi):',
      '    if lo >= hi: return',
      '    mid = (lo + hi) / 2',
      '    mergeSort(lo, mid)',
      '    mergeSort(mid + 1, hi)',
      '    copy both halves into buffers',
      '    while both halves have values:',
      '        write the smaller front value back',
      'return a',
    ],
  },
  validate: validateArrayInput,
  run(input) {
    const values = [...asArrayInput(input).values];
    const n = values.length;
    const rec = createRecorder(() => ({ kind: 'array', values: [...values] }));

    const merge = (lo: number, mid: number, hi: number) => {
      const left = values.slice(lo, mid + 1);
      const right = values.slice(mid + 1, hi + 1);
      rec.add('visit', 5, `Merge ${lo}..${mid} with ${mid + 1}..${hi}.`, markRange(lo, hi, 'compare'));
      let i = 0;
      let j = 0;
      let k = lo;
      while (i < left.length && j < right.length) {
        rec.count('comparisons');
        rec.add('compare', 6, `Compare ${left[i]} and ${right[j]}.`, [markIndex(k, 'compare')]);
        if (left[i] <= right[j]) {
          values[k] = left[i];
          i += 1;
        } else {
          values[k] = right[j];
          j += 1;
        }
        rec.count('writes');
        rec.add('set', 7, `Write ${values[k]} at index ${k}.`, [markIndex(k, 'active')]);
        k += 1;
      }
      while (i < left.length) {
        values[k] = left[i];
        i += 1;
        rec.count('writes');
        rec.add('set', 7, `Copy the leftover ${values[k]} from the left half to index ${k}.`, [markIndex(k, 'active')]);
        k += 1;
      }
      while (j < right.length) {
        values[k] = right[j];
        j += 1;
        rec.count('writes');
        rec.add('set', 7, `Copy the leftover ${values[k]} from the right half to index ${k}.`, [markIndex(k, 'active')]);
        k += 1;
      }
      rec.add('visit', 7, `Range ${lo}..${hi} is now sorted.`, markRange(lo, hi, 'done'));
    };

    const sort = (lo: number, hi: number) => {
      if (lo >= hi) return;
      const mid = Math.floor((lo + hi) / 2);
      rec.add('visit', 2, `Split ${lo}..${hi} at index ${mid}.`, [markIndex(mid, 'pivot')]);
      sort(lo, mid);
      sort(mid + 1, hi);
      merge(lo, mid, hi);
    };

    rec.add('visit', 0, `Merge sort: ${n} value${n === 1 ? '' : 's'}.`, markRange(0, n - 1, 'muted'));
    sort(0, n - 1);
    rec.add('done', 8, 'Sorted.', markRange(0, n - 1, 'done'));
    return rec.steps;
  },
};

export const quickSort: AlgorithmEngine = {
  meta: {
    id: 'quick-sort',
    name: 'Quick Sort',
    category: 'Sorting',
    summary: 'Partitions around a pivot so smaller values sit left and larger values sit right, then sorts each side.',
    time: 'O(n log n) average, O(n²) worst',
    space: 'O(log n)',
    inputKind: 'array',
    pseudocode: [
      'quickSort(lo, hi):',
      '    if lo >= hi: return',
      '    pivot = a[hi]',
      '    i = lo',
      '    for j from lo to hi - 1:',
      '        if a[j] < pivot:',
      '            swap a[i], a[j]; i = i + 1',
      '    swap a[i], a[hi]',
      '    quickSort(lo, i - 1); quickSort(i + 1, hi)',
    ],
  },
  validate: validateArrayInput,
  run(input) {
    const values = [...asArrayInput(input).values];
    const n = values.length;
    const rec = createRecorder(() => ({ kind: 'array', values: [...values] }));

    const partition = (lo: number, hi: number): number => {
      const pivot = values[hi];
      rec.add('visit', 2, `Pivot is ${pivot} at index ${hi}.`, [markIndex(hi, 'pivot')]);
      let i = lo;
      for (let j = lo; j < hi; j += 1) {
        rec.count('comparisons');
        rec.add('compare', 5, `Compare ${values[j]} with pivot ${pivot}.`, [markIndex(j, 'compare'), markIndex(hi, 'pivot')]);
        if (values[j] < pivot) {
          if (i !== j) {
            const left = values[i];
            values[i] = values[j];
            values[j] = left;
            rec.count('swaps');
            rec.count('writes', 2);
            rec.add('swap', 6, `Swap ${values[j]} and ${values[i]} so smaller values move left.`, [markIndex(i, 'active'), markIndex(j, 'active')]);
          }
          i += 1;
        }
      }
      if (i !== hi) {
        const left = values[i];
        values[i] = values[hi];
        values[hi] = left;
        rec.count('swaps');
        rec.count('writes', 2);
        rec.add('swap', 7, `Swap the pivot into index ${i}.`, [markIndex(i, 'active'), markIndex(hi, 'active')]);
      }
      rec.add('visit', 7, `${values[i]} is in its final position ${i}.`, [markIndex(i, 'done')]);
      return i;
    };

    const sort = (lo: number, hi: number) => {
      if (lo >= hi) return;
      const p = partition(lo, hi);
      sort(lo, p - 1);
      sort(p + 1, hi);
    };

    rec.add('visit', 0, `Quick sort: ${n} value${n === 1 ? '' : 's'}.`, markRange(0, n - 1, 'muted'));
    sort(0, n - 1);
    rec.add('done', 8, 'Sorted.', markRange(0, n - 1, 'done'));
    return rec.steps;
  },
};
