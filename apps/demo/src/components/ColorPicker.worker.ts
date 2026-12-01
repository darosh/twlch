import { rectangle, wheel } from "$lib/picker.ts";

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

  if (pickerShape === "wheel") {
    wheel(d, canvasScaledWidth, canvasScaledHeight, delta, contrast, dark);
  } else if (pickerShape === "rectangle") {
    rectangle(d, canvasScaledWidth, canvasScaledHeight, contrast, delta);
  }

  self.postMessage({ d, workerJob });
};
