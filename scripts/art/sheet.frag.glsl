// The backdrop: a sheet of liquid metal. A noise height field, pulled long
// in one direction so it folds like poured metal, mirrors the studio in
// metal.glsl. Its shade runs from `lo` (two colours, across the sheet) to
// `hi`; `film` lays a thin-film sheen over it (the Holo theme).
// #include noise.glsl
// #include metal.glsl
uniform vec2 u_res;
uniform vec3 u_c1;         // the shade at one side of the sheet
uniform vec3 u_c2;         // … and at the other
uniform vec3 u_c3;         // a third colour, caught in the mid-tones
uniform vec3 u_hi;         // the light
uniform float u_seed;
uniform float u_density;   // how many folds
uniform float u_stretch;   // how long the folds are pulled, 1 round … 0.2 long
uniform float u_grain;     // the direction they're pulled in, radians
uniform float u_warp;      // how far the sheet is stirred
uniform float u_rot;
uniform float u_span;
uniform vec2 u_shift;
uniform float u_bands;     // how many times the room repeats over the sheet's height
uniform float u_lean;      // how much the slope, rather than the height, decides the reflection
uniform float u_spread;    // dispersion
uniform float u_soft;      // blur of the room's edges
uniform float u_gamma;     // below 1 a brighter sheet, above 1 a darker one
uniform float u_third;
uniform float u_vivid;     // how strong the fringes' colours are
uniform float u_film;      // strength of the thin-film sheen
uniform float u_filmRate;  // how fast its colour turns

mat2 turn(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }

float height(vec2 p) {
  vec2 stir = vec2(snoise(vec3(0.6 * p, u_seed)), snoise(vec3(0.6 * p + 31.7, u_seed + 9.0)));
  vec2 q = turn(u_grain) * (p + u_warp * stir);
  q.x *= u_stretch;
  return snoise(vec3(q * u_density, u_seed + 4.0)) + 0.3 * snoise(vec3(q * u_density * 2.1 + 5.0, u_seed + 11.0));
}

void main() {
  vec2 uv = (gl_FragCoord.xy - 0.5 * u_res) / min(u_res.x, u_res.y);
  vec2 p = turn(u_rot) * uv * u_span + u_shift;

  float h = height(p);
  float e = 0.004 * u_span;
  vec2 slope = vec2(height(p + vec2(e, 0.0)) - height(p - vec2(e, 0.0)), height(p + vec2(0.0, e)) - height(p - vec2(0.0, e))) / (2.0 * e);
  vec3 n = normalize(vec3(-slope, 1.0));

  float s = u_bands * h + u_lean * dot(n.xy, vec2(0.6, 0.8));
  float steep = length(slope);
  vec3 light = vivid(pow(mirror(s, u_spread * (0.5 + 0.5 * steep), u_soft), vec3(u_gamma)), u_vivid);

  float across = (p.x - u_shift.x) / u_span + 0.25 * h;
  vec3 lo = mix(toLinear(u_c1), toLinear(u_c2), smoothstep(-0.55, 0.55, across));
  vec3 col = mix(lo, toLinear(u_hi), light);
  float mid = 4.0 * light.g * (1.0 - light.g);
  col = mix(col, toLinear(u_c3), u_third * mid);
  // The film tints without changing how light a point is, so the text checks hold.
  vec3 sheen = film(u_filmRate * (h + 0.6 * across) + 0.15 * n.x);
  vec3 pastel = mix(vec3(1.0), sheen, u_film);
  col *= pastel / dot(pastel, vec3(0.2126, 0.7152, 0.0722));

  gl_FragColor = vec4(toSrgb(col), 1.0);
}
