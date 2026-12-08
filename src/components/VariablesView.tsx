import type { VariablesSnapshot } from '../core/types';

interface VariablesViewProps {
  rows: VariablesSnapshot['rows'];
  caption?: string;
}

/** Locals of the frame being traced, one chip per variable. */
export function VariablesView({ rows, caption }: VariablesViewProps) {
  if (rows.length === 0) {
    return <p className="empty-state">No variables in scope yet.</p>;
  }

  return (
    <div className="variables-view">
      {caption && <p className="table-caption">{caption}</p>}
      <ul className="variable-list">
        {rows.map((row) => (
          <li key={row.name} className={row.changed ? 'variable is-changed' : 'variable'}>
            <span className="variable-name">{row.name}</span>
            <span className="variable-value">{row.value}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
