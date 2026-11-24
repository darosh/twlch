// Standalone entry: only the et model (epicycles hue and chroma, HCT tone), no Tailwind data tables.
import { etSource } from "./calc.et.ts";
import { standalone } from "./standalone.ts";

export type { Interpolation, Swatch, TwlchResult } from "./model.ts";
export { etAt, etCurve, etHues } from "./calc.et.ts";

export const { twlch, twlchHue, twlchAnchors } = standalone(etSource);
