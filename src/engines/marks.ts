import type { Highlight } from '../core/types';

/** Highlight one array index. */
export function markIndex(id: number, role: Highlight['role'] = 'active'): Highlight {
  return { target: 'index', id, role };
}

/** Highlight every index in an inclusive range. */
export function markRange(from: number, to: number, role: Highlight['role'] = 'muted'): Highlight[] {
  const marks: Highlight[] = [];
  for (let id = from; id <= to; id += 1) marks.push(markIndex(id, role));
  return marks;
}
