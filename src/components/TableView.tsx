import type { Highlight } from '../core/types';
import { rolesFor } from './highlights';

interface TableViewProps {
  rows: string[];
  columns: string[];
  cells: (number | null)[][];
  caption?: string;
  highlights?: Highlight[];
}

/** Dynamic-programming tables: header row/column plus the filled cells. */
export function TableView({ rows, columns, cells, caption, highlights }: TableViewProps) {
  const roles = rolesFor(highlights, 'cell');

  return (
    <div className="table-view">
      {caption && <p className="table-caption">{caption}</p>}
      <div className="table-scroll">
        <table className="dp-table">
          <thead>
            <tr>
              <th scope="col" className="table-corner">
                item · cap
              </th>
              {columns.map((column, index) => (
                <th key={index} scope="col">
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, rowIndex) => (
              <tr key={rowIndex}>
                <th scope="row">{row}</th>
                {columns.map((_, columnIndex) => {
                  const value = cells[rowIndex]?.[columnIndex];
                  const role = roles.get(`${rowIndex}:${columnIndex}`);
                  return (
                    <td key={columnIndex} className={role ? `is-${role}` : undefined}>
                      {value === null || value === undefined ? '' : value}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
