/**
 * Bars for numeric lists and vectors in the code lab.
 *
 * Trace steps store variables as display strings: `{5, 2, 4, 1}` for a C++
 * vector and `[5, 2, 4, 1]` for a Python list. Both are read back into numbers
 * here. A bar is marked as changed when its value differs from the one at the
 * same index in the previous step, which makes a swap or a sort easy to see.
 */

interface VectorBarsProps {
  variables: Record<string, string>;
  previous: Record<string, string> | null;
}

interface NumericSequence {
  name: string;
  values: number[];
  previous: number[] | null;
}

/** `{...}` is a C++ vector or array; `[...]` is a Python list. */
const SEQUENCE = /^(\{.*\}|\[.*\])$/;

function readSequence(text: string): number[] | null {
  const trimmed = text.trim();
  if (!SEQUENCE.test(trimmed)) return null;
  const body = trimmed.slice(1, -1).trim();
  if (body === '') return [];
  const values: number[] = [];
  for (const part of body.split(', ')) {
    if (part === '...') continue;
    if (!/^-?\d+(\.\d+)?$/.test(part)) return null;
    values.push(Number(part));
  }
  return values;
}

/** Height of a bar as a percentage of the largest value in the list. */
function barHeight(value: number, largest: number): number {
  if (largest === 0) return 10;
  return Math.max(10, Math.round((Math.abs(value) / largest) * 100));
}

export function VectorBars({ variables, previous }: VectorBarsProps) {
  const sequences: NumericSequence[] = [];
  for (const [name, text] of Object.entries(variables)) {
    const values = readSequence(text);
    if (!values) continue;
    sequences.push({ name, values, previous: previous ? readSequence(previous[name] ?? '') : null });
  }

  if (sequences.length === 0) return null;

  return (
    <section className="lab-section">
      <h3>Values</h3>
      <div className="vector-bars">
        {sequences.map((sequence) => {
          const largest = sequence.values.reduce((most, value) => Math.max(most, Math.abs(value)), 0);
          return (
            <figure className="vector-bars-figure" key={sequence.name}>
              <figcaption>{sequence.name}</figcaption>
              {sequence.values.length === 0 ? (
                <p className="empty-state">Empty.</p>
              ) : (
                <div className="vector-bars-row">
                  {sequence.values.map((value, index) => {
                    const moved = sequence.previous !== null && sequence.previous[index] !== value;
                    return (
                      <div className="vector-bar-slot" key={index}>
                        <span className="vector-bar-value">{value}</span>
                        <div
                          className={
                            moved ? 'vector-bar is-moved' : value < 0 ? 'vector-bar is-negative' : 'vector-bar'
                          }
                          style={{ height: `${barHeight(value, largest)}%` }}
                          title={`${sequence.name}[${index}] = ${value}`}
                        />
                        <span className="vector-bar-index">{index}</span>
                      </div>
                    );
                  })}
                </div>
              )}
            </figure>
          );
        })}
      </div>
    </section>
  );
}
