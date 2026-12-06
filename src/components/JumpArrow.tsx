interface Point {
  x: number;
  y: number;
}

interface JumpArrowProps {
  from: Point;
  to: Point;
  /** Radius of the node circles, so the arrow stops short of both. */
  radius: number;
}

/**
 * Curved, marching arrow for the move a step makes — "from here to there" —
 * instead of the permanent structure that the straight edges show.
 */
export function JumpArrow({ from, to, radius }: JumpArrowProps) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const length = Math.hypot(dx, dy) || 1;
  const ux = dx / length;
  const uy = dy / length;
  const x1 = from.x + ux * (radius + 2);
  const y1 = from.y + uy * (radius + 2);
  const x2 = to.x - ux * (radius + 12);
  const y2 = to.y - uy * (radius + 12);
  const bend = 38;
  const cx = (x1 + x2) / 2 - uy * bend;
  const cy = (y1 + y2) / 2 + ux * bend;

  return (
    <g className="jump-arrow" aria-hidden="true">
      <path d={`M ${x1} ${y1} Q ${cx} ${cy} ${x2} ${y2}`} markerEnd="url(#arrow-jump)" />
    </g>
  );
}
