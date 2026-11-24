import type Color from "colorjs.io";
import { epicyclesSource } from "./calc.epicycles.ts";
import { etSource } from "./calc.et.ts";
import { fourierSource } from "./calc.fourier.ts";
import { hctSource } from "./calc.hct.ts";
import * as core from "./scale.ts";
import type {
  CurveSource,
  Interpolation,
  TwlchOptions as CoreOptions,
  TwlchResult,
} from "./model.ts";

export { pchip, pchipXY, linearXY } from "./pchip.ts";
export { createTwlch } from "./scale.ts";
export type { TwlchResult, Swatch, DatasetName, Interpolation, CurveSource } from "./scale.ts";
export { tailwind } from "./data.ts";
export type { Family, TailwindData } from "./data.ts";
export { fourierAt, fourierCurve, fourierHues, fourierSource } from "./calc.fourier.ts";
export { epicyclesAt, epicyclesCurve, epicyclesHues, epicyclesSource } from "./calc.epicycles.ts";
export { hctAt, hctCurve, hctHue, hctHues, hctSource } from "./calc.hct.ts";
export { etAt, etCurve, etHues, etSource } from "./calc.et.ts";

/** Which fitted model computes the scales, instead of interpolating the Tailwind families. */
export type Generator = "fourier" | "epicycles" | "hct" | "et";

export interface TwlchOptions extends CoreOptions {
  /**
   * Compute the scales from the Fourier model (see scripts/fit-fourier.ts): a smooth function of hue
   * that reproduces the 17 Tailwind chromatic families almost exactly. Chromatic only: `dataset` is
   * ignored. Not together with `epicycles`.
   */
  fourier?: boolean;
  /**
   * Compute the scales from the epicycle model (see scripts/fit-epicycles.ts): a few shade patterns
   * carried around the hue wheel by rotating circles. About a quarter of the size of the Fourier model
   * and a little less exact. Chromatic only: `dataset` is ignored. Not together with `fourier`.
   */
  epicycles?: boolean;
  /**
   * Compute the scales in the HCT colour space (see scripts/fit-hct.ts): a tone and a chroma ceiling per
   * shade for every hue, limited to Display P3. A Material-style tone ladder that still reads as a Tailwind
   * scale, though about 3.9 ΔE from the real ones on average. Chromatic only: `dataset` is ignored.
   * Not together with `fourier` or `epicycles`.
   */
  hct?: boolean;
  /**
   * Compute the scales as a hybrid (see calc.et.ts): hue and chroma from the epicycle model, lightness from the
   * HCT tone ladder, so every hue has the same tone (and contrast) at a given shade. Chroma is lowered softly
   * where that tone does not fit Display P3. Chromatic only: `dataset` is ignored. Not together with another
   * computed set.
   */
  et?: boolean;
}

const sources: Record<Generator, CurveSource> = {
  fourier: fourierSource,
  epicycles: epicyclesSource,
  hct: hctSource,
  et: etSource,
};
const sourceOf = (o: Pick<TwlchOptions, "fourier" | "epicycles" | "hct" | "et">) => {
  const on = (["fourier", "epicycles", "hct", "et"] as const).filter((k) => o[k]);
  if (on.length > 1) throw new Error("twlch: choose one of `fourier`, `epicycles`, `hct` or `et`");
  return on.length ? sources[on[0]] : undefined;
};

/** Generate a 50–950 scale from any colour colorjs.io can parse. */
export function twlch(color: string | Color, opts: TwlchOptions = {}): TwlchResult {
  return core.twlch(color, opts, sourceOf(opts));
}

/** Generate the scale at a hue on the wheel (the shade-500 hue), without needing a colour. */
export function twlchHue(
  hue: number,
  opts: Pick<
    TwlchOptions,
    "dataset" | "delta" | "interpolation" | "fourier" | "epicycles" | "hct" | "et"
  > = {},
): TwlchResult {
  return core.twlchHue(hue, opts, sourceOf(opts));
}

/** Shade-500 hues of the dataset's families, sorted: the anchors that bulk-adding interpolates between. */
export function twlchAnchors(
  dataset: TwlchOptions["dataset"] = "chromatic",
  interp: Interpolation = "smooth",
  generator?: Generator,
): number[] {
  return core.twlchAnchors(dataset, interp, generator && sources[generator]);
}
