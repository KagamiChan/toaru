import { z } from "zod";

import { Direction, Format, Preset } from "./toaru-options";

export const TEXT_FIELDS = [
  "toaru",
  "kagaku",
  "no",
  "railgun",
  "nato",
] as const;

export type TextField = (typeof TEXT_FIELDS)[number];

export const FormSchema = z.object({
  preset: z.enum([Preset.Kagaku, Preset.Majutsu, Preset.Custom]),
  direction: z.enum([Direction.Horizontal, Direction.Vertical]),
  format: z.enum([Format.PNG, Format.SVG]),
  toaru: z.string(),
  kagaku: z.string(),
  no: z.string(),
  railgun: z.string(),
  nato: z.string(),
  scale: z.number(),
  startColor: z.string(),
  stopColor: z.string(),
});

export type GeneratorFormValues = z.infer<typeof FormSchema>;

export const TEXT_DEFAULTS: Record<TextField, string> = {
  toaru: "とある",
  kagaku: "科学",
  no: "の",
  railgun: "超電磁砲",
  nato: "レールガン",
};

export const GENERATOR_DEFAULTS: GeneratorFormValues = {
  preset: Preset.Kagaku,
  direction: Direction.Horizontal,
  format: Format.PNG,
  scale: 1,
  startColor: "#00428D",
  stopColor: "#EB7334",
  ...TEXT_DEFAULTS,
};
