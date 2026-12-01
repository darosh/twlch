import Color from "colorjs.io";
import { tailwind } from "@darosh/twlch";
import type { Family } from "@darosh/twlch";
import {
  epicyclesAt,
  fourierAt,
  hctAt,
  towardEnd,
  twlch,
  twlchAnchors,
  twlchHue,
} from "@darosh/twlch";
import type { DatasetName, Generator, Interpolation, TwlchResult } from "@darosh/twlch";
import { colorName, uniqueName } from "./custom.ts";
import { oklchToHex } from "./color.ts";
import { SPACES, convertFamilies } from "./spaces.ts";
import type { PlotFamily, SpaceId } from "./spaces.ts";

/** Datasets in the UI. "fourier", "epicycles" and "hct" are dummy ones: the chromatic scales computed by a fitted model. */
export type Dataset = DatasetName | Generator;
export const DATASETS: Dataset[] = ["chromatic", "neutral", "fourier", "epicycles", "hct"];
/** The library's dataset and (optional) generator behind a UI dataset. */
export const libDataset = (d: Dataset): { dataset: DatasetName; generator?: Generator } =>
  d === "fourier" || d === "epicycles" || d === "hct"
    ? { dataset: "chromatic", generator: d }
    : { dataset: d };
const isGenerated = (d: Dataset) => d === "fourier" || d === "epicycles" || d === "hct";
/** The global contrast reaches only the epicycles set (see `contrast` in the library). */
const contrastOf = (d: Dataset, own: number, shift: number) =>
  d === "epicycles" ? Math.min(1, Math.max(0, own + shift)) : 0;
/** Custom scales are shared by the chromatic and computed datasets; neutral keeps its own. */
const poolOf = (d: Dataset) => (d === "neutral" ? "neutral" : "chromatic");
/** Library options that select a dataset. */
const datasetOpts = (d: Dataset, contrast = 0) => {
  const { dataset, generator } = libDataset(d);
  return generator ? { dataset, [generator]: true, contrast } : { dataset };
};

/** The colour with its OKLCH hue turned by `deg` degrees (unclipped, so nothing is gamut-rounded). */
export function nudged(color: string, deg: number): string {
  if (!deg) return color;
  const [l, c, h] = new Color(color).to("oklch").coords;
  const hue = ((((h == null || Number.isNaN(h) ? 0 : h) + deg) % 360) + 360) % 360;
  return `oklch(${l} ${c} ${hue})`;
}

type DefBase = { dataset: Dataset; interpolation: Interpolation };
export type CustomDef = DefBase &
  (
    | {
        id: string;
        kind: "color";
        name: string;
        autoName: boolean;
        color: string;
        mode: "snap" | "match";
        delta: number;
        /** 0 … 1 contrast fix (epicycles dataset only). */
        contrast: number;
        shade: number | null;
        /** Degrees added to the colour's OKLCH hue before it is fitted (manual compensation). */
        hueNudge: number;
      }
    | {
        id: string;
        kind: "hue";
        name: string;
        autoName: boolean;
        hue: number;
        delta: number;
        contrast: number;
        bulk: boolean;
      }
  );

/** A CustomDef without its id (distributes over the union). */
export type CustomSpec = CustomDef extends infer D
  ? D extends unknown
    ? Omit<D, "id">
    : never
  : never;
export type ScaleFilter = "all" | "factory" | "custom";
export const FILTERS: ScaleFilter[] = ["all", "factory", "custom"];

export type SharedState = {
  dataset: Dataset;
  filter: ScaleFilter;
  copyFormat: "hex" | "oklch";
  space: SpaceId;
  global: GlobalShift;
  custom: CustomSpec[];
};

/** Relative shifts applied on top of every scale (stock and custom); the scales' own values stay untouched. */
export type GlobalShift = {
  /** -1 … 1, added to every scale's contrast fix (tone ladder), which is then kept within 0 … 1; epicycles dataset only. */
  contrast: number;
  /** Degrees added to every scale's OKLCH hue. */
  hue: number;
  /** Added to every scale's chroma δ (chroma × (1 + δ)). */
  delta: number;
};
export const NO_SHIFT: GlobalShift = { hue: 0, delta: 0, contrast: 0 };

const wrap360 = (a: number) => ((a % 360) + 360) % 360;

export type Scale = {
  id: string;
  name: string;
  kind: "tailwind" | "color" | "hue";
  family: Family;
  /** #rrggbb per shade */
  hex: string[];
  /** Shade-500 hue, used for sorting. */
  hue: number;
  result?: TwlchResult;
  /** The library call that regenerates this scale, e.g. `twlch("#3b82f6", { delta: 0.2 })`. */
  code?: string;
  /**
   * The scale read straight from the model's function at 12 points per shade step, for the smooth plot
   * lines (instead of PCHIP through the 11 shades). Only for scales that are exactly the function.
   */
  dense?: Family;
  /** `dense` over the wide range (`WIDE_SHADES`, 0 … 1000), for the Curves plot. */
  denseWide?: Family;
};

/** The shades of the Curves plot: Tailwind's, plus 0 and 25 towards white and 975 and 1000 towards black. */
export const WIDE_SHADES = [0, 25, ...tailwind.shades, 975, 1000];
/** A family of the 11 Tailwind shades extended to `WIDE_SHADES`: the ends run to white and black. */
function widen(f: Family): Family {
  const col = (i: number) => ({ l: f.l[i], c: f.c[i], h: f.h[i] });
  const n = f.l.length;
  const lo = [0, 25].map((s) => towardEnd(s, col(0), col(1), col(2)));
  const hi = [975, 1000].map((s) => towardEnd(s, col(n - 1), col(n - 2), col(n - 3)));
  const all = [...lo, ...f.l.map((l, i) => ({ l, c: f.c[i], h: f.h[i] })), ...hi];
  return { name: f.name, l: all.map((s) => s.l), c: all.map((s) => s.c), h: all.map((s) => s.h) };
}

const DENSE = 12; // points per shade step, as the plots resample
/** A scale of a computed set at `hue`, sampled between the shades from the model's own function. */
function denseAt(
  generator: Generator,
  hue: number,
  name: string,
  contrast = 0,
  shades: number[] = tailwind.shades,
): Family {
  const at = { fourier: fourierAt, epicycles: epicyclesAt, hct: hctAt }[generator];
  const l: number[] = [];
  const c: number[] = [];
  const h: number[] = [];
  for (let k = 0; k <= (shades.length - 1) * DENSE; k++) {
    const pos = k / DENSE;
    const lo = Math.min(Math.floor(pos), shades.length - 2);
    const s = at(shades[lo] + (pos - lo) * (shades[lo + 1] - shades[lo]), hue, contrast);
    l.push(s.l);
    c.push(s.c);
    h.push(s.h);
  }
  return { name, l, c, h };
}

const num = (n: number) => String(+n.toFixed(3));
/** `twlch("#abc", { … })` / `twlchHue(210, { … })` source with the library defaults left out. */
export function callCode(
  fn: "twlch" | "twlchHue",
  arg: string | number,
  opts: Record<string, unknown>,
) {
  const defaults: Record<string, unknown> = {
    dataset: "chromatic",
    interpolation: "smooth",
    mode: "snap",
    delta: 0,
    contrast: 0,
  };
  const parts = Object.entries(opts)
    .filter(([k, v]) => v !== undefined && v !== defaults[k])
    .map(
      ([k, v]) =>
        `${k}: ${typeof v === "string" ? JSON.stringify(v) : typeof v === "number" ? num(v) : String(v)}`,
    );
  const a = typeof arg === "number" ? num(arg) : JSON.stringify(arg);
  return `${fn}(${a}${parts.length ? `, { ${parts.join(", ")} }` : ""})`;
}

const hexOf = (n: number) => "#" + n.toString(16).padStart(6, "0");
let counter = 0;
const nextId = () => `c${++counter}`;

function fromResult(def: CustomDef, r: TwlchResult, dataset: Dataset, contrast = 0): Scale {
  const { generator } = libDataset(dataset);
  const family: Family = {
    name: def.name,
    l: r.swatches.map((s) => s.l),
    c: r.swatches.map((s) => s.c),
    h: r.swatches.map((s) => s.h),
  };
  return {
    id: def.id,
    name: def.name,
    kind: def.kind,
    family,
    hex: r.swatches.map((s) => s.hex),
    hue: family.h[5],
    result: r,
    // exactly the function only when nothing bends or scales it: a hue, or a colour snapped to a scale
    dense:
      generator && def.delta === 0 && (def.kind === "hue" || def.mode === "snap")
        ? denseAt(generator, r.hue, def.name, contrast)
        : undefined,
    denseWide:
      generator && def.delta === 0 && (def.kind === "hue" || def.mode === "snap")
        ? denseAt(generator, r.hue, def.name, contrast, WIDE_SHADES)
        : undefined,
  };
}

class Store {
  dataset = $state<Dataset>("chromatic");
  space = $state<SpaceId>("oklch");
  smooth = $state(true);
  guides = $state(true);
  copyFormat = $state<"hex" | "oklch">("oklch");
  filter = $state<ScaleFilter>("all");
  hover = $state<string | null>(null);
  selectedId = $state<string | null>(null);
  custom = $state<CustomDef[]>([]);
  global = $state<GlobalShift>({ ...NO_SHIFT });

  private memo = new Map<string, { key: string; scale: Scale }>();

  spaceInfo = $derived(SPACES[this.space]);

  /** All scales sorted around the hue wheel. */
  scales = $derived.by<Scale[]>(() => {
    const { hue: gHue, delta: gDelta } = this.global;
    const gContrast = contrastOf(this.dataset, 0, this.global.contrast);
    const generated = isGenerated(this.dataset);
    const { generator } = libDataset(this.dataset);
    // fourier / epicycles / hct: the model evaluated at each chromatic family's hue, to compare against the real ones.
    // The global shift moves the hue the model is sampled at (so L, C and the hue drift follow), and δ goes through the model.
    const source: Family[] = generated
      ? tailwind.chromatic.map((f): Family => {
          const r = twlchHue(wrap360(f.h[5] + gHue), {
            ...datasetOpts(this.dataset, gContrast),
            delta: Math.max(-0.99, gDelta),
          });
          return {
            name: f.name,
            l: r.swatches.map((s) => s.l),
            c: r.swatches.map((s) => s.c),
            h: r.swatches.map((s) => s.h),
          };
        })
      : tailwind[this.dataset as "chromatic" | "neutral"];
    const hueOf = new Map(tailwind.chromatic.map((f) => [f.name, f.h[5]]));
    const shifted = gHue !== 0 || gDelta !== 0;
    const stock = source.map((f0): Scale => {
      // real data has no model to resample, so its finished scales are rotated / scaled instead
      const f: Family =
        shifted && !generated
          ? {
              ...f0,
              c: f0.c.map((c) => c * Math.max(0, 1 + gDelta)),
              h: f0.h.map((h) => wrap360(h + gHue)),
            }
          : f0;
      return {
        id: "tw:" + f0.name,
        name: f0.name,
        kind: "tailwind",
        family: f,
        // the model's smooth function is exact only without a chroma scale
        dense:
          generator && gDelta === 0
            ? denseAt(
                generator,
                wrap360((hueOf.get(f0.name) ?? f0.h[5]) + gHue),
                f0.name,
                gContrast,
              )
            : undefined,
        denseWide:
          generator && gDelta === 0
            ? denseAt(
                generator,
                wrap360((hueOf.get(f0.name) ?? f0.h[5]) + gHue),
                f0.name,
                gContrast,
                WIDE_SHADES,
              )
            : undefined,
        hex: f.l.map((_, i) => hexOf(oklchToHex(f.l[i], f.c[i], f.h[i]))),
        hue: f.h[5],
        // only a computed set is exactly twlchHue(); real Tailwind scales (with any global shift) export their values
        code: generated
          ? callCode("twlchHue", wrap360((hueOf.get(f0.name) ?? f0.h[5]) + gHue), {
              ...datasetOpts(this.dataset, gContrast),
              delta: Math.max(-0.99, gDelta),
            })
          : undefined,
      };
    });
    const own: Scale[] = [];
    // Editing one scale shouldn't regenerate the other 50: reuse results whose parameters didn't change.
    const seen = new Map<string, { key: string; scale: Scale }>();
    for (const def of this.custom) {
      if (poolOf(def.dataset) !== poolOf(this.dataset)) continue; // chromatic and computed datasets share their custom scales
      const key = this.dataset + JSON.stringify(def) + "|" + gHue + "|" + gDelta + "|" + gContrast;
      const hit = this.memo.get(def.id);
      if (hit && hit.key === key) {
        seen.set(def.id, hit);
        own.push(hit.scale);
        continue;
      }
      try {
        // final values = the scale's own plus the global shift
        const delta = Math.max(-0.99, def.delta + gDelta);
        const contrast = contrastOf(this.dataset, def.contrast, this.global.contrast);
        const base = {
          ...datasetOpts(this.dataset, contrast),
          delta,
          interpolation: def.interpolation,
        };
        const r =
          def.kind === "color"
            ? twlch(nudged(def.color, def.hueNudge + gHue), {
                ...base,
                mode: def.mode,
                shade: def.shade ?? undefined,
              })
            : twlchHue(wrap360(def.hue + gHue), base);
        const scale = fromResult({ ...def, delta }, r, this.dataset, contrast);
        scale.code =
          def.kind === "color"
            ? callCode("twlch", nudged(def.color, def.hueNudge + gHue), {
                ...base,
                mode: def.mode,
                shade: def.shade ?? undefined,
              })
            : callCode("twlchHue", wrap360(def.hue + gHue), base);
        seen.set(def.id, { key, scale });
        own.push(scale);
      } catch {
        // keep the app alive if a model can't be built for this dataset
      }
    }
    this.memo = seen;
    return [...stock, ...own].sort((a, b) => a.hue - b.hue);
  });

  /** `scales` narrowed by the panel filter. */
  visible = $derived(
    this.filter === "all"
      ? this.scales
      : this.scales.filter((s) => (this.filter === "factory") === (s.kind === "tailwind")),
  );

  selected = $derived(this.scales.find((s) => s.id === this.selectedId) ?? null);
  selectedDef = $derived(this.custom.find((d) => d.id === this.selectedId) ?? null);
  plotFamilies = $derived.by<PlotFamily[]>(() => {
    const fams = convertFamilies(
      this.visible.map((s) => s.family),
      this.spaceInfo,
    );
    if (!this.smooth) return fams;
    // smooth lines of computed scales come from the model's function, not PCHIP through the 11 shades
    const idx = this.visible.flatMap((s, i) => (s.dense ? [i] : []));
    const dense = convertFamilies(
      idx.map((i) => this.visible[i].dense as Family),
      this.spaceInfo,
    );
    idx.forEach((i, q) => (fams[i] = { ...fams[i], dense: dense[q] }));
    return fams;
  });
  /** `plotFamilies` over `WIDE_SHADES` (0 … 1000), for the Curves plot. */
  plotFamiliesWide = $derived.by<PlotFamily[]>(() => {
    const wide = this.visible.map((s) => widen(s.family));
    const fams = convertFamilies(wide, this.spaceInfo).map((f, i) => ({
      ...f,
      oklch: wide[i],
      oklchDense: this.visible[i].denseWide,
    }));
    if (!this.smooth) return fams;
    const idx = this.visible.flatMap((s, i) => (s.denseWide ? [i] : []));
    const dense = convertFamilies(
      idx.map((i) => this.visible[i].denseWide as Family),
      this.spaceInfo,
    );
    idx.forEach((i, q) => (fams[i] = { ...fams[i], dense: dense[q] }));
    return fams;
  });
  /** For fourier / epicycles / hct: the model sampled every 2° of hue, so smooth 3D guides use its exact values. */
  ringFamilies = $derived.by<PlotFamily[] | null>(() => {
    if (!isGenerated(this.dataset)) return null;
    const opts = datasetOpts(this.dataset, contrastOf(this.dataset, 0, this.global.contrast));
    const sampled: Family[] = [];
    for (let a = 0; a < 360; a += 2) {
      const r = twlchHue(a, opts);
      sampled.push({
        name: `h${a}`,
        l: r.swatches.map((s) => s.l),
        c: r.swatches.map((s) => s.c),
        h: r.swatches.map((s) => s.h),
      });
    }
    return convertFamilies(sampled, this.spaceInfo);
  });
  /** Curve colour per scale: its base colour (shade 500), so lines match what the swatches show. */
  colors = $derived(
    Object.fromEntries(
      this.visible.map((s) => [s.name, parseInt(s.hex[5].slice(1), 16)]),
    ) as Record<string, number>,
  );

  private names(except?: string) {
    return new Set(this.scales.filter((s) => s.id !== except).map((s) => s.name));
  }

  /** Editable scales that belong to the dataset on screen. */
  mine = $derived(this.custom.filter((d) => poolOf(d.dataset) === poolOf(this.dataset)));

  addColor(color = "#3b82f6", interpolation: Interpolation = "smooth") {
    const def: CustomDef = {
      id: nextId(),
      kind: "color",
      dataset: this.dataset,
      interpolation,
      name: uniqueName(colorName(color), this.names()),
      autoName: true,
      color,
      mode: "snap",
      delta: 0,
      contrast: 0,
      shade: null,
      hueNudge: 0,
    };
    this.custom = [...this.custom, def];
    this.selectedId = def.id;
  }

  addHue(hue: number, bulk = false, interpolation: Interpolation = "smooth") {
    const r = twlchHue(hue, { ...datasetOpts(this.dataset), interpolation });
    const def: CustomDef = {
      id: nextId(),
      kind: "hue",
      dataset: this.dataset,
      interpolation,
      name: uniqueName(colorName(r.swatches[5].hex), this.names()),
      autoName: true,
      hue,
      delta: 0,
      contrast: 0,
      bulk,
    };
    this.custom = [...this.custom, def];
    return def;
  }

  /** Insert `n` scales between every pair of neighbouring dataset scales (replacing earlier bulk ones). */
  bulkAdd(n: number, interpolation: Interpolation = "smooth") {
    const ds = this.dataset;
    this.custom = this.custom.filter(
      (d) => !(d.kind === "hue" && d.bulk && poolOf(d.dataset) === poolOf(ds)),
    );
    const { dataset, generator } = libDataset(ds);
    const anchors = twlchAnchors(dataset, interpolation, generator);
    const taken = this.names();
    const defs: CustomDef[] = [];
    anchors.forEach((a, i) => {
      const next = i + 1 < anchors.length ? anchors[i + 1] : anchors[0] + 360;
      for (let k = 1; k <= n; k++) {
        const hue = (a + (k * (next - a)) / (n + 1)) % 360;
        const r = twlchHue(hue, { ...datasetOpts(ds), interpolation });
        const name = uniqueName(colorName(r.swatches[5].hex), taken);
        taken.add(name);
        defs.push({
          id: nextId(),
          kind: "hue",
          dataset: ds,
          interpolation,
          name,
          autoName: true,
          hue,
          delta: 0,
          contrast: 0,
          bulk: true,
        });
      }
    });
    this.custom = [...this.custom, ...defs];
    return defs.length;
  }

  /** Copy a stock scale into an editable one anchored at its shade-500 colour. */
  duplicate(s: Scale) {
    this.addColor(s.hex[5]);
  }

  /** Apply a patch to a def; keeps an auto name following the colour. */
  private patched(d: CustomDef, patch: Partial<CustomDef>): CustomDef {
    const next = { ...d, ...patch } as CustomDef;
    if (next.autoName && patch.name === undefined) {
      // follow the colour while the name hasn't been typed by hand
      const probe =
        next.kind === "color"
          ? next.color
          : twlchHue(next.hue, {
              ...datasetOpts(this.dataset),
              interpolation: next.interpolation,
            }).swatches[5].hex;
      next.name = uniqueName(colorName(probe), this.names(d.id));
    }
    if (patch.name !== undefined) next.autoName = false;
    return next;
  }

  update(id: string, patch: Partial<CustomDef>) {
    this.custom = this.custom.map((d) => (d.id === id ? this.patched(d, patch) : d));
  }

  /** Patch every custom def; `fn` returns the patch for each (or null to skip it). */
  updateAll(fn: (d: CustomDef) => Partial<CustomDef> | null) {
    this.custom = this.custom.map((d) => {
      const p = fn(d);
      return p ? this.patched(d, p) : d;
    });
  }

  /** Set fit mode, shade or interpolation on every def the field applies to. */
  setAll(patch: { mode?: "snap" | "match"; shade?: number | null; interpolation?: Interpolation }) {
    const { interpolation, ...colorOnly } = patch;
    this.updateAll((d) => {
      const p: Partial<CustomDef> = {};
      if (interpolation !== undefined) p.interpolation = interpolation;
      if (d.kind === "color") Object.assign(p, colorOnly);
      return Object.keys(p).length ? p : null;
    });
  }

  remove(id: string) {
    this.custom = this.custom.filter((d) => d.id !== id);
    if (this.selectedId === id) this.selectedId = null;
  }

  /** The state worth sharing; ids are dropped and regenerated by `restore`. */
  snapshot(): SharedState {
    return {
      dataset: this.dataset,
      filter: this.filter,
      copyFormat: this.copyFormat,
      space: this.space,
      global: { ...this.global },
      custom: this.custom.map((d): CustomSpec => {
        const { id: _id, ...rest } = d;
        return rest;
      }),
    };
  }

  restore(s: SharedState) {
    this.dataset = s.dataset;
    this.filter = s.filter;
    this.copyFormat = s.copyFormat;
    this.space = s.space;
    this.global = { ...s.global };
    this.custom = s.custom.map((d) => ({ ...d, id: nextId() }) as CustomDef);
    this.selectedId = null;
  }

  /** Remove every editable scale of the dataset on screen. */
  clearCustom() {
    const gone = new Set(this.mine.map((d) => d.id));
    this.custom = this.custom.filter((d) => !gone.has(d.id));
    if (this.selectedId && gone.has(this.selectedId)) this.selectedId = null;
  }
}

export const store = new Store();

export function isValidColor(text: string): boolean {
  try {
    new Color(text);
    return true;
  } catch {
    return false;
  }
}

/** Text shown in tooltips and copied to the clipboard for one swatch. */
export function swatchValue(s: Scale, i: number, format: "hex" | "oklch"): string {
  if (format === "hex") return s.hex[i];
  const { l, c, h } = { l: s.family.l[i], c: s.family.c[i], h: s.family.h[i] };
  const n = (v: number, d: number) => String(+v.toFixed(d));
  return `oklch(${n(l * 100, 1)}% ${n(c, 3)} ${n(h, 2)})`;
}
