import Color from "colorjs.io";
import { expect, test } from "vite-plus/test";
import { etAt } from "../src/calc.et.ts";
import { epicyclesAt } from "../src/calc.epicycles.ts";
import { hctTones } from "../src/calc.hct.generated.ts";
import * as standalone from "../src/index-et.ts";
import { twlch, twlchAnchors, twlchHue } from "../src/index.ts";

const SHADES = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950];
/** CIE L* of an OKLCH colour from its D65 luminance (the T of HCT). */
const tone = (s: { l: number; c: number; h: number }) => {
  const y = new Color("oklch", [s.l, s.c, s.h]).to("xyz-d65").coords[1] ?? 0;
  return y > 216 / 24389 ? 116 * Math.cbrt(y) - 16 : (y * 24389) / 27;
};

test("et: every hue sits on the HCT tone ladder, up to the ends of the curve", () => {
  for (let hue = 0; hue < 360; hue += 20)
    SHADES.forEach((shade, i) => {
      const miss = Math.abs(tone(etAt(shade, hue)) - hctTones[i]);
      // shades 50 and 950 can be off where the epicycle curve ends before reaching the tone
      expect(miss).toBeLessThan(i === 0 || i === 10 ? 3.5 : 0.02);
    });
});

test("et colours are points of the epicycle curve, in order along it", () => {
  for (const hue of [10, 90, 150, 215, 260, 300, 340]) {
    let prev = 0;
    for (const shade of SHADES) {
      const e = etAt(shade, hue);
      let best = Infinity;
      let at = 0;
      for (let s = 50; s <= 950; s += 0.5) {
        const p = epicyclesAt(s, hue);
        const d = Math.hypot(p.l - e.l, p.c - e.c, (p.h - e.h) * 0.002);
        if (d < best) [best, at] = [d, s];
      }
      expect(best).toBeLessThan(1e-3);
      expect(at).toBeGreaterThanOrEqual(prev);
      prev = at;
    }
  }
});

test("et scales run light to dark in 11 shades", () => {
  for (const hue of [0, 25, 90, 150, 200, 260, 300, 340]) {
    const r = twlchHue(hue, { et: true });
    expect(r.swatches).toHaveLength(11);
    r.swatches.forEach((s, i) => i && expect(s.l).toBeLessThan(r.swatches[i - 1].l));
  }
});

test("et is periodic in hue", () => {
  expect(etAt(500, 10).l).toBeCloseTo(etAt(500, 370).l, 9);
  expect(etAt(500, 10).c).toBeCloseTo(etAt(500, 370).c, 9);
});

test("et: options and standalone entry", () => {
  const r = twlch("#3b82f6", { et: true });
  expect(r.swatches[5].hex).toBe(r.shade(500).hex);
  expect(r.shade(425).l).toBeLessThan(r.shade(400).l);
  expect(r.shade(425).l).toBeGreaterThan(r.shade(500).l);
  expect(standalone.twlch("#3b82f6").swatches.map((s) => s.hex)).toEqual(
    r.swatches.map((s) => s.hex),
  );
  expect(twlchAnchors("chromatic", "smooth", "et")).toHaveLength(17);
  expect(() => twlch("#3b82f6", { et: true, hct: true })).toThrow();
});
