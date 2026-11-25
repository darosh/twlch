/**
 * The ends of the shade range: 0 is white and 1000 is black. The models are fitted to Tailwind's 50 … 950,
 * so beyond those two shades the colour runs in a smooth ramp (OKLCH) from the 50 / 950 colour to white /
 * black: lightness goes to 1 / 0, chroma to 0, the hue stays. Lightness stays monotone and `0` / `1000`
 * are exactly #ffffff / #000000 for every method.
 */
type Lch = { l: number; c: number; h: number };

/** Lowest and highest shade `shade(n)` and the `*At` functions accept. */
export const MIN_SHADE = 0;
export const MAX_SHADE = 1000;
const FIRST = 50;
const LAST = 950;

/**
 * `from` towards `to` along a quadratic that leaves `from` with the slope it arrives with, kept monotone.
 * `a` and `b` are the values 50 and 150 shades further in (so the three points are 50 apart, then 100):
 * their quadratic gives the slope at `from`, per 50 shades.
 */
function ramp(from: number, a: number, b: number, to: number, u: number): number {
  const d = to - from;
  const slope = (4 / 3) * from - 1.5 * a + b / 6; // derivative at `from`, towards the ends
  const m = d >= 0 ? Math.min(d, Math.max(0, slope)) : Math.max(d, Math.min(0, slope));
  return from + m * u + (d - m) * u * u;
}

/**
 * The colour at a shade below 50 or above 950: `end` is the colour of the nearest end (shade 50 or 950),
 * `next` and `next2` the ones further in (100 and 200, or 900 and 800). Lightness and chroma leave `end`
 * with the slope they had arriving at it and bend towards white / black (a quadratic, so no kink at
 * 50 / 950); the hue stays.
 */
export function towardEnd(shade: number, end: Lch, next: Lch, next2: Lch): Lch {
  const low = shade < FIRST;
  const u = Math.min(
    1,
    Math.max(0, low ? (FIRST - shade) / FIRST : (shade - LAST) / (MAX_SHADE - LAST)),
  );
  return {
    l: ramp(end.l, next.l, next2.l, low ? 1 : 0, u),
    c: ramp(end.c, next.c, next2.c, 0, u),
    h: end.h,
  };
}

/** Wrap a model's `at(shade, hue, …)` so that shades 0 … 50 and 950 … 1000 end in white and black. */
export function withEnds<A extends unknown[]>(
  at: (shade: number, hue: number, ...rest: A) => Lch,
): (shade: number, hue: number, ...rest: A) => Lch {
  return (shade, hue, ...rest) =>
    shade < FIRST
      ? towardEnd(
          Math.max(MIN_SHADE, shade),
          at(FIRST, hue, ...rest),
          at(100, hue, ...rest),
          at(200, hue, ...rest),
        )
      : shade > LAST
        ? towardEnd(
            Math.min(MAX_SHADE, shade),
            at(LAST, hue, ...rest),
            at(900, hue, ...rest),
            at(800, hue, ...rest),
          )
        : at(shade, hue, ...rest);
}
