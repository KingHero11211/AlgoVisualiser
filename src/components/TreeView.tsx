import type { Highlight, Jump, TreeEdge, TreeNode } from '../core/types';
import { EdgeMarkers, markerFor } from './EdgeMarkers';
import { JumpArrow } from './JumpArrow';
import { rolesFor } from './highlights';

interface TreeViewProps {
  nodes: TreeNode[];
  edges: TreeEdge[];
  highlights?: Highlight[];
  jump?: Jump;
}

const RADIUS = 22;

export function TreeView({ nodes, edges, highlights, jump }: TreeViewProps) {
  if (nodes.length === 0) {
    return <p className="empty-state">The tree is empty.</p>;
  }

  const nodeRoles = rolesFor(highlights, 'node');
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const xs = nodes.map((node) => node.x);
  const ys = nodes.map((node) => node.y);
  const pad = RADIUS + 34;
  const jumpFrom = jump ? byId.get(jump.from) : undefined;
  const jumpTo = jump ? byId.get(jump.to) : undefined;
  const minX = Math.min(...xs) - pad;
  const minY = Math.min(...ys) - pad;
  const width = Math.max(320, Math.max(...xs) - Math.min(...xs) + pad * 2);
  const height = Math.max(160, Math.max(...ys) - Math.min(...ys) + pad * 2);

  return (
    <svg
      className="graph-view tree-view"
      viewBox={`${minX} ${minY} ${width} ${height}`}
      role="img"
      aria-label={`Binary search tree with ${nodes.length} nodes`}
    >
      <EdgeMarkers />
      <g className="graph-edges">
        {edges.map((edge) => {
          const from = byId.get(edge.from);
          const to = byId.get(edge.to);
          if (!from || !to) return null;
          const dx = to.x - from.x;
          const dy = to.y - from.y;
          const length = Math.hypot(dx, dy) || 1;
          const ux = (dx / length) * RADIUS;
          const uy = (dy / length) * RADIUS;
          return (
            <line
              key={edge.id}
              x1={from.x + ux}
              y1={from.y + uy}
              x2={to.x - ux}
              y2={to.y - uy}
              markerEnd={markerFor()}
            />
          );
        })}
      </g>
      {jumpFrom && jumpTo && jumpFrom.id !== jumpTo.id && (
        <JumpArrow from={jumpFrom} to={jumpTo} radius={RADIUS} />
      )}
      <g className="graph-nodes">
        {nodes.map((node) => {
          const role = nodeRoles.get(node.id);
          return (
            <g
              key={node.id}
              transform={`translate(${node.x} ${node.y})`}
              className={role ? `is-${role}` : undefined}
            >
              <circle r={RADIUS} />
              <text className="node-label" y={5}>
                {node.value}
              </text>
            </g>
          );
        })}
      </g>
    </svg>
  );
}
