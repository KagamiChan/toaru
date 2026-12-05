export const Preset = {
  Kagaku: "kagaku",
  Majutsu: "majutsu",
  Custom: "custom",
} as const;

export type Preset = (typeof Preset)[keyof typeof Preset];

export const Direction = {
  Horizontal: "horizontal",
  Vertical: "vertical",
} as const;

export type Direction = (typeof Direction)[keyof typeof Direction];

export const Format = {
  PNG: "png",
  SVG: "svg",
} as const;

export type Format = (typeof Format)[keyof typeof Format];

export interface ToaruConfig {
  preset: Preset;
  direction: Direction;
  toaru: string;
  kagaku: string;
  no: string;
  railgun: string;
  nato: string;
  startColor: string;
  stopColor: string;
}

export const TOARU_PRESET_COLORS = {
  [Preset.Kagaku]: {
    startColor: "#EB7334",
    stopColor: "#E9131D",
  },
  [Preset.Majutsu]: {
    startColor: "#49B8E3",
    stopColor: "#00428D",
  },
} as const satisfies Record<
  Exclude<Preset, "custom">,
  { startColor: string; stopColor: string }
>;

export function resolveToaruColors(
  preset: Preset,
  customStartColor: string,
  customStopColor: string,
): readonly [startColor: string, stopColor: string] {
  if (preset === Preset.Kagaku) {
    return [
      TOARU_PRESET_COLORS[Preset.Kagaku].startColor,
      TOARU_PRESET_COLORS[Preset.Kagaku].stopColor,
    ];
  }

  if (preset === Preset.Majutsu) {
    return [
      TOARU_PRESET_COLORS[Preset.Majutsu].startColor,
      TOARU_PRESET_COLORS[Preset.Majutsu].stopColor,
    ];
  }

  return [customStartColor, customStopColor];
}
