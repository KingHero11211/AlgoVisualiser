/**
 * Bars for numeric lists and vectors in the code lab.
 *
 * Trace steps store variables as display strings: `{5, 2, 4, 1}` for a C++
 * vector and `[5, 2, 4, 1]` for a Python list. Both are read back into numbers
 * here. A bar is marked as changed when its value differs from the one at the
 * same index in the previous step, which makes a swap or a sort easy to see.
 *
 * An item that is not a number, like the tuple in `[1, (2, 3)]`, gets no bar,
 * but the numbers around it keep their own index. A tuple or a set on its own
 * reaches the page as `(5, 2)` or `set({1, 2})`, so it gets no bars.
 */

interface VectorBarsProps {
  variables: Record<string, string>;
  previous: Record<string, string> | null;
}

interface Bar {
  index: number;
  value: number;
}

interface NumericSequence {
  name: string;
  bars: Bar[];
  previous: Map<number, number> | null;
}

/** `{...}` is a C++ vector or array; `[...]` is a Python list. */
const SEQUENCE = /^(\{.*\}|\[.*\])$/;
/** A number, also in exponent form like `1e+20`, which both languages print. */
const NUMBER = /^-?\d+(\.\d+)?([eE][+-]?\d+)?$/;

/** Split on the commas that are outside brackets, so `1, (2, 3)` gives two items. */
function splitItems(body: string): string[] {
  const items: string[] = [];
  let depth = 0;
  let current = '';
  for (const character of body) {
    if (character === '(' || character === '[' || character === '{') depth += 1;
    else if (character === ')' || character === ']' || character === '}') depth -= 1;
    if (character === ',' && depth === 0) {
      items.push(current);
      current = '';
      continue;
    }
    current += character;
  }
  items.push(current);
  return items;
}

/**
 * Numbers of a sequence, each under its own list index. An empty list gives an
 * empty map; `null` means the text is not a sequence or holds no numbers.
 */
function readSequence(text: string): Map<number, number> | null {
  const trimmed = text.trim();
  if (!SEQUENCE.test(trimmed)) return null;
  const body = trimmed.slice(1, -1).trim();
  const values = new Map<number, number>();
  if (body === '') return values;
  splitItems(body).forEach((part, index) => {
    const item = part.trim();
    if (item !== '...' && NUMBER.test(item)) values.set(index, Number(item));
  });
  return values.size === 0 ? null : values;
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
    sequences.push({
      name,
      bars: Array.from(values, ([index, value]) => ({ index, value })),
      previous: previous ? readSequence(previous[name] ?? '') : null,
    });
  }

  if (sequences.length === 0) return null;

  return (
    <section className="lab-section">
      <h3>Values</h3>
      <div className="vector-bars">
        {sequences.map((sequence) => {
          const largest = sequence.bars.reduce((most, bar) => Math.max(most, Math.abs(bar.value)), 0);
          return (
            <figure className="vector-bars-figure" key={sequence.name}>
              <figcaption>{sequence.name}</figcaption>
              {sequence.bars.length === 0 ? (
                <p className="empty-state">Empty.</p>
              ) : (
                <div className="vector-bars-row">
                  {sequence.bars.map(({ index, value }) => {
                    const moved = sequence.previous !== null && sequence.previous.get(index) !== value;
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
