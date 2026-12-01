import { twlchHue } from "@darosh/twlch";
// import Color from 'colorjs.io'
import { parse, sRGB, to } from "colorjs.io/fn";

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
      const hue = (angle + 90 + 360) % 360;

      // Map distance [0, maxRadius] to shade [0, 1000] (0 = white at center)
      const normalizedRadius = dark ? dist / maxRadius : 1 - dist / maxRadius;
      const scale = twlchHue(hue, { epicycles: true, delta, contrast });
      const shade = scale.shade(1_000 * normalizedRadius);
      // const c = new Color(shade.hex)
      const parsed = parse(shade.hex);
      const rgb = to(parsed, sRGB);

      d[p++] = Math.round(rgb.coords[0]! * 255);
      d[p++] = Math.round(rgb.coords[1]! * 255);
      d[p++] = Math.round(rgb.coords[2]! * 255);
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
    const scale = twlchHue(360 * (x / canvasScaledWidth), { epicycles: true, delta, contrast });
    for (let y = 0; y < canvasScaledHeight; y++) {
      let p = (x + y * canvasScaledWidth) * 4;
      const shade = scale.shade((1_000 * y) / canvasScaledHeight);
      // const c = new Color(shade.hex)
      const parsed = parse(shade.hex);
      const rgb = to(parsed, sRGB);

      d[p++] = Math.round(rgb.coords[0]! * 255);
      d[p++] = Math.round(rgb.coords[1]! * 255);
      d[p++] = Math.round(rgb.coords[2]! * 255);
      d[p++] = 255;
    }
  }
}
