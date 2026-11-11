// The lens: what a floating glass surface does to the page behind it. Its
// rim bends the backdrop inward, the way the edge of a thick piece of glass
// does, and the middle is frosted. It's an SVG filter used as the element's
// backdrop-filter, so Chrome's compositor does the work on every frame and
// nothing here runs while the page scrolls.
//
// The technique follows dashersw/liquid-glass-js (a signed distance to the
// rounded shape gives each pixel a direction and a depth into the rim), with
// a displacement map in place of its WebGL pass over a page snapshot.

/**
 * The lens for a w×h rounded rectangle, as RGBA pixels:
 * R, G: where to sample the backdrop from, as feDisplacementMap reads it
 *       (128 = here; the rim points inward, hardest at the very edge).
 * B:    how frosted the pixel is (0 on the rim, 255 in the middle).
 */
export function lensField(w: number, h: number, radius: number, bezel: number): Uint8ClampedArray {
  const data = new Uint8ClampedArray(w * h * 4);
  const r = Math.min(radius, w / 2, h / 2);
  const hx = w / 2 - r;
  const hy = h / 2 - r;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const px = x + 0.5 - w / 2;
      const py = y + 0.5 - h / 2;
      const qx = Math.abs(px) - hx;
      const qy = Math.abs(py) - hy;
      // Distance in from the edge, and the outward direction there.
      let inside: number;
      let nx = 0;
      let ny = 0;
      if (qx > 0 && qy > 0) {
        const len = Math.hypot(qx, qy);
        inside = r - len;
        nx = (qx / len) * Math.sign(px);
        ny = (qy / len) * Math.sign(py);
      } else if (qx > qy) {
        inside = r - qx;
        nx = Math.sign(px);
      } else {
        inside = r - qy;
        ny = Math.sign(py);
      }
      const i = (y * w + x) * 4;
      data[i + 3] = 255;
      if (inside <= 0) {
        data[i] = data[i + 1] = 128;
        continue;
      }
      // A quarter-round bevel: steep at the edge, flat by the end of the bezel.
      const t = Math.max(0, 1 - inside / bezel);
      const bend = 1 - Math.sqrt(1 - t * t);
      data[i] = 128 - nx * bend * 127;
      data[i + 1] = 128 - ny * bend * 127;
      const f = Math.min(1, Math.max(0, (inside / bezel - 0.2) / 0.8));
      data[i + 2] = 255 * f * f * (3 - 2 * f);
    }
  }
  return data;
}

export interface LensOptions {
  /** Width of the bent rim, px. Keep it within the corner radius. */
  bezel?: number;
  /** How far the very edge reaches for what it shows, px. */
  depth?: number;
  /** Blur of the frosted middle, px. */
  frost?: number;
}

const SVG = "http://www.w3.org/2000/svg";
const MAX_MAPS = 12;
const maps = new Map<string, string>();
let holder: SVGSVGElement | null = null;
let made = 0;

function node(name: string, attrs: Record<string, string | number>) {
  const el = document.createElementNS(SVG, name);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  return el;
}

function mapUrl(w: number, h: number, radius: number, bezel: number): string {
  const key = `${w} ${h} ${radius} ${bezel}`;
  let url = maps.get(key);
  if (!url) {
    const canvas = Object.assign(document.createElement("canvas"), { width: w, height: h });
    const ctx = canvas.getContext("2d")!;
    const image = ctx.createImageData(w, h);
    image.data.set(lensField(w, h, radius, bezel));
    ctx.putImageData(image, 0, 0);
    url = canvas.toDataURL("image/png");
    if (maps.size >= MAX_MAPS) maps.delete(maps.keys().next().value!);
    maps.set(key, url);
  }
  return url;
}

/**
 * Gives an element the lens, sized to its border box and kept in step as it
 * resizes. The element's CSS uses it through `--lens` (see .lens). Returns
 * the function that takes it away.
 */
export function attachLens(el: HTMLElement, { bezel = 12, depth = 30, frost = 14 }: LensOptions = {}): () => void {
  if (!CSS.supports("backdrop-filter", "url(#lens) saturate(1)")) return () => {};
  if (!holder) {
    holder = node("svg", { width: 0, height: 0, "aria-hidden": "true", style: "position:absolute" }) as SVGSVGElement;
    document.body.append(holder);
  }
  const id = `lens-${++made}`;
  const filter = node("filter", { id, filterUnits: "userSpaceOnUse", primitiveUnits: "userSpaceOnUse", "color-interpolation-filters": "sRGB" });
  const map = node("feImage", { result: "map", preserveAspectRatio: "none" });
  filter.append(
    map,
    node("feDisplacementMap", { in: "SourceGraphic", in2: "map", scale: depth, xChannelSelector: "R", yChannelSelector: "G", result: "bent" }),
    node("feGaussianBlur", { in: "SourceGraphic", stdDeviation: frost, result: "frost" }),
    // The map's blue channel as alpha: where the frost shows.
    node("feColorMatrix", { in: "map", type: "matrix", values: "0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 1 0 0", result: "middle" }),
    node("feComposite", { in: "frost", in2: "middle", operator: "in", result: "frosted" }),
  );
  const merge = node("feMerge", {});
  merge.append(node("feMergeNode", { in: "bent" }), node("feMergeNode", { in: "frosted" }));
  filter.append(merge);
  holder.append(filter);

  let frame = 0;
  let size = "";
  let live = true;
  const update = () => {
    frame = 0;
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    if (!w || !h) return;
    const radius = Math.min(parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0, w / 2, h / 2);
    const next = `${w} ${h} ${radius}`;
    if (next === size) return;
    size = next;
    const url = mapUrl(w, h, radius, Math.min(bezel, w / 2, h / 2));
    // Wait for the map to decode, so the filter never runs a frame without it.
    const image = new Image();
    image.src = url;
    void image.decode().then(() => {
      if (!live || size !== next) return;
      for (const part of [filter, map]) {
        part.setAttribute("x", "0");
        part.setAttribute("y", "0");
        part.setAttribute("width", String(w));
        part.setAttribute("height", String(h));
      }
      map.setAttribute("href", url);
      el.style.setProperty("--lens", `url(#${id})`);
    });
  };
  const observer = new ResizeObserver(() => (frame ||= requestAnimationFrame(update)));
  observer.observe(el);
  return () => {
    live = false;
    observer.disconnect();
    cancelAnimationFrame(frame);
    filter.remove();
    el.style.removeProperty("--lens");
  };
}
