// Liquid metal, shared by the backdrop sheet (sheet.frag.glsl) and the logo
// (mark.frag.glsl).
//
// A mirror has no colour of its own: it shows the room. The room here is a
// photographer's studio reduced to one axis (`studio`): a long light that
// falls away slowly, then a thin strip light and a hard edge back to the
// start. Where on that axis a point of the surface looks is decided by how
// the surface tilts there, so the bands crowd together on a bend and stretch
// out on the flat.
//
// The rainbow fringes are dispersion: each wavelength looks a little further
// along the axis than the last, so wherever the room has a hard edge the
// colours cross it at different places.
//
// The idea of bending a banded light by a shape's depth map and splitting
// the colours comes from paper-design/liquid-logo; nothing here is its code
// (see README.md in this folder).
const float TAU = 6.28318530718;

vec3 toLinear(vec3 c) { return pow(c, vec3(2.2)); }
vec3 toSrgb(vec3 c) { return pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2)); }

float band(float p, float from, float to, float soft) {
  return smoothstep(from - soft, from + soft, p) * (1.0 - smoothstep(to - soft, to + soft, p));
}

/** How bright the room is at `s` along its axis (it repeats every 1), 0 to 1. `soft` blurs its edges. */
float studio(float s, float soft) {
  float p = fract(s);
  float light = 1.0 - smoothstep(0.02, 0.7, p);                 // the long light, falling away
  light = mix(light, 1.0, band(p, 0.76, 0.83, soft));           // a strip light in the dark
  light = mix(light, 1.0, smoothstep(0.95 - soft, 0.985, p));   // the hard edge back to the long light
  return light;
}

/** The colour of the wavelength at `t`, 0 red to 1 violet. The seven of them (see `mirror`) add up to white. */
vec3 wavelength(float t) {
  return max(vec3(1.0 - abs(t - 0.12) * 2.6, 1.0 - abs(t - 0.5) * 2.9, 1.0 - abs(t - 0.88) * 2.6), 0.0);
}

/** The room as the metal shows it: `spread` is how far red and violet look to either side of green. */
vec3 mirror(float s, float spread, float soft) {
  vec3 sum = vec3(0.0), weight = vec3(0.0);
  for (int i = 0; i < 7; i++) {
    float t = float(i) / 6.0;
    vec3 w = wavelength(t);
    sum += w * studio(s + spread * (1.0 - 2.0 * t), soft);
    weight += w;
  }
  return sum / weight;
}

/** `c` with its colour turned up (k above 1) or down, keeping how light it is. */
vec3 vivid(vec3 c, float k) {
  return max(mix(vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), c, k), 0.0);
}

/** A thin film's colour at `t`: oil on water. */
vec3 film(float t) {
  return 0.5 + 0.5 * cos(TAU * (t + vec3(0.0, 0.33, 0.67)));
}
