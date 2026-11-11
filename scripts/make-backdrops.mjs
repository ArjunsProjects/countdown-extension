// Bakes the panel's backdrop, one sheet of liquid metal per colour theme and
// mode, into public/backdrops/. The colours come from each theme's `sheet` in
// src/lib/palettes.ts; the shader is scripts/art/sheet.frag.glsl.
// Run with `npm run backdrops` after changing a theme's sheet, a text colour,
// a glass fill or the look.
//
// Each backdrop is given as much contrast as its text allows: the script
// tries the strengths in TINTS from the strongest down and keeps the first
// where every text colour in CHECKS stays at 4.5:1 or better on the
// backdrop's worst pixel, bare and under glass. It fails if none does.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { PALETTES } from "../src/lib/palettes.ts";
import { bytes, draw } from "./art/chrome.mjs";
import { contrast, hex, mix, over, saturate } from "./art/color.mjs";

// The panel is a tall strip, so the sheet is too: it covers a 380px panel at 2x without being stretched.
const WIDTH = 720;
const HEIGHT = 1280;
const root = new URL("../", import.meta.url).pathname;

/** The sheet's form: the same folds in every theme, so only the metal changes. */
export const FORM = { seed: 2, density: 0.9, stretch: 0.35, grain: 0.6, warp: 0.5, rot: 0.3, span: 1.4, shift: [0, 0], bands: 1.2, lean: 0.25, spread: 0.02, soft: 0.02, third: 0, vivid: 1.5, filmRate: 1 };
/** How far the sheet's shade is taken from white (light), or its light from its shade (dark), strongest first. */
const TINTS = { light: [1, 0.9, 0.8, 0.7, 0.6, 0.52, 0.44, 0.36, 0.3, 0.24, 0.18], dark: [1, 0.9, 0.8, 0.7, 0.6, 0.52, 0.44, 0.36, 0.3, 0.24, 0.18] };
/** A light sheet is mostly light with folds of shade; a dark one mostly shade with folds of light. */
const GAMMA = { light: 0.6, dark: 1.8 };
/** A little over 4.5, for what WebP and the grain do to single pixels. */
const ENOUGH = 4.6;

export function look(palette, mode, tint = TINTS[mode][4]) {
  const [a, b, light] = palette[mode].sheet.map(hex);
  const white = [255, 255, 255];
  const colors = mode === "light" ? { c1: mix(white, a, tint), c2: mix(white, b, tint), hi: light } : { c1: a, c2: b, hi: mix(a, light, tint) };
  return { ...FORM, ...colors, c3: colors.hi, gamma: GAMMA[mode], film: palette.film ?? 0 };
}

export const themed = PALETTES.filter((p) => !p.solid);

// The text colours and glass fills, read from the stylesheet so a change there is checked here.
const css = readFileSync(join(root, "src/styles/tokens.css"), "utf8");
const base = css.slice(0, css.indexOf("[data-palette="));
const pair = (source, name) => {
  const m = source.match(new RegExp(`${name}:\\s*light-dark\\((#[0-9a-f]{6}),\\s*(#[0-9a-f]{6})\\)`));
  return m && { light: hex(m[1]), dark: hex(m[2]) };
};
const split = (source, name) => {
  const l = source.match(new RegExp(`${name}-l:\\s*(#[0-9a-f]{6})`));
  const d = source.match(new RegExp(`${name}-d:\\s*(#[0-9a-f]{6})`));
  return l && d && { light: hex(l[1]), dark: hex(d[1]) };
};
const fill = (name) => {
  const m = base.match(new RegExp(`${name}:\\s*light-dark\\(rgb\\((\\d+) (\\d+) (\\d+) / ([\\d.]+)\\),\\s*rgb\\((\\d+) (\\d+) (\\d+) / ([\\d.]+)\\)\\)`));
  if (!m) throw new Error(`${name} isn't a light-dark() pair of rgb(r g b / a) in tokens.css`);
  const n = m.slice(1).map(Number);
  return { light: { rgb: n.slice(0, 3), alpha: n[3] }, dark: { rgb: n.slice(4, 7), alpha: n[7] } };
};
const paletteBlock = (id) => {
  const start = css.indexOf(`[data-palette="${id}"]`);
  return start < 0 ? "" : css.slice(start, css.indexOf("}", start));
};
const TEXT = {
  subtle: pair(base, "--color-text-subtle"),
  muted: pair(base, "--color-text-muted"),
  categories: [...base.matchAll(/--cat-(\w+):\s*light-dark\((#[0-9a-f]{6}),\s*(#[0-9a-f]{6})\)/g)].map((m) => ({ name: m[1], light: hex(m[2]), dark: hex(m[3]) })),
};
const FILLS = { tile: fill("--glass-fill"), hover: fill("--glass-fill-hover"), capsule: fill("--glass-fill-muted"), strong: fill("--glass-fill-strong") };
const SATURATE = Number(base.match(/--glass-blur:[^;]*saturate\((\d+)%\)/)[1]) / 100;
/** How strongly a tinted surface takes its colour (--color-accent-subtle and the categories' own). */
const tintOf = (name) => {
  const m = base.match(new RegExp(`--color-${name}-subtle:\\s*light-dark\\(color-mix\\(in srgb, var\\(--p-${name}-l\\) (\\d+)%, transparent\\), color-mix\\(in srgb, var\\(--p-${name}-d\\) (\\d+)%, transparent\\)\\)`));
  if (!m) throw new Error(`--color-${name}-subtle isn't a light-dark() pair of color-mix(…%, transparent) in tokens.css`);
  return { light: m[1] / 100, dark: m[2] / 100 };
};
const TINT = { accent: tintOf("accent") };
for (const c of TEXT.categories) {
  const m = base.match(new RegExp(`--cat-${c.name}-subtle:\\s*light-dark\\(rgb\\([\\d ]+ / ([\\d.]+)\\),\\s*rgb\\([\\d ]+ / ([\\d.]+)\\)\\)`));
  if (!m) throw new Error(`--cat-${c.name}-subtle isn't a light-dark() pair of rgb(r g b / a) in tokens.css`);
  c.tint = { light: Number(m[1]), dark: Number(m[2]) };
}

/** Every text colour against the worst the backdrop does to it: [what, ratio]. */
function checks(palette, mode, pixel) {
  const danger = (split(paletteBlock(palette.id), "--p-danger") ?? split(base, "--p-danger"))[mode];
  const accent = hex(palette[mode].accent);
  // Glass saturates what is behind it, then lays its fill on top. (It blurs too, which only helps.)
  const under = (f) => over(f[mode].rgb, f[mode].alpha, saturate(pixel, SATURATE));
  // A colour's own tint over a surface, and that colour as text on it.
  const onTint = (rgb, tint, surface) => contrast(rgb, over(rgb, tint[mode], surface));
  const onGlass = [
    ["subtle", TEXT.subtle[mode]],
    ["accent", accent],
    ["danger", danger],
    ...TEXT.categories.map((c) => [c.name, c[mode]]),
  ];
  // An event on the calendar: a block with the tile's fill (or the hovered one) on the calendar's card, which is a tile.
  const block = (f) => over(f[mode].rgb, f[mode].alpha, under(FILLS.tile));
  const events = [["accent", accent, TINT.accent], ...TEXT.categories.map((c) => [c.name, c[mode], c.tint])];
  // A selected tile: the accent's tint over the strongest fill (.tile--selected).
  const selected = over(accent, TINT.accent[mode], under(FILLS.strong));
  return [
    ["subtle on the backdrop", contrast(TEXT.subtle[mode], pixel)],
    ["muted in the header", contrast(TEXT.muted[mode], under(FILLS.capsule))],
    ["subtle on a selected tile", contrast(TEXT.subtle[mode], selected)],
    ["accent on a selected tile", contrast(accent, selected)],
    ...onGlass.flatMap(([name, rgb]) => [
      [`${name} on a tile`, contrast(rgb, under(FILLS.tile))],
      [`${name} on a hovered tile`, contrast(rgb, under(FILLS.hover))],
    ]),
    ...events.flatMap(([name, rgb, tint]) => [
      [`${name} on its calendar event`, onTint(rgb, tint, block(FILLS.tile))],
      [`${name} on its hovered calendar event`, onTint(rgb, tint, block(FILLS.hover))],
    ]),
  ];
}

const worst = (palette, mode, { dark, light }) => {
  const pixel = mode === "light" ? dark.px : light.px;
  const [what, ratio] = checks(palette, mode, pixel).sort((a, b) => a[1] - b[1])[0];
  return { pixel, what, ratio };
};

if (import.meta.url === `file://${process.argv[1]}`) {
  const each = themed.flatMap((p) => ["light", "dark"].map((mode) => ({ p, mode, name: `${p.id}-${mode}` })));

  // Small trial renders at every tint, to find the strongest that keeps the text readable.
  const trials = {};
  for (const { p, mode, name } of each) {
    for (const tint of TINTS[mode]) trials[`${name}@${tint}`] = { kind: "backdrop", width: WIDTH / 4, height: HEIGHT / 4, look: look(p, mode, tint), type: "image/webp", quality: 0.5 };
  }
  const tried = draw(trials);
  const jobs = {};
  const chosen = {};
  for (const { p, mode, name } of each) {
    const tint = TINTS[mode].find((t) => worst(p, mode, tried[`${name}@${t}`]).ratio >= ENOUGH) ?? TINTS[mode].at(-1);
    chosen[name] = tint;
    jobs[name] = { kind: "backdrop", width: WIDTH, height: HEIGHT, look: look(p, mode, tint), type: "image/webp", quality: 0.82 };
  }

  const out = draw(jobs);
  mkdirSync(join(root, "public/backdrops"), { recursive: true });
  let failed = false;
  for (const { p, mode, name } of each) {
    const { url, ...extremes } = out[name];
    const { pixel, what, ratio } = worst(p, mode, extremes);
    const file = bytes(url);
    writeFileSync(join(root, `public/backdrops/${name}.webp`), file);
    const bad = ratio < 4.5;
    console.log(`${name.padEnd(15)} tint ${chosen[name].toFixed(2)}  ${(file.length / 1024).toFixed(1).padStart(4)} KB  lowest ${ratio.toFixed(2)}:1 (${what}, over rgb(${pixel}))${bad ? "   ✗ below 4.5" : ""}`);
    if (bad) failed = true;
  }
  // --report: each text colour's lowest ratio over every backdrop, light / dark. DESIGN.md's tables quote these.
  if (process.argv.includes("--report")) {
    const lowest = {};
    for (const { p, mode, name } of each) {
      const { url, ...extremes } = out[name];
      for (const [what, ratio] of checks(p, mode, mode === "light" ? extremes.dark.px : extremes.light.px)) {
        const who = p.id === "chrome" || !what.startsWith("accent") ? what.split(" ")[0] : `accent (${p.name})`;
        const at = ((lowest[who] ??= {})[mode] ??= { ratio: Infinity });
        if (ratio < at.ratio) Object.assign(at, { ratio, what, name });
      }
    }
    console.log("\nLowest for each text colour, light / dark:");
    for (const [who, { light, dark }] of Object.entries(lowest)) {
      console.log(`${who.padEnd(18)} ${light.ratio.toFixed(2)} / ${dark.ratio.toFixed(2)}   (${light.what}, ${light.name}; ${dark.what}, ${dark.name})`);
    }
  }
  if (failed) process.exit(1);
}
