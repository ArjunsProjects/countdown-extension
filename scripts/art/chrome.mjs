// Runs drawing jobs in headless Chrome and returns what page.js answers.
// Chrome draws the build-time art (backdrops, the logo) because it has WebGL
// for the shaders and encodes WebP; nothing here ships in the extension.
// The software renderer (SwiftShader) keeps the output the same on any machine.
import { execFileSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const CHROME = process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const here = new URL("./", import.meta.url).pathname;
const read = (file) => readFileSync(join(here, file), "utf8");

export function draw(jobs) {
  // Every shader here, by name: "sheet.frag.glsl" is SHADERS.sheet, "noise.glsl" SHADERS.noise.
  const shaders = Object.fromEntries(readdirSync(here).filter((f) => f.endsWith(".glsl")).map((f) => [f.replace(/(\.frag)?\.glsl$/, ""), read(f)]));
  const work = mkdtempSync(join(tmpdir(), "countdown-art-"));
  try {
    const page = join(work, "art.html");
    const inline = (v) => JSON.stringify(v).replaceAll("<", "\\u003c");
    writeFileSync(page, `<!doctype html><meta charset="utf-8"><pre id="out"></pre>
<script>const SHADERS = ${inline(shaders)}; const JOBS = ${inline(jobs)};</script>
<script>${read("page.js").replaceAll("</script", "<\\/script")}</script>`);
    const dom = execFileSync(CHROME, [
      "--headless=new", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--hide-scrollbars",
      `--user-data-dir=${join(work, "profile")}`, "--force-device-scale-factor=1", "--dump-dom", `file://${page}`,
    ], { encoding: "utf8", maxBuffer: 256 * 1024 * 1024, stdio: ["ignore", "pipe", "ignore"] });
    const text = dom.match(/<pre id="out">([\s\S]*?)<\/pre>/)?.[1];
    if (!text) throw new Error("Chrome drew nothing");
    const out = JSON.parse(text.replaceAll("&amp;", "&").replaceAll("&lt;", "<").replaceAll("&gt;", ">"));
    if (out.error) throw new Error(out.error);
    return out;
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

/** The bytes of a data: URL. */
export const bytes = (url) => Buffer.from(url.slice(url.indexOf(",") + 1), "base64");
