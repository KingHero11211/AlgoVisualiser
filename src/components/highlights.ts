import type { Highlight, HighlightRole } from '../core/types';

const priority: HighlightRole[] = ['active', 'pivot', 'compare', 'done', 'muted'];

/**
 * Collapses a step's highlight list into one role per index/node/edge id.
 * When one target is highlighted twice, the strongest role wins.
 */
export function rolesFor(
  highlights: Highlight[] | undefined,
  target: Highlight['target'],
): Map<string, HighlightRole> {
  const roles = new Map<string, HighlightRole>();
  if (!highlights) return roles;
  for (const highlight of highlights) {
    if (highlight.target !== target) continue;
    const id = String(highlight.id);
    const role = highlight.role ?? 'active';
    const existing = roles.get(id);
    if (!existing || priority.indexOf(role) < priority.indexOf(existing)) {
      roles.set(id, role);
    }
  }
  return roles;
}
