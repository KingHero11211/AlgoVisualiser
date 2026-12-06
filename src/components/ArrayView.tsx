import type { Highlight } from '../core/types';
import { rolesFor } from './highlights';

interface ArrayViewProps {
  values: number[];
  highlights?: Highlight[];
}

export function ArrayView({ values, highlights }: ArrayViewProps) {
  const roles = rolesFor(highlights, 'index');
  const peak = Math.max(1, ...values.map((value) => Math.abs(value)));

  if (values.length === 0) {
    return <p className="empty-state">No values to draw.</p>;
  }

  return (
    <div className="array-view" role="img" aria-label={`Array of ${values.length} values: ${values.join(', ')}`}>
      {values.map((value, index) => {
        const role = roles.get(String(index));
        const height = 26 + (Math.abs(value) / peak) * 120;
        return (
          <div className="array-cell" key={index}>
            <span className="array-value">{value}</span>
            <div className={`array-bar${role ? ` is-${role}` : ''}`} style={{ height }} />
            <span className="array-index">{index}</span>
          </div>
        );
      })}
    </div>
  );
}
