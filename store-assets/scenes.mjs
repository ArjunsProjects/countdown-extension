// Captures Countdown in the states the store screenshots show. Each scene
// loads a student's week into the real page (served by `vite preview` on
// :4173), sets its view, performs a real interaction where it needs one
// (opening a stack, choosing a calendar file, opening Appearance) and saves a
// PNG at 2× to store-assets/scenes/: the side panel 360 wide, the calendar's
// own tab 1280×800. render.mjs then lays them out as the store images.
// The page's clock is set to NOW (and keeps running), so the captures come out
// the same whenever this is run. Motion is reduced so nothing is caught mid-fade.
import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const BASE = process.env.PANEL_URL ?? "http://localhost:4173/sidepanel/index.html";
const OUT = new URL("./scenes/", import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });

/** The moment every scene is captured at: a Tuesday mid-morning, in the machine's time zone. */
const NOW = [2026, 10, 10, 10, 5];

// Runs before the page's own scripts: moves the clock to NOW and lets it run.
const CLOCK = `(() => {
  const Real = Date;
  const shift = new Real(${NOW.join(", ")}).getTime() - Real.now();
  globalThis.Date = class extends Real {
    constructor(...args) { if (args.length) super(...args); else super(Real.now() + shift); }
    static now() { return Real.now() + shift; }
  };
})()`;

// Runs in the page: builds the scene's data relative to now and stores it the
// way the page does outside the extension (localStorage, "countdown:" keys).
const seed = (opts) => `(() => {
  const opts = ${JSON.stringify(opts)};
  const pad = (n) => String(Math.abs(n)).padStart(2, "0");
  const iso = (d) => { const o = -d.getTimezoneOffset();
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()) + "T" + pad(d.getHours()) + ":" + pad(d.getMinutes()) + ":00" + (o >= 0 ? "+" : "-") + pad(Math.trunc(o / 60)) + ":" + pad(o % 60); };
  const now = new Date();
  // Days from today (a Tuesday), at a time of day.
  const at = (days, h, m = 0) => { const d = new Date(now); d.setDate(d.getDate() + days); d.setHours(h, m, 0, 0); return iso(d); };
  const stamp = at(-5, 9);
  const item = (id, title, type, dateTime, categoryId, more) => ({ id, title, type, dateTime, createdAt: stamp, updatedAt: stamp, source: "manual", ...(categoryId && { categoryId }), ...more });
  const weekly = (id, title, type, start, weekdays, categoryId, more = {}, numberFrom) => ({ id, epoch: 0, start, rule: { freq: "WEEKLY", interval: 1, weekdays }, end: { type: "never" },
    template: { title, type, ...more }, nextIndex: 0, categoryId, ...(numberFrom && { numberFrom }) });
  const categories = [
    { id: "cs", name: "CPSC 213", color: "teal" },
    { id: "math", name: "MATH 200", color: "violet" },
    { id: "life", name: "Personal", color: "orange" },
  ];
  const series = [
    weekly("mlec", "MATH 200 lecture", "starts", at(1, 9, 30), [1, 3, 5], "math", { duration: 50, location: "Buchanan A101" }),
    weekly("clec", "CPSC 213 lecture", "starts", at(0, 11), [2, 4], "cs", { duration: 80, location: "DMP 310" }),
    weekly("lab", "Lab {n}", "starts", at(0, 14), [2], "cs", { duration: 120, location: "ICCS 008" }, 3),
    weekly("hw", "Chapter {n} Homework", "due", at(3, 23, 59), [5], "math", {}, 4),
  ];
  const items = [
    item("a3", "Assignment 3", "due", at(2, 23, 59), "cs"),
    item("oh", "Office hours", "starts", at(1, 13), "cs", { endDateTime: at(1, 14), location: "ICCS 247" }),
    item("mid", "Midterm", "starts", at(8, 18, 30), "cs", { endDateTime: at(8, 20), location: "Swing Space 121" }),
    item("ps5", "Problem set 5", "due", at(4, 17), "math"),
    item("study", "Study group", "starts", at(2, 15), "math", { endDateTime: at(2, 16, 30), location: "IKB 261" }),
    item("climb", "Climbing with Sam", "starts", at(0, 17, 30), "life", { endDateTime: at(0, 19), location: "The Hive" }),
    item("dinner", "Dinner with Maya", "starts", at(3, 18, 30), "life", { endDateTime: at(3, 20) }),
    item("concert", "Concert presale", "starts", at(6, 10), "life"),
    item("flight", "Flight to Lisbon", "starts", at(12, 7, 45), "life"),
    item("passport", "Passport renewal", "due", at(34, 12), "life"),
    item("books", "Return library books", "due", at(-1, 18)),
  ];
  localStorage.clear();
  const set = (k, v) => localStorage.setItem("countdown:" + k, JSON.stringify(v));
  set("schemaVersion", 1); set("items", items); set("series", series); set("categories", categories); set("completions", []);
  set("prefs", { unit: "days", theme: opts.theme ?? "system", palette: opts.palette ?? "chrome", liveIcon: true, overdueCollapsed: false, completedCollapsed: true, reminders: { due: [1440, 60], starts: [15] } });
  localStorage.setItem("countdown-palette-cache", opts.palette ?? "chrome");
  localStorage.setItem("countdown-theme-cache", opts.theme ?? "system");
  localStorage.setItem("countdown-view-panel", opts.view ?? "list");
  localStorage.setItem("countdown-view-tab", "week");
  return true;
})()`;

// An .ics file for the import scene: two new events, one already in the list,
// one past. Built in the page, so its times follow the browser's time zone
// rules exactly like the items the scene seeds.
const ICS = `(() => {
  const d = (days, h, m = 0) => { const t = new Date(); t.setDate(t.getDate() + days); t.setHours(h, m, 0, 0); return t.toISOString().replace(/[-:]/g, "").replace(/\\.\\d{3}/, ""); };
  const ev = (uid, title, start, type = "starts") =>
    "BEGIN:VEVENT\\r\\nUID:" + uid + "\\r\\nDTSTAMP:" + d(0, 0) + "\\r\\nDTSTART:" + start + "\\r\\nSUMMARY:" + title + "\\r\\nX-COUNTDOWN-TYPE:" + type + "\\r\\nEND:VEVENT";
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Example//Course calendar//EN",
    ev("1@ex", "Midterm", d(8, 18, 30)), ev("2@ex", "Project proposal", d(10, 23, 59), "due"), ev("3@ex", "Guest lecture", d(15, 13)),
    ev("4@ex", "Final exam", d(45, 9)), ev("5@ex", "Orientation", d(-20, 10)), "END:VCALENDAR"].join("\\r\\n");
})()`;

// The time grid opens an hour before now; start it at the working day instead.
const WORKDAY = `
      const grid = document.querySelector(".time-grid__scroll");
      const hours = grid.querySelectorAll(".time-grid__hour");
      grid.scrollTop = 8.4 * (hours[1].offsetTop - hours[0].offsetTop);`;

const DARK = { theme: "dark" };

const SCENES = [
  // Chrome, the default theme, dark and light.
  { name: "list", height: 720, seed: DARK, scheme: "dark" },
  { name: "week-dark", tab: true, width: 1280, height: 800, seed: DARK, scheme: "dark", act: WORKDAY },
  { name: "week", tab: true, width: 1280, height: 800, seed: {}, act: WORKDAY },
  { name: "day", height: 620, seed: { view: "day" }, act: WORKDAY },
  { name: "days3", height: 620, seed: { view: "days3" }, act: WORKDAY },
  { name: "month", height: 620, seed: { view: "month" } },
  { name: "stack", height: 720, seed: {}, act: `
      const stack = [...document.querySelectorAll(".row--stack .tile")].find((t) => t.textContent.includes("Homework"));
      stack.click(); await new Promise((r) => setTimeout(r, 400));
      // Reminders on, as in the installed extension once they're allowed.
      document.querySelector(".reminder-field__turn-on")?.click();
      // The editor (its title has the focus) just under the sticky header.
      scrollTo(0, document.activeElement.getBoundingClientRect().top + scrollY - 70);` },
  { name: "import", height: 720, seed: {}, act: `
      document.querySelector('[aria-label="Import"]').click(); await new Promise((r) => setTimeout(r, 300));
      const input = document.querySelector('input[type="file"]');
      const dt = new DataTransfer(); dt.items.add(new File([${ICS}], "CPSC 213 schedule.ics", { type: "text/calendar" }));
      input.files = dt.files; input.dispatchEvent(new Event("change", { bubbles: true }));
      await new Promise((r) => setTimeout(r, 500));
      // Show the preview rows: new events with their Import badge, and the duplicate.
      const first = document.querySelector(".row--candidate");
      scrollTo(0, first.getBoundingClientRect().top + scrollY - 110);` },
  // Three of the other themes.
  { name: "appearance", height: 620, seed: { palette: "holo", ...DARK }, scheme: "dark", act: `
      document.querySelector('[aria-label="Appearance"]').click(); await new Promise((r) => setTimeout(r, 300));
      document.querySelector('input[role="switch"][id$="-remind"]').click();` },
  { name: "ember", height: 620, seed: { palette: "ember", theme: "light" } },
  { name: "jade", height: 620, seed: { palette: "jade", view: "days3", ...DARK }, scheme: "dark", act: WORKDAY },
];

const profile = mkdtempSync(join(tmpdir(), "countdown-scenes-"));
const chrome = spawn(process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  ["--headless=new", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", `--user-data-dir=${profile}`, "--remote-debugging-pipe", "about:blank"],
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
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

try {
  const { targetId } = await send("Target.createTarget", { url: "about:blank" });
  const { sessionId: s } = await send("Target.attachToTarget", { targetId, flatten: true });
  const run = async (expr) => {
    const r = await send("Runtime.evaluate", { expression: `(async () => { ${expr} })()`, awaitPromise: true, returnByValue: true }, s);
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
  };
  await send("Page.enable", {}, s);
  await send("Page.addScriptToEvaluateOnNewDocument", { source: CLOCK }, s);
  await send("Page.navigate", { url: BASE }, s);
  await sleep(1000);
  // `node scenes.mjs week month` captures only those.
  const only = process.argv.slice(2);
  for (const scene of SCENES) {
    if (only.length && !only.includes(scene.name)) continue;
    await send("Emulation.setDeviceMetricsOverride", { width: scene.width ?? 360, height: scene.height, deviceScaleFactor: scene.scale ?? 2, mobile: false }, s);
    await send("Emulation.setScrollbarsHidden", { hidden: true }, s);
    await send("Emulation.setEmulatedMedia", { features: [
      { name: "prefers-color-scheme", value: scene.scheme ?? "light" },
      { name: "prefers-reduced-motion", value: "reduce" },
    ] }, s);
    await run(`return ${seed(scene.seed)}`);
    await send("Page.navigate", { url: scene.tab ? `${BASE}?tab` : BASE }, s);
    await sleep(1500);
    if (scene.act) await run(scene.act);
    await sleep(900);
    const { data } = await send("Page.captureScreenshot", { format: "png" }, s);
    writeFileSync(join(OUT, `${scene.name}.png`), Buffer.from(data, "base64"));
    console.log(`store-assets/scenes/${scene.name}.png`);
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  const exited = new Promise((r) => chrome.once("exit", r));
  chrome.kill();
  await exited;
  rmSync(profile, { recursive: true, force: true, maxRetries: 3 });
}
