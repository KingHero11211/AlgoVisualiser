import type { AlgorithmEngine, Highlight, TableSnapshot } from '../core/types';
import { createRecorder } from './recorder';
import { asNumberInput, asTextInput } from './sorting';

/** A table cell is addressed as `row:column`, both zero-based. */
function cell(row: number, col: number, role: Highlight['role'] = 'active'): Highlight {
  return { target: 'cell', id: `${row}:${col}`, role };
}

function tableSnapshot(
  rows: string[],
  columns: string[],
  cells: (number | null)[][],
  caption?: string,
): TableSnapshot {
  return {
    kind: 'table',
    rows: [...rows],
    columns: [...columns],
    cells: cells.map((row) => [...row]),
    caption,
  };
}

function filled(value: number | null): number {
  return value ?? 0;
}

/** A fresh table of empty cells, `rowCount` × `columnCount`. */
function emptyTable(rowCount: number, columnCount: number): (number | null)[][] {
  return Array.from({ length: rowCount }, () => Array.from({ length: columnCount }, () => null));
}

const KNAPSACK_ITEMS = [
  { name: 'A', weight: 2, value: 3 },
  { name: 'B', weight: 3, value: 4 },
  { name: 'C', weight: 4, value: 5 },
  { name: 'D', weight: 5, value: 8 },
];
const MAX_CAPACITY = 10;

export const knapsack: AlgorithmEngine = {
  meta: {
    id: 'knapsack',
    name: '0/1 Knapsack',
    category: 'Dynamic Programming',
    summary:
      'Fills a table item by item. Each cell keeps the best value for that capacity, either skipping the item or taking it once.',
    time: 'O(n · W)',
    space: 'O(n · W)',
    inputKind: 'number',
    pseudocode: [
      'for each capacity c: dp[0][c] = 0',
      'for each item i:',
      '    for c from 0 to capacity:',
      '        if weight[i] > c: dp[i][c] = dp[i-1][c]',
      '        else:',
      '            dp[i][c] = max(dp[i-1][c],',
      '                           dp[i-1][c - weight[i]] + value[i])',
      'answer = dp[items][capacity]',
    ],
  },
  validate(input) {
    const capacity = asNumberInput(input).n;
    if (!Number.isInteger(capacity) || capacity < 1) return 'Enter a capacity of 1 or more.';
    if (capacity > MAX_CAPACITY) return `Keep the capacity at ${MAX_CAPACITY} or less so the table stays readable.`;
    return null;
  },
  run(input) {
    const capacity = asNumberInput(input).n;
    const items = KNAPSACK_ITEMS;
    const rows = ['0 items', ...items.map((item) => `${item.name} w${item.weight} v${item.value}`)];
    const columns = Array.from({ length: capacity + 1 }, (_, index) => String(index));
    const cells = emptyTable(rows.length, columns.length);
    const caption = `Items ${items.map((item) => `${item.name}(w${item.weight}, v${item.value})`).join(', ')} · capacity ${capacity}`;
    const rec = createRecorder(() => tableSnapshot(rows, columns, cells, caption));

    for (let c = 0; c <= capacity; c += 1) cells[0][c] = 0;
    rec.add('visit', 0, `With no items the best value is 0 at every capacity, so row 1 is all zeros.`, [
      ...columns.map((_, c) => cell(0, c, 'done')),
    ]);

    for (let i = 1; i <= items.length; i += 1) {
      const item = items[i - 1];
      for (let c = 0; c <= capacity; c += 1) {
        rec.count('comparisons');
        if (item.weight > c) {
          cells[i][c] = filled(cells[i - 1][c]);
          rec.count('writes');
          rec.add(
            'set',
            3,
            `${item.name} weighs ${item.weight}, too much for capacity ${c}, so copy ${cells[i][c]} down.`,
            [cell(i - 1, c, 'compare'), cell(i, c, 'active')],
          );
          continue;
        }
        const skip = filled(cells[i - 1][c]);
        const take = filled(cells[i - 1][c - item.weight]) + item.value;
        const best = Math.max(skip, take);
        cells[i][c] = best;
        rec.count('writes');
        rec.add(
          'set',
          take > skip ? 6 : 5,
          `Capacity ${c} with ${item.name}: skip gives ${skip}, take gives ${take}. Keep ${best}.`,
          [cell(i - 1, c, 'compare'), cell(i - 1, c - item.weight, 'pivot'), cell(i, c, 'active')],
        );
      }
    }

    rec.add('done', 7, `Best value for capacity ${capacity} is ${cells[items.length][capacity]}.`, [
      cell(items.length, capacity, 'done'),
    ]);
    return rec.steps;
  },
};

function parseWords(text: string): string[] {
  return text
    .split(/[,;\n]+/)
    .map((word) => word.trim().replace(/\s+/g, '').toUpperCase())
    .filter((word) => word !== '');
}

const MAX_WORD_LENGTH = 8;

export const lcs: AlgorithmEngine = {
  meta: {
    id: 'lcs',
    name: 'Longest Common Subsequence',
    category: 'Dynamic Programming',
    summary:
      'Compares two words character by character. A match extends the diagonal answer, otherwise the longer neighbour is copied right or down.',
    time: 'O(m · n)',
    space: 'O(m · n)',
    inputKind: 'text',
    pseudocode: [
      'dp[0][*] = 0, dp[*][0] = 0',
      'for i from 1 to len(a):',
      '    for j from 1 to len(b):',
      '        if a[i-1] == b[j-1]:',
      '            dp[i][j] = dp[i-1][j-1] + 1',
      '        else:',
      '            dp[i][j] = max(dp[i-1][j], dp[i][j-1])',
      'walk back from dp[len(a)][len(b)]',
    ],
  },
  validate(input) {
    const words = parseWords(asTextInput(input).text);
    if (words.length < 2) return 'Enter two words separated by a comma.';
    if (words.length > 2) return 'Enter exactly two words, separated by a comma.';
    if (words.some((word) => word.length > MAX_WORD_LENGTH)) {
      return `Keep each word at ${MAX_WORD_LENGTH} characters or fewer.`;
    }
    return null;
  },
  run(input) {
    const [a, b] = parseWords(asTextInput(input).text);
    const rows = ['∅', ...a.split('')];
    const columns = ['∅', ...b.split('')];
    const cells = emptyTable(rows.length, columns.length);
    const rec = createRecorder(() =>
      tableSnapshot(rows, columns, cells, `Longest common subsequence of ${a} and ${b}.`),
    );

    for (let c = 0; c < columns.length; c += 1) cells[0][c] = 0;
    for (let r = 0; r < rows.length; r += 1) cells[r][0] = 0;
    rec.add('visit', 0, 'An empty word shares nothing with any prefix, so the first row and column are zeros.', [
      ...columns.map((_, c) => cell(0, c, 'done')),
      ...rows.slice(1).map((_, r) => cell(r + 1, 0, 'done')),
    ]);

    for (let i = 1; i < rows.length; i += 1) {
      for (let j = 1; j < columns.length; j += 1) {
        const match = a[i - 1] === b[j - 1];
        if (match) {
          const value = filled(cells[i - 1][j - 1]) + 1;
          cells[i][j] = value;
          rec.count('comparisons');
          rec.add('set', 4, `'${a[i - 1]}' matches '${b[j - 1]}': diagonal ${value - 1} plus one is ${value}.`, [
            cell(i - 1, j - 1, 'pivot'),
            cell(i, j, 'active'),
          ]);
        } else {
          const up = filled(cells[i - 1][j]);
          const left = filled(cells[i][j - 1]);
          const value = Math.max(up, left);
          cells[i][j] = value;
          rec.count('comparisons');
          rec.add(
            'set',
            6,
            `'${a[i - 1]}' and '${b[j - 1]}' differ: the longer neighbour gives ${value}.`,
            [cell(i - 1, j, 'compare'), cell(i, j - 1, 'compare'), cell(i, j, 'active')],
          );
        }
      }
    }

    const length = filled(cells[rows.length - 1][columns.length - 1]);
    const path: Highlight[] = [];
    let i = rows.length - 1;
    let j = columns.length - 1;
    let answer = '';
    while (i > 0 && j > 0) {
      if (a[i - 1] === b[j - 1]) {
        answer = a[i - 1] + answer;
        path.push(cell(i, j, 'done'));
        i -= 1;
        j -= 1;
      } else if (filled(cells[i - 1][j]) >= filled(cells[i][j - 1])) {
        i -= 1;
      } else {
        j -= 1;
      }
    }
    rec.add(
      'done',
      7,
      answer === ''
        ? 'The words share no common subsequence.'
        : `Longest common subsequence is ${answer} with length ${length}.`,
      path,
    );
    return rec.steps;
  },
};
