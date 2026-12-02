<script lang="ts">
import { twlchHue, chromaticHues, type Swatch, shades } from '@darosh/twlch'
import Worker from './ColorPicker.worker.ts?worker'
import { callCode, type Scale } from '$lib/store.svelte.ts'
import { colorName } from '$lib/custom.ts'
import { copy } from '$lib/copy.ts'
import { store } from '$lib/store.svelte.ts'

let { width = 180, height = 110, btnSize = 12, spacing = 4, pickerShape = 'wheel', dark = true, onchange } = $props()

type Preset = { x: number, y: number, c: string }

const scale = .5
const side = 54

let copyFormat = $derived(store.copyFormat)

let canvas: HTMLCanvasElement
let canvasChroma: HTMLCanvasElement
let canvasContrast: HTMLCanvasElement
const chromaRange = 100

let swatches: Preset[] = $state([])
let items: Swatch[] = $state([])

let canvasWidth: number = $state(1)
let canvasHeight: number = $state(1)
let canvasScaledWidth: number = $state(1)
let canvasScaledHeight: number = $state(1)
let canvasLeft: number = $state(0)
let canvasTop: number = $state(0)
let swatchHeight = $derived(Math.round((width + spacing) / shades.length - spacing))
let fontSize = $derived(Math.min(13, swatchHeight * .85))
let selectedX = $state(0)
let selectedY = $state(0)

let delta: number = $state(0)
let h: number = $state(chromaticHues[0])
let shade: number = $state(500)
let contrast: number = $state(0)
let color: Swatch = $derived(twlchHue(h, {
  epicycles: true,
  delta: delta / 100,
  contrast: contrast / 100
}).shade(shade))

const worker = new Worker()
let workerResolve: ((value: unknown) => void) | null = null
let workerJob = 0
let nextMessage: unknown | null = null

async function runWork (message: Record<string, unknown>) {
  let runNow = true

  if (workerResolve) {
    runNow = false
    workerResolve(false)
  }

  return new Promise(resolve => {
    workerJob++
    workerResolve = resolve
    const nm = { ...message, workerJob }

    if (runNow) {
      worker.postMessage(nm)
    } else {
      nextMessage = nm
    }
  })
}

worker.onmessage = function (e: MessageEvent) {
  if (workerResolve && (e.data.workerJob === workerJob)) {
    workerResolve(e.data)
    workerResolve = null
  }

  if (nextMessage) {
    worker.postMessage(nextMessage)
    nextMessage = null
  }
}

$effect(() => {
  items = twlchHue(h, { epicycles: true, delta: delta / 100, contrast: contrast / 100 }).swatches
})

$effect(() => {
  if (pickerShape === 'wheel') {
    const cx = width / 2 - btnSize / 2
    const cy = height / 2 - btnSize / 2
    const maxRadius = Math.min(cx, cy)

    // TODO this should check smallest angular length between hues instead
    if (chromaticHues.length * btnSize > Math.PI * maxRadius) {
      const a = 2 * Math.PI / chromaticHues.length
      swatches = chromaticHues.map((hue, i) => ({
        x: Math.sin(i * a) * maxRadius + cx,
        y: -Math.cos(i * a) * maxRadius + cy,
        c: twlchHue(hue, { epicycles: true, delta: delta / 100, contrast: contrast / 100 }).shade(500).hex
      }))
    } else {
      swatches = chromaticHues.map(hue => ({
        x: Math.sin(hue / 180 * Math.PI) * maxRadius + cx,
        y: -Math.cos(hue / 180 * Math.PI) * maxRadius + cy,
        c: twlchHue(hue, { epicycles: true, delta: delta / 100, contrast: contrast / 100 }).shade(500).hex
      }))
    }
  } else if (pickerShape === 'rectangle') {
    if (chromaticHues.length * btnSize > width) {
      const s = width / chromaticHues.length
      swatches = chromaticHues.map((hue, index) => ({
        x: index * s,
        y: height - btnSize,
        c: twlchHue(hue, { epicycles: true, delta: delta / 100, contrast: contrast / 100 }).shade(500).hex
      }))
    } else {
      swatches = chromaticHues.map(hue => ({
        x: (hue / 360) * width - btnSize / 2,
        y: height - btnSize,
        c: twlchHue(hue, { epicycles: true, delta: delta / 100, contrast: contrast / 100 }).shade(500).hex
      }))
    }
  }
})

$effect(() => {
  if (pickerShape === 'wheel') {
    canvasWidth = width - btnSize * 2
    canvasHeight = height - btnSize * 2
    canvasLeft = btnSize
    canvasTop = btnSize
  } else if (pickerShape === 'rectangle') {
    canvasWidth = width
    canvasHeight = height - btnSize - spacing
    canvasLeft = 0
    canvasTop = 0
  }

  canvasScaledWidth = Math.round(scale * canvasWidth)
  canvasScaledHeight = Math.round(scale * canvasHeight)
})

$effect(() => {
  const ctx = canvas.getContext('2d')

  if (canvas.width !== canvasScaledWidth) {
    canvas.width = canvasScaledWidth
  }

  if (canvas.height !== canvasScaledHeight) {
    canvas.height = canvasScaledHeight
  }

  if (!ctx) {
    return
  }

  const id = ctx.createImageData(canvasScaledWidth, canvasScaledHeight)
  const d = id.data

  async function fn () {
    try {
      if (pickerShape === 'wheel') {
        const r: { d: ImageDataArray } = await runWork({
          pickerShape,
          d,
          canvasScaledWidth,
          canvasScaledHeight,
          delta: delta / 100,
          contrast: contrast / 100,
          dark
        }) as { d: ImageDataArray }
        d.set(r.d)
      } else if (pickerShape === 'rectangle') {
        const r: { d: ImageDataArray } = await runWork({
          pickerShape,
          d,
          canvasScaledWidth,
          canvasScaledHeight,
          delta: delta / 100,
          contrast: contrast / 100
        }) as {
          d: ImageDataArray
        }
        d.set(r.d)
      }

      ctx!.putImageData(id, 0, 0)
    } catch {}
  }

  fn()
})

$effect(() => {
  if (pickerShape === 'wheel') {
    const cx = canvasWidth / 2
    const cy = canvasHeight / 2
    const maxRadius = Math.min(cx, cy) * (dark ? shade : (1_000 - shade)) / 1_000

    selectedX = Math.sin(h / 180 * Math.PI) * maxRadius + cx + btnSize - btnSize / 2
    selectedY = -Math.cos(h / 180 * Math.PI) * maxRadius + cy + btnSize - btnSize / 2
  } else if (pickerShape === 'rectangle') {
    selectedX = (h / 360) * canvasWidth - btnSize / 2
    selectedY = (shade / 1000) * canvasHeight - btnSize / 2
  }
})

$effect(() => {
  const ctx = canvasChroma.getContext('2d')

  const w = Math.round(width * scale)
  const he = Math.round(swatchHeight * scale)

  if (canvasChroma.width !== w) {
    canvasChroma.width = w
  }

  if (canvasChroma.height !== he) {
    canvasChroma.height = he
  }

  if (!ctx) {
    return
  }

  // ctx.clearRect(0, 0, canvasChroma.width, canvasChroma.height)

  const id = ctx.createImageData(canvasChroma.width, canvasChroma.height)
  const d = id.data

  for (let x = 0; x < canvasChroma.width; x++) {
    const delta = 2 * (x / canvasChroma.width - .5) * (chromaRange / 100)
    const scale = twlchHue(h, { epicycles: true, delta, contrast: contrast / 100 })
    const s = scale.shade(shade)

    for (let y = 0; y < canvasChroma.height; y++) {
      let p = (x + y * canvasChroma.width) * 4

      const rgb = s.rgb

      d[p++] = rgb.r
      d[p++] = rgb.g
      d[p++] = rgb.b
      d[p++] = 255
    }
  }

  ctx!.putImageData(id, 0, 0)
})

$effect(() => {
  const ctx = canvasContrast.getContext('2d')

  const w = Math.round(width * scale)
  const he = Math.round(swatchHeight * scale)

  if (canvasContrast.width !== w) {
    canvasContrast.width = w
  }

  if (canvasContrast.height !== he) {
    canvasContrast.height = he
  }

  if (!ctx) {
    return
  }

  const id = ctx.createImageData(canvasContrast.width, canvasContrast.height)
  const d = id.data

  for (let x = 0; x < canvasContrast.width; x++) {
    const contrast = x / (canvasContrast.width - 1)
    const scale = twlchHue(h, { epicycles: true, delta: delta / 100, contrast })
    const s = scale.shade(shade)

    for (let y = 0; y < canvasContrast.height; y++) {
      let p = (x + y * canvasContrast.width) * 4

      const rgb = s.rgb

      d[p++] = rgb.r
      d[p++] = rgb.g
      d[p++] = rgb.b
      d[p++] = 255
    }
  }

  ctx!.putImageData(id, 0, 0)
})

$effect(() => {
  function getScale() {
    const tw = twlchHue(h, { epicycles: true, delta: delta / 100, contrast: contrast / 100 })

    const name = colorName(tw.shade(500).hex)

    const scale: Scale = {
      id: 'scale',
      name,
      kind: 'color',
      family: {
        name,
        l: tw.swatches.map(({ l }) => l),
        c: tw.swatches.map(({ c }) => c),
        h: tw.swatches.map(({ h }) => h)
      },
      hex: tw.swatches.map(({ hex }) => hex),
      hue: h,
      code: callCode('twlch', h, {
        dataset: 'epicycles',
        interpolation: 'smooth',
        mode: 'snap',
        delta,
        contrast,
      })
    }

    return scale
  }

  onchange({
    get scales () {
      return [getScale()]
    }
  })
})

const HUE_CLICK_PRECISION = 10

function clickHandler ({ offsetX, offsetY }: MouseEvent) {
  if (pickerShape === 'wheel') {

    const cx = canvasWidth / 2
    const cy = canvasHeight / 2
    const maxRadius = Math.min(cx, cy)
    const dx = offsetX - cx
    const dy = offsetY - cy
    const angle = Math.atan2(dy, dx) * (180 / Math.PI)
    const s = Math.round(Math.sqrt((dx / maxRadius) ** 2 + (dy / maxRadius) ** 2) * 1_000)

    if (s > 1_000) {
      return
    }

    shade = dark ? s : (1_000 - s)
    h = Math.round(((angle + 90 + 360) % 360) * HUE_CLICK_PRECISION) / HUE_CLICK_PRECISION
  } else if (pickerShape === 'rectangle') {
    h = Math.round((360 * offsetX / canvasWidth) * HUE_CLICK_PRECISION) / HUE_CLICK_PRECISION
    shade = Math.round(offsetY / canvasHeight * 1_000)
  }
}

function swatchHandler (swatch: Preset) {
  h = chromaticHues[swatches.indexOf(swatch)]
  shade = 500
}

function shadeHandler (item: Swatch) {
  shade = item.shade
}


const CHROMA_CLICK_PRECISION = 10

function chromaHandler ({ offsetX }: MouseEvent) {
  delta = Math.round(2 * ((offsetX / width) - .5) * chromaRange * CHROMA_CLICK_PRECISION) / CHROMA_CLICK_PRECISION
}

const CONTRAST_CLICK_PRECISION = 10

function contrastHandler ({ offsetX }: MouseEvent) {
  contrast = Math.round((offsetX / width) * 100 * CONTRAST_CLICK_PRECISION) / CONTRAST_CLICK_PRECISION
}

function copyHandler () {
  const n = (v: number, d: number) => String(+v.toFixed(d));
  const c = copyFormat === 'hex' ? color.hex : `oklch(${n(color.l * 100, 1)}% ${n(color.c, 3)} ${n(color.h, 2)})`
  copy(c , `Copied color ${c}`)
}
</script>

<div style="width: {width + side * 2}px;">
  <div class="grid grid-cols-3 mt-2" style="grid-template-columns: {side}px {width}px {side}px; gap: {spacing}px">
    <div></div>
    <div class="relative" style="width: {width}px; height: {height}px;">
      <canvas onmousedown={clickHandler} bind:this={canvas} class="absolute"
              style="left: {canvasLeft}px; top: {canvasTop}px; width: {canvasWidth}px; height: {canvasHeight}px;"></canvas>
      <div class="absolute pointer-events-none"
           style="border: 1px solid black; top: {selectedY}px; left: {selectedX}px; width: {btnSize}px; height: {btnSize}px; border-radius: 50%;"></div>
      {#each swatches as swatch}
        <button type="button" class="absolute"
                aria-label="Color"
                onclick={() => swatchHandler(swatch)}
                style="border: 1px solid {dark ? '#000' : 'black'}; top: {swatch.y}px; left: {swatch.x}px; background: {swatch.c}; width: {btnSize}px; height: {btnSize}px; border-radius: 50%;"></button>
      {/each}
    </div>
    <div></div>
  </div>
  <div class="grid grid-cols-3 mt-2" style="grid-template-columns: {side}px {width}px {side}px; gap: {spacing * 2}px">
    <div class="items-center flex" style="line-height: 1; font-size: {fontSize}px;">Chroma</div>
    <div class="flex relative" style="width: {width}px; gap: {spacing}px">
      <canvas bind:this={canvasChroma}
              onclick={chromaHandler}
              class="absolute rounded-[3px]"
              style="width: {width}px; height: {swatchHeight}px;"></canvas>
      <div class="absolute pointer-events-none"
           style="border: .5px solid black; top: 0; left: {(delta + chromaRange) / (chromaRange * 2) * width}px; height: {swatchHeight}px"></div>
    </div>
    <div class="items-center flex" style="line-height: 1; font-size: {swatchHeight}px;"><input type="number"
                                                                                               bind:value={delta}
                                                                                               min={-chromaRange}
                                                                                               max={chromaRange}
                                                                                               style="width: {side}px; height: {swatchHeight}px; font-size: {fontSize}px;" />
    </div>
  </div>
  <div class="grid grid-cols-3 mt-2" style="grid-template-columns: {side}px {width}px {side}px; gap: {spacing * 2}px">
    <div class="items-center flex" style="line-height: 1; font-size: {fontSize}px;">Contrast</div>
    <div class="flex relative" style="width: {width}px; gap: {spacing}px">
      <canvas bind:this={canvasContrast}
              onclick={contrastHandler}
              class="absolute rounded-[3px]"
              style="width: {width}px; height: {swatchHeight}px;"></canvas>
      <div class="absolute pointer-events-none"
           style="border: .5px solid black; top: 0; left: {(contrast / 100) * width}px; height: {swatchHeight}px"></div>
    </div>
    <div class="items-center flex" style="line-height: 1; font-size: {swatchHeight}px;"><input type="number"
                                                                                               bind:value={contrast}
                                                                                               min={0}
                                                                                               max={100}
                                                                                               style="width: {side}px; height: {swatchHeight}px; font-size: {fontSize}px;" />
    </div>
  </div>
  <div class="grid grid-cols-3 mt-2" style="grid-template-columns: {side}px {width}px {side}px; gap: {spacing * 2}px">
    <div class="items-center flex" style="line-height: 1; font-size: {fontSize}px;">Shade</div>

    <div class="flex" style="width: {width}px; gap: {spacing}px">
      {#each items as item}
        <button class="flex-1 rounded-[3px]"
                aria-label="Shade"
                onclick={() => shadeHandler(item)}
                style="height: {swatchHeight}px; color: {item.shade > 500 ? '#fff' : '#000'}; background: {item.hex}"></button>
      {/each}
    </div>
    <div class="items-center flex" style="line-height: 1; font-size: {swatchHeight}px;"><input type="number"
                                                                                               bind:value={shade}
                                                                                               style="width: {side}px; height: {swatchHeight}px; font-size: {fontSize}px;" />
    </div>
  </div>
  <div class="grid grid-cols-3 mt-2" style="grid-template-columns: {side}px {width}px {side}px; gap: {spacing * 2}px">
    <div class="flex items-center" style="line-height: 1; font-size: {fontSize}px;">Hue</div>
    <button type="button" aria-label="Copy color" class="flex-1 text-center rounded-[3px] items-center flex justify-center"
         onclick={copyHandler}
         style="line-height: 1; font-size: {swatchHeight}px; height: {swatchHeight}px; color: {shade > 500 ? '#fff' : '#000'}; background: {color.hex}">
    </button>
    <div class="items-center flex" style="line-height: 1; font-size: {swatchHeight}px;"><input type="number"
                                                                                               bind:value={h}
                                                                                               style="width: {side}px; height: {swatchHeight}px; font-size: {fontSize}px;" />
    </div>
  </div>
</div>
