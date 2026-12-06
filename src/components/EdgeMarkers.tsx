import type { HighlightRole } from '../core/types';

type MarkerName = HighlightRole | 'line' | 'jump';

const MARKERS: { role: MarkerName; color: string }[] = [
  { role: 'line', color: 'var(--graph-line)' },
  { role: 'jump', color: 'var(--pink)' },
  { role: 'active', color: 'var(--pink)' },
  { role: 'compare', color: 'var(--sun)' },
  { role: 'pivot', color: 'var(--violet)' },
  { role: 'done', color: 'var(--mint)' },
  { role: 'muted', color: 'var(--graph-line)' },
];

/** Arrow head for an edge, coloured like that edge, so direction stays visible when highlighted. */
export function markerFor(role?: HighlightRole): string {
  return `url(#arrow-${role ?? 'line'})`;
}

/** Shared arrow head definitions for the graph and tree views. */
export function EdgeMarkers() {
  return (
    <defs>
      {MARKERS.map(({ role, color }) => (
        <marker
          key={role}
          id={`arrow-${role}`}
          viewBox="0 0 10 10"
          refX="9"
          refY="5"
          markerWidth="7"
          markerHeight="7"
          orient="auto-start-reverse"
        >
          <path d="M 0 0 L 10 5 L 0 10 z" fill={color} />
        </marker>
      ))}
    </defs>
  );
}
