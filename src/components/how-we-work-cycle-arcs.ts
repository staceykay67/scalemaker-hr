/** Polar point (0° = east, 90° = south; SVG y-axis down). */
export function polar(cx: number, cy: number, r: number, deg: number) {
  const rad = (deg * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

export const DIAGRAM_VIEWBOX = "0 0 500 500";
export const DIAGRAM_CX = 250;
export const DIAGRAM_CY = 250;

/** Node centers sit on this ring; arrows use the same radius. */
export const NODE_ORBIT_RADIUS = 186;
/** Inner guide ring; sized for ~24px+ gap to large nodes on desktop. */
export const HUB_INNER_RADIUS = 84;
/** Largest node half-width in viewBox units (xl ~144px node on ~500px diagram). */
export const NODE_VB_RADIUS = 70;
export const ARROW_STROKE_WIDTH = 4;
/** Degrees between node edge and arc start/end. */
export const ARROW_EDGE_GAP_DEG = 4;

export const PHASE_ANGLES = [-90, 0, 90, 180] as const;

export function nodeHalfAngleDeg(
  orbit = NODE_ORBIT_RADIUS,
  nodeRadius = NODE_VB_RADIUS
) {
  return (Math.asin(Math.min(nodeRadius / orbit, 0.99)) * 180) / Math.PI;
}

/** Degrees to sweep clockwise from startDeg to endDeg (0° = east; SVG y-axis down). */
export function clockwiseSweepDeg(startDeg: number, endDeg: number) {
  return ((endDeg - startDeg + 360) % 360) || 360;
}

function buildPhaseArrows() {
  const trim = nodeHalfAngleDeg() + ARROW_EDGE_GAP_DEG;
  return PHASE_ANGLES.map((start, index) => {
    const end = PHASE_ANGLES[(index + 1) % PHASE_ANGLES.length];
    return {
      from: start + trim,
      to: end - trim,
      /** Phases always advance clockwise on the orbit, including 180° → -90° wrap. */
      clockwise: true as const,
    };
  });
}

export const PHASE_ARROWS = buildPhaseArrows();

export function phaseAnchorPercent(deg: number) {
  const point = polar(DIAGRAM_CX, DIAGRAM_CY, NODE_ORBIT_RADIUS, deg);
  return {
    left: `${(point.x / 500) * 100}%`,
    top: `${(point.y / 500) * 100}%`,
  };
}

export const PHASE_ANCHORS = PHASE_ANGLES.map((deg) => phaseAnchorPercent(deg));

export function clockwiseArcPath(
  cx: number,
  cy: number,
  r: number,
  startDeg: number,
  endDeg: number,
  clockwise = true
) {
  const start = polar(cx, cy, r, startDeg);
  const end = polar(cx, cy, r, endDeg);
  let sweep = ((endDeg - startDeg + 360) % 360) || 360;
  if (!clockwise) {
    sweep = 360 - sweep;
  }
  const large = sweep > 180 ? 1 : 0;
  const sweepFlag = clockwise ? 1 : 0;
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r} ${r} 0 ${large} ${sweepFlag} ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
}

export function arcArrowheadPath(
  cx: number,
  cy: number,
  r: number,
  endDeg: number,
  length = 16,
  width = 10,
  clockwise = true
) {
  const tip = polar(cx, cy, r, endDeg);
  const tangent = ((endDeg + (clockwise ? 90 : -90)) * Math.PI) / 180;
  const backX = tip.x - length * Math.cos(tangent);
  const backY = tip.y - length * Math.sin(tangent);
  const perp = tangent + Math.PI / 2;
  const half = width / 2;
  const a = {
    x: backX + half * Math.cos(perp),
    y: backY + half * Math.sin(perp),
  };
  const b = {
    x: backX - half * Math.cos(perp),
    y: backY - half * Math.sin(perp),
  };
  return `M ${a.x.toFixed(2)} ${a.y.toFixed(2)} L ${tip.x.toFixed(2)} ${tip.y.toFixed(2)} L ${b.x.toFixed(2)} ${b.y.toFixed(2)} Z`;
}