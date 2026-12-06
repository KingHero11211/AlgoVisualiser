import type { Highlight, SequenceItem } from '../core/types';
import { rolesFor } from './highlights';

interface SequenceViewProps {
  mode: 'stack' | 'queue';
  items: SequenceItem[];
  caption?: string;
  highlights?: Highlight[];
}

/** A stack (top first) or a queue (front first) as labelled slots. */
export function SequenceView({ mode, items, caption, highlights }: SequenceViewProps) {
  const roles = rolesFor(highlights, 'index');
  const isStack = mode === 'stack';
  // A stack is stored bottom-to-top, so it is drawn upside down.
  const drawn = isStack ? [...items].reverse() : items;
  const indexOf = (position: number) => (isStack ? items.length - 1 - position : position);

  return (
    <div className={`sequence-view is-${mode}`}>
      {caption && <p className="table-caption">{caption}</p>}
      {items.length === 0 ? (
        <p className="empty-state">{isStack ? 'The stack is empty.' : 'The queue is empty.'}</p>
      ) : (
        <div className="sequence-track">
          <span className="sequence-end">{isStack ? 'top' : 'front'}</span>
          <ol className={`sequence-items ${mode}`}>
            {drawn.map((item, position) => {
              const role = roles.get(String(indexOf(position)));
              return (
                <li key={item.id} className={role ? `is-${role}` : undefined}>
                  {item.label}
                </li>
              );
            })}
          </ol>
          <span className="sequence-end">{isStack ? 'bottom' : 'back'}</span>
        </div>
      )}
    </div>
  );
}
