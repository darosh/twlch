import { describe, expect, test } from "vite-plus/test";
import { epicyclesAt, fourierAt, hctAt, twlchHue } from "../src/index.ts";
import type { TwlchOptions } from "../src/index.ts";

// Shade 0 is white and shade 1000 is black, with 25 and 975 in between; every method should agree.
const HUES = [20, 130, 200, 290];
const METHODS: [string, TwlchOptions][] = [
  ["smooth", { interpolation: "smooth" }],
  ["linear", { interpolation: "linear" }],
  ["smooth neutral", { dataset: "neutral" }],
  ["fourier", { fourier: true }],
  ["epicycles", { epicycles: true }],
  ["epicycles contrast 1", { epicycles: true, contrast: 1 }],
  ["hct", { hct: true }],
];

describe.each(METHODS)("shade(n) ends: %s", (_name, opts) => {
  test.each(HUES)("hue %d: 0 is white, 1000 is black", (hue) => {
    const r = twlchHue(hue, opts);
    const white = r.shade(0);
    const black = r.shade(1000);
    expect(white.hex).toBe("#fff");
    expect(white.l).toBeCloseTo(1, 2);
    expect(white.c).toBeCloseTo(0, 2);
    expect(black.hex).toBe("#000");
    expect(black.l).toBeCloseTo(0, 2);
    expect(black.c).toBeCloseTo(0, 2);
  });

  test.each(HUES)("hue %d: 25 and 975 lie between the ends and the nearest label", (hue) => {
    const r = twlchHue(hue, opts);
    const [s50, s950] = [r.shade(50), r.shade(950)];
    const [s25, s975] = [r.shade(25), r.shade(975)];
    expect(s25.l).toBeGreaterThan(s50.l);
    expect(s25.l).toBeLessThan(1);
    expect(s25.c).toBeLessThanOrEqual(s50.c + 1e-9);
    expect(s975.l).toBeLessThan(s950.l);
    expect(s975.l).toBeGreaterThan(0);
    expect(s975.c).toBeLessThanOrEqual(s950.c + 1e-9);
  });

  test.each(HUES)("hue %d: lightness never rises from 0 to 1000", (hue) => {
    const r = twlchHue(hue, opts);
    const ns = [0, 25, 50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950, 975, 1000];
    const ls = ns.map((n) => r.shade(n).l);
    for (let i = 1; i < ls.length; i++) expect(ls[i]).toBeLessThanOrEqual(ls[i - 1] + 1e-9);
  });
});

describe.each([
  ["fourierAt", fourierAt],
  ["epicyclesAt", epicyclesAt],
  ["hctAt", hctAt],
] as const)("%s at the ends", (_name, at) => {
  test.each(HUES)("hue %d: 0 is white, 1000 is black", (hue) => {
    const w = at(0, hue);
    const b = at(1000, hue);
    expect(w.l).toBeCloseTo(1, 2);
    expect(w.c).toBeCloseTo(0, 2);
    expect(b.l).toBeCloseTo(0, 2);
    expect(b.c).toBeCloseTo(0, 2);
  });
});
