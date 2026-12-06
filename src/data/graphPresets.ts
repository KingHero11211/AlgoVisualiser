import type { GraphEdge, GraphNode } from '../core/types';

export interface GraphPreset {
  id: string;
  name: string;
  nodes: GraphNode[];
  edges: GraphEdge[];
  start: string;
}

function edge(from: string, to: string, weight: number): GraphEdge {
  return { id: `${from}->${to}`, from, to, weight };
}

/**
 * Directed presets: an edge A -> B is only traversable from A to B. Both
 * directions are listed explicitly when the graph is meant to be undirected.
 */
export const graphPresets: GraphPreset[] = [
  {
    id: 'lecture-graph',
    name: 'Weighted lecture graph (7 nodes)',
    nodes: [
      { id: 'A', x: 80, y: 60 },
      { id: 'B', x: 300, y: 40 },
      { id: 'C', x: 540, y: 80 },
      { id: 'D', x: 140, y: 210 },
      { id: 'E', x: 380, y: 210 },
      { id: 'F', x: 560, y: 250 },
      { id: 'G', x: 300, y: 350 },
    ],
    edges: [
      edge('A', 'B', 4),
      edge('A', 'D', 1),
      edge('B', 'C', 3),
      edge('B', 'E', 2),
      edge('D', 'E', 5),
      edge('D', 'F', 8),
      edge('E', 'C', 2),
      edge('E', 'F', 3),
      edge('C', 'F', 1),
      edge('F', 'G', 6),
      edge('E', 'G', 7),
    ],
    start: 'A',
  },
  {
    id: 'small-graph',
    name: 'Small classroom graph (4 nodes)',
    nodes: [
      { id: 'A', x: 120, y: 90 },
      { id: 'B', x: 420, y: 90 },
      { id: 'C', x: 120, y: 290 },
      { id: 'D', x: 420, y: 290 },
    ],
    edges: [edge('A', 'B', 1), edge('B', 'D', 2), edge('A', 'C', 4), edge('C', 'D', 1), edge('A', 'D', 9)],
    start: 'A',
  },
  {
    id: 'wide-graph',
    name: 'Wide graph (6 nodes, equal weights)',
    nodes: [
      { id: 'A', x: 320, y: 50 },
      { id: 'B', x: 140, y: 160 },
      { id: 'C', x: 500, y: 160 },
      { id: 'D', x: 70, y: 300 },
      { id: 'E', x: 320, y: 300 },
      { id: 'F', x: 570, y: 300 },
    ],
    edges: [
      edge('A', 'B', 1),
      edge('A', 'C', 1),
      edge('B', 'D', 1),
      edge('B', 'E', 1),
      edge('C', 'E', 1),
      edge('C', 'F', 1),
      edge('E', 'F', 1),
    ],
    start: 'A',
  },
];

export function getGraphPreset(id: string): GraphPreset {
  return graphPresets.find((preset) => preset.id === id) ?? graphPresets[0];
}
