import type {
  AlgorithmEngine,
  AlgorithmInput,
  GraphInput,
  GraphSnapshot,
  Highlight,
  Jump,
} from '../core/types';
import { createRecorder } from './recorder';

export interface AdjacencyEntry {
  to: string;
  weight: number;
  edgeId: string;
}

export function buildAdjacency(graph: GraphInput): Record<string, AdjacencyEntry[]> {
  const adjacency: Record<string, AdjacencyEntry[]> = {};
  for (const node of graph.nodes) adjacency[node.id] = [];
  for (const edge of graph.edges) {
    if (!adjacency[edge.from]) adjacency[edge.from] = [];
    adjacency[edge.from].push({ to: edge.to, weight: edge.weight ?? 1, edgeId: edge.id });
  }
  return adjacency;
}

export function asGraphInput(input: AlgorithmInput): GraphInput {
  return input.kind === 'graph' ? input : { kind: 'graph', nodes: [], edges: [], start: '' };
}

export function validateGraphInput(input: AlgorithmInput): string | null {
  const graph = asGraphInput(input);
  if (graph.nodes.length === 0) return 'Pick a graph with at least one node.';
  if (!graph.nodes.some((node) => node.id === graph.start)) return `Start node "${graph.start}" is not in the graph.`;
  const ids = new Set(graph.nodes.map((node) => node.id));
  const dangling = graph.edges.find((edge) => !ids.has(edge.from) || !ids.has(edge.to));
  if (dangling) return `Edge ${dangling.id} points at a node that is not in the graph.`;
  return null;
}

function node(id: string, role: Highlight['role'] = 'active'): Highlight {
  return { target: 'node', id, role };
}

function edge(id: string, role: Highlight['role'] = 'compare'): Highlight {
  return { target: 'edge', id, role };
}

function baseSnapshot(
  graph: GraphInput,
  visited: string[],
  frontier: string[],
  distances?: Record<string, number | null>,
  jump?: Jump,
): GraphSnapshot {
  return {
    kind: 'graph',
    nodes: graph.nodes,
    edges: graph.edges,
    visited: [...visited],
    frontier: [...frontier],
    distances,
    jump,
  };
}

export const bfs: AlgorithmEngine = {
  meta: {
    id: 'bfs',
    name: 'Breadth-First Search',
    category: 'Graphs',
    summary: 'Explores every neighbour of the start node before going deeper, using a queue.',
    time: 'O(V + E)',
    space: 'O(V)',
    inputKind: 'graph',
    pseudocode: [
      'queue = [start]; visited = {start}',
      'while queue is not empty:',
      '    u = queue.dequeue()',
      '    for each edge u -> v:',
      '        if v is not visited:',
      '            visited.add(v); queue.enqueue(v)',
      'return visited',
    ],
  },
  validate: validateGraphInput,
  run(input) {
    const graph = asGraphInput(input);
    const adjacency = buildAdjacency(graph);
    const queue: string[] = [graph.start];
    const visited = new Set<string>([graph.start]);
    let jump: Jump | undefined;
    const rec = createRecorder(() => baseSnapshot(graph, [...visited], queue, undefined, jump));

    rec.add('enqueue', 0, `Start at ${graph.start}, add it to the queue.`, [node(graph.start, 'active')]);
    while (queue.length > 0) {
      const current = queue.shift() as string;
      jump = undefined;
      rec.add('dequeue', 2, `Dequeue ${current}.`, [node(current, 'active')]);
      const neighbours = adjacency[current] ?? [];
      for (const neighbour of neighbours) {
        jump = { from: current, to: neighbour.to };
        rec.add('visit', 3, `Inspect edge ${current} → ${neighbour.to}.`, [node(current, 'compare'), edge(neighbour.edgeId, 'compare'), node(neighbour.to, 'compare')]);
        if (!visited.has(neighbour.to)) {
          visited.add(neighbour.to);
          queue.push(neighbour.to);
          rec.count('visited');
          rec.add('enqueue', 5, `${neighbour.to} is new: mark it visited and enqueue it.`, [edge(neighbour.edgeId, 'done'), node(neighbour.to, 'done')]);
        }
      }
    }
    rec.add('done', 6, `Visited ${visited.size} node${visited.size === 1 ? '' : 's'} in breadth-first order.`);
    return rec.steps;
  },
};

export const dfs: AlgorithmEngine = {
  meta: {
    id: 'dfs',
    name: 'Depth-First Search',
    category: 'Graphs',
    summary: 'Follows one path as far as it can before backing up, using an explicit stack.',
    time: 'O(V + E)',
    space: 'O(V)',
    inputKind: 'graph',
    pseudocode: [
      'stack = [start]',
      'while stack is not empty:',
      '    u = stack.pop()',
      '    if u is visited: continue',
      '    visited.add(u)',
      '    for each edge u -> v:',
      '        if v is not visited: stack.push(v)',
      'return visited',
    ],
  },
  validate: validateGraphInput,
  run(input) {
    const graph = asGraphInput(input);
    const adjacency = buildAdjacency(graph);
    const stack: string[] = [graph.start];
    const visited = new Set<string>();
    let jump: Jump | undefined;
    const rec = createRecorder(() => baseSnapshot(graph, [...visited], stack, undefined, jump));

    rec.add('push', 0, `Push the start node ${graph.start}.`, [node(graph.start, 'active')]);
    while (stack.length > 0) {
      const current = stack.pop() as string;
      jump = undefined;
      if (visited.has(current)) {
        rec.add('pop', 3, `${current} was already visited, skip it.`, [node(current, 'muted')]);
        continue;
      }
      visited.add(current);
      rec.count('visited');
      rec.add('visit', 4, `Visit ${current}.`, [node(current, 'done')]);
      const neighbours = adjacency[current] ?? [];
      for (let i = neighbours.length - 1; i >= 0; i -= 1) {
        const neighbour = neighbours[i];
        if (!visited.has(neighbour.to)) {
          stack.push(neighbour.to);
          jump = { from: current, to: neighbour.to };
          rec.add('push', 6, `Push ${neighbour.to} so it is explored next.`, [edge(neighbour.edgeId, 'done'), node(neighbour.to, 'active')]);
        }
      }
    }
    rec.add('done', 7, `Visited ${visited.size} node${visited.size === 1 ? '' : 's'} in depth-first order.`);
    return rec.steps;
  },
};

export const dijkstra: AlgorithmEngine = {
  meta: {
    id: 'dijkstra',
    name: "Dijkstra's Shortest Path",
    category: 'Graphs',
    summary: 'Repeatedly settles the closest unsettled node and relaxes its outgoing edges. Weights must not be negative.',
    time: 'O(V²)',
    space: 'O(V)',
    inputKind: 'graph',
    pseudocode: [
      'dist[start] = 0, every other node = ∞',
      'while unsettled nodes remain:',
      '    u = unsettled node with the smallest dist',
      '    if dist[u] is ∞: stop',
      '    settle u',
      '    for each edge u -> v with weight w:',
      '        if dist[u] + w < dist[v]:',
      '            dist[v] = dist[u] + w',
      'return dist',
    ],
  },
  validate: validateGraphInput,
  run(input) {
    const graph = asGraphInput(input);
    const adjacency = buildAdjacency(graph);
    const dist: Record<string, number> = {};
    const settled = new Set<string>();
    for (const n of graph.nodes) dist[n.id] = Number.POSITIVE_INFINITY;
    dist[graph.start] = 0;

    const readableDistances = () => {
      const out: Record<string, number | null> = {};
      for (const n of graph.nodes) out[n.id] = Number.isFinite(dist[n.id]) ? dist[n.id] : null;
      return out;
    };
    let jump: Jump | undefined;
    let lastSettled: string | undefined;
    const rec = createRecorder(() =>
      baseSnapshot(graph, [...settled], [...settled], readableDistances(), jump),
    );

    rec.add('visit', 0, `Start at ${graph.start} with distance 0, every other node is unreachable for now.`, [node(graph.start, 'active')]);
    while (settled.size < graph.nodes.length) {
      let current: string | null = null;
      for (const n of graph.nodes) {
        if (settled.has(n.id)) continue;
        if (current === null || dist[n.id] < dist[current]) current = n.id;
      }
      if (current === null) break;
      if (!Number.isFinite(dist[current])) {
        rec.add('visit', 3, `${current} is unreachable, stop.`, [node(current, 'muted')]);
        break;
      }
      jump = lastSettled ? { from: lastSettled, to: current } : undefined;
      lastSettled = current;
      rec.add('visit', 2, `Settle ${current}: closest unsettled node at distance ${dist[current]}.`, [node(current, 'pivot')]);
      settled.add(current);
      rec.count('visited');
      for (const neighbour of adjacency[current] ?? []) {
        const candidate = dist[current] + neighbour.weight;
        rec.count('comparisons');
        jump = { from: current, to: neighbour.to };
        rec.add('visit', 5, `Check ${current} → ${neighbour.to} (weight ${neighbour.weight}): candidate distance ${candidate}.`, [edge(neighbour.edgeId, 'compare'), node(neighbour.to, 'compare')]);
        if (candidate < dist[neighbour.to]) {
          dist[neighbour.to] = candidate;
          rec.count('writes');
          rec.add('set', 7, `Shorter route to ${neighbour.to}: ${candidate}.`, [edge(neighbour.edgeId, 'done'), node(neighbour.to, 'active')]);
        }
      }
      jump = undefined;
      rec.add('visit', 4, `${current} is settled at ${dist[current]}.`, [node(current, 'done')]);
    }
    rec.add('done', 8, 'Shortest distances from the start node are final.');
    return rec.steps;
  },
};
