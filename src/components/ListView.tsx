import type { Highlight, Jump, ListNode } from '../core/types';
import { EdgeMarkers, markerFor } from './EdgeMarkers';
import { JumpArrow } from './JumpArrow';
import { rolesFor } from './highlights';

interface ListViewProps {
  nodes: ListNode[];
  next: Record<string, string | null>;
  head: string | null;
  jump?: Jump;
  caption?: string;
  highlights?: Highlight[];
}

const BOX_WIDTH = 56;
const BOX_HEIGHT = 44;
/** Centre line of the boxes, where the pointer arrows run. */
const MID_Y = BOX_HEIGHT / 2;

/** A linked list drawn as boxes with an explicit next pointer per node. */
export function ListView({ nodes, next, head, jump, caption, highlights }: ListViewProps) {
  if (nodes.length === 0) {
    return <p className="empty-state">The list is empty.</p>;
  }

  const roles = rolesFor(highlights, 'node');
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const pad = 48;
  const minX = Math.min(...nodes.map((node) => node.x)) - pad;
  const maxX = Math.max(...nodes.map((node) => node.x)) + pad + 18;
  const width = maxX - minX;
  const jumpFrom = jump ? byId.get(jump.from) : undefined;
  const jumpTo = jump ? byId.get(jump.to) : undefined;
  const headNode = head ? byId.get(head) : undefined;

  return (
    <div className="list-wrap">
      {caption && <p className="table-caption">{caption}</p>}
      <svg
        className="list-view"
        viewBox={`${minX} -60 ${width} 160`}
        role="img"
        aria-label={`Linked list with ${nodes.length} nodes`}
      >
        <EdgeMarkers />
        {headNode && (
          <g className="head-pointer">
            <text x={headNode.x} y={-24}>
              head
            </text>
            <line
              x1={headNode.x}
              y1={-18}
              x2={headNode.x}
              y2={-4}
              markerEnd={markerFor('active')}
            />
          </g>
        )}
        <g className="list-pointers">
          {nodes.map((node) => {
            const targetId = next[node.id];
            const target = targetId ? byId.get(targetId) : undefined;
            const role = roles.get(node.id);
            if (!target) {
              return (
                <text key={node.id} className="null-pointer" x={node.x + BOX_WIDTH / 2 + 10} y={MID_Y + 5}>
                  ∅
                </text>
              );
            }
            const forward = target.x > node.x;
            return (
              <line
                key={node.id}
                x1={node.x + (forward ? BOX_WIDTH / 2 : -BOX_WIDTH / 2)}
                y1={MID_Y}
                x2={target.x + (forward ? -BOX_WIDTH / 2 : BOX_WIDTH / 2)}
                y2={MID_Y}
                markerEnd={markerFor(role)}
              />
            );
          })}
        </g>
        {jumpFrom && jumpTo && jumpFrom.id !== jumpTo.id && (
          <JumpArrow
            from={{ x: jumpFrom.x, y: MID_Y }}
            to={{ x: jumpTo.x, y: MID_Y }}
            radius={BOX_WIDTH / 2 + 4}
          />
        )}
        <g className="list-nodes">
          {nodes.map((node) => {
            const role = roles.get(node.id);
            return (
              <g
                key={node.id}
                transform={`translate(${node.x} ${MID_Y})`}
                className={role ? `is-${role}` : undefined}
              >
                <rect x={-BOX_WIDTH / 2} y={-BOX_HEIGHT / 2} width={BOX_WIDTH} height={BOX_HEIGHT} rx={12} />
                <text className="node-label" y={5}>
                  {node.value}
                </text>
              </g>
            );
          })}
        </g>
      </svg>
    </div>
  );
}
