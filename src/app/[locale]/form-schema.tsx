"use client";
import { z } from "zod";

import { Direction, Format, Preset } from "~/lib/toaru-options";

export { Direction, Format, Preset };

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
