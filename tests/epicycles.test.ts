import Color from "colorjs.io";
import { hctTones } from "../src/calc.hct.generated.ts";
import { epicyclesAt as plainAt } from "../src/calc.epicycles.generated.ts";
import { tailwind } from "../src/data.ts";
import { expect, test } from "vite-plus/test";
import * as standalone from "../src/index-epicycles.ts";
import { epicyclesAt, epicyclesCurve, twlch, twlchAnchors, twlchHue } from "../src/index.ts";

const de = (p: [number, number, number], q: [number, number, number]) => {
  const r = Math.PI / 180;
  const ab = ([, c, h]: [number, number, number]) => [c * Math.cos(h * r), c * Math.sin(h * r)];
  const [a1, b1] = ab(p);
  const [a2, b2] = ab(q);
  return 100 * Math.hypot(p[0] - q[0], a1 - a2, b1 - b2);
};

test("epicycles reproduces the Tailwind chromatic families from their hue alone", () => {
  let sum = 0;
  let count = 0;
  for (const f of tailwind.chromatic) {
    const r = twlchHue(f.h[5], { epicycles: true });
    r.swatches.forEach((s, i) => {
      const e = de([s.l, s.c, s.h], [f.l[i], f.c[i], f.h[i]]);
      expect(e).toBeLessThan(3);
      sum += e;
      count++;
    });
  }
  expect(sum / count).toBeLessThan(1);
});

test("epicycles is periodic in hue and has the dataset's anchors", () => {
  const a = twlchHue(10, { epicycles: true });
  const b = twlchHue(370, { epicycles: true });
  expect(a.swatches.map((s) => s.hex)).toEqual(b.swatches.map((s) => s.hex));
  const model = twlchAnchors("chromatic", "smooth", "epicycles");
  const real = twlchAnchors("chromatic");
  expect(model).toHaveLength(real.length);
  model.forEach((h, i) => expect(Math.abs(h - real[i])).toBeLessThan(0.01));
});

test("epicycles works from a colour and in match mode", () => {
  const r = twlch("oklch(0.62 0.17 200)", { epicycles: true, mode: "match" });
  const s = r.swatches.find((x) => x.shade === r.anchorShade)!;
  expect(Math.abs(s.l - 0.62)).toBeLessThan(0.01);
});

test("the standalone entry gives the same scales", () => {
  for (const color of ["#3b82f6", "#ef4444", "oklch(0.7 0.15 130)"]) {
    expect(standalone.twlch(color).swatches).toEqual(twlch(color, { epicycles: true }).swatches);
  }
  expect(standalone.twlchAnchors()).toHaveLength(tailwind.chromatic.length);
});

test("epicyclesAt takes shade as a parameter, continuous between the Tailwind shades", () => {
  for (const hue of [20, 130, 260, 340]) {
    const curve = epicyclesCurve(hue);
    tailwind.shades.forEach((shade, i) => {
      expect(epicyclesAt(shade, hue)).toEqual(curve[i]);
    });
    // lightness falls with shade, so an in-between shade lies between its neighbours
    for (const [lo, mid, hi] of [
      [100, 150, 200],
      [300, 350, 400],
      [800, 850, 900],
    ]) {
      const [a, m, b] = [lo, mid, hi].map((s) => epicyclesAt(s, hue).l);
      expect(m).toBeLessThan(a);
      expect(m).toBeGreaterThan(b);
    }
  }
});

const SHADES = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950];
/** CIE L* of an OKLCH colour from its D65 luminance (the T of HCT). */
const tone = (s: { l: number; c: number; h: number }) => {
  const y = new Color("oklch", [s.l, s.c, s.h]).to("xyz-d65").coords[1] ?? 0;
  return y > 216 / 24389 ? 116 * Math.cbrt(y) - 16 : (y * 24389) / 27;
};

test("contrast 0 is the plain model", () => {
  for (const hue of [0, 90, 200, 300])
    for (const shade of [50, 425, 500, 950]) {
      expect(epicyclesAt(shade, hue)).toEqual(plainAt(shade, hue));
      expect(epicyclesAt(shade, hue, 0)).toEqual(plainAt(shade, hue));
    }
});

test("contrast 1: every hue sits on the HCT tone ladder, up to the ends of the curve", () => {
  for (let hue = 0; hue < 360; hue += 20)
    SHADES.forEach((shade, i) => {
      const miss = Math.abs(tone(epicyclesAt(shade, hue, 1)) - hctTones[i]);
      // shades 50 and 950 can be off where the curve ends before reaching the tone
      expect(miss).toBeLessThan(i === 0 || i === 10 ? 3.5 : 0.02);
    });
});

test("contrast colours are points of the epicycle curve, and the tone moves towards the ladder", () => {
  for (const hue of [10, 150, 260, 340]) {
    SHADES.slice(1, 10).forEach((shade, j) => {
      const own = tone(plainAt(shade, hue));
      const ladder = hctTones[j + 1];
      let prev = Math.abs(own - ladder);
      for (const k of [0.25, 0.5, 0.75, 1]) {
        const e = epicyclesAt(shade, hue, k);
        let best = Infinity;
        for (let s = 50; s <= 950; s += 0.5) {
          const p = plainAt(s, hue);
          best = Math.min(best, Math.hypot(p.l - e.l, p.c - e.c, (p.h - e.h) * 0.002));
        }
        expect(best).toBeLessThan(1e-3);
        const miss = Math.abs(tone(e) - ladder);
        expect(miss).toBeLessThanOrEqual(prev + 1e-6);
        prev = miss;
      }
    });
  }
});

test("contrast option: scales stay ordered, 0 changes nothing, others ignore it", () => {
  const plain = twlchHue(200, { epicycles: true });
  expect(twlchHue(200, { epicycles: true, contrast: 0 }).swatches).toEqual(plain.swatches);
  for (const contrast of [0.3, 1]) {
    const r = twlchHue(25, { epicycles: true, contrast });
    expect(r.swatches).toHaveLength(11);
    r.swatches.forEach((s, i) => i && expect(s.l).toBeLessThan(r.swatches[i - 1].l));
    expect(r.shade(425).l).toBeLessThan(r.shade(400).l);
    expect(r.shade(425).l).toBeGreaterThan(r.shade(500).l);
  }
  const c = twlch("#3b82f6", { epicycles: true, contrast: 1 });
  expect(c.swatches[5].hex).toBe(c.shade(500).hex);
  expect(standalone.twlchHue(25, { contrast: 1 }).swatches).toEqual(
    twlchHue(25, { epicycles: true, contrast: 1 }).swatches,
  );
  expect(twlchHue(25, { hct: true, contrast: 1 }).swatches).toEqual(
    twlchHue(25, { hct: true }).swatches,
  );
});

test("direct epicycles vs complete", () => {
  // TODO complete should not be 4.7x slower!!!
  console.time("direct");
  const ds = performance.now();
  const direct = epicyclesAt(10, 20, 0);
  const d = performance.now() - ds;
  console.timeEnd("direct");
  console.time("complete");
  const cs = performance.now();
  const complete = twlchHue(20, { epicycles: true, delta: -0.5 }).shade(10);
  const c = performance.now() - cs;
  console.timeEnd("complete");
  console.log(direct);
  console.log(complete);

  console.log(`direct:complete ratio 1:${c / d}`);

  expect(direct.l).toBe(complete.l);
  expect(direct.c * (1 + -0.5)).toBe(complete.c);
  expect(direct.h).toBe(complete.h);
});
