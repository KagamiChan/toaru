export const Preset = {
  Kagaku: "kagaku",
  Majutsu: "majutsu",
  Accelerator: "accelerator",
  Item: "item",
  MentalOut: "mentalout",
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

export const HighlightBox = {
  First: "0",
  Second: "1",
  Third: "2",
  Fourth: "3",
  None: "none",
} as const;

export type HighlightBox = (typeof HighlightBox)[keyof typeof HighlightBox];

export const LayoutStyle = {
  Railgun: "railgun",
  Accelerator: "accelerator",
  Item: "item",
} as const;

export type LayoutStyle = (typeof LayoutStyle)[keyof typeof LayoutStyle];

export interface GradientStop {
  color: string;
  offset: string;
}

export interface ToaruConfig {
  preset: Preset;
  direction: Direction;
  layout: LayoutStyle;
  box: HighlightBox;
  toaru: string;
  kagaku: string;
  no: string;
  railgun: string;
  nato: string;
  startColor: string;
  stopColor: string;
}

export const TOARU_PRESET_GRADIENTS = {
  [Preset.Kagaku]: [
    { color: "#EB7334", offset: "0%" },
    { color: "#E9131D", offset: "100%" },
  ],
  [Preset.Majutsu]: [
    { color: "#49B8E3", offset: "0%" },
    { color: "#00428D", offset: "100%" },
  ],
  [Preset.Accelerator]: [
    { color: "#949BA4", offset: "0%" },
    { color: "#B0002B", offset: "100%" },
  ],
  [Preset.Item]: [
    { color: "#00D6CC", offset: "0%" },
    { color: "#7670A9", offset: "45%" },
    { color: "#E83179", offset: "80%" },
    { color: "#EB4A5F", offset: "100%" },
  ],
  [Preset.MentalOut]: [
    { color: "#F7C948", offset: "0%" },
    { color: "#D97706", offset: "100%" },
  ],
} as const satisfies Record<
  Exclude<Preset, "custom">,
  readonly GradientStop[]
>;

export const TOARU_PRESET_COLORS = {
  [Preset.Kagaku]: {
    startColor: "#EB7334",
    stopColor: "#E9131D",
  },
  [Preset.Majutsu]: {
    startColor: "#49B8E3",
    stopColor: "#00428D",
  },
  [Preset.Accelerator]: {
    startColor: "#949BA4",
    stopColor: "#B0002B",
  },
  [Preset.Item]: {
    startColor: "#00D6CC",
    stopColor: "#E83179",
  },
  [Preset.MentalOut]: {
    startColor: "#F7C948",
    stopColor: "#D97706",
  },
} as const satisfies Record<
  Exclude<Preset, "custom">,
  { startColor: string; stopColor: string }
>;

export function resolveToaruGradientStops(
  preset: Preset,
  customStartColor: string,
  customStopColor: string,
): readonly GradientStop[] {
  if (preset === Preset.Custom) {
    return [
      { color: customStartColor, offset: "0%" },
      { color: customStopColor, offset: "100%" },
    ];
  }

  return TOARU_PRESET_GRADIENTS[preset];
}

export function resolveToaruColors(
  preset: Preset,
  customStartColor: string,
  customStopColor: string,
): readonly [startColor: string, stopColor: string] {
  if (preset === Preset.Custom) {
    return [customStartColor, customStopColor];
  }

  return [
    TOARU_PRESET_COLORS[preset].startColor,
    TOARU_PRESET_COLORS[preset].stopColor,
  ];
}

export function toCssLinearGradient(
  stops: readonly GradientStop[],
  angle = "135deg",
): string {
  const stopList = stops
    .map((stop) => `${stop.color} ${stop.offset}`)
    .join(", ");
  return `linear-gradient(${angle}, ${stopList})`;
}

export interface SeriesTemplate {
  id: Exclude<Preset, "custom">;
  preset: Exclude<Preset, "custom">;
  layout: LayoutStyle;
  box: HighlightBox;
  text: {
    toaru: string;
    kagaku: string;
    no: string;
    railgun: string;
    nato: string;
  };
}

export const SERIES_TEMPLATES: readonly SeriesTemplate[] = [
  {
    id: Preset.Kagaku,
    preset: Preset.Kagaku,
    layout: LayoutStyle.Railgun,
    box: HighlightBox.First,
    text: {
      toaru: "とある",
      kagaku: "科学",
      no: "の",
      railgun: "超電磁砲",
      nato: "レールガン",
    },
  },
  {
    id: Preset.Majutsu,
    preset: Preset.Majutsu,
    layout: LayoutStyle.Railgun,
    box: HighlightBox.First,
    text: {
      toaru: "とある",
      kagaku: "魔術",
      no: "の",
      railgun: "禁書目録",
      nato: "インデックス",
    },
  },
  {
    id: Preset.Accelerator,
    preset: Preset.Accelerator,
    layout: LayoutStyle.Accelerator,
    box: HighlightBox.First,
    text: {
      toaru: "とある",
      kagaku: "科学",
      no: "の",
      railgun: "一方通行",
      nato: "アクセラレータ",
    },
  },
  {
    id: Preset.Item,
    preset: Preset.Item,
    layout: LayoutStyle.Item,
    box: HighlightBox.Fourth,
    text: {
      toaru: "とある",
      kagaku: "暗部",
      no: "の",
      railgun: "少女共棲",
      nato: "アイテム",
    },
  },
  {
    id: Preset.MentalOut,
    preset: Preset.MentalOut,
    layout: LayoutStyle.Railgun,
    box: HighlightBox.First,
    text: {
      toaru: "とある",
      kagaku: "科学",
      no: "の",
      railgun: "心理掌握",
      nato: "メンタルアウト",
    },
  },
] as const;
