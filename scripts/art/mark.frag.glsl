// The logo's mark in liquid metal: a ring and, inside it, the slice of time
// left. With u_pass 1 this only draws where the two parts are, for page.js
// to measure how deep inside its outline each point is (`depth` there); with
// u_pass 0 it takes that depth as the surface of a bead of mercury, which
// mirrors the studio in metal.glsl.
// #include noise.glsl
// #include metal.glsl
uniform vec2 u_res;
uniform float u_pass;
uniform sampler2D u_depth; // 0 at the outline … 1 at the deepest point of each part
uniform float u_cell;      // one cell of it, in widths
uniform float u_sweep;     // the slice, as a fraction of a turn clockwise from the top
uniform float u_radius;    // of the slice, as a fraction of the width
uniform float u_hub;       // radius of the hole in the middle (0 for none)
uniform float u_ring;      // radius of the ring's centre line
uniform float u_ringWidth;
uniform float u_round;     // corner radius of the slice
uniform vec3 u_lo;         // the metal's shade
uniform vec3 u_lo2;        // … towards the bottom right
uniform vec3 u_hi;         // its light
uniform float u_bands;     // how many times the room repeats across the mark
uniform float u_angle;     // the direction the bands run in, radians
uniform float u_phase;     // which part of the room the middle of the mark shows
uniform float u_pinch;     // how much the bands gather towards the outline: 1 not at all … 0 all the way
uniform float u_bend;      // how far the surface's tilt turns the reflection
uniform float u_relief;    // how tall the bead is
uniform float u_liquid;    // how far a slow ripple moves the reflection
uniform float u_seed;
uniform float u_spread;    // dispersion
uniform float u_soft;
uniform float u_gamma;
uniform float u_vivid;     // how strong the fringes' colours are
uniform float u_rim;       // the line of light around the outline

const float PI = 3.14159265;

// Inigo Quilez's pie: c is (sin, cos) of half the opening, which faces +y.
float pie(vec2 p, vec2 c, float r) {
  p.x = abs(p.x);
  float l = length(p) - r;
  float m = length(p - c * clamp(dot(p, c), 0.0, r));
  return max(l, m * sign(c.y * p.x - c.x * p.y));
}

/** Distance to the slice: negative inside. p is from the centre, y up, in widths. */
float slice(vec2 p) {
  float a = PI * u_sweep;
  vec2 q = vec2(p.x * cos(a) - p.y * sin(a), p.x * sin(a) + p.y * cos(a));
  return max(pie(q, vec2(sin(a), cos(a)), u_radius - u_round) - u_round, u_hub - length(p));
}

float ring(vec2 p) { return abs(length(p) - u_ring) - 0.5 * u_ringWidth; }

float deep(vec2 p) { return texture2D(u_depth, p + 0.5).r; }

/** The surface: over a strip, the square root of the depth is a half-round. */
float height(vec2 p) { return u_relief * sqrt(max(deep(p), 0.0) + 1e-4); }

void main() {
  vec2 p = (gl_FragCoord.xy - 0.5 * u_res) / u_res.x;
  float px = 1.0 / u_res.x;
  if (u_pass > 0.5) {
    gl_FragColor = vec4(step(ring(p), 0.0), step(slice(p), 0.0), 0.0, 1.0);
    return;
  }
  float alpha = smoothstep(px, -px, min(slice(p), ring(p)));
  if (alpha <= 0.0) { gl_FragColor = vec4(0.0); return; }

  float d = deep(p);
  float e = 1.5 * u_cell;
  vec2 slope = vec2(height(p + vec2(e, 0.0)) - height(p - vec2(e, 0.0)), height(p + vec2(0.0, e)) - height(p - vec2(0.0, e))) / (2.0 * e);
  vec3 n = normalize(vec3(-slope, 1.0));
  float tilt = 1.0 - n.z;

  vec2 along = vec2(cos(u_angle), sin(u_angle));
  float ripple = snoise(vec3(p * 2.2, u_seed));
  // Where this point looks: across the mark, gathered in towards the outline and pushed along by its tilt.
  float s = u_phase
    + u_bands * (dot(p, along) / (2.0 * u_ring)) * mix(u_pinch, 1.0, smoothstep(0.0, 1.0, d))
    + u_bend * dot(n.xy, along)
    + u_liquid * ripple * d;
  vec3 light = vivid(pow(mirror(s, u_spread * (0.4 + 0.6 * tilt), u_soft), vec3(u_gamma)), u_vivid);

  vec3 lo = mix(toLinear(u_lo), toLinear(u_lo2), smoothstep(-u_ring, u_ring, dot(p, vec2(0.7071, -0.7071))));
  vec3 col = mix(lo, toLinear(u_hi), light);
  col = mix(col, toLinear(u_hi), u_rim * pow(1.0 - d, 6.0));

  gl_FragColor = vec4(toSrgb(col), alpha);
}
