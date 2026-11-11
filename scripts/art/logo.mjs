// How the logo looks at the sizes where there's room for it: the Sweep mark's
// geometry (src/lib/drawIcon.ts) as a bead of liquid metal on a black tile
// (mark.frag.glsl). The 16 and 32px icons and the live toolbar icon stay
// flat: none of this survives at that size.
import { GEOMETRY, TILE } from "../../src/lib/drawIcon.ts";
import { RESTING_SWEEP } from "../../src/lib/toolbarIcon.ts";

export const LOGO = {
  tileRadius: GEOMETRY.tileRadius,
  tile: TILE,
  mark: {
    sweep: RESTING_SWEEP,
    radius: GEOMETRY.wedge,
    hub: 0,
    ring: GEOMETRY.ring,
    ringWidth: GEOMETRY.ringWidth,
    round: GEOMETRY.round,
    // The metal: near-black with a breath of blue, to white.
    lo: [10, 10, 14],
    lo2: [26, 26, 38],
    hi: [250, 250, 255],
    // The room's light runs up and to the right, a little over once across the mark;
    // the phase puts its hard edge, where the colours part, through the slice.
    bands: 1.2,
    angle: 0.95,
    phase: 0.75,
    pinch: 0.5,
    bend: 0.25,
    relief: 0.05,
    liquid: 0.12,
    seed: 3,
    spread: 0.08,
    soft: 0.04,
    gamma: 1,
    vivid: 1.6,
    rim: 0.6,
  },
};
