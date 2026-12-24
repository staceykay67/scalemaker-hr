/** Polar point for SVG arc geometry (SVG y-axis points down). */
export function polar(cx: number, cy: number, r: number, deg: number) {
  const rad = (deg * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

/** Clockwise arc from startDeg to endDeg on a circle. */
export function clockwiseArc(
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

/** Filled arrowhead tangent to the ring at endDeg (degrees, clockwise). */
export function ringArrowHead(
  cx: number,
  cy: number,
  r: number,
  endDeg: number,
  size = 15
) {
  const tip = polar(cx, cy, r, endDeg);
  const inner = polar(cx, cy, r - size, endDeg - 14);
  const inner2 = polar(cx, cy, r - size, endDeg + 14);
  return `M ${inner.x.toFixed(2)} ${inner.y.toFixed(2)} L ${tip.x.toFixed(2)} ${tip.y.toFixed(2)} L ${inner2.x.toFixed(2)} ${inner2.y.toFixed(2)} Z`;
}

export const DESKTOP_CYCLE_VIEWBOX = "0 0 400 400";
const CX = 200;
const CY = 200;
/** Ring ~75% of diagram; cards sit just outside this radius. */
export const DESKTOP_CYCLE_RADIUS = 148;
const GAP = 38;
/** Push card centers outward so bodies clear the hub label. */
const CARD_OUTSET = 54;

function phaseAnchor(deg: number) {
  const point = polar(CX, CY, DESKTOP_CYCLE_RADIUS + CARD_OUTSET, deg);
  return {
    left: `${(point.x / 400) * 100}%`,
    top: `${(point.y / 400) * 100}%`,
  };
}

export const DESKTOP_PHASE_ANCHORS = [
  phaseAnchor(-90),
  phaseAnchor(0),
  phaseAnchor(90),
  phaseAnchor(180),
] as const;

/** Four clockwise arcs between card quadrants. */
export const DESKTOP_CYCLE_ARCS = [
  {
    d: clockwiseArc(CX, CY, DESKTOP_CYCLE_RADIUS, -90 + GAP, 0 - GAP),
    headDeg: 0 - GAP,
    stroke: "#0b422c",
  },
  {
    d: clockwiseArc(CX, CY, DESKTOP_CYCLE_RADIUS, 0 + GAP, 90 - GAP),
    headDeg: 90 - GAP,
    stroke: "#3d5c4a",
  },
  {
    d: clockwiseArc(CX, CY, DESKTOP_CYCLE_RADIUS, 90 + GAP, 180 - GAP),
    headDeg: 180 - GAP,
    stroke: "#6d7f62",
  },
  {
    d: clockwiseArc(CX, CY, DESKTOP_CYCLE_RADIUS, 180 + GAP, 270 - GAP),
    headDeg: 270 - GAP,
    stroke: "#85956f",
  },
] as const;

/** Left-side return rail: rounded U from Support up to Assess (viewBox 0 0 56 100). */
export const MOBILE_RETURN_RAIL_PATH =
  "M 44 92 C 30 92, 16 82, 10 72 C 6 66, 6 56, 6 44 L 6 18 C 6 8, 15 4, 26 8";