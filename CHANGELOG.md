# Changelog

## [0.6.0](../../releases/tag/v0.6.0) - 2026-11-25

Changes since [v0.5.0](../../releases/tag/v0.5.0).

### Library (`@darosh/twlch`)

- full shade range 0 … 1000 for every method: `scale.shade(n)`, `fourierAt`, `epicyclesAt` and `hctAt` accept 0 (white) to 1000 (black); below 50 and above 950 the colour bends smoothly in OKLCH from the 50 / 950 colour to white / black, continuing the slope arriving at 50 / 950 (lightness monotone, chroma to 0, hue kept). The fitted values are unchanged, nothing was regenerated. `shade()` now throws outside 0 … 1000 (was 50 … 950). New export `towardEnd`
- added `contrast` (0 … 1) to the `epicycles` set (`twlch`, `twlchHue`, `epicyclesAt(shade, hue, contrast)`, `epicyclesCurve(hue, contrast)`): moves each colour along its own scale curve towards the HCT tone ladder; 0 (default) skips the tone computation entirely, 1 is the former `et` set
- removed the `et` set (`et: true`, `etAt`, `etCurve`, `etHues`, `etSource`, `@darosh/twlch/et`, `twlch-et` browser builds): use `epicycles: true, contrast: 1`, the same colours

### Demo app

- the **Curves** plot shows 0 (white), 25, 975 and 1000 (black) besides the 11 shades (dots only on 50–950), and a 20px strip under it (no title) that renders the hovered (else selected, else first) scale at every pixel from shade 0 to 1000
- added a per-scale **Contrast fix** (0–100%) and a global **Contrast fix shift** (−100 to +100%, added to each scale's own and kept within 0–100%), epicycles dataset only; both in share links (older links still load); replaced the `et` dataset by it. Old share links to `et` open the default dataset

## Demo app only - 2026-11-25

### Demo app

- split the edit panel into **Selected** (the previous form) and **Global** tabs
- added global **Hue shift / nudge** (±60°) and **Chroma δ** shifts that apply on top of every scale's own values, so the scales keep their settings and the final values are computed from both: custom colour scales add it to their hue nudge, hue scales to their hue, and the generated stock sets (`fourier`, `epicycles`, `hct`) resample the model at the shifted hue; `chromatic` and `neutral` stock scales, which are real data, are rotated / chroma-scaled instead
- added global Fit, shade and interpolation controls that set every custom scale and show "Mixed" when the scales differ; all global controls are always shown and disabled when they don't apply
- added the global shifts to share links (older links still load)
- added an **As twlch() code** copy format: the `twlch()` / `twlchHue()` calls (with the options used, global shifts included) that regenerate each scale; real Tailwind scales export their values as an array instead
- added the copy menu to the stock scale panel, so stock scales can be copied in every format with the global shifts applied
- shortened the panel buttons to **Copy** and **Duplicate as editable** (no icon), and replaced the stock panel's Tailwind version line with the unrounded hue next to the scale name

## [0.5.0](../../releases/tag/v0.5.0) - 2026-11-24

Changes since [v0.4.0](../../releases/tag/v0.4.0).

### Library (`@darosh/twlch`)

- added the `et` computed set (`et: true`, `etAt`, `etCurve`, `@darosh/twlch/et`, `twlch-et` browser builds): the epicycle model's scale curve with each colour moved along it to the point closest to the HCT tone ladder, so every hue has the same CIE L* tone (and contrast) at a given shade (shades 100–900 exactly; 50 and 950 up to ~3 tones off where the curve ends). Nothing is refitted (about 3.5 ΔE from Tailwind on average, most of it Tailwind's own L* spread between hues)

### Demo app

- added the `et` dataset

## [0.4.0](../../releases/tag/v0.4.0) - 2026-11-20

Changes since [v0.3.1](../../releases/tag/v0.3.1).

### Library (`@darosh/twlch`)

- added the `hct` computed set (`hct: true`, `hctAt`, `hctCurve`, `@darosh/twlch/hct`, `twlch-hct` browser builds): a Material-style HCT tone ladder (a tone and a chroma ceiling per shade, the HCT hue as a smooth offset of the OKLCH hue), limited to Display P3 (hex is still mapped to sRGB) with a soft gamut clip (no corner in the curves) and a looser fit than `fourier` / `epicycles` (about 3.9 ΔE)
- added `scripts/fit-hct.ts` (`pnpm fit:hct`): fits the tone and chroma ladders and the hue map, and compares a single chroma ceiling, one per shade, and a hard against a soft clip

### Demo app

- added the `hct` dataset
- changed the dataset buttons to put `neutral` last (share links are unaffected) and widened the scale list panel to `w-80`

## [0.3.1](../../releases/tag/v0.3.1) - 2026-11-20

Changes since [v0.3.0](../../releases/tag/v0.3.0).

### Library (`@darosh/twlch`)

- added `result.curveHue`: the hue (degrees) of the closest point on the scale curve, next to `curveError` and `curveShade`

### Demo app

- added a "Hue nudge" slider (±10°) for colour-based scales: turns the colour's hue before fitting, as a manual compensation; saved in share links. The hue differences are still measured from the original colour
- added "curve hue" to the editor readout, and the hue difference (input hue minus scale hue) in brackets after the scale hue at the anchor, the curve hue and the scale hue (500); removed the separate "hue difference" row
- added double-click to reset the Hue nudge and Chroma δ sliders to 0

## [0.3.0](../../releases/tag/v0.3.0) - 2026-11-20

Changes since [v0.2.0](../../releases/tag/v0.2.0).

### Library (`@darosh/twlch`)

- changed the colour search to place a colour by its closest point anywhere on the scale curve (straight lines between the shade labels), searching hue and shade continuously, instead of snapping to the nearest shade label first. The matched hue no longer flips by several degrees for colours between two labels, and the models agree much better (e.g. `#E82E6C`, between pink and rose)
- changed `anchorShade` to the shade label nearest to that closest point; `error` is still the distance at the anchor shade
- added `result.curveError` (OKLab distance ×100 to the closest point on the curve) and `result.curveShade` (the shade of that point, in between the labels, e.g. 555)
- added a round-trip test: a colour at shade 450 between pink and rose is found again on the curve by all three models

### Demo app

- added the distances to the scale editor readout: input hue, scale hue at the anchor shade, hue difference, scale hue (500), anchor distance and curve distance (with its shade in brackets), each with a tooltip

## [0.2.0](../../releases/tag/v0.2.0) - 2026-11-20

Changes since [v0.1.0](../../releases/tag/v0.1.0).

### Library (`@darosh/twlch`)

- added `fourier` and `epicycles` options: compute the chromatic scales from fitted closed-form models instead of interpolating the Tailwind families
- added `fourierAt(shade, hue)` and `epicyclesAt(shade, hue)`, plus curve/hue/source helpers; the models are plain generated code with shade as a real parameter
- added `result.shade(n)` to read any shade from 50 to 950 (from the model function for computed sets)
- added `@darosh/twlch/fourier` and `@darosh/twlch/epicycles` entry points, with browser builds
- added `fit:fourier` and `fit:epicycles` scripts to refit the models
- changed core scale logic moved into `model.ts`; `createTwlch` and `CurveSource` are exported
- fixed `match` mode: chroma `delta` now also scales the matched shade, so the whole scale moves together instead of kinking at the anchor (the matched shade equals the input colour only at `delta` 0)
- changed the Tailwind data is now typed constants in `src/data.generated.ts` (`shades`, `chromatic`, `neutral`, `chromaticHues`, `neutralHues`, `tailwindVersion`) instead of a parsed JSON string, so unused parts tree-shake; `tailwind.generated.ts` is gone
- changed `dist/` is unbundled and mirrors `src/` (no hashes in file names); entries are `index.ts`, `index-browser.ts`, `index-fourier.ts`, `index-epicycles.ts`, and the models moved from `models/` to `calc.fourier.ts`, `calc.epicycles.ts` (and `*.generated.ts`)
- changed browser builds moved to `dist/browser/`, named by brand and target: `twlch.bundle.module.min.js` (ES module, bundles colorjs.io) and `twlch.global.min.js` (`<script>`, expects colorjs.io's global build), likewise `twlch-fourier.*` and `twlch-epicycles.*`. Package `exports` keys are unchanged; direct `dist/twlch.*` URLs are not

### Demo app

- added dark/light theme switch in the header: dark by default, remembers the choice, and themes the plots too
- added tooltips to the icon buttons
- added "as JS arrays" copy format (`const name = ['color', ...];`)
- changed "as text" copy format to the name on its own line followed by one color per line
- changed "Copy scale" in the editor to offer the same formats as the panel copy menu
- changed light theme headings and icons to 80% opacity
- changed custom scales to be shared by the chromatic, fourier and epicycles datasets (neutral keeps its own)
- changed 3D guides of the neutral dataset to straight lines from each point to the neutral axis
- added filter menu in the right panel (All / Factory / Custom, default All), applied to the list, swatches and charts
- added copy menu in the right panel: shown scales as text, Tailwind v4 CSS variables (`@theme`) or JSON
- added share button in the right panel: copies a link encoding dataset, filter, copy format, plot space and custom scales (compact, deflate-compressed, base64url in the URL hash); opening it restores the state
- added fourier and epicycles datasets
- changed interpolation choice to a button group instead of a dropdown
- changed 2D plot to a proportional 0–1000 shade axis with a fixed 0.4 chroma axis floor
- changed smooth lines and 3D guide rings of computed scales to sample the model function directly
- fixed clicking the selected item of a single-choice button group leaving nothing selected
