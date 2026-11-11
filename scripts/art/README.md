# Build-time art

Shaders and a small harness that draw Countdown's backdrops and logo. They run
in headless Chrome when you run `npm run backdrops` or `npm run icons`; the
results are the images in `public/backdrops/`, `public/icons/` and
`store-assets/`. None of this code ships in the extension.

| File | What it is |
| --- | --- |
| `chrome.mjs` | Runs drawing jobs in headless Chrome (software WebGL, so every machine draws the same pixels) and returns the images. |
| `page.js` | The page Chrome loads: compiles the shaders, measures the logo's depth map, composes the logo, encodes PNG and WebP. |
| `metal.glsl` | Liquid metal: the studio a mirror surface reflects, and the dispersion that splits its edges into colours. Shared by the two shaders below. |
| `sheet.frag.glsl` | The backdrop: a folded sheet of that metal, one per theme and mode. |
| `mark.frag.glsl` | The logo: the ring and the slice of time left, as a bead of that metal. |
| `noise.glsl` | 3D simplex noise, used by both. |
| `logo.mjs` | The logo's look: its geometry and the settings of `mark.frag.glsl`. |
| `color.mjs` | Colour arithmetic for the contrast checks in `scripts/make-backdrops.mjs`. |

## Where the techniques come from

- **Liquid metal.** The idea is the one behind
  [paper-design/liquid-logo](https://github.com/paper-design/liquid-logo): find
  how deep inside its outline each point of a shape is (a depth map, solved as
  a Poisson problem), treat that as the height of a surface, let the surface's
  tilt bend a banded light, and read red, green and blue a little apart so the
  bands' edges split into colours. That project is under the PolyForm Shield
  licence 1.0.0, which is not an open-source licence, so **none of its code is
  here**: `metal.glsl`, `mark.frag.glsl`, `sheet.frag.glsl` and the depth
  solver in `page.js` are written from scratch for Countdown, with their own
  light (a one-axis photographer's studio), their own dispersion and their own
  solver. It is credited as the inspiration only.
- **Pie-slice distance.** `pie()` in `mark.frag.glsl` is Inigo Quilez's
  `sdPie` from [2D distance functions](https://iquilezles.org/articles/distfunctions2d/), MIT licence.
- **Noise.** `noise.glsl` is Ian McEwan and Stefan Gustavson's
  [webgl-noise](https://github.com/ashima/webgl-noise) (Ashima Arts), MIT licence.
- **Lens.** The glass that bends the page behind the header and menus is not
  here but in `src/lib/lens.ts`; it follows the approach of
  [liquid-glass-js](https://github.com/dashersw/liquid-glass-js) by Armagan
  Amcalar (MIT) with an SVG displacement map in place of its WebGL pass, and
  includes none of its code.

## Licences

webgl-noise (`noise.glsl`):

```
Copyright (C) 2011 by Ashima Arts (Simplex noise)
Copyright (C) 2011-2016 by Stefan Gustavson (Classic noise and others)

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.
```

Inigo Quilez's distance functions are published under the same MIT terms,
copyright © Inigo Quilez.
