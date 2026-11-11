// Renders the static icons (extensions page, Chrome Web Store, notifications,
// and the toolbar icon before the service worker first draws its own) as
// PNGs: the Sweep mark in chrome on a black tile, resting at three quarters.
// 16 and 32px are the flat mark, the same drawing as the live toolbar icon
// (src/lib/drawIcon.ts). From 48px up there's room for the material: the
// liquid metal of scripts/art/logo.mjs.
// Run with `npm run icons` (macOS Chrome path; set CHROME to override).
// Output goes to public/icons/; `npm run icons -- --store` also writes the
// 512px logo the store's promo images use.
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { sweepIconSvg } from "../src/lib/drawIcon.ts";
import { PALETTES } from "../src/lib/palettes.ts";
import { RESTING_SWEEP } from "../src/lib/toolbarIcon.ts";
import { bytes, draw } from "./art/chrome.mjs";
import { LOGO } from "./art/logo.mjs";

const CHROME = process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const metal = PALETTES[0].dark.gradient;
// Chrome's guidance: the 128px store icon is 96px of art with 16px of clear space.
const FLAT = [
  [16, 0, "public/icons/icon-16.png"],
  [32, 0, "public/icons/icon-32.png"],
];
const RICH = [
  [48, 2, "public/icons/icon-48.png"],
  [128, 16, "public/icons/icon-128.png"],
  ...(process.argv.includes("--store") ? [[512, 0, "store-assets/logo-512.png"]] : []),
];
/** Below this much art the ripple is only wobble and the fringes only speckle, so both are turned down. */
const calm = (size, padding) => (size - 2 * padding < 64 ? { ...LOGO, mark: { ...LOGO.mark, liquid: 0.04, spread: 0.05 } } : LOGO);
const root = new URL("../", import.meta.url).pathname;

const report = (file) => {
  const png = readFileSync(join(root, file));
  console.log(`${file}  ${png.readUInt32BE(16)}×${png.readUInt32BE(20)}`);
};

const work = mkdtempSync(join(tmpdir(), "countdown-icons-"));
try {
  for (const [size, padding, file] of FLAT) {
    const page = join(work, `icon-${size}.html`);
    const svg = sweepIconSvg(size, { metal, sweep: RESTING_SWEEP }, padding);
    writeFileSync(page, `<!doctype html><style>html,body{margin:0;background:transparent}svg{display:block}</style>${svg}`);
    const profile = join(work, `profile-${size}`);
    execFileSync(CHROME, [
      "--headless=new", "--disable-gpu", "--hide-scrollbars", `--user-data-dir=${profile}`,
      `--window-size=${size},${size}`, "--force-device-scale-factor=1", "--default-background-color=00000000",
      `--screenshot=${join(root, file)}`, `file://${page}`,
    ], { stdio: "ignore" });
    report(file);
  }
} finally {
  rmSync(work, { recursive: true, force: true });
}

const drawn = draw(Object.fromEntries(RICH.map(([size, padding, file]) => [file, { kind: "logo", size, padding, look: calm(size, padding) }])));
for (const [, , file] of RICH) {
  writeFileSync(join(root, file), bytes(drawn[file].url));
  report(file);
}
