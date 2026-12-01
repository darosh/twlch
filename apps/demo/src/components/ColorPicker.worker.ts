import { rectangle, wheel } from "$lib/picker.ts";
import debug from "debug";

if (import.meta.env.DEV) {
  debug.enable("*");
}

const log = debug("worker:canvas");

self.onmessage = function (e: MessageEvent) {
  const {
    pickerShape,
    d,
    canvasScaledWidth,
    canvasScaledHeight,
    delta,
    contrast,
    dark,
    workerJob,
  } = e.data;

  log(`starting ${pickerShape}`);

  if (pickerShape === "wheel") {
    wheel(d, canvasScaledWidth, canvasScaledHeight, delta, contrast, dark);
  } else if (pickerShape === "rectangle") {
    rectangle(d, canvasScaledWidth, canvasScaledHeight, delta, contrast);
  }

  log(`done ${pickerShape}`);

  self.postMessage({ d, workerJob });
};
