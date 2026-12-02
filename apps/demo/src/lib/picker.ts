import { epicyclesAt } from "@darosh/twlch";
import Color from "colorjs.io";
import type { Lch } from "../../../../src/model.ts";

const _color = new Color("oklch", [0, 0, 0]);

export function lch2rgb(lch: Lch) {
  _color.l = lch.l;
  _color.c = lch.c;
  _color.h = lch.h;

  return {
    r: Math.round(_color.srgb[0]! * 255),
    g: Math.round(_color.srgb[1]! * 255),
    b: Math.round(_color.srgb[2]! * 255),
  };
}

export function wheel(
  d: ImageDataArray,
  canvasScaledWidth: number,
  canvasScaledHeight: number,
  delta: number,
  contrast: number,
  dark: boolean,
) {
  let p = 0;

  const cx = canvasScaledWidth / 2;
  const cy = canvasScaledHeight / 2;
  const maxRadius = Math.min(cx, cy);

  for (let y = 0; y < canvasScaledHeight; y++) {
    for (let x = 0; x < canvasScaledWidth; x++) {
      const dx = x - cx;
      const dy = y - cy;
      const dist = Math.hypot(dx, dy);

      // Make pixels outside the wheel transparent
      if (dist > maxRadius) {
        d[p++] = 0;
        d[p++] = 0;
        d[p++] = 0;
        d[p++] = 0;
        continue;
      }

      // Map angle [-PI, PI] to [0, 360]
      const angle = Math.atan2(dy, dx) * (180 / Math.PI);
      const hue = Math.round((angle + 90 + 360) % 360);

      // Map distance [0, maxRadius] to shade [0, 1000] (0 = white at center)
      const normalizedRadius = dark ? dist / maxRadius : 1 - dist / maxRadius;
      const lch = epicyclesAt(1_000 * normalizedRadius, hue, contrast);
      lch.c *= 1 + delta;
      const rgb = lch2rgb(lch);

      d[p++] = rgb.r;
      d[p++] = rgb.g;
      d[p++] = rgb.b;
      d[p++] = 255;
    }
  }
}

export function rectangle(
  d: ImageDataArray,
  canvasScaledWidth: number,
  canvasScaledHeight: number,
  delta: number,
  contrast: number,
) {
  for (let x = canvasScaledWidth - 1; x >= 0; x--) {
    const hue = 360 * (x / canvasScaledWidth);
    for (let y = 0; y < canvasScaledHeight; y++) {
      let p = (x + y * canvasScaledWidth) * 4;
      const lch = epicyclesAt((1_000 * y) / canvasScaledHeight, hue, contrast);
      lch.c *= 1 + delta;
      const rgb = lch2rgb(lch);

      d[p++] = rgb.r;
      d[p++] = rgb.g;
      d[p++] = rgb.b;
      d[p++] = 255;
    }
  }
}
