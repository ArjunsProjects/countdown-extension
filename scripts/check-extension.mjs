// End-to-end check of the built extension before an upload: loads dist/ into
// headless Chrome (over a DevTools pipe, since Chrome ignores --load-extension)
// and drives the service worker, the offscreen page, the toolbar icon and sync.
// Run with `npm run check:extension` after a build. Exits non-zero on failure.
import { spawn } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DEFAULT_PALETTE, paletteById } from "../src/lib/palettes.ts";

const ROOT = new URL("../", import.meta.url).pathname;
/** A theme's accent as the badge reports it: [r, g, b, 255]. */
const badgeOf = (id, mode) => JSON.stringify([...[1, 3, 5].map((i) => parseInt(paletteById(id)[mode].accent.slice(i, i + 2), 16)), 255]);
const DIST = join(ROOT, "dist");
const expected = JSON.parse(readFileSync(join(ROOT, "public/manifest.json"), "utf8"));
const profile = mkdtempSync(join(tmpdir(), "countdown-check-"));
const granted = mkdtempSync(join(tmpdir(), "countdown-granted-"));
const chrome = spawn(process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  ["--headless=new", "--disable-gpu", `--user-data-dir=${profile}`, "--remote-debugging-pipe", "--enable-unsafe-extension-debugging", "about:blank"],
  { stdio: ["ignore", "ignore", "ignore", "pipe", "pipe"] });

let id = 0, buf = "";
const waiting = new Map(), events = [];
chrome.stdio[4].on("data", (d) => {
  buf += d;
  let i;
  while ((i = buf.indexOf("\0")) >= 0) {
    const msg = JSON.parse(buf.slice(0, i));
    buf = buf.slice(i + 1);
    if (msg.id && waiting.has(msg.id)) { waiting.get(msg.id)(msg); waiting.delete(msg.id); } else events.push(msg);
  }
});
const send = (method, params = {}, sessionId) => new Promise((res, rej) => {
  const m = { id: ++id, method, params, ...(sessionId && { sessionId }) };
  waiting.set(m.id, (r) => (r.error ? rej(new Error(`${method}: ${r.error.message}`)) : res(r.result)));
  chrome.stdio[3].write(JSON.stringify(m) + "\0");
});
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];
const check = (name, ok, detail = "") => results.push({ ok, line: `${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}` });

try {
  const { id: extId } = await send("Extensions.loadUnpacked", { path: DIST });
  await sleep(1500);
  const find = async (part) => (await send("Target.getTargets")).targetInfos.find((t) => t.url.includes(extId) && t.url.includes(part));
  const attach = async (t) => (await send("Target.attachToTarget", { targetId: t.targetId, flatten: true })).sessionId;
  const run = async (session, expr) => {
    const r = await send("Runtime.evaluate", { expression: `(async () => { ${expr} })()`, awaitPromise: true, returnByValue: true }, session);
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
    return r.result.value;
  };

  const sw = await find("service-worker.js");
  check("service worker running", !!sw);
  const swS = await attach(sw);
  await send("Runtime.enable", {}, swS);
  const manifest = await run(swS, `return chrome.runtime.getManifest()`);
  check("version and permissions match public/manifest.json",
    manifest.version === expected.version && JSON.stringify(manifest.permissions) === JSON.stringify(expected.permissions),
    `${manifest.version}, ${manifest.permissions.join(" ")}`);

  const offscreen = await find("offscreen/index.html");
  check("dark-mode watcher created on install", !!offscreen);
  const offS = await attach(offscreen);
  const scheme = async (value) => {
    await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value }] }, offS);
    await sleep(5500); // the hidden page re-checks every 5 s
    return run(swS, `return (await chrome.storage.session.get("toolbarDark")).toolbarDark`);
  };
  check("light toolbar reaches the worker", (await scheme("light")) === false);

  const state = () => run(swS, `return { badge: await chrome.action.getBadgeText({}), title: await chrome.action.getTitle({}),
    alarm: (await chrome.alarms.get("toolbar-icon"))?.scheduledTime ?? null, bg: await chrome.action.getBadgeBackgroundColor({}) }`);
  let s = await state();
  check("no items: resting icon, no badge, no alarm", s.badge === "" && s.title === "Open Countdown" && s.alarm === null, s.title);

  const now = Date.now(), D = 864e5;
  await run(swS, `await chrome.storage.local.set({ items: [
    { id: "a", title: "Assignment 3", type: "due", dateTime: new Date(${now + 2 * D + 3600e3}).toISOString(), createdAt: new Date(${now - 2 * D}).toISOString(), updatedAt: "x", source: "manual" },
    { id: "b", title: "Done", type: "due", dateTime: new Date(${now + D}).toISOString(), createdAt: "x", updatedAt: "x", source: "manual", completedAt: "x" } ] })`);
  await sleep(700);
  s = await state();
  check("next item: badge and title", s.badge === "2d" && s.title === "Countdown: Assignment 3 due in 2 days", `${s.badge} · ${s.title}`);
  check("redraw alarm scheduled", s.alarm !== null && s.alarm > now);
  check("badge in the default theme's light accent", JSON.stringify(s.bg) === badgeOf(DEFAULT_PALETTE, "light"), JSON.stringify(s.bg));

  await run(swS, `await chrome.storage.local.set({ prefs: { unit: "days", theme: "system", palette: "jade", liveIcon: true } })`);
  await sleep(700);
  check("theme change recolours the badge", JSON.stringify((await state()).bg) === badgeOf("jade", "light"));

  // A theme stored by a version before 1.6.0 is read as the metal nearest it.
  await run(swS, `await chrome.storage.local.set({ prefs: { unit: "days", theme: "system", palette: "lagoon", liveIcon: true } })`);
  await sleep(700);
  s = await state();
  check("a theme from before 1.6.0 maps to its metal", JSON.stringify(s.bg) === badgeOf("cobalt", "light"), JSON.stringify(s.bg));

  check("dark toolbar reaches the worker", (await scheme("dark")) === true);
  check("badge switches to the dark-mode accent", JSON.stringify((await state()).bg) === badgeOf("cobalt", "dark"));

  await run(swS, `await chrome.storage.local.set({ prefs: { unit: "days", theme: "system", palette: "cobalt", liveIcon: false } })`);
  await sleep(700);
  s = await state();
  check("live icon off: no badge, no alarm", s.badge === "" && s.alarm === null);

  // Reminders: off until Chrome allows notifications, which is optional, so never at install.
  const off = await run(swS, `return { allowed: await chrome.permissions.contains({ permissions: ["notifications"] }),
    optional: chrome.runtime.getManifest().optional_permissions ?? [], alarm: (await chrome.alarms.get("reminders")) ?? null }`);
  check("reminders off until notifications are allowed", !off.allowed && off.optional.includes("notifications") && off.alarm === null, off.optional.join(" "));

  // A copy with the permission already given (headless Chrome can't click Allow) shows a real reminder.
  cpSync(DIST, granted, { recursive: true });
  const m = JSON.parse(readFileSync(join(granted, "manifest.json"), "utf8"));
  m.permissions.push("notifications");
  delete m.optional_permissions;
  writeFileSync(join(granted, "manifest.json"), JSON.stringify(m));
  const { id: grantedId } = await send("Extensions.loadUnpacked", { path: granted });
  await sleep(1500);
  const sw2 = (await send("Target.getTargets")).targetInfos.find((t) => t.url.includes(grantedId) && t.url.includes("service-worker.js"));
  const sw2S = await attach(sw2);
  await send("Runtime.enable", {}, sw2S);
  const goesOff = Date.now() + 4000;
  await run(sw2S, `await chrome.storage.local.set({ items: [{ id: "r", title: "Lab report", type: "due", dateTime: new Date(${goesOff + 3600e3}).toISOString(),
    reminders: [60], createdAt: "2026-01-01T00:00:00Z", updatedAt: "2026-01-01T00:00:00Z", source: "manual" }] })`);
  await sleep(700);
  const alarmAt = await run(sw2S, `return (await chrome.alarms.get("reminders"))?.scheduledTime ?? null`);
  check("reminder alarm set for an hour before", alarmAt !== null && Math.abs(alarmAt - goesOff) < 1500, alarmAt && `in ${Math.round((alarmAt - Date.now()) / 1000)} s`);
  let notes = [];
  for (let waited = 0; waited < 45_000 && !notes.includes("reminder:r"); waited += 1000) {
    await sleep(1000);
    notes = await run(sw2S, `return Object.keys(await chrome.notifications.getAll())`);
  }
  check("reminder shows as a notification", notes.includes("reminder:r"), notes.join(" ") || "none");

  // Real storage can return object fields in a different order than we wrote
  // them. A page should publish once, then go quiet even after its own echo.
  await run(swS, `globalThis.syncEvents = 0;
    chrome.storage.onChanged.addListener((_, area) => { if (area === "sync") globalThis.syncEvents++; });`);
  const panel = await send("Target.createTarget", { url: `chrome-extension://${extId}/sidepanel/index.html` });
  const panelS = await attach(panel);
  await send("Runtime.enable", {}, panelS);
  await sleep(2000);
  const syncState = () => run(swS, `const sync = await chrome.storage.sync.get(null);
    const local = await chrome.storage.local.get(["items", "syncStatus"]);
    return { events: globalThis.syncEvents, status: local.syncStatus?.state, title: sync["i:a"]?.v?.n,
      localTitle: local.items.find(i => i.id === "a")?.title };`);
  const initial = await syncState();
  check("initial sync settles after one write", initial.events === 1 && initial.title === "Assignment 3" && initial.status === "ok", JSON.stringify(initial));
  await run(swS, `const {items} = await chrome.storage.local.get("items");
    items.find(i => i.id === "a").title = "Edited here";
    await chrome.storage.local.set({items});`);
  await sleep(1800);
  const edited = await syncState();
  check("local edit reaches sync storage once", edited.events === 2 && edited.title === "Edited here", JSON.stringify(edited));
  await run(swS, `const record = (await chrome.storage.sync.get("i:a"))["i:a"];
    record.v.n = "Edited elsewhere";
    record.t = Date.now() + 5000;
    await chrome.storage.sync.set({"i:a": record});`);
  await sleep(1600);
  const received = await syncState();
  check("incoming edit updates the list without echo", received.events === 3 && received.localTitle === "Edited elsewhere" && received.status === "ok", JSON.stringify(received));
  await send("Target.closeTarget", { targetId: panel.targetId });

  // Simulate upgrading with an edit saved locally after Chrome's quota ran out.
  await run(swS, `const {items, syncMeta} = await chrome.storage.local.get(["items", "syncMeta"]);
    delete syncMeta.stableHashes;
    for (const reg of Object.values(syncMeta.regs)) reg.h = "old";
    items.find(i => i.id === "a").title = "Pending edit";
    await chrome.storage.local.set({items, syncMeta});`);
  const reopened = await send("Target.createTarget", { url: `chrome-extension://${extId}/sidepanel/index.html` });
  await sleep(2000);
  const recovered = await syncState();
  check("upgrade sends pending edit and settles", recovered.events === 4 && recovered.title === "Pending edit" && recovered.status === "ok", JSON.stringify(recovered));
  await send("Target.closeTarget", { targetId: reopened.targetId });

  const errors = events.filter((e) => e.method === "Runtime.exceptionThrown" || (e.method === "Runtime.consoleAPICalled" && e.params.type === "error"));
  check("no errors in the workers or panel", errors.length === 0, errors.map((e) => JSON.stringify(e.params).slice(0, 160)).join(" | "));
} catch (error) {
  results.push({ ok: false, line: `ERROR  ${error.message}` });
} finally {
  console.log(results.map((r) => r.line).join("\n"));
  const exited = new Promise((r) => chrome.once("exit", r));
  chrome.kill();
  await exited;
  rmSync(profile, { recursive: true, force: true, maxRetries: 3 });
  rmSync(granted, { recursive: true, force: true, maxRetries: 3 });
  if (results.some((r) => !r.ok)) process.exitCode = 1;
}
