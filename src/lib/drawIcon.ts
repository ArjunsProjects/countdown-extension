// The Sweep mark: a ring and, inside it, a slice for the time left, in metal
// on a black tile. This is the flat drawing, for sizes where nothing finer
// would show. One geometry, two renderers: canvas (the service worker draws
// the live toolbar icon) and SVG (scripts/make-icons.mjs renders the 16 and
// 32px PNGs from it). From 48px up the same geometry is drawn as liquid
// metal, at build time (scripts/art/logo.mjs). Kept free of runtime imports
// so Node can load it directly.

/** Proportions of the artwork, as fractions of its width. */
export const GEOMETRY = {
  tileRadius: 0.27,
  /** The ring's centre line and thickness. */
  ring: 0.345,
  ringWidth: 0.066,
  wedge: 0.235,
  /** Corner radius of the slice in the large logo; the flat one is too small to round. */
  round: 0.026,
} as const;

/** The tile: black, lifted a little where the light comes from (the top left). */
export const TILE = ["#1d1e26", "#040405"] as const;
const EDGE = "rgb(255 255 255 / 0.2)";

export interface IconLook {
  /** The metal's light and its shade (a theme's dark-mode gradient: the tile is black in both modes). */
  metal: readonly [string, string];
  /** Wedge size, 0–1. */
  sweep: number;
}

/** At 16px the ring would be a pixel wide and the slice seven across: both are drawn a little heavier than to scale. */
const ringWidth = (size: number) => Math.max(1.5, size * GEOMETRY.ringWidth);
const wedge = (size: number) => size * GEOMETRY.wedge + (size < 24 ? 0.4 : 0);

/** Draws the mark filling `size`×`size` at the canvas origin. */
export function drawSweepIcon(ctx: OffscreenCanvasRenderingContext2D, size: number, look: IconLook): void {
  const [light, shade] = look.metal;
  const mid = size / 2;
  ctx.clearRect(0, 0, size, size);

  const ground = ctx.createLinearGradient(0, 0, size, size);
  ground.addColorStop(0, TILE[0]);
  ground.addColorStop(1, TILE[1]);
  ctx.beginPath();
  ctx.roundRect(0, 0, size, size, size * GEOMETRY.tileRadius);
  ctx.fillStyle = ground;
  ctx.fill();

  ctx.beginPath();
  ctx.roundRect(0.5, 0.5, size - 1, size - 1, size * GEOMETRY.tileRadius - 0.5);
  ctx.strokeStyle = EDGE;
  ctx.lineWidth = 1;
  ctx.stroke();

  // Light, shade, light: one band of the room across the mark.
  const metal = ctx.createLinearGradient(size * 0.2, size * 0.1, size * 0.8, size * 0.9);
  metal.addColorStop(0, light);
  metal.addColorStop(0.62, shade);
  metal.addColorStop(1, light);

  ctx.beginPath();
  ctx.arc(mid, mid, size * GEOMETRY.ring, 0, Math.PI * 2);
  ctx.strokeStyle = metal;
  ctx.lineWidth = ringWidth(size);
  ctx.stroke();

  const top = -Math.PI / 2;
  ctx.beginPath();
  ctx.moveTo(mid, mid);
  ctx.arc(mid, mid, wedge(size), top, top + Math.PI * 2 * Math.min(1, look.sweep));
  ctx.closePath();
  ctx.fillStyle = metal;
  ctx.fill();
}

/** The same mark as SVG, with optional transparent padding. */
export function sweepIconSvg(size: number, look: IconLook, padding = 0): string {
  const [light, shade] = look.metal;
  const s = size - padding * 2;
  const at = (f: number) => padding + f * s;
  const mid = at(0.5);
  const angle = Math.min(0.9999, look.sweep) * Math.PI * 2;
  const r = wedge(s);
  const end = [mid + Math.sin(angle) * r, mid - Math.cos(angle) * r];
  const tile = `x="${padding}" y="${padding}" width="${s}" height="${s}" rx="${s * GEOMETRY.tileRadius}"`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
<defs><linearGradient id="g" gradientUnits="userSpaceOnUse" x1="${at(0)}" y1="${at(0)}" x2="${at(1)}" y2="${at(1)}"><stop offset="0" stop-color="${TILE[0]}"/><stop offset="1" stop-color="${TILE[1]}"/></linearGradient><linearGradient id="m" gradientUnits="userSpaceOnUse" x1="${at(0.2)}" y1="${at(0.1)}" x2="${at(0.8)}" y2="${at(0.9)}"><stop offset="0" stop-color="${light}"/><stop offset="0.62" stop-color="${shade}"/><stop offset="1" stop-color="${light}"/></linearGradient></defs>
<rect ${tile} fill="url(#g)"/>
<rect x="${padding + 0.5}" y="${padding + 0.5}" width="${s - 1}" height="${s - 1}" rx="${s * GEOMETRY.tileRadius - 0.5}" fill="none" stroke="${EDGE}"/>
<circle cx="${mid}" cy="${mid}" r="${s * GEOMETRY.ring}" fill="none" stroke="url(#m)" stroke-width="${ringWidth(s)}"/>
<path d="M${mid} ${mid}L${mid} ${mid - r}A${r} ${r} 0 ${angle > Math.PI ? 1 : 0} 1 ${end[0]} ${end[1]}Z" fill="url(#m)"/>
</svg>`;
}
