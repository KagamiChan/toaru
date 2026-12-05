import { z } from "zod";

import {
  Direction,
  Format,
  HighlightBox,
  LayoutStyle,
  Preset,
} from "./toaru-options";

export const TEXT_FIELDS = [
  "toaru",
  "kagaku",
  "no",
  "railgun",
  "nato",
] as const;

export type TextField = (typeof TEXT_FIELDS)[number];

export const TEXT_DEFAULTS = {
  toaru: "とある",
  kagaku: "科学",
  no: "の",
  railgun: "超電磁砲",
  nato: "レールガン",
} as const satisfies Record<TextField, string>;

export const DEFAULT_SCALE = 1;
export const DEFAULT_START_COLOR = "#00428D";
export const DEFAULT_STOP_COLOR = "#EB7334";

const HEX_COLOR_PATTERN = /^#[0-9a-fA-F]{6}$/;

export const generatorSearchSchema = z.object({
  preset: z
    .enum([
      Preset.Kagaku,
      Preset.Majutsu,
      Preset.Accelerator,
      Preset.Item,
      Preset.MentalOut,
      Preset.Custom,
    ])
    .catch(Preset.Kagaku),
  direction: z
    .enum([Direction.Horizontal, Direction.Vertical])
    .catch(Direction.Horizontal),
  layout: z
    .enum([LayoutStyle.Railgun, LayoutStyle.Accelerator, LayoutStyle.Item])
    .catch(LayoutStyle.Railgun),
  box: z
    .enum([
      HighlightBox.First,
      HighlightBox.Second,
      HighlightBox.Third,
      HighlightBox.Fourth,
      HighlightBox.None,
    ])
    .catch(HighlightBox.First),
  format: z.enum([Format.PNG, Format.SVG]).catch(Format.PNG),
  toaru: z.string().catch(TEXT_DEFAULTS.toaru),
  kagaku: z.string().catch(TEXT_DEFAULTS.kagaku),
  no: z.string().catch(TEXT_DEFAULTS.no),
  railgun: z.string().catch(TEXT_DEFAULTS.railgun),
  nato: z.string().catch(TEXT_DEFAULTS.nato),
  scale: z.coerce
    .number()
    .min(0.1)
    .max(4)
    .catch(DEFAULT_SCALE),
  startColor: z
    .string()
    .regex(HEX_COLOR_PATTERN)
    .catch(DEFAULT_START_COLOR),
  stopColor: z.string().regex(HEX_COLOR_PATTERN).catch(DEFAULT_STOP_COLOR),
});

export type GeneratorSearch = z.infer<typeof generatorSearchSchema>;

export const GENERATOR_DEFAULTS = {
  preset: Preset.Kagaku,
  direction: Direction.Horizontal,
  layout: LayoutStyle.Railgun,
  box: HighlightBox.First,
  format: Format.PNG,
  ...TEXT_DEFAULTS,
  scale: DEFAULT_SCALE,
  startColor: DEFAULT_START_COLOR,
  stopColor: DEFAULT_STOP_COLOR,
} as const satisfies GeneratorSearch;

const SEARCH_KEYS = [
  "toaru",
  "kagaku",
  "no",
  "railgun",
  "nato",
  "preset",
  "direction",
  "layout",
  "box",
  "format",
  "scale",
  "startColor",
  "stopColor",
] as const satisfies readonly (keyof GeneratorSearch)[];

type SearchKey = (typeof SEARCH_KEYS)[number];

const DEFAULT_BY_KEY: Record<SearchKey, string | number> = GENERATOR_DEFAULTS;

/**
 * Parses the raw query string without JSON coercion so text values such as
 * `""`, `"001"`, `"true"` and Unicode survive an URL round-trip unchanged.
 */
export function parseGeneratorSearch(search: string): Record<string, string> {
  const query = search.startsWith("?") ? search.slice(1) : search;
  const params = new URLSearchParams(query);
  const result: Record<string, string> = {};

  for (const [key, value] of params) {
    // Match URLSearchParams#get semantics for repeated keys.
    if (!(key in result)) {
      result[key] = value;
    }
  }

  return result;
}

/**
 * Serializes only non-default values so the shared URL stays short. Empty
 * strings are kept because they differ from every text default.
 */
export function stringifyGeneratorSearch(
  search: Record<string, unknown>,
): string {
  const params = new URLSearchParams();

  for (const key of SEARCH_KEYS) {
    const value = search[key];
    if (
      value === undefined ||
      value === DEFAULT_BY_KEY[key] ||
      (typeof value !== "string" && typeof value !== "number")
    ) {
      continue;
    }

    params.set(key, String(value));
  }

  const query = params.toString();
  return query ? `?${query}` : "";
}
