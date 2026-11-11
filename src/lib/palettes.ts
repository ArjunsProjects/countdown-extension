// Colour themes ("palettes"): each is a metal. The panel's CSS has one
// :root[data-palette] block per theme in styles/tokens.css; this module
// carries the same colours for code that can't read CSS: the settings
// swatches, the toolbar icon the service worker draws, and the backdrops
// baked by scripts/make-backdrops.mjs. tests/palettes.test.ts checks the two
// stay in sync and that button text is readable on every stop of the metal.
//
// The bake checks the rest (see DESIGN.md): accent text stays ≥ 4.5:1 on a
// tile over the worst point of its own backdrop, and the accent stays well
// away from the red that means Overdue.

export type PaletteId = "chrome" | "holo" | "rose" | "ember" | "cobalt" | "jade" | "clear";

export interface PaletteMode {
  accent: string;
  /** The metal of filled buttons: its light and its shade. Dark mode's pair also draws the toolbar icon. */
  gradient: readonly [string, string];
  bg: string;
  /** The backdrop's sheet of metal: its shade at one side, at the other, and its light. */
  sheet: readonly [string, string, string];
}

export interface Palette {
  id: PaletteId;
  name: string;
  light: PaletteMode;
  dark: PaletteMode;
  /** A thin-film sheen over the backdrop, 0–1: the colours of oil on water. */
  film?: number;
  /** Solid surfaces instead of glass, and no backdrop. */
  solid?: boolean;
}

/** Text on the metal: white on the dark metal of light mode, near-black on the bright metal of dark mode. */
export const ON_ACCENT = { light: "#ffffff", dark: "#0d0f1a" } as const;

export const PALETTES: readonly Palette[] = [
  {
    id: "chrome",
    name: "Chrome",
    light: { accent: "#3a4358", gradient: ["#6a7082", "#16181f"], bg: "#edeef2", sheet: ["#5d6270", "#7d8496", "#ffffff"] },
    dark: { accent: "#d3d9e6", gradient: ["#ffffff", "#9aa1b3"], bg: "#09090c", sheet: ["#050506", "#121319", "#c9cedb"] },
  },
  {
    id: "holo",
    name: "Holo",
    film: 0.38,
    light: { accent: "#6a3fc8", gradient: ["#6f5ad8", "#a8348f"], bg: "#f1eff7", sheet: ["#8f86c8", "#c08ab8", "#ffffff"] },
    dark: { accent: "#cdbcff", gradient: ["#d9f2ff", "#d6a8ff"], bg: "#0b0a10", sheet: ["#07060b", "#15121f", "#cfc6ef"] },
  },
  {
    id: "rose",
    name: "Rose",
    film: 0.14,
    light: { accent: "#a02278", gradient: ["#bf3c74", "#6d1740"], bg: "#f7eff2", sheet: ["#c9879f", "#dba0b0", "#fff7fa"] },
    dark: { accent: "#ffb0de", gradient: ["#fff0f5", "#f296ba"], bg: "#100a0c", sheet: ["#0a0507", "#1c0d14", "#f0b4cb"] },
  },
  {
    id: "ember",
    name: "Ember",
    light: { accent: "#a34408", gradient: ["#b9501a", "#5e2506"], bg: "#f6f0ea", sheet: ["#c98a5c", "#d9a37a", "#fffaf4"] },
    dark: { accent: "#ffb98a", gradient: ["#fff0e0", "#f3a064"], bg: "#110b07", sheet: ["#090503", "#1e1009", "#f0b58c"] },
  },
  {
    id: "cobalt",
    name: "Cobalt",
    light: { accent: "#2548c2", gradient: ["#3d60d6", "#142672"], bg: "#edf0f7", sheet: ["#7f93cc", "#98a8d8", "#f8faff"] },
    dark: { accent: "#a9bfff", gradient: ["#eef3ff", "#8ea8f6"], bg: "#080a11", sheet: ["#04050a", "#0c1226", "#a9bcf2"] },
  },
  {
    id: "jade",
    name: "Jade",
    light: { accent: "#1d6947", gradient: ["#28795a", "#0c3b29"], bg: "#edf3ef", sheet: ["#7fb89c", "#9ccab0", "#f7fffa"] },
    dark: { accent: "#9be0bd", gradient: ["#eafaf1", "#7fcfa8"], bg: "#070c09", sheet: ["#040806", "#0a1a12", "#a5dcc0"] },
  },
  {
    id: "clear",
    name: "Clear",
    solid: true,
    light: { accent: "#3a4358", gradient: ["#6a7082", "#16181f"], bg: "#f2f3f6", sheet: ["#f2f3f6", "#f2f3f6", "#f2f3f6"] },
    dark: { accent: "#d3d9e6", gradient: ["#ffffff", "#9aa1b3"], bg: "#111216", sheet: ["#111216", "#111216", "#111216"] },
  },
];

export const DEFAULT_PALETTE: PaletteId = "chrome";

export const PALETTE_IDS = new Set<string>(PALETTES.map((p) => p.id));

/** The themes before 1.6.0, and the metal nearest each. */
const FORMER: Record<string, PaletteId> = { indigo: "chrome", graphite: "chrome", lagoon: "cobalt", fern: "jade", orchid: "holo", dune: "ember" };

/** A stored theme id as one that exists now; `fallback` for anything unknown. */
export function paletteId(value: unknown, fallback: PaletteId = DEFAULT_PALETTE): PaletteId {
  if (typeof value !== "string") return fallback;
  if (PALETTE_IDS.has(value)) return value as PaletteId;
  return Object.hasOwn(FORMER, value) ? FORMER[value]! : fallback;
}

export function paletteById(id: string): Palette {
  return PALETTES.find((p) => p.id === id) ?? PALETTES[0]!;
}
