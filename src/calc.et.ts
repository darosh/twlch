/**
 * "et": epicycles for the colour, HCT for the lightness. The colour at a shade and hue is a point of the
 * epicycle model's own scale curve (the curve `epicyclesAt(·, hue)` draws through OKLab as the shade runs
 * from 50 to 950), so its hue and chroma are the epicycle model's, never altered. Which point: the one
 * closest to the tone line, the HCT model's tone (CIE L*) for that shade, the same for every hue. Tone
 * falls monotonically along the curve, so that is where the curve crosses the tone, i.e. the colour
 * of a slightly lighter or darker shade of the same scale; where the curve never reaches the tone (a
 * pale shade of a hue whose 50 is darker than the ladder's) it is the end of the curve. Equal tone is
 * equal luminance, so a shade pair has the same contrast ratio in every hue, up to those ends.
 */
import type { CurveSource } from "./model.ts";
import { shades } from "./data.generated.ts";
import { hctTones } from "./calc.hct.generated.ts";
import { epicyclesAt, epicyclesHues } from "./calc.epicycles.generated.ts";
import { pchip } from "./pchip.ts";

export const etHues = epicyclesHues;

const R = Math.PI / 180;
const toneAt = pchip(hctTones);
/** Position of a shade among the labels (50 → 0, 100 → 1, … 900 → 9, 950 → 10). */
const pos = (shade: number) =>
  shade <= 100 ? (shade - 50) / 50 : shade >= 900 ? 9 + (shade - 900) / 50 : shade / 100;

/** Tone (CIE L*) of an OKLCH colour, from its luminance (Y of the linear sRGB, not gamut-mapped). */
function tone(L: number, c: number, h: number): number {
  const a = c * Math.cos(h * R);
  const b = c * Math.sin(h * R);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const y =
    0.2126729 * (4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s) +
    0.7151522 * (-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s) +
    0.072175 * (-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s);
  return y > 216 / 24389 ? 116 * Math.cbrt(y) - 16 : (y * 24389) / 27;
}

/** The colour (OKLCH) at a shade from 50 to 950 and a hue in degrees. */
export function etAt(shade: number, hue: number): { l: number; c: number; h: number } {
  const want = Math.min(100, Math.max(0, toneAt(Math.min(10, Math.max(0, pos(shade))))));
  const gap = (s: number) => {
    const e = epicyclesAt(s, hue);
    return tone(e.l, e.c, e.h) - want;
  };
  // tone falls along the curve: bisect for the crossing, or stop at the end of the curve
  let lo = 50;
  let hi = 950;
  let s: number;
  if (gap(lo) <= 0) s = lo;
  else if (gap(hi) >= 0) s = hi;
  else {
    for (let k = 0; k < 30; k++) {
      const mid = (lo + hi) / 2;
      if (gap(mid) > 0) lo = mid;
      else hi = mid;
    }
    s = (lo + hi) / 2;
  }
  return epicyclesAt(s, hue);
}

/** The scale at a hue, one colour per Tailwind shade. */
export const etCurve = (hue: number) => shades.map((s) => etAt(s, hue));

/** A `CurveSource` for the core model. */
export const etSource: CurveSource = { hues: etHues, curve: etCurve, at: etAt };
