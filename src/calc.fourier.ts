/**
 * Fourier model of the Tailwind chromatic scales, as a plain generated function of shade and hue (see
 * calc.fourier.generated.ts): Fourier series in hue whose coefficients are smooth functions of shade.
 * Coefficients are fitted by scripts/fit-fourier.ts.
 */
import type { CurveSource } from "./model.ts";
import { fourierAt as plainAt, fourierCurve, fourierHues } from "./calc.fourier.generated.ts";
import { withEnds } from "./ends.ts";

/** The colour (OKLCH) at a shade from 0 (white) to 1000 (black) and a hue in degrees; 50 … 950 is the fitted function. */
export const fourierAt = withEnds(plainAt);
export { fourierCurve, fourierHues };

/** A `CurveSource` for the core model. */
export const fourierSource: CurveSource = { hues: fourierHues, curve: fourierCurve, at: fourierAt };
