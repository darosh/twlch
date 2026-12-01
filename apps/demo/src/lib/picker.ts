import { epicyclesAt } from "@darosh/twlch";
import Color from "colorjs.io";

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
      const { l, c, h } = epicyclesAt(1_000 * normalizedRadius, hue, contrast);
      const [r, g, b] = new Color("oklch", [l, c * (1 + delta), h]).srgb;

      d[p++] = Math.round(r! * 255);
      d[p++] = Math.round(g! * 255);
      d[p++] = Math.round(b! * 255);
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
      const { l, c, h } = epicyclesAt((1_000 * y) / canvasScaledHeight, hue, contrast);
      const [r, g, b] = new Color("oklch", [l, c * (1 + delta), h]).srgb;

      d[p++] = Math.round(r! * 255);
      d[p++] = Math.round(g! * 255);
      d[p++] = Math.round(b! * 255);
      d[p++] = 255;
    }
  }
}
