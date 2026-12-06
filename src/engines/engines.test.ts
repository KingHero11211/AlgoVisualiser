import { describe, expect, it } from 'vitest';
import { engines } from '../core/registry';
import { STEP_SCHEMA_VERSION, type Step } from '../core/types';
import { graphPresets } from '../data/graphPresets';

const sortIds = ['bubble-sort', 'selection-sort', 'insertion-sort', 'merge-sort', 'quick-sort'];

function engine(id: string) {
  const found = engines.find((candidate) => candidate.meta.id === id);
  if (!found) throw new Error(`Engine ${id} is not registered`);
  return found;
}

function runSort(id: string, values: number[]): Step[] {
  const steps = engine(id).run({ kind: 'array', values });
  expect(steps.length).toBeGreaterThan(0);
  return steps;
}

function finalValues(steps: Step[]): number[] {
  const last = steps[steps.length - 1];
  if (last.state.kind !== 'array') throw new Error('Expected an array snapshot');
  return last.state.values;
}

function expected(values: number[]): number[] {
  return [...values].sort((a, b) => a - b);
}

describe('trace contract', () => {
  it('is versioned and every engine emits sequential step ids', () => {
    expect(STEP_SCHEMA_VERSION).toBe(1);
    for (const candidate of engines) {
      const input =
        candidate.meta.inputKind === 'graph'
          ? { kind: 'graph' as const, nodes: graphPresets[0].nodes, edges: graphPresets[0].edges, start: 'A' }
          : candidate.meta.inputKind === 'number'
            ? { kind: 'number' as const, n: 4 }
            : candidate.meta.inputKind === 'text'
              ? { kind: 'text' as const, text: 'ABCBDAB, BDCABA' }
              : { kind: 'array' as const, values: [5, 2, 9, 1], target: 2 };
      const steps = candidate.run(input);
      expect(steps.length, candidate.meta.id).toBeGreaterThan(0);
      steps.forEach((step, index) => {
        expect(step.id).toBe(index);
        expect(step.message.length).toBeGreaterThan(0);
      });
    }
  });
});

describe('sorting engines', () => {
  const cases: number[][] = [
    [5, 3, 8, 1],
    [1],
    [4, 4, 2, 2, 4],
    [9, 8, 7, 6, 5, 4, 3, 2, 1],
    [-3, 0, -7, 12, 5],
  ];

  for (const id of sortIds) {
    it(`${id} sorts its input`, () => {
      for (const values of cases) {
        expect(finalValues(runSort(id, values)), `${id} on ${values.join(',')}`).toEqual(expected(values));
      }
    });

    it(`${id} rejects an empty array`, () => {
      expect(engine(id).validate({ kind: 'array', values: [] })).toBeTruthy();
    });
  }

  it('sorts a randomly generated array', () => {
    const values = Array.from({ length: 40 }, () => Math.floor(Math.random() * 100) - 50);
    for (const id of sortIds) {
      expect(finalValues(runSort(id, values)), id).toEqual(expected(values));
    }
  });
});

describe('searching engines', () => {
  it('linear search finds a value and reports a miss', () => {
    const steps = engine('linear-search').run({ kind: 'array', values: [9, 4, 7], target: 4 });
    expect(steps[steps.length - 1].message).toContain('index 1');

    const miss = engine('linear-search').run({ kind: 'array', values: [9, 4, 7], target: 5 });
    expect(miss[miss.length - 1].message).toContain('not in the array');
  });

  it('binary search works on unsorted input by sorting a copy', () => {
    const steps = engine('binary-search').run({ kind: 'array', values: [9, 1, 5, 3], target: 5 });
    expect(steps[steps.length - 1].message).toContain('Found 5');

    const miss = engine('binary-search').run({ kind: 'array', values: [9, 1, 5, 3], target: 8 });
    expect(miss[miss.length - 1].message).toContain('not in the array');
  });

  it('requires a target', () => {
    expect(engine('linear-search').validate({ kind: 'array', values: [1, 2] })).toBeTruthy();
  });
});

describe('graph engines', () => {
  const graph = graphPresets[0];
  const input = { kind: 'graph' as const, nodes: graph.nodes, edges: graph.edges, start: graph.start };

  it('BFS visits every reachable node', () => {
    const steps = engine('bfs').run(input);
    const last = steps[steps.length - 1].state;
    if (last.kind !== 'graph') throw new Error('Expected a graph snapshot');
    expect(last.visited).toHaveLength(graph.nodes.length);
  });

  it('DFS visits every reachable node', () => {
    const steps = engine('dfs').run(input);
    const last = steps[steps.length - 1].state;
    if (last.kind !== 'graph') throw new Error('Expected a graph snapshot');
    expect(last.visited).toHaveLength(graph.nodes.length);
  });

  it('Dijkstra computes the shortest distances', () => {
    const steps = engine('dijkstra').run(input);
    const last = steps[steps.length - 1].state;
    if (last.kind !== 'graph') throw new Error('Expected a graph snapshot');
    expect(last.distances).toEqual({ A: 0, B: 4, C: 7, D: 1, E: 6, F: 8, G: 13 });
  });

  it('rejects a start node that is not in the graph', () => {
    expect(engine('bfs').validate({ ...input, start: 'Z' })).toBeTruthy();
  });
});

describe('tree engines', () => {
  it('in-order traversal of a BST reads out sorted', () => {
    const steps = engine('bst-inorder').run({ kind: 'array', values: [5, 3, 8, 1, 4, 9] });
    expect(steps[steps.length - 1].message).toContain('1, 3, 4, 5, 8, 9');
  });

  it('pre-order traversal records the root first', () => {
    const steps = engine('bst-preorder').run({ kind: 'array', values: [5, 3, 8] });
    expect(steps[steps.length - 1].message).toContain('5, 3, 8');
  });

  it('post-order traversal records the root last', () => {
    const steps = engine('bst-postorder').run({ kind: 'array', values: [5, 3, 8] });
    expect(steps[steps.length - 1].message).toContain('3, 8, 5');

    const bigger = engine('bst-postorder').run({ kind: 'array', values: [5, 3, 8, 1, 4] });
    expect(bigger[bigger.length - 1].message).toContain('1, 4, 3, 8, 5');
  });

  it('search finds a value already in the tree', () => {
    const steps = engine('bst-search').run({ kind: 'array', values: [5, 3, 8, 1, 4, 9], target: 4 });
    expect(steps[steps.length - 1].message).toContain('Found 4 at depth 2');
    expect(steps.some((step) => step.state.kind === 'tree' && step.state.jump)).toBe(true);
  });

  it('search stops at the empty child when the target is missing', () => {
    const steps = engine('bst-search').run({ kind: 'array', values: [34, 7, 23, 32, 5, 62, 15], target: 99 });
    const last = steps[steps.length - 1];
    expect(last.message).toContain('not in the tree');
    expect(last.message).toContain('no right child');
  });

  it('search takes its target from the target field, not the last value', () => {
    expect(engine('bst-search').validate({ kind: 'array', values: [5] })).toBeTruthy();
    const steps = engine('bst-search').run({ kind: 'array', values: [5, 3, 8], target: 3 });
    expect(steps[steps.length - 1].message).toContain('Found 3');
  });

  it('insert builds a tree whose left-to-right order is sorted', () => {
    const steps = engine('bst-insert').run({ kind: 'array', values: [5, 3, 8, 1, 9] });
    const last = steps[steps.length - 1].state;
    if (last.kind !== 'tree') throw new Error('Expected a tree snapshot');
    expect(last.nodes).toHaveLength(5);
    const byPosition = [...last.nodes].sort((a, b) => a.x - b.x).map((node) => node.value);
    expect(byPosition).toEqual([1, 3, 5, 8, 9]);
    expect(last.edges).toHaveLength(4);
  });

  it('skips values that are already in the tree', () => {
    const steps = engine('bst-insert').run({ kind: 'array', values: [7, 7, 7] });
    const last = steps[steps.length - 1].state;
    if (last.kind !== 'tree') throw new Error('Expected a tree snapshot');
    expect(last.nodes).toHaveLength(1);
    expect(steps.some((step) => step.message.includes('already in the tree'))).toBe(true);
  });

  it('caps the tree size and rejects empty input', () => {
    expect(engine('bst-insert').validate({ kind: 'array', values: [] })).toBeTruthy();
    const tooMany = Array.from({ length: 16 }, (_, index) => index);
    expect(engine('bst-inorder').validate({ kind: 'array', values: tooMany })).toBeTruthy();
  });
});

describe('dynamic programming engines', () => {
  it('knapsack fills the table and reports the best value', () => {
    const steps = engine('knapsack').run({ kind: 'number', n: 5 });
    const last = steps[steps.length - 1];
    expect(last.message).toContain('Best value for capacity 5 is 8');
    if (last.state.kind !== 'table') throw new Error('Expected a table snapshot');
    expect(last.state.rows).toHaveLength(5);
    expect(last.state.columns).toHaveLength(6);
    expect(last.state.cells[4][5]).toBe(8);
  });

  it('knapsack caps the capacity', () => {
    expect(engine('knapsack').validate({ kind: 'number', n: 11 })).toBeTruthy();
    expect(engine('knapsack').validate({ kind: 'number', n: 0 })).toBeTruthy();
  });

  it('LCS fills the table and finds the common subsequence', () => {
    const steps = engine('lcs').run({ kind: 'text', text: 'ABCBDAB, BDCABA' });
    const last = steps[steps.length - 1];
    expect(last.message).toContain('length 4');
    if (last.state.kind !== 'table') throw new Error('Expected a table snapshot');
    expect(last.state.rows).toHaveLength(8);
    expect(last.state.columns).toHaveLength(7);
    expect(last.state.cells[7][6]).toBe(4);
  });

  it('LCS needs exactly two words', () => {
    expect(engine('lcs').validate({ kind: 'text', text: 'ABCBDAB' })).toBeTruthy();
    expect(engine('lcs').validate({ kind: 'text', text: 'ABCBDAB, BDCABA, XYZ' })).toBeTruthy();
    expect(engine('lcs').validate({ kind: 'text', text: 'ABCBDAB, BDCABA' })).toBeNull();
  });
});

describe('linked list engines', () => {
  it('insert links every value after the previous tail', () => {
    const steps = engine('list-insert').run({ kind: 'array', values: [5, 8, 2] });
    const last = steps[steps.length - 1].state;
    if (last.kind !== 'list') throw new Error('Expected a list snapshot');
    expect(last.nodes.map((node) => node.value)).toEqual([5, 8, 2]);
    expect(last.head).toBe('l1');
    expect(last.next).toEqual({ l1: 'l2', l2: 'l3', l3: null });
    expect(steps.some((step) => step.state.kind === 'list' && step.state.jump)).toBe(true);
  });

  it('reverse turns every next pointer around', () => {
    const steps = engine('list-reverse').run({ kind: 'array', values: [1, 2, 3] });
    const last = steps[steps.length - 1].state;
    if (last.kind !== 'list') throw new Error('Expected a list snapshot');
    expect(last.head).toBe('l3');
    expect(last.next).toEqual({ l1: null, l2: 'l1', l3: 'l2' });
  });

  it('rejects an empty list input', () => {
    expect(engine('list-insert').validate({ kind: 'array', values: [] })).toBeTruthy();
    expect(engine('list-reverse').validate({ kind: 'array', values: [] })).toBeTruthy();
  });
});

describe('stack and queue engines', () => {
  it('a stack pops in reverse order', () => {
    const steps = engine('stack-push-pop').run({ kind: 'array', values: [1, 2, 3] });
    const last = steps[steps.length - 1];
    expect(last.message).toContain('3, 2, 1');
    if (last.state.kind !== 'sequence') throw new Error('Expected a sequence snapshot');
    expect(last.state.mode).toBe('stack');
    expect(last.state.items).toHaveLength(0);
  });

  it('a stack pushes values onto the top', () => {
    const steps = engine('stack-push-pop').run({ kind: 'array', values: [7, 9] });
    const afterPush = steps.find((step) => step.type === 'push' && step.message.startsWith('Push 9'));
    expect(afterPush?.state.kind).toBe('sequence');
    if (afterPush?.state.kind === 'sequence') {
      expect(afterPush.state.items.map((item) => item.label)).toEqual(['7', '9']);
    }
  });

  it('a queue serves in insertion order', () => {
    const steps = engine('queue-enqueue-dequeue').run({ kind: 'array', values: [1, 2, 3] });
    const last = steps[steps.length - 1];
    expect(last.message).toContain('1, 2, 3');
    if (last.state.kind !== 'sequence') throw new Error('Expected a sequence snapshot');
    expect(last.state.mode).toBe('queue');
    expect(last.state.items).toHaveLength(0);
  });

  it('caps the sequence input', () => {
    const tooMany = Array.from({ length: 13 }, (_, index) => index);
    expect(engine('stack-push-pop').validate({ kind: 'array', values: tooMany })).toBeTruthy();
  });
});

describe('recursion engines', () => {
  it('factorial reaches the right result', () => {
    const steps = engine('factorial').run({ kind: 'number', n: 5 });
    expect(steps[steps.length - 1].message).toContain('120');
  });

  it('fibonacci reaches the right result', () => {
    const steps = engine('fibonacci').run({ kind: 'number', n: 6 });
    expect(steps[steps.length - 1].message).toContain('8');
  });

  it('caps n so the trace stays watchable', () => {
    expect(engine('factorial').validate({ kind: 'number', n: 11 })).toBeTruthy();
    expect(engine('fibonacci').validate({ kind: 'number', n: 8 })).toBeTruthy();
  });
});
