# Countdown design system

This document describes the visual language of Countdown so it can be rebuilt in Figma (or any tool) and kept in sync with the code. Every value here lives in [`src/styles/tokens.css`](src/styles/tokens.css); components reference tokens only, never raw values.

**Figma setup:** create one variable collection, *Countdown*, with two modes, **Light** and **Dark**. Each `--color-*` / `--glass-*` row below becomes a color variable with a value per mode; type, spacing, radius and size rows become number variables (single mode). Name variables after the token without the leading dashes (e.g. `color/text-muted`).

## Principles

- **Liquid chrome.** The look is polished metal and glass under studio light: black, silver, and colour only where light parts at an edge. Each colour theme is a metal.
- **Three materials, each with one job.** The backdrop is a folded sheet of the theme's metal. Tiles and menus are glass over it. The countdown box is black chrome, the same in light and dark mode, with its number in metal: it is what you see first.
- **Colour is a glint, not a fill.** It shows in the countdown number, the rim of its box, the one filled button and the fringe of the backdrop's folds. Tags, tiles and menus stay plain glass. Red is kept for Overdue and destructive actions.
- **Every state has a shape, not just a color.** Overdue items also move to their own section and say "Overdue"; selected tiles get a ring and a checked box.
- **Motion explains change** (things slide in from where they come from) and is short; with *Reduce motion* it is removed, never required.

## Color

Semantic tokens, written once as `light-dark(<light>, <dark>)`. Light/dark follows the system unless the user picks a theme in the header.

### Text

| Token | Light | Dark | Use |
|---|---|---|---|
| `color-text` | `#1b1c1f` | `#eceef2` | Titles, body text |
| `color-text-muted` | `#474b54` | `#b9bcc4` | Dates, secondary labels |
| `color-text-subtle` | `#50545d` | `#a9adb6` | Meta lines, hints, placeholders |
| `color-text-disabled` | `#8b8f98` | `#6e727a` | Disabled controls (exempt from contrast rules) |

### Colour themes (palettes)

Seven themes, chosen in the Appearance menu; six are metals and Clear is Chrome's colours on solid surfaces. Each sets a handful of primitives in `tokens.css` (`--p-accent-*`, `--p-grad-1-*` and `--p-grad-2-*` for the metal's light and shade, `--p-bg-*`, and `--p-danger-*` where it differs) and its two backdrops (`--backdrop-l`, `--backdrop-d`); everything else is derived. [`src/lib/palettes.ts`](src/lib/palettes.ts) carries the same colours for code that can't read CSS, plus each theme's `sheet` (the three colours its backdrop is baked from) and `film`. Values below are light / dark.

| Theme | Accent | Metal (light → shade) | Backdrop tint | Lowest text contrast | Button text | Notes |
|---|---|---|---|---|---|---|
| Chrome (default) | `#3a4358` / `#d3d9e6` | `#6a7082 → #16181f` / `#ffffff → #9aa1b3` | 0.30 / 0.24 | 4.91 / 5.10 | 4.9 / 7.4 | Silver on black; no hue of its own |
| Holo | `#6a3fc8` / `#cdbcff` | `#6f5ad8 → #a8348f` / `#d9f2ff → #d6a8ff` | 0.44 / 0.24 | 4.73 / 5.07 | 5.1 / 9.9 | Film 0.38: the colours of oil on water across the sheet |
| Rose | `#a02278` / `#ffb0de` | `#bf3c74 → #6d1740` / `#fff0f5 → #f296ba` | 0.44 / 0.24 | 4.94 / 5.13 | 5.1 / 8.9 | Film 0.14 |
| Ember | `#a34408` / `#ffb98a` | `#b9501a → #5e2506` / `#fff0e0 → #f3a064` | 0.44 / 0.30 | 4.89 / 4.75 | 5.0 / 9.1 | Copper. Overdue moves to crimson `#a3124f` / `#ff9dbc` |
| Cobalt | `#2548c2` / `#a9bfff` | `#3d60d6 → #142672` / `#eef3ff → #8ea8f6` | 0.44 / 0.30 | 4.89 / 4.87 | 5.5 / 8.3 | |
| Jade | `#1d6947` / `#9be0bd` | `#28795a → #0c3b29` / `#eafaf1 → #7fcfa8` | 0.60 / 0.24 | 4.74 / 5.09 | 5.3 / 10.4 | |
| Clear | Chrome's | Chrome's | none | solid surfaces | 4.9 / 7.4 | Solid surfaces, no backdrop, no lens |

"Button text" is `color-on-accent` on whichever end of the metal it reads worst on. Themes from before 1.6.0 map to the metal nearest them (`paletteId()`): Indigo and Graphite to Chrome, Lagoon to Cobalt, Fern to Jade, Orchid to Holo, Dune to Ember.

Rules a new theme must pass: `npm run backdrops` bakes its backdrops and passes (it fits each backdrop's tint to the text, and fails if no tint keeps every pair in [Contrast](#contrast) at 4.5:1); on-accent text on both stops of the metal ≥ 4.5:1; its dark accent ≥ 4.5:1 on the black countdown tile; the light/dark accent on the opposite mode's toast (the Undo link) ≥ 4.5:1; and the accent hue well away from the danger red, or the theme moves danger instead (as Ember does). `tests/palettes.test.ts` checks the three text pairs and that `tokens.css` and `palettes.ts` agree; the hue is a judgement. Rejected: red accents (they compete with Overdue) and yellow (can't reach contrast in light mode without turning brown).

### Accent, danger, focus

Chrome's values; the other themes swap the accent.

| Token | Light | Dark | Use |
|---|---|---|---|
| `color-accent` | `#3a4358` | `#d3d9e6` | Links, quiet buttons, selection; the countdown number (always the dark value: its tile is black) |
| `color-accent-hover` | accent + 18% black | accent + 25% white | Hover on accent text |
| `color-accent-edge` | accent @ 30% | accent @ 32% | Accent hairlines (import badge, candidate tiles) |
| `color-accent-subtle` | accent @ 10% | accent @ 14% | Chips, selected tiles, calendar events, the completed check's box |
| `color-accent-subtle-hover` | accent @ 16% | accent @ 22% | Hover on subtle accent |
| `color-on-accent` | `#ffffff` | `#0d0f1a` | Text and icons on the metal |
| `color-danger` | `#b3261f` | `#ff9d94` | "Overdue", Remove, errors |
| `color-danger-hover` | danger + 18% black | danger + 25% white | Hover on danger text |
| `color-danger-subtle` | danger @ 10% | danger @ 14% | Overdue box tint, error banners |
| `color-focus` | = accent | = accent | Focus ring |

### Categories

Eight colours for user categories. Each has a text colour (`--cat-<name>`: the countdown number, the dot, calendar events) and a 10% (light) / 14% (dark) tint of it (`--cat-<name>-subtle`). A `.category--<name>` class sets `--cat` and `--cat-subtle`, and everything inside picks them up. The palette is fixed so every option passes AA; a free picker couldn't promise that.

| Name | Light | Dark | Lowest on glass (light / dark) | On the black tile |
|---|---|---|---|---|
| indigo | `#3451d1` | `#a3b2ff` | 5.05 / 5.02 | 6.75 |
| violet | `#7438c4` | `#c8a8ff` | 5.23 / 5.09 | 6.84 |
| pink | `#a0225e` | `#ff9fcd` | 5.57 / 5.33 | 7.23 |
| orange | `#954300` | `#ffb277` | 5.27 / 5.60 | 7.74 |
| amber | `#735400` | `#f0cc62` | 5.45 / 6.24 | 8.81 |
| green | `#22672e` | `#90d89c` | 5.37 / 5.83 | 8.13 |
| teal | `#09616b` | `#80d4de` | 5.53 / 5.82 | 8.07 |
| slate | `#4c5666` | `#b9c2cf` | 5.77 / 5.50 | 7.61 |

"On glass" is measured by `npm run backdrops -- --report`: the lowest of the colour as text on a tile (resting and hovered) and on its own tint as a calendar event, over the worst pixel of all twelve backdrops. "On the black tile" is the dark colour as a countdown number on the lightest stop of `chrome-tile`, checked by `tests/palettes.test.ts`. A row's category shows in its countdown number and its section's dot; tiles carry no stripe. New categories take the first colour not already in use.

### Neutrals

| Token | Light | Dark | Use |
|---|---|---|---|
| `color-bg` | `#edeef2` | `#09090c` | Page background (under the backdrop); each theme has its own |
| `color-border` | `#141828` @ 8% | `#ffffff` @ 8% | Hairlines, input borders |
| `color-border-strong` | `#141828` @ 16% | `#ffffff` @ 16% | Hovered borders, drop zone dash, the switch's track |
| `color-surface-hover` | `#141828` @ 5% | `#ffffff` @ 7% | Hover on icon buttons and toggles |
| `color-surface-sunken` | `#141828` @ 4.5% | `#ffffff` @ 5% | Segmented control track, muted badges |
| `color-field` | `#ffffff` @ 70% | `#ffffff` @ 5% | Inputs and controls sitting on glass |
| `color-field-strong` | `#ffffff` | `#ffffff` @ 14% | Selected segment |
| `color-inverse-bg` | `#1b1c21` @ 90% | `#eceef2` @ 94% | Toast and tooltip |
| `color-inverse-text` | `#f4f5f7` | `#15161a` | Text on inverse surfaces |
| `color-accent-inverse` | the dark accent | the light accent | Toast "Undo" |

### Metal

What is filled is metal. There are two kinds: the theme's metal, on controls, and black chrome, on the countdown box.

| Token | Value | Use |
|---|---|---|
| `metal-light`, `metal-shade` | The theme's pair: Chrome `#6a7082`, `#16181f` / `#ffffff`, `#9aa1b3` | The two ends of the metal |
| `gradient-accent` | `linear-gradient(172deg, light 4%, shade 58%, light 100%)` | New item, primary buttons, the switch when on, the completion check, the selected calendar day, chosen weekdays, Now. Light, shade, light: how a polished bar shows the room |
| `metal-rim` | inset 0 1 0 `#ffffff` @ 38% / 90% + inset 0 −1 0 black @ 35% / 20% | A line of light above and of shade below every metal control |
| `chrome-tile` | `linear-gradient(156deg, #2b2d38 0%, #0d0d11 40%, #050506 60%, #1d1e27 100%)` | The countdown box. Black in both modes |
| `chrome-tile-dim` | `linear-gradient(156deg, #202128 0%, #121216 100%)` | The box once its time has passed, or the item is done: matte |
| `chrome-iris` | 140°: `#a8e6ff` → white @ 28% → `#ffb680` → white @ 16% → `#cdb6ff` | The box's 1px rim: the colours that part at the edge of a bead of metal |
| `chrome-edge` | `#ffffff` @ 16% | The rim of a matte box |
| `gradient-text` | `linear-gradient(180deg, #ffffff 24%, currentColor 66%, currentColor mixed 28% towards white 100%)` | The countdown number, clipped to its glyphs: white running into its colour and out again |

- **Light mode has dark metal under white text; dark mode has bright metal under near-black text** (`color-on-accent`). The text is checked on both ends of the metal; everything between is a mix of the two.
- **The countdown box declares `color-scheme: dark`**, so everything on it (the accent, a category's colour, muted text, Overdue red) resolves to its dark-mode value in either mode. The number's metal is never darker than that colour, which is what the contrast check uses.
- **The rim is a second background.** `background: <fill> padding-box, var(--chrome-iris) border-box` with a transparent 1px border paints the rim without an extra element. Only the last layer of a `background` may be a plain colour; anything above it is wrapped in a `linear-gradient()`. A colour anywhere else makes the whole declaration invalid and the surface silently loses its fill; `tests/palettes.test.ts` ("layered backgrounds") reads the stylesheets for it.

In Figma: a linear gradient fill at 172° for the metal, two inner shadows for its rim; a gradient stroke for the iris.

### Glass material

One material in two weights, over the backdrop. Nothing has a drawn outline: a bright rim and a soft shadow give each surface its edge.

| Weight | Where | Recipe |
|---|---|---|
| **Tile** | Tiles, the calendar's card, the editor, sheets | Fill + `glass-blur` + 1px `glass-edge` border + `glass-highlight` + `shadow-tile` (`shadow-raised` for the editor) |
| **Lens** | What floats over the list: the header's bar and every popover (menus, pickers, Appearance, event details, quick create) | Fill + the lens filter + `lens-rim` + `shadow-tile` (bar) or `shadow-raised` (popovers) |

| Token | Light | Dark |
|---|---|---|
| `glass-fill` (tiles) | `#ffffff` @ 50% | `#1c1e23` @ 50% |
| `glass-fill-hover` (hover) | `#ffffff` @ 68% | `#2c2f37` @ 60% |
| `glass-fill-muted` (past, completed, duplicates) | `#ffffff` @ 30% | `#1c1e23` @ 30% |
| `glass-fill-strong` (editor, popovers, sheet, the header's bar; under a selected tile's tint) | `#ffffff` @ 80% | `#181a1f` @ 82% |
| `glass-edge` (1px border) | `#ffffff` @ 60% | `#ffffff` @ 9% |
| `glass-highlight` (the rim) | inset 0 1 0 `#ffffff` @ 90% + inset 0 −1 0 `#ffffff` @ 25% | inset 0 1 0 `#ffffff` @ 13% + inset 0 −1 0 black @ 18% |
| `glass-blur` (backdrop filter) | blur 24px, saturation 170% | same |
| `lens-blur` (the lens's fallback) | blur 14px, saturation 170% | same |
| `lens-rim` | inset 0 1 0 `#ffffff` @ 95% + inset 0 −1 0 `#ffffff` @ 45% + inset 0 0 0 1 `#ffffff` @ 32% | `#ffffff` @ 24% / 7% / 7% |

In Figma: Background blur 24, layer fill as above, inner shadows for the rim. The lens can't be drawn natively there; use Background blur 14 and the `lens-rim` shadows.

**The lens** ([`src/lib/lens.ts`](src/lib/lens.ts)) is what makes a floating surface read as a thick piece of glass: its rim bends the page behind it inward, hardest at the very edge, and its middle is frosted. It is an SVG filter used as the element's `backdrop-filter`, so Chrome's compositor does the work and no script runs while the page scrolls.

- A displacement map is drawn once per size (and cached): for each pixel, the signed distance to the rounded rectangle gives a direction (red, green) and a quarter-round bevel gives how far to reach; blue says how frosted the pixel is.
- The filter: `feImage` (the map) → `feDisplacementMap` (the bent rim) + `feGaussianBlur` masked by the map's blue channel (the frosted middle) → `feMerge`, then `saturate(170%)`.
- Settings: `bezel` (rim width, kept within the corner radius), `depth` (how far the edge reaches), `frost` (blur of the middle). Popovers use 12 / 30 / 14px; the header's bar 16 / 34 / 10px.
- The header's bar is a full-radius capsule inset in the sticky header. Black countdown boxes pass under it in light mode and bright "Now" beads in dark mode, so it takes the strongest fill: the unit label stays readable over either (a test checks both). Under it, a strip with an 8px blur fades out downward, so rows soften as they pass beneath instead of meeting a line.
- Fallbacks: until the map has decoded, and where `backdrop-filter: url()` isn't supported, the surface is plain frosted glass (`lens-blur`). The Clear theme and **Reduce transparency** turn the lens off.

With **Reduce transparency** on, and in the Clear theme, fills become solid (`#ffffff` / `#1d1f27`), blur is removed and surfaces get a 0.5px `color-border-strong` ring (`glass-ring`) in place of the rim's contrast against the page. The countdown box is opaque already and doesn't change.

### Backdrop

| Token | Value |
|---|---|
| `backdrop` | A folded sheet of the theme's metal, one image per theme and mode (`public/backdrops/<theme>-<light\|dark>.webp`, 720×1280, 18–23 KB each), fixed to the panel and scaled to cover it. A light sheet is mostly light with folds of shade; a dark one is black with folds of light. `grain`, a fine SVG noise, lies over it in soft light so its long ramps don't band. Clear has none. |

**How the backdrops are made** (`npm run backdrops`, [`scripts/make-backdrops.mjs`](scripts/make-backdrops.mjs)). Each is drawn by one fragment shader ([`scripts/art/sheet.frag.glsl`](scripts/art/sheet.frag.glsl)) in headless Chrome with software WebGL, so every machine bakes the same pixels:

- A sheet is folded by simplex noise. Its tilt at each point bends a banded light (a photographer's studio on one axis, in [`metal.glsl`](scripts/art/metal.glsl)), which is what makes a surface read as a mirror and not as a gradient. Red, green and blue are read a little apart, so the edges of the bands split into colours.
- Colour comes from the theme's `sheet`: its shade at one side, its shade at the other, and its light on the bands. Holo and Rose add `film`, a thin-film sheen whose hue turns with the surface's tilt.
- Every theme shares one form (`FORM`: the same seed, folds, rotation and crop), so switching themes changes the metal and nothing else.
- **The tint is fitted to the text.** A light sheet's shade is taken from white by the tint; a dark sheet's light is taken from its shade. For each backdrop the script tries tints from the strongest down and keeps the first where every pair under [Contrast](#contrast) holds 4.6:1 on the backdrop's worst pixel (the margin over 4.5 covers WebP and the grain). The chosen tints are in the theme table above. It fails if no tint passes, so a text colour or fill that would break contrast can't be baked in.

**The logo** is the same metal ([`scripts/art/mark.frag.glsl`](scripts/art/mark.frag.glsl), `npm run icons`): a depth map of the mark (how far inside its outline each point is) becomes the height of a bead, and the bead reflects the same studio. The store images' grounds are the sheet again, drawn at each image's size by [`store-assets/render.mjs`](store-assets/render.mjs).

Nothing is drawn at run time: the shaders, the harness and Chrome stay in `scripts/` and never ship. [`scripts/art/README.md`](scripts/art/README.md) says where each technique comes from and under what licence.

### Contrast

All text pairs meet WCAG 2.2 AA (4.5:1). The ones that depend on the backdrop are computed, not eyeballed, by `npm run backdrops` against the darkest (light mode) or lightest (dark mode) pixel of each baked backdrop, after the glass's 170% saturation and under its fill:

- subtle text on the bare backdrop, and muted text on the header's bar;
- subtle text, the accent, the danger colour and all eight category colours on a tile, resting and hovered;
- subtle text and the accent on a selected tile;
- the accent and each category colour on its own tint as a calendar event, resting and hovered.

Lowest across all twelve backdrops (light / dark): subtle text 4.73 / 4.75, muted text 6.37 / 6.42, the danger colour 5.22 / 6.18, and the accents: Chrome 7.63 / 6.77, Holo 5.17 / 5.81, Rose 5.42 / 5.94, Ember 4.89 / 5.84, Cobalt 5.85 / 5.50, Jade 5.18 / 6.34. `npm run backdrops -- --report` prints the lowest for every colour. Change a text colour, a fill, a tint or a sheet: run it again.

The pairs that don't depend on the backdrop are unit tests (`tests/palettes.test.ts`):

- countdown numbers on the black tile, bright and matte: the seven accents 7.55 to 9.67, the eight category colours 6.75 to 8.81, muted text (Started, Ended) 7.20;
- "Overdue" on its red tile: 6.10 (6.23 in Ember);
- button text on both ends of every theme's metal: 4.9 or better in light mode, 7.4 or better in dark;
- "Now" in near-black on each category's colour;
- the unit label on the header's bar with a black box, or a bright one, passing beneath;
- the toast's Undo link: 6.96 or better in light mode, 4.69 (Ember) or better in dark.

axe can't measure text over an image or gradient-filled text and reports those as needing review, which is why these are computed here instead.

Minimum interactive target: 24×24 (WCAG 2.2 SC 2.5.8).

## Typography

Two variable fonts, bundled with the extension (`@fontsource-variable/*`, both under the SIL Open Font License); nothing is fetched at run time.

| Token | Face | Use |
|---|---|---|
| `font-display` | Unbounded | Countdown numbers, headings (sheets, Appearance, the calendar's range and month titles, the empty state), the header's unit label. Wide and round, like the logo's ring |
| `font-sans` | Instrument Sans | Everything else: titles, dates, labels, inputs, and the words that replace a number in a countdown box ("Now", "Started", "Ended") |

| Token | Size / line | Use |
|---|---|---|
| `text-xs` | 11 / 16 | Tags, badges, the unit under a number |
| `text-sm` | 12 / 16 | Meta lines, dates, tooltips |
| `text-base` | 14 / 20 | Body, titles, inputs |
| `text-md` | 16 / 24 | Editor title |
| `text-lg` | 20 / 24 | Countdown numbers (semibold, −0.03em, tabular figures) |
| `text-xl` | 24 / 32 | Empty-state heading |

Weights: 400, 500, 600. Sizes are in `rem`. The display face is wide, so it is set a size smaller than a text face would be in the same place: the unit label is 10px (9px under 360px) so "Seconds" fits the 60px column of a narrow panel, and countdown numbers cap their size to their box (see [Accessibility](#accessibility)).

## Elevation

| Token | Light | Dark |
|---|---|---|
| `shadow-tile` | 0 1 2 `#141828`@6% + 0 10 24 −18 `#141828`@35% | 0 1 2 black@30% + 0 10 24 −18 black@70% |
| `shadow-raised` | 0 2 6 `#141828`@6% + 0 16 40 −12 `#141828`@28% | 0 2 6 black@30% + 0 16 40 −12 black@65% |

Floating layers (calendar, time list, tooltip) render in the browser's top layer, above everything.

## Layout

- Panel width ~360px; everything works from **320px** (Chrome's minimum side-panel width). Under 360px the countdown column narrows to 60px and tile padding to 12px.
- Page padding 16px; rows 8px apart.
- Each row is a three-column grid: **[selection checkbox 0→24px] [countdown 72px] [tile, flexible]**, 8px gaps. The header uses the same grid so the unit label sits exactly above the countdown column and Select all above the checkboxes.
- The header is sticky and frosted. Bottom sections (Overdue, Completed) follow the upcoming list. The bottom sheet overlays the bottom of the panel; the list gains bottom padding equal to the sheet's height.

## Components

| Component | Anatomy | States |
|---|---|---|
| **Header** | Select-all (selection mode) · unit label · New item, Import, Export, Appearance | Unit label cycles Days → Hours → Minutes → Seconds; Import/Export pressed while their sheet is open; New item disabled in selection mode |
| **Appearance menu** | Popover from the palette button: title · Mode (three-way segmented: "System (light)", Light, Dark) · Colour (seven 28px swatches, native radios) · "Time left on toolbar icon" switch with a hint · "Reminders" switch with a hint and, once on, the default Remind me fields for Deadlines and Events · "Sync with your other computers" switch with a live status line ("Saved to Chrome on this computer at 3:05 PM", "Checking Chrome sync…", or what's wrong) and, for 30 days after the first sync, a quiet "Restore this computer's list from before sync" | Swatch: a disc of the theme's metal (light, shade, light) with a check in its on-accent colour; Clear is a solid disc ringed in its accent; selected gets a 2px gap and a muted ring. Changes cross-fade the panel |
| **Switch** | Checkbox with `role="switch"` drawn as a 36×22 track and 16px knob (Chrome has no native switch yet) | Off: strong border colour, white knob · On: the theme's metal, knob in on-accent colour, slides 14px · Forced colors: system colours |
| **Logo and toolbar icon** | The Sweep mark: a ring and, inside it, a slice for the time left, in the theme's metal on a black tile (corner radius 27% of its width). From 48px up it is liquid metal, rendered at build time (`npm run icons`); at 16 and 32px it is drawn flat from the same geometry ([`src/lib/drawIcon.ts`](src/lib/drawIcon.ts)), with the ring and slice a little heavier than to scale, and the service worker redraws it live | The tile is black in both of Chrome's modes; the metal is the theme's dark-mode pair · slice = share of time left · badge in the accent colour |
| **Countdown box** | Black chrome (`chrome-tile`) with a 1px `chrome-iris` rim and a line of light along its top; the number in Unbounded, filled with `gradient-text` in the accent or the category's colour; in list rows it's a button | Normal · pressed (scale 0.97) · own unit (small uppercase unit label under the number, `text-xs` semibold) · long (17px) · `<1` · Now (a bright bead of the theme's metal, or of the category's colour, saying "Now" in on-accent text; tooltip says when it ends) · Overdue (red number, red tint over the matte tile, red rim) · Started (muted number) · Ended / Completed (matte tile, plain edge; Ended in the text face) · Completing (fills with the metal, check draws, sparks) |
| **Tile** | Title · Due/Starts tag · date or time range ("12:30 – 2:00 PM", kept on one line with no-break spaces) · location (pin icon, muted) · notes (one line) · meta line (repeat rule, Import badge) | Default · hover (`glass-fill-hover`) · pressed (scale 0.99) · past/completed (`glass-fill-muted`, muted title) · selected (accent tint + 1.5px accent ring) · import candidate (accent hairline) · duplicate (muted, subtle text, "Already added") |
| **Stack** | Tile + up to two peeking layers (7px steps, 94% / 88% width) | Closed · open (full-row stack editor: Time – End time for every occurrence; Location for every occurrence; occurrence rows with checkbox, title, date · time · relative time, Edit / Complete / Remove) |
| **Editor** | Title (+ "Rename: All upcoming / Only this one" for an occurrence of a series, + numbering row) · Due/Starts · date · time · Ends (events: "Ends" label, duration, remove; end date and time below) or "Add end time" · repeat · location (pin icon) · notes · Complete / Remove | Opens with a 200ms fade-scale; saves on Escape, Enter in the title or location, or click outside |
| **Date picker** | Field button → popover: month header, 7×6 grid, "Or type a date" field | Today ringed · selected filled with the theme's metal · outside days subtle · disabled days (multi-date) greyed · error under the field |
| **Multi-date picker** | Date chips (×) · "Add or remove dates" → same calendar, multi-select, count, typed add, Done | Click toggles, Shift-click adds a range |
| **Time field** | Clock icon + text input (combobox) → 15-minute listbox | Active option accent-tinted; invalid input red ring + message |
| **Repeat** | Repeat select · (Weekly on… → 7 weekday toggles) · (Custom dates → multi-date picker) · Ends select (+ count or date) | Weekday toggles: pressed = the theme's metal |
| **Title numbering** | "# Number each occurrence" pill → "Numbered from [n]" + stop | An inline preview of the next three titles appears only where no occurrence list is shown |
| **Occurrence preview** | Bordered list: count heading, then rows of title (full width) over date | Up to 50 rows (next 10 if endless); scrolls past 200px |
| **Bottom sheet** | Grabber · title + count · content · Cancel / primary | Slides up 240ms, down on exit |
| **Export sheet** | 2×2 actions: Google Calendar, Download .ics, **Move to category** (chevron; opens a menu of categories and Other; only when categories exist), Remove (red; spans the row when it's the odd one out) · note after an action | Actions disabled until something is selected |
| **Import sheet** | Drop zone (dashed) · link field + Fetch + hint · or summary (source, counts, Change) | Drop zone accent when a file is dragged over · loading spinner · red error banner |
| **Category section** | Header: chevron · dot (`--cat`, 2px `--cat-subtle` halo) · name · count (collapsed: "· next in 3 days") · **+** · **⋯**. Rows below; dashed "Drag items here" box when empty | Collapsed (chevron −90°) · drop target (`--cat-subtle` fill, 1.5px `--cat` inset ring) · being dragged (50% opacity) · insert line (3px accent above or below). **Other** has no menu and can't be collapsed or moved |
| **Category row** | The countdown number takes `--cat` (its dark value, on the black tile); the tile itself is unchanged | Overdue and Started keep their own colours; Now is a bead of the category's colour; completed rows keep the colour on their check |
| **Category editor** | Popover: Name · Colour (8 × 24px swatches in one row, radiogroup) · Move up / Move down · Delete category · hint | Selected swatch: check icon + 2px ring offset by 2px; saves on Enter, Escape or click outside |
| **Add split button** | **+** (new item) joined to a 24px **▾** → menu: New category · New item · New item in each category | Menu items keyboard-navigable with arrows |
| **Drag ghost** | Inverse pill following the pointer: title · "→ target" | Appears after 6px of movement; the panel auto-scrolls within 48px of its edges |
| **View menu** | Header button (list or calendar icon) → menu: List · Day · 3 days · Week (wide only) · Month (`menuitemradio`, check from `aria-checked`) · Open calendar in a tab | Keyboard opens on the current view, a pointer leaves focus on the button; the check shows for 300ms before closing |
| **Calendar toolbar** | Previous · Today (secondary) · Next · range title · category filter (filter icon) | The title shortens ("3 – 5 Nov") under 300px, with the full range kept for screen readers; the filter is accent-tinted while categories are hidden |
| **Time grid** | Glass card: day headings (weekday, date; today in a circle of the theme's metal) · all-day row (bars spanning their days) · scrolling body, 48px per hour (`--cal-hour`), 40px hour gutter, hour lines, accent now-line with a dot | Opens an hour before now (today) or at 7 AM, via `scroll-initial-target` |
| **Calendar event** | Block: title (up to 2 lines) · time ("9:30–11 AM") · place; the category colour on its tint over glass with a 3px stripe. Timed blocks with an end have a 6px bottom edge (`ns-resize` cursor) that shows a 16 × 2px grip on hover | Upcoming · now (ring) · past/done (muted, done struck through) · moment (one line, ring for deadlines) · continued from yesterday (square top). Under 64px tall: one title line, no place; under 30px: title only. While dragged: the block stays at 40% opacity and a raised preview (`--shadow-raised`) shows where it would land, in 15-minute steps |
| **Quick create** | Popover under a "New item" block drawn at the chosen time: title field ("What's coming up?") · when · Due/Starts · category (when there are categories) · More options (quiet) · Save (primary). 300px wide, or the panel less 32px | Opens with focus in the title; Enter saves and focuses the new event; an empty title shows "Add a title" in red. Escape or a click elsewhere discards it |
| **Remind me field** | A bell select field ("Default: 1 day and 1 hour before", "No reminder", "When it's due" or "When it starts", 5 minutes to 1 week before; for all-day items, whole days at 9 AM) · a second select without the icon once the first is set ("No second reminder", …) · while reminders are off on this computer, "Reminders are off on this computer. Turn on" | The second leaves out the first's time, and the two keep the order picked. Turn on asks Chrome for notifications straight from the click |
| **Reminder** (a Chrome notification) | Countdown's icon · the item's title · when ("Due in 1 hour · 11:59 PM", "Starts in 15 minutes · 12:30–2 PM · Swing Space", "Due tomorrow") · Mark done · Snooze 10 min | More than three at once: the first three, then "2 more reminders" with their titles. Clicking opens the side panel, or the calendar in a tab |
| **Month view** | The date picker's grid, 52px days with up to 3 category dots (titled chips over 520px) · the selected day's agenda as rows (time · title, place) | Selected day: the theme's metal, dots turn white |
| **Event details** | Popover: tag · category · close / title / when / status ("Starts in 7 days", "Happening now · ends in 40 minutes") / place / repeat / notes / Complete (or Mark as not done) · Edit | Focus moves in on open and back to the event on close |
| **Toast** | Message · "· Undo" | 5s, pauses on hover/focus, sits above the sheet |
| **Tooltip** | Inverse pill | 400ms hover delay; immediate on keyboard focus |
| **Empty state** | Ring illustration (draws in) · heading · text · New item (primary) · Import calendar (secondary) | "Nothing on the clock" or "All caught up" |

Buttons: **primary** (the theme's metal with `metal-rim`, `color-on-accent`) · **secondary** (glass) · **quiet** (accent text) · **danger-quiet** (red text) · **subtle** (muted text) · **icon** (32px, 28px small).

## Motion

| Token | Duration | Use |
|---|---|---|
| `duration-instant` | 80ms | Hover and press color changes |
| `duration-fast` | 120ms | Tooltips, popovers, small fades |
| `duration-base` | 200ms | Editor open, checkbox slide, unit change, theme cross-fade |
| `duration-slow` | 240ms | Bottom sheet, selection column, occurrence fan-out |

Easing: `ease-out` cubic-bezier(0.2, 0, 0, 1) for entrances; `ease-in-out` cubic-bezier(0.4, 0, 0.2, 1) for exits and collapses.

| Animation | Timing |
|---|---|
| Selection mode | Checkbox column 0 → 24px, 240ms ease-out; checkboxes fade/slide in 8px after 60ms; sheet slides up 240ms. Exit reverses. |
| Editor open | Fade + scale 0.98 → 1, 200ms |
| Popover | Fade + 4px slide from its anchor's side, 120ms |
| Stack open | Occurrences fade/slide 8px, staggered 20ms each |
| Completion (1000ms) | 0–350ms box fills with the theme's metal and pops (scale 1.08); 100–400ms check draws; 150–650ms six sparks burst outward; 250ms title strikes through; 700–1000ms row fades and collapses |
| Toast | Slides up 12px + fade, 240ms |
| Unit change | Numbers and label fade up 4px, 200ms |
| Drag | Nothing animates while dragging; the drop target, insert line and calendar preview switch instantly so they track the pointer. Dropping shows a "Moved to …" (or "Now ends …") toast with Undo. |
| Theme change | Whole-panel cross-fade, 240ms (View Transitions) |
| Empty state | Fade up 6px, 240ms; ring draws 900ms |

**Reduce motion:** durations drop to 1ms, every keyframe animation is disabled, completion is instant, the theme cross-fade is skipped and the spinner slows down.

## Accessibility

- WCAG 2.2 AA, checked with axe-core on every main screen in light and dark mode (0 violations). What axe can't measure (text over the backdrop, metal-filled numbers) is computed by the bake and the tests: see [Contrast](#contrast).
- Text sizes are in `rem`, so the panel follows Chrome's font-size setting (Settings › Appearance) and, where supported, the OS text scale (`<meta name="text-scale">`). Checked at 16, 20 and 24px roots at 320px wide: no clipping or sideways scrolling. Countdown numbers cap their size to their box with container units (`min(1em, 50cqi)`), so large text never overflows it.
- Forced colors (Windows High Contrast): glass surfaces keep their 1px border; the countdown box becomes the system canvas with a text-coloured border and plain numbers; states drawn with shadows or accent fills (selected tiles, chosen days and weekdays, checked boxes, drop targets, the selected swatch) switch to system `Highlight`. Category stripes and dots keep their colour as the only category cue.
- The page declares `<meta name="color-scheme" content="light dark">`, and a forced light/dark theme is applied by a small blocking script in `<head>` (`theme-init.js`; extension pages can't run inline scripts) so the panel never flashes the other scheme while it loads. "System" in the theme button's label says what it currently resolves to.
- Full keyboard use: every control is reachable; the calendar supports arrows, Home/End and PageUp/PageDown (Shift: a year); the time list supports arrows and Enter; Escape closes the innermost layer; Cmd/Ctrl+Z undoes from the toast.
- Visible 2px focus ring on everything focusable; focus returns sensibly after closing editors, popovers and sheets, and moves to the next tile after Remove or Complete.
- Tiles are named by their visible text, icon buttons by `aria-label` (with a matching tooltip), and countdown boxes describe the exact time left. Unit changes and selection counts are announced politely.
- The Remind me selects are named "Remind me" and "Remind me, second reminder" (with "for every occurrence" in a stack). The Reminders switch's hint is a polite live region, so a refusal from Chrome is announced.
- Drag and drop always has a keyboard route: the **Category** field in the item and stack editors, **Move up / Move down** in a category's menu, and Alt+arrows on a calendar event (Shift changes its end), which each event describes to screen readers. Focus stays on a moved event, and the calendar follows it to the next days. Escape cancels a drag. After deleting a category, focus moves to the category that took its place.
