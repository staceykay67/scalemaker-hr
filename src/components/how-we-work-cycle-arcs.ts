/** Polar point (0° = east, 90° = south; SVG y-axis down). */
export function polar(cx: number, cy: number, r: number, deg: number) {
  const rad = (deg * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

export const CYCLE_THEME_STROKE = "#4d6b58";
export const CYCLE_THEME_FILL = "#0b422c";
export const CYCLE_RING_STROKE_WIDTH = 4;
/** ~15px tip in viewBox units at typical desktop scale. */
export const DESKTOP_RING_ARROW_LENGTH = 15;
export const DESKTOP_RING_ARROW_WIDTH = 10;

export const DESKTOP_CYCLE_VIEWBOX = "0 0 560 560";
const CX = 280;
const CY = 280;
const VB = 560;

/** Sized so ~12rem cards at quadrants stay under 45° arc separation at 1024. */
export const DESKTOP_CYCLE_RADIUS = 232;
export const DESKTOP_CYCLE_INNER_RADIUS = 196;

export const DESKTOP_PHASE_DEGREES = [-90, 0, 90, 180] as const;
export const DESKTOP_ARROW_DEGREES = [45, 135, 225, 315] as const;

export function phaseAnchorPercent(deg: number) {
  const point = polar(CX, CY, DESKTOP_CYCLE_RADIUS, deg);
  return {
    left: `${(point.x / VB) * 100}%`,
    top: `${(point.y / VB) * 100}%`,
  };
}

export const DESKTOP_PHASE_ANCHORS = DESKTOP_PHASE_DEGREES.map((deg) =>
  phaseAnchorPercent(deg)
);

/** Isosceles triangle on the ring, tip on the circle, pointing clockwise. */
export function clockwiseRingArrowPath(
  cx: number,
  cy: number,
  r: number,
  deg: number,
  length = DESKTOP_RING_ARROW_LENGTH,
  width = DESKTOP_RING_ARROW_WIDTH
) {
  const tip = polar(cx, cy, r, deg);
  const tangent = ((deg + 90) * Math.PI) / 180;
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

export const MOBILE_CHEVRON_DOWN = "M 16 30 L 9 22 L 23 22 Z";
