import type { CallFrame, Highlight } from '../core/types';
import { rolesFor } from './highlights';

interface CallStackViewProps {
  frames: CallFrame[];
  result?: string;
  highlights?: Highlight[];
}

export function CallStackView({ frames, result, highlights }: CallStackViewProps) {
  const roles = rolesFor(highlights, 'stack');

  return (
    <div className="callstack-view">
      {frames.length === 0 ? (
        <p className="empty-state">{result ? `Returned ${result}.` : 'Call stack is empty.'}</p>
      ) : (
        <ol className="callstack-list">
          {[...frames].reverse().map((frame, index) => {
            const role = index === 0 ? 'active' : roles.get(`${frame.name}(${frame.args.map((a) => a.value).join(', ')})`);
            return (
              <li key={`${frame.name}-${index}`} className={`call-frame${role ? ` is-${role}` : ''}`}>
                <span className="frame-name">{frame.name}</span>
                <span className="frame-args">
                  ({frame.args.map((arg) => `${arg.name}=${arg.value}`).join(', ')})
                </span>
                {index === 0 && <span className="frame-tag">top</span>}
              </li>
            );
          })}
        </ol>
      )}
      {result !== undefined && frames.length === 0 && <p className="callstack-result">Result: {result}</p>}
    </div>
  );
}
