import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ON_ACCENT, PALETTES, paletteId } from "../src/lib/palettes";

// styles/tokens.css and lib/palettes.ts describe the same palettes (CSS for the
// panel, TS for the toolbar icon, the swatches and the backdrop bake). This keeps them identical.
const css = readFileSync(new URL("../src/styles/tokens.css", import.meta.url), "utf8");

/** The --p-* primitives a palette ends up with: Chrome's defaults, then its own block. */
function primitives(id: string): Record<string, string> {
  const read = (block: string) => Object.fromEntries([...block.matchAll(/(--p-[\w-]+):\s*([^;]+);/g)].map((m) => [m[1]!, m[2]!.trim()]));
  const root = css.match(/:root \{[^}]*--p-accent-l[^}]*\}/)![0];
  const own = [...css.matchAll(new RegExp(`:root\\[data-palette="${id}"\\] \\{([^}]*)\\}`, "g"))].map((m) => m[1]).join("");
  return { ...read(root), ...read(own) };
}

const channel = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => channel(parseInt(hex.slice(i, i + 2), 16) / 255));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
};
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
};

describe("palettes", () => {
  it.each(PALETTES.map((p) => [p.id, p] as const))("%s matches tokens.css", (id, p) => {
    const v = primitives(id);
    for (const [mode, s] of [["l", p.light], ["d", p.dark]] as const) {
      expect(v[`--p-accent-${mode}`]).toBe(s.accent);
      expect([v[`--p-grad-1-${mode}`], v[`--p-grad-2-${mode}`]]).toEqual([...s.gradient]);
      expect(v[`--p-bg-${mode}`]).toBe(s.bg);
    }
    expect([v["--p-on-accent-l"], v["--p-on-accent-d"]]).toEqual([ON_ACCENT.light, ON_ACCENT.dark]);
  });

  // The metal fill runs between its two colours (mixed in sRGB, so nothing between is lighter or darker than both).
  it.each(PALETTES.flatMap((p) => (["light", "dark"] as const).map((mode) => [`${p.id} ${mode}`, p[mode].gradient, ON_ACCENT[mode]] as const)))(
    "%s: button text reads on both ends of the metal",
    (_, gradient, text) => {
      for (const stop of gradient) expect(contrast(stop, text)).toBeGreaterThanOrEqual(4.5);
    },
  );

  // The toast is the other mode's surface (--color-inverse-bg), a little see-through, and its Undo link
  // the other mode's accent (--color-accent-inverse). Worst case: white behind it in light mode, black in dark.
  it.each(PALETTES.map((p) => [p.id, p] as const))("%s: Undo reads on the toast", (_, p) => {
    const fill = css.match(/--color-inverse-bg:\s*light-dark\(rgb\((\d+) (\d+) (\d+) \/ ([\d.]+)\),\s*rgb\((\d+) (\d+) (\d+) \/ ([\d.]+)\)\)/)!.slice(1).map(Number);
    const toast = (rgb: number[], alpha: number, behind: number) =>
      `#${rgb.map((c) => Math.round(c * alpha + behind * (1 - alpha)).toString(16).padStart(2, "0")).join("")}`;
    expect(contrast(p.dark.accent, toast(fill.slice(0, 3), fill[3]!, 255))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(p.light.accent, toast(fill.slice(4, 7), fill[7]!, 0))).toBeGreaterThanOrEqual(4.5);
  });

  it("has unique ids and names", () => {
    expect(new Set(PALETTES.map((p) => p.id)).size).toBe(PALETTES.length);
    expect(new Set(PALETTES.map((p) => p.name)).size).toBe(PALETTES.length);
  });

  it("gives a theme from before 1.6.0 the metal nearest it", () => {
    expect(paletteId("indigo")).toBe("chrome");
    expect(paletteId("orchid")).toBe("holo");
    expect(paletteId("dune")).toBe("ember");
    expect(paletteId("clear")).toBe("clear");
    expect(paletteId("neon")).toBe("chrome");
    expect(paletteId(7)).toBe("chrome");
    expect(paletteId("constructor")).toBe("chrome");
  });
});

// The countdown box is black chrome in both modes (color-scheme: dark on .countdown in
// components.css), so what's on it uses the dark-mode colours whatever the panel's mode.
describe("the countdown box", () => {
  const token = (name: string) => css.match(new RegExp(`${name}:\\s*([^;]+);`))![1]!;
  const hexes = (value: string) => value.match(/#[0-9a-f]{6}\b/g)!;
  const pair = (name: string) => token(name).match(/light-dark\((#[0-9a-f]{6}),\s*(#[0-9a-f]{6})\)/)!.slice(1) as [string, string];
  const lightest = (colours: string[]) => colours.reduce((a, b) => (luminance(a) >= luminance(b) ? a : b));
  const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  /** `top` at `alpha` over `under`, mixed in sRGB as the browser does. */
  const over = (top: string, alpha: number, under: string) =>
    `#${rgb(top).map((c, i) => Math.round(c * alpha + rgb(under)[i]! * (1 - alpha)).toString(16).padStart(2, "0")).join("")}`;

  // A gradient is never lighter than its lightest stop.
  const tile = lightest(hexes(token("--chrome-tile")));
  const dim = lightest(hexes(token("--chrome-tile-dim")));
  const categories = [...css.matchAll(/--cat-(\w+):\s*light-dark\(#[0-9a-f]{6},\s*(#[0-9a-f]{6})\)/g)].map((m) => [m[1]!, m[2]!] as const);

  it("finds the tiles and the categories", () => {
    expect(luminance(tile)).toBeLessThan(0.05);
    expect(luminance(dim)).toBeLessThan(0.05);
    expect(categories.length).toBe(8);
  });

  // The number's metal runs from white to the colour and back towards white: the colour is its darkest point.
  it.each(PALETTES.map((p) => [p.id, p.dark.accent] as const))("%s: the number reads on the tile, bright or matte", (_, accent) => {
    expect(contrast(accent, tile)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(accent, dim)).toBeGreaterThanOrEqual(4.5);
  });

  it.each(categories)("%s: a category's number reads on the tile, bright or matte", (_, colour) => {
    expect(contrast(colour, tile)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(colour, dim)).toBeGreaterThanOrEqual(4.5);
  });

  it.each(categories)("%s: Now reads on the category's colour", (_, colour) => {
    expect(contrast(ON_ACCENT.dark, colour)).toBeGreaterThanOrEqual(4.5);
  });

  it("reads once an event has started", () => {
    expect(contrast(pair("--color-text-muted")[1], tile)).toBeGreaterThanOrEqual(4.5);
  });

  it.each(PALETTES.map((p) => [p.id, primitives(p.id)["--p-danger-d"]!] as const))("%s: Overdue reads on its red tile", (_, danger) => {
    const tint = Number(token("--color-danger-subtle").match(/var\(--p-danger-d\) (\d+)%/)![1]) / 100;
    expect(contrast(danger, over(danger, tint, dim))).toBeGreaterThanOrEqual(4.5);
  });

  // The bar over the list (.header__glass): boxes scroll beneath it, black ones in
  // light mode and, in dark mode, the bright bead of an event that's happening now.
  it("leaves the unit label readable when a box passes under the bar", () => {
    const fill = token("--glass-fill-strong").match(/light-dark\(rgb\((\d+) (\d+) (\d+) \/ ([\d.]+)\),\s*rgb\((\d+) (\d+) (\d+) \/ ([\d.]+)\)\)/)!.slice(1).map(Number);
    const hex = (r: number, g: number, b: number) => `#${[r, g, b].map((c) => c.toString(16).padStart(2, "0")).join("")}`;
    const [label, labelDark] = pair("--color-text-muted");
    const darkest = hexes(token("--chrome-tile")).reduce((a, b) => (luminance(a) <= luminance(b) ? a : b));
    expect(contrast(label, over(hex(fill[0]!, fill[1]!, fill[2]!), fill[3]!, darkest))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(labelDark, over(hex(fill[4]!, fill[5]!, fill[6]!), fill[7]!, "#ffffff"))).toBeGreaterThanOrEqual(4.5);
  });
});

// Only the last layer of `background` may be a plain colour; one anywhere else
// makes the whole declaration invalid and the surface silently loses its fill.
describe("layered backgrounds", () => {
  const files = ["tokens", "base", "components", "calendar"].map((name) => [name, readFileSync(new URL(`../src/styles/${name}.css`, import.meta.url), "utf8")] as const);
  /** Split at the commas that aren't inside brackets. */
  const layers = (value: string) => {
    const out: string[] = [];
    let depth = 0;
    let from = 0;
    for (let i = 0; i < value.length; i++) {
      if (value[i] === "(") depth++;
      else if (value[i] === ")") depth--;
      else if (value[i] === "," && depth === 0) {
        out.push(value.slice(from, i).trim());
        from = i + 1;
      }
    }
    return [...out, value.slice(from).trim()];
  };
  const plainColour = /^(#[0-9a-f]{3,8}\b|rgb\(|light-dark\(|color-mix\(|var\(--(cat|color-|p-)|(Canvas|CanvasText|Highlight|transparent|currentColor)\b)/;

  it.each(files)("%s.css keeps colours to the last layer", (_, source) => {
    const bad = [...source.matchAll(/\bbackground:\s*([^;{}]+);/g)]
      .map((m) => m[1]!)
      .filter((value) => layers(value).slice(0, -1).some((layer) => plainColour.test(layer)));
    expect(bad).toEqual([]);
  });
});
