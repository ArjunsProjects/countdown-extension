// Runs in headless Chrome (see chrome.mjs). Each job draws something and
// answers with data URLs; the answers are left in <pre id="out"> as JSON.
/* global SHADERS, JOBS */
const VERT = "attribute vec2 a; void main() { gl_Position = vec4(a, 0.0, 1.0); }";

function program(w, h, frag) {
  const canvas = Object.assign(document.createElement("canvas"), { width: w, height: h });
  const gl = canvas.getContext("webgl", { premultipliedAlpha: false, preserveDrawingBuffer: true, antialias: false });
  if (!gl) throw new Error("WebGL isn't available in this Chrome");
  const prog = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, frag]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, src);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
    gl.attachShader(prog, shader);
  }
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const a = gl.getAttribLocation(prog, "a");
  gl.enableVertexAttribArray(a);
  gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
  gl.viewport(0, 0, w, h);
  const set = (name, v) => {
    const loc = gl.getUniformLocation(prog, name);
    if (loc === null) return;
    if (typeof v === "number") gl.uniform1f(loc, v);
    else gl[`uniform${v.length}f`](loc, ...v);
  };
  /** Hands the shader an n×n grid of numbers as the sampler `name`, read smoothly between cells. */
  const field = (name, data, n) => {
    if (!gl.getExtension("OES_texture_float") || !gl.getExtension("OES_texture_float_linear")) throw new Error("This Chrome can't read float textures smoothly");
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, n, n, 0, gl.LUMINANCE, gl.FLOAT, data);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.uniform1i(gl.getUniformLocation(prog, name), 0);
  };
  return { canvas, gl, prog, set, field, draw: () => gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4) };
}

const frag = (name) => "precision highp float;\n" + SHADERS[name].replace(/\/\/ #include (\w+)\.glsl/g, (_, part) => SHADERS[part]);
const unit = (rgb) => rgb.map((v) => v / 255);

/** Any of the shaders over a canvas. `uniforms` is { name: number | [numbers] }; names starting with c, lo or hi are 0–255 colours. */
function shade(w, h, name, uniforms, clear = false) {
  const p = program(w, h, frag(name));
  if (clear) { p.gl.clearColor(0, 0, 0, 0); p.gl.clear(p.gl.COLOR_BUFFER_BIT); }
  p.set("u_res", [w, h]);
  for (const [k, v] of Object.entries(uniforms)) p.set(`u_${k}`, Array.isArray(v) && v.length === 3 && /^(c\d|lo|hi)/.test(k) ? unit(v) : v);
  p.draw();
  return p.canvas;
}

/**
 * How deep inside its outline each cell of an n×n mask is: 0 at the edge and
 * outside, 1 at the deepest point. It's the shape a soap film takes when
 * blown up through the outline (∇²u = −1 inside, u = 0 on the edge), which
 * unlike the plain distance to the edge has no creases where two edges are
 * equally near. Solved by successive over-relaxation.
 */
function depth(inside, n) {
  const u = new Float32Array(n * n);
  const cells = [];
  for (let y = 1; y < n - 1; y++) for (let x = 1; x < n - 1; x++) if (inside[y * n + x]) cells.push(y * n + x);
  const omega = 1.9;
  for (let sweep = 0; sweep < 500; sweep++) {
    for (const i of cells) u[i] += omega * (0.25 * (u[i - 1] + u[i + 1] + u[i - n] + u[i + n] + 1) - u[i]);
  }
  let max = 0;
  for (const i of cells) max = Math.max(max, u[i]);
  for (const i of cells) u[i] /= max;
  return u;
}

const MARK_PARTS = ["sweep", "radius", "hub", "ring", "ringWidth", "round"];

/** The logo's mark in liquid metal, as a canvas with a clear surround. `look` is logo.mjs's `mark`. */
function mark(size, look) {
  const shape = (p) => { for (const k of MARK_PARTS) p.set(`u_${k}`, look[k]); };
  // Where the ring and the slice are, each measured on its own so that the thin ring is as round as the slice.
  const n = 512;
  const mask = program(n, n, frag("mark"));
  mask.set("u_res", [n, n]);
  mask.set("u_pass", 1);
  shape(mask);
  mask.draw();
  const px = new Uint8Array(n * n * 4);
  mask.gl.readPixels(0, 0, n, n, mask.gl.RGBA, mask.gl.UNSIGNED_BYTE, px);
  const part = (channel) => depth(Uint8Array.from({ length: n * n }, (_, i) => px[i * 4 + channel] > 127), n);
  const [ring, slice] = [part(0), part(1)];
  const deep = ring.map((v, i) => Math.max(v, slice[i]));

  const p = program(size, size, frag("mark"));
  p.gl.clearColor(0, 0, 0, 0);
  p.gl.clear(p.gl.COLOR_BUFFER_BIT);
  p.set("u_res", [size, size]);
  p.set("u_pass", 0);
  p.set("u_cell", 1 / n);
  shape(p);
  for (const k of ["lo", "lo2", "hi"]) p.set(`u_${k}`, unit(look[k]));
  for (const k of ["bands", "angle", "phase", "pinch", "bend", "relief", "liquid", "seed", "spread", "soft", "gamma", "vivid", "rim"]) p.set(`u_${k}`, look[k]);
  p.field("u_depth", deep, n);
  p.draw();
  return p.canvas;
}

/**
 * The logo, `size` pixels square: the mark in liquid metal on a black tile,
 * with a hairline of light around the tile so it holds its edge on a dark toolbar.
 */
function logo(size, look) {
  const canvas = Object.assign(document.createElement("canvas"), { width: size, height: size });
  const ctx = canvas.getContext("2d");
  const radius = size * look.tileRadius;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(0, 0, size, size, radius);
  ctx.clip();
  // Black, lifted a little where the light comes from.
  const ground = ctx.createRadialGradient(size * 0.25, size * 0.1, 0, size * 0.25, size * 0.1, size * 1.1);
  ground.addColorStop(0, look.tile[0]);
  ground.addColorStop(1, look.tile[1]);
  ctx.fillStyle = ground;
  ctx.fillRect(0, 0, size, size);
  ctx.restore();

  const edge = ctx.createLinearGradient(0, 0, size, size);
  edge.addColorStop(0, "rgb(255 255 255 / 0.5)");
  edge.addColorStop(0.45, "rgb(255 255 255 / 0.1)");
  edge.addColorStop(1, "rgb(255 255 255 / 0.22)");
  ctx.lineWidth = size * 0.008;
  ctx.strokeStyle = edge;
  ctx.beginPath();
  ctx.roundRect(ctx.lineWidth / 2, ctx.lineWidth / 2, size - ctx.lineWidth, size - ctx.lineWidth, radius - ctx.lineWidth / 2);
  ctx.stroke();

  ctx.drawImage(mark(size, look.mark), 0, 0);
  return canvas;
}

/** Scales a canvas down in halves, which keeps fine edges that one big step would alias. */
function shrink(source, size) {
  let from = source;
  while (from.width / 2 >= size) from = to2d(from, from.width / 2, from.height / 2).canvas;
  return from.width === size ? from : to2d(from, size, size).canvas;
}

function to2d(source, w = source.width, h = source.height) {
  const canvas = Object.assign(document.createElement("canvas"), { width: w, height: h });
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(source, 0, 0, w, h);
  return ctx;
}

const lin = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const luminance = (r, g, b) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);

/** The darkest and lightest pixels, for the contrast checks. */
function extremes(ctx) {
  const { data } = ctx.getImageData(0, 0, ctx.canvas.width, ctx.canvas.height);
  let dark = null, light = null;
  for (let i = 0; i < data.length; i += 4) {
    const px = [data[i], data[i + 1], data[i + 2]];
    const l = luminance(...px);
    if (!dark || l < dark.l) dark = { l, px };
    if (!light || l > light.l) light = { l, px };
  }
  return { dark, light };
}

const RENDERERS = {
  /** Several marks side by side, for tuning by eye. */
  marks(job) {
    const canvas = Object.assign(document.createElement("canvas"), { width: job.size * job.looks.length, height: job.size });
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = job.ground ?? "#000";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    job.looks.forEach((look, i) => ctx.drawImage(shrink(mark(1024, look), job.size), i * job.size, 0));
    return { url: canvas.toDataURL("image/png") };
  },
  /** Several looks of any shader side by side, for tuning by eye: each is { shader, uniforms, clear }. Drawn at `from` and scaled to `width`. */
  shades(job) {
    const canvas = Object.assign(document.createElement("canvas"), { width: job.width * job.looks.length, height: job.height });
    const ctx = canvas.getContext("2d");
    if (job.ground) { ctx.fillStyle = job.ground; ctx.fillRect(0, 0, canvas.width, canvas.height); }
    const k = job.from ? job.from / job.width : 1;
    job.looks.forEach((look, i) => {
      const drawn = shade(job.width * k, job.height * k, look.shader, look.uniforms, look.clear);
      ctx.drawImage(k === 1 ? drawn : shrink(drawn, job.width), i * job.width, 0);
    });
    return { url: canvas.toDataURL("image/png") };
  },
  /** The logo as a PNG, `size` square with `padding` of clear space; drawn large and scaled down. */
  logo(job) {
    const canvas = Object.assign(document.createElement("canvas"), { width: job.size, height: job.size });
    const art = job.size - 2 * (job.padding ?? 0);
    const from = Math.max(1024, art);
    canvas.getContext("2d").drawImage(shrink(logo(from, job.look), art), job.padding ?? 0, job.padding ?? 0);
    return { url: canvas.toDataURL("image/png") };
  },
  /** Several logos side by side, for tuning by eye. */
  logos(job) {
    const canvas = Object.assign(document.createElement("canvas"), { width: job.size * job.looks.length, height: job.size });
    const ctx = canvas.getContext("2d");
    if (job.ground) { ctx.fillStyle = job.ground; ctx.fillRect(0, 0, canvas.width, canvas.height); }
    job.looks.forEach((look, i) => ctx.drawImage(shrink(logo(1024, look), job.size), i * job.size, 0));
    return { url: canvas.toDataURL("image/png") };
  },
  /** A backdrop: the sheet of liquid metal, with its darkest and lightest pixels for the contrast checks. */
  backdrop(job) {
    const ctx = to2d(shade(job.width, job.height, "sheet", job.look));
    return { url: ctx.canvas.toDataURL(job.type ?? "image/png", job.quality), ...extremes(ctx) };
  },
};

const out = {};
try {
  for (const [name, job] of Object.entries(JOBS)) out[name] = RENDERERS[job.kind](job);
} catch (error) {
  out.error = String(error && error.stack || error);
}
document.getElementById("out").textContent = JSON.stringify(out);
