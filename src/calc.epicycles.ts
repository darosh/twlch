/**
 * Epicycle model of the Tailwind chromatic scales, as a plain generated function of hue (see
 * calc.epicycles.generated.ts): a few shade patterns, each carried around the hue wheel by a handful of
 * rotating circles, and each pattern a smooth function of shade, so `epicyclesAt(shade, hue)` takes any
 * shade from 50 to 950. Which circles are switched on, and their amplitudes and phases, are chosen by
 * scripts/fit-epicycles.ts (greedy search and a genetic algorithm).
 *
 * Optional `contrast` (0 … 1): move each colour along its own scale curve towards the HCT tone ladder, the
 * tone (CIE L*) every hue should have at a shade. Hue and chroma stay the model's, never altered: the colour
 * is a point of the same curve, the one where the curve crosses the wanted tone, i.e. the colour of a slightly
 * lighter or darker shade of the same scale. Equal tone is equal luminance, so at 1 a shade pair has the same
 * contrast ratio in every hue (up to the ends of the curve, where 50 and 950 may fall a few tones short).
 * 0 skips all of it.
 */
import type { CurveSource } from "./model.ts";
import { shades } from "./data.generated.ts";
import { hctTones } from "./calc.hct.generated.ts";
import {
  epicyclesAt as plainAt,
  epicyclesCurve as plainCurve,
  epicyclesHues,
} from "./calc.epicycles.generated.ts";
import { pchip } from "./pchip.ts";
import { withEnds } from "./ends.ts";

export { epicyclesHues };

const R = Math.PI / 180;
const toneAt = pchip(hctTones);
/** Position of a shade among the labels (50 → 0, 100 → 1, … 900 → 9, 950 → 10). */
const pos = (shade: number) =>
  shade <= 100 ? (shade - 50) / 50 : shade >= 900 ? 9 + (shade - 900) / 50 : shade / 100;

/** Tone (CIE L*) of an OKLCH colour, from its luminance (Y of the linear sRGB, not gamut-mapped). */
function tone(c: { l: number; c: number; h: number }): number {
  const a = c.c * Math.cos(c.h * R);
  const b = c.c * Math.sin(c.h * R);
  const l = (c.l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (c.l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (c.l - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const y =
    0.2126729 * (4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s) +
    0.7151522 * (-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s) +
    0.072175 * (-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s);
  return y > 216 / 24389 ? 116 * Math.cbrt(y) - 16 : (y * 24389) / 27;
}

/** The colour at a shade from 50 to 950. */
function inner(shade: number, hue: number, contrast = 0): { l: number; c: number; h: number } {
  const own = plainAt(shade, hue);
  const k = Math.min(1, Math.max(0, contrast));
  if (!(k > 0)) return own;
  const ladder = Math.min(100, Math.max(0, toneAt(Math.min(10, Math.max(0, pos(shade))))));
  const t = tone(own);
  const want = t + k * (ladder - t);
  const gap = (s: number) => tone(plainAt(s, hue)) - want;
  // tone falls along the curve: bisect for the crossing, or stop at the end of the curve
  let lo = 50;
  let hi = 950;
  let s: number;
  if (gap(lo) <= 0) s = lo;
  else if (gap(hi) >= 0) s = hi;
  else {
    for (let i = 0; i < 30; i++) {
      const mid = (lo + hi) / 2;
      if (gap(mid) > 0) lo = mid;
      else hi = mid;
    }
    s = (lo + hi) / 2;
  }
  return plainAt(s, hue);
}

/** The colour (OKLCH) at a shade from 0 (white) to 1000 (black) and a hue in degrees; `contrast` 0 … 1 (default 0). */
export const epicyclesAt = withEnds(inner);

/** The scale at a hue, one colour per Tailwind shade. */
export const epicyclesCurve = (hue: number, contrast = 0) =>
  contrast > 0 ? shades.map((s) => epicyclesAt(s, hue, contrast)) : plainCurve(hue);

/** A `CurveSource` for the core model. */
export const epicyclesSource: CurveSource = {
  hues: epicyclesHues,
  curve: epicyclesCurve,
  at: epicyclesAt,
};
