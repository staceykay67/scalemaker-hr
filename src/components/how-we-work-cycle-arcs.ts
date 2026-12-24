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
  size = 16
) {
  const tip = polar(cx, cy, r, endDeg);
  const inner = polar(cx, cy, r - size, endDeg - 14);
  const inner2 = polar(cx, cy, r - size, endDeg + 14);
  return `M ${inner.x.toFixed(2)} ${inner.y.toFixed(2)} L ${tip.x.toFixed(2)} ${tip.y.toFixed(2)} L ${inner2.x.toFixed(2)} ${inner2.y.toFixed(2)} Z`;
}

const CX = 200;
const CY = 200;
const R = 132;

/** Four clockwise arcs: Assess (top) → Build → Execute → Support → Assess. */
export const DESKTOP_CYCLE_ARCS = [
  { d: clockwiseArc(CX, CY, R, -84, -6), headDeg: -6, stroke: "#0b422c" },
  { d: clockwiseArc(CX, CY, R, 6, 84), headDeg: 84, stroke: "#4d6b58" },
  { d: clockwiseArc(CX, CY, R, 96, 174), headDeg: 174, stroke: "#85956f" },
  { d: clockwiseArc(CX, CY, R, 186, 264), headDeg: 264, stroke: "#6d7f62" },
] as const;

export const DESKTOP_CYCLE_VIEWBOX = "0 0 400 400";

/**
 * Mobile spine (viewBox 0 0 48 100): down, loop at bottom, return toward top.
 */
export const MOBILE_CYCLE_PATH =
  "M 32 1 C 6 22, 6 78, 32 99 C 42 100, 46 88, 40 76 C 30 50, 30 50, 40 24 C 46 12, 42 1, 32 1";