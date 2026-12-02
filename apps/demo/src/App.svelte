<script lang="ts">
import { Toaster } from '$lib/components/ui/sonner'
import * as Tooltip from '$lib/components/ui/tooltip'
import Nav from './components/Nav.svelte'
import ScaleEditor from './components/ScaleEditor.svelte'
import ScaleList from './components/ScaleList.svelte'
import Swatches from './components/Swatches.svelte'
import PlotSection from './components/PlotSection.svelte'
import Usage from './components/Usage.svelte'
import { toast } from 'svelte-sonner'
import { theme } from '$lib/theme.svelte.ts'
import { readHash } from '$lib/share.ts'
import ColorPicker from './components/ColorPicker.svelte'
import * as ToggleGroup from '$lib/components/ui/toggle-group'
import CopyMenu from './components/CopyMenu.svelte'
import type { Scale } from '$lib/store.svelte.ts'

let pickerShape = $state('wheel')
let pickerSize = $state('medium')
let pickerScale: { scales: Scale[] } = $state({scales: [] })

readHash().then((ok) => {
  if (ok === false) toast.error('Couldn\'t read the shared link')
  else if (ok) toast.success('Loaded shared state')
})
</script>

<Tooltip.Provider>
  <div class="flex h-screen flex-col">
    <Nav />
    <div class="flex min-h-0 flex-1">
      <aside class="w-72 shrink-0 overflow-y-auto border-r bg-sidebar">
        <ScaleEditor />
      </aside>
      <main id="content" class="min-w-0 flex-1 overflow-y-auto">
        <div class="mx-auto flex max-w-5xl flex-col gap-16 p-8">
          <Swatches />
          <PlotSection kind="2d" title="Curves"
                       blurb="Lightness, chroma and hue for every scale across the 11 shades, with 0 (white), and 1000 (black) at the ends." />
          <PlotSection kind="3d" title="3D"
                       blurb="The same curves in the color space. Drag to orbit; guides join each shade across scales (or each point to the neutral axis)." />
          <section id="color-picker" class="flex flex-col scroll-mt-4">
            <div class="mb-4 flex items-center justify-between gap-x-4 gap-y-2">
              <h2 class="display text-2xl">Color Picker</h2>
              <div class="flex flex-wrap items-center justify-end gap-x-4 gap-y-2">
                <ToggleGroup.Root type="single" variant="outline" size="sm"
                                  bind:value={() => pickerSize, (v) => v && (pickerSize = v)} aria-label="Picker size">
                  <ToggleGroup.Item value="small">small</ToggleGroup.Item>
                  <ToggleGroup.Item value="medium">medium</ToggleGroup.Item>
                  <ToggleGroup.Item value="large">large</ToggleGroup.Item>
                </ToggleGroup.Root>
                <ToggleGroup.Root type="single" variant="outline" size="sm"
                                  bind:value={() => pickerShape, (v) => v && (pickerShape = v)}
                                  aria-label="Picker shape">
                  <ToggleGroup.Item value="wheel">wheel</ToggleGroup.Item>
                  <ToggleGroup.Item value="rectangle">rectangle</ToggleGroup.Item>
                </ToggleGroup.Root>
                <CopyMenu scales={pickerScale.scales} label="Copy this scale" text="Copy scale" />
              </div>
            </div>
            <p class="text-sm text-muted-foreground mb-6">Color picker based on epicycles formula.</p>
            <div class="flex justify-center">
              <ColorPicker onchange={(scale: {scales: Scale[]}) => pickerScale = scale} {pickerShape} width={{small: 180, medium: 180, large: 320}[pickerSize]}
                           height={{small: 76, medium: 180, large: 320}[pickerSize]} dark={theme.value === 'dark'} />
            </div>
          </section>
          <Usage />
        </div>
      </main>
      <aside class="w-80 shrink-0 border-l bg-sidebar">
        <ScaleList />
      </aside>
    </div>
  </div>
</Tooltip.Provider>
<Toaster theme={theme.value} />
