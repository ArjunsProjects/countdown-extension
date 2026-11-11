// Composes the Chrome Web Store images from the captures in
// store-assets/scenes/ (made by scenes.mjs):
//   screenshot-1…5.png  1280×800, full bleed, square corners
//   promo-small.png     440×280 small promo tile
//   promo-marquee.png   1400×560 marquee
// The screenshots are the real interface on the app's own backdrop (the sheet
// of liquid metal of scripts/art, drawn here at each image's size) with a
// headline and at most one line under it; the second is the calendar's tab on
// its own. The promo images are the brand alone: the store asks for little or
// no text there, and for more than a screenshot.
// Rendered by headless Chrome over a DevTools pipe at exact pixel sizes.
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { draw } from "../scripts/art/chrome.mjs";
import { look } from "../scripts/make-backdrops.mjs";
import { paletteById } from "../src/lib/palettes.ts";

const DIR = new URL("./", import.meta.url).pathname;
const font = (file) => new URL(`../node_modules/@fontsource-variable/${file}`, import.meta.url).href;
const DISPLAY = font("unbounded/files/unbounded-latin-wght-normal.woff2");
const TEXT = font("instrument-sans/files/instrument-sans-latin-wght-normal.woff2");
const scene = (name) => new URL(`./scenes/${name}.png`, import.meta.url).href;
const LOGO = new URL("./logo-512.png", import.meta.url).href;

// The grounds: Chrome's sheet, in the folds the panel's backdrop has, turned
// to lie across a wide image and drawn larger. Behind screenshots it is kept
// quiet, since a headline sits on it; the promo images get it at full
// strength, black with ribbons of light around the logo, their fringes turned
// down so the colour stays a glint on the metal.
const metal = paletteById("chrome");
const WIDE = { rot: 0.8, span: 0.9 };
const RIBBONS = { rot: 0.8, gamma: 6, vivid: 0.9, spread: 0.012 };
const GROUND = draw({
  dark: { kind: "backdrop", width: 1280, height: 800, look: { ...look(metal, "dark", 0.7), ...RIBBONS, span: 1.15, gamma: 5 } },
  light: { kind: "backdrop", width: 1280, height: 800, look: { ...look(metal, "light", 0.6), ...WIDE } },
  tile: { kind: "backdrop", width: 440, height: 280, look: { ...look(metal, "dark", 1), ...RIBBONS, span: 1.3 } },
  marquee: { kind: "backdrop", width: 1400, height: 560, look: { ...look(metal, "dark", 1), ...RIBBONS, span: 1.15 } },
});

const BASE_CSS = `
@font-face { font-family: Unbounded; src: url("${DISPLAY}") format("woff2"); font-weight: 200 900; }
@font-face { font-family: "Instrument Sans"; src: url("${TEXT}") format("woff2"); font-weight: 400 700; }
* { box-sizing: border-box; }
html, body { margin: 0; overflow: hidden; background: #000; }
body { font-family: "Instrument Sans", system-ui, sans-serif; -webkit-font-smoothing: antialiased; }
.stage { position: relative; overflow: hidden; background-size: cover; color: #0c0d12; --sub: #2c2f38; --veil: 244 245 248; }
.stage.dark { color: #ffffff; --sub: #c9cdd8; --veil: 6 6 9; }
/* The sheet goes quiet where the words are. */
.veil { position: absolute; inset: 0; }
.veil--left { background: linear-gradient(90deg, rgb(var(--veil) / 0.9) 0%, rgb(var(--veil) / 0.82) 30%, rgb(var(--veil) / 0) 62%); }
.veil--centre { background: radial-gradient(ellipse 62% 78% at 50% 50%, rgb(4 4 6 / 0.94) 0%, rgb(4 4 6 / 0.86) 46%, rgb(4 4 6 / 0) 100%); }
.veil--top { background: linear-gradient(180deg, rgb(var(--veil) / 0.92) 0%, rgb(var(--veil) / 0.84) 20%, rgb(var(--veil) / 0) 52%); }
h1 { margin: 0; font-family: Unbounded, sans-serif; font-size: 36px; line-height: 1.16; letter-spacing: -0.02em; font-weight: 600; text-wrap: balance; }
/* Dark headlines are metal, as the countdown's numbers are. */
.dark h1 { background: linear-gradient(180deg, #ffffff 30%, #aab1c2 100%); -webkit-background-clip: text; background-clip: text; color: transparent; }
.sub { margin: 18px 0 0; font-size: 21px; line-height: 1.42; font-weight: 500; color: var(--sub); text-wrap: pretty; }
.copy { position: absolute; left: 64px; top: 50%; translate: 0 -50%; width: 396px; }
.top { position: absolute; left: 0; right: 0; top: 52px; text-align: center; }
.top .sub { margin-top: 12px; }
.brand { display: flex; align-items: center; gap: 13px; margin-bottom: 32px; font-family: Unbounded, sans-serif; font-size: 19px; font-weight: 600; letter-spacing: -0.01em; }
.brand img { width: 46px; height: 46px; }
.card { position: absolute; overflow: hidden; border-radius: 22px;
  box-shadow: 0 0 0 1px rgb(0 0 0 / 0.14), 0 14px 28px -14px rgb(0 0 0 / 0.4), 0 46px 90px -36px rgb(0 0 0 / 0.6); }
.card img { display: block; width: 100%; }
.dark .card { box-shadow: 0 0 0 1px rgb(255 255 255 / 0.16), 0 14px 28px -14px rgb(0 0 0 / 0.7), 0 46px 90px -30px rgb(0 0 0 / 0.9); }
.full { display: block; width: 100%; height: 100%; }
.lockup { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; color: #fff; }
.lockup img { filter: drop-shadow(0 20px 34px rgb(0 0 0 / 0.7)); }
.wordmark { font-family: Unbounded, sans-serif; font-weight: 600; letter-spacing: -0.03em; line-height: 1;
  background: linear-gradient(180deg, #ffffff 26%, #a4abbd 78%, #e6e9f2 100%); -webkit-background-clip: text; background-clip: text; color: transparent;
  filter: drop-shadow(0 6px 22px rgb(0 0 0 / 0.9)); }
`;

const page = (w, h, ground, body, cls = "") =>
  `<!doctype html><html><head><meta charset="utf-8"><style>${BASE_CSS}</style></head><body><div class="stage ${cls}" style="width:${w}px;height:${h}px;background-image:url(${GROUND[ground].url})">${body}</div></body></html>`;

/** A capture as a floating card `width` wide, cropped to `height`. */
const card = (name, x, y, height, width = 360) =>
  `<div class="card" style="left:${x}px;top:${y}px;width:${width}px;height:${height}px"><img src="${scene(name)}"></div>`;

/** Three side panels in a row under a centred headline. */
const trio = (names) => names.map((name, i) => card(name, 60 + i * 400, 212, 620)).join("");

const SHOTS = [
  // 1. What it is: the list in the side panel, the calendar behind it.
  page(1280, 800, "dark", `
    <div class="veil veil--left"></div>
    <div class="copy">
      <div class="brand"><img src="${LOGO}" alt="">Countdown</div>
      <h1>Every deadline, counting down</h1>
      <p class="sub">Deadlines and events with live countdowns, in Chrome's side panel.</p>
    </div>
    ${card("week-dark", 650, 128, 590, 944)}
    ${card("list", 484, 40, 720)}`, "dark"),

  // 2. The calendar in its own tab, as it is.
  page(1280, 800, "light", `<img class="full" src="${scene("week")}">`),

  // 3. The calendar views in the side panel.
  page(1280, 800, "light", `
    <div class="veil veil--top"></div>
    <div class="top"><h1>A full calendar, beside any page</h1>
      <p class="sub">Day, three days, week and month. Drag to add, move and resize.</p></div>
    ${trio(["day", "days3", "month"])}`),

  // 4. Repeats, reminders and import.
  page(1280, 800, "light", `
    <div class="veil veil--left"></div>
    <div class="copy" style="left:56px">
      <h1>A whole schedule in one go</h1>
      <p class="sub">Repeats number themselves, reminders arrive ahead of time, and calendar files import with duplicates spotted.</p>
    </div>
    ${card("stack", 508, 40, 720)}
    ${card("import", 888, 40, 720)}`),

  // 5. Themes.
  page(1280, 800, "dark", `
    <div class="veil veil--top"></div>
    <div class="top"><h1>Seven themes, light and dark</h1>
      <p class="sub">Each one a metal. The toolbar icon matches, and counts down with you.</p></div>
    ${trio(["appearance", "ember", "jade"])}`, "dark"),
];

const PROMO_SMALL = page(440, 280, "tile", `
  <div class="veil veil--centre"></div>
  <div class="lockup"><img src="${LOGO}" alt="" width="156" height="156"></div>`);

const PROMO_MARQUEE = page(1400, 560, "marquee", `
  <div class="veil veil--centre"></div>
  <div class="lockup" style="gap:48px">
    <img src="${LOGO}" alt="" width="208" height="208">
    <span class="wordmark" style="font-size:92px">Countdown</span>
  </div>`);

// Render each page at its exact size over a DevTools pipe.
const work = mkdtempSync(join(tmpdir(), "countdown-listing-"));
const chrome = spawn(process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  ["--headless=new", "--disable-gpu", `--user-data-dir=${join(work, "profile")}`, "--remote-debugging-pipe", "--allow-file-access-from-files", "about:blank"],
  { stdio: ["ignore", "ignore", "ignore", "pipe", "pipe"] });
let id = 0, buf = "";
const waiting = new Map();
chrome.stdio[4].on("data", (d) => {
  buf += d;
  let i;
  while ((i = buf.indexOf("\0")) >= 0) {
    const m = JSON.parse(buf.slice(0, i));
    buf = buf.slice(i + 1);
    if (m.id && waiting.has(m.id)) { waiting.get(m.id)(m); waiting.delete(m.id); }
  }
});
const send = (method, params = {}, sessionId) => new Promise((res, rej) => {
  const m = { id: ++id, method, params, ...(sessionId && { sessionId }) };
  waiting.set(m.id, (r) => (r.error ? rej(new Error(`${method}: ${r.error.message}`)) : res(r.result)));
  chrome.stdio[3].write(JSON.stringify(m) + "\0");
});

try {
  const { targetId } = await send("Target.createTarget", { url: "about:blank" });
  const { sessionId: s } = await send("Target.attachToTarget", { targetId, flatten: true });
  const jobs = [
    ...SHOTS.map((html, i) => [html, 1280, 800, `screenshot-${i + 1}.png`]),
    [PROMO_SMALL, 440, 280, "promo-small.png"],
    [PROMO_MARQUEE, 1400, 560, "promo-marquee.png"],
  ];
  for (const [html, w, h, out] of jobs) {
    const file = join(work, out.replace(".png", ".html"));
    writeFileSync(file, html);
    await send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile: false }, s);
    await send("Page.navigate", { url: `file://${file}` }, s);
    await new Promise((r) => setTimeout(r, 900));
    const fonts = await send("Runtime.evaluate", { expression: `Promise.all([document.fonts.load("600 20px Unbounded"), document.fonts.load('500 20px "Instrument Sans"')]).then((sets) => sets.every((faces) => faces.length > 0))`, awaitPromise: true, returnByValue: true }, s);
    if (fonts.result.value !== true) throw new Error(`${out}: the fonts didn't load`);
    const { data } = await send("Page.captureScreenshot", { format: "png", clip: { x: 0, y: 0, width: w, height: h, scale: 1 } }, s);
    writeFileSync(join(DIR, out), Buffer.from(data, "base64"));
    console.log(`store-assets/${out}  ${w}×${h}`);
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  const exited = new Promise((r) => chrome.once("exit", r));
  chrome.kill();
  await exited;
  rmSync(work, { recursive: true, force: true, maxRetries: 3 });
}
