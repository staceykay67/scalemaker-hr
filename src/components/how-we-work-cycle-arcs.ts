/** Polar point (0° = east, 90° = south; SVG y-axis down). */
export function polar(cx: number, cy: number, r: number, deg: number) {
  const rad = (deg * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

export const CYCLE_FOREST = "#0b422c";
export const CYCLE_ARROW_STROKE = "#4d6b58";

export const DIAGRAM_VIEWBOX = "0 0 500 500";
export const DIAGRAM_CX = 250;
export const DIAGRAM_CY = 250;

/** Center of phase node circles on the ring. */
export const NODE_ORBIT_RADIUS = 154;
/** Arc radius for curved arrows (slightly outside nodes). */
export const ARROW_ORBIT_RADIUS = 176;
export const HUB_INNER_RADIUS = 74;
export const ARROW_STROKE_WIDTH = 4;
export const NODE_CLEARANCE_DEG = 24;

export const PHASE_ANGLES = [-90, 0, 90, 180] as const;

export function phaseAnchorPercent(deg: number) {
  const point = polar(DIAGRAM_CX, DIAGRAM_CY, NODE_ORBIT_RADIUS, deg);
  return {
    left: `${(point.x / 500) * 100}%`,
    top: `${(point.y / 500) * 100}%`,
  };
}

export const PHASE_ANCHORS = PHASE_ANGLES.map((deg) => phaseAnchorPercent(deg));

/** Clockwise arc from startDeg to endDeg. */
export function clockwiseArcPath(
  cx: number,
  cy: number,
  r: number,
  startDeg: number,
  endDeg: number
) {
  const start = polar(cx, cy, r, startDeg);
  const end = polar(cx, cy, r, endDeg);
  const sweep = ((endDeg - startDeg + 360) % 360) || 360;
  const large = sweep > 180 ? 1 : 0;
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r} ${r} 0 ${large} 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
}

/** Filled arrowhead tangent to arc, pointing clockwise. */
export function arcArrowheadPath(
  cx: number,
  cy: number,
  r: number,
  endDeg: number,
  length = 14,
  width = 9
) {
  const tip = polar(cx, cy, r, endDeg);
  const tangent = ((endDeg + 90) * Math.PI) / 180;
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

const gap = NODE_CLEARANCE_DEG;

/** Curved arrows between phase nodes (clockwise). */
export const PHASE_ARROWS = [
  { from: -90 + gap, to: 0 - gap },
  { from: 0 + gap, to: 90 - gap },
  { from: 90 + gap, to: 180 - gap },
  { from: 180 + gap, to: 270 - gap },
] as const;