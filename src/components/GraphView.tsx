import type { GraphEdge, GraphNode, Highlight, Jump } from '../core/types';
import { EdgeMarkers, markerFor } from './EdgeMarkers';
import { JumpArrow } from './JumpArrow';
import { rolesFor } from './highlights';

interface GraphViewProps {
  nodes: GraphNode[];
  edges: GraphEdge[];
  distances?: Record<string, number | null>;
  highlights?: Highlight[];
  jump?: Jump;
}

const RADIUS = 20;

export function GraphView({ nodes, edges, distances, highlights, jump }: GraphViewProps) {
  const nodeRoles = rolesFor(highlights, 'node');
  const edgeRoles = rolesFor(highlights, 'edge');
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const jumpFrom = jump ? byId.get(jump.from) : undefined;
  const jumpTo = jump ? byId.get(jump.to) : undefined;

  return (
    <svg className="graph-view" viewBox="0 0 640 400" role="img" aria-label="Graph with nodes and weighted edges">
      <EdgeMarkers />
      <g className="graph-edges">
        {edges.map((edge) => {
          const from = byId.get(edge.from);
          const to = byId.get(edge.to);
          if (!from || !to) return null;
          const dx = to.x - from.x;
          const dy = to.y - from.y;
          const length = Math.hypot(dx, dy) || 1;
          const ux = dx / length;
          const uy = dy / length;
          const x1 = from.x + ux * RADIUS;
          const y1 = from.y + uy * RADIUS;
          const x2 = to.x - ux * RADIUS;
          const y2 = to.y - uy * RADIUS;
          const role = edgeRoles.get(edge.id);
          const midX = (x1 + x2) / 2;
          const midY = (y1 + y2) / 2;
          return (
            <g key={edge.id} className={role ? `is-${role}` : undefined}>
              <line x1={x1} y1={y1} x2={x2} y2={y2} markerEnd={markerFor(role)} />
              <text className="edge-weight" x={midX} y={midY - 6}>
                {edge.weight ?? 1}
              </text>
            </g>
          );
        })}
      </g>
      {jumpFrom && jumpTo && jumpFrom.id !== jumpTo.id && (
        <JumpArrow from={jumpFrom} to={jumpTo} radius={RADIUS} />
      )}
      <g className="graph-nodes">
        {nodes.map((node) => {
          const role = nodeRoles.get(node.id);
          const distance = distances?.[node.id];
          return (
            <g key={node.id} transform={`translate(${node.x} ${node.y})`} className={role ? `is-${role}` : undefined}>
              <circle r={RADIUS} />
              <text className="node-label" y={5}>
                {node.id}
              </text>
              {distance !== undefined && (
                <text className="node-distance" y={RADIUS + 16}>
                  {distance === null ? '∞' : distance}
                </text>
              )}
            </g>
          );
        })}
      </g>
    </svg>
  );
}
