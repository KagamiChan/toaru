import { describe, expect, it } from "vitest";

import {
  Preset,
  TOARU_PRESET_COLORS,
  resolveToaruColors,
} from "./toaru-options";

describe("resolveToaruColors", () => {
  it("uses the kagaku palette", () => {
    expect(resolveToaruColors(Preset.Kagaku, "#000000", "#ffffff")).toEqual([
      TOARU_PRESET_COLORS.kagaku.startColor,
      TOARU_PRESET_COLORS.kagaku.stopColor,
    ]);
  });

  it("uses the majutsu palette", () => {
    expect(resolveToaruColors(Preset.Majutsu, "#000000", "#ffffff")).toEqual([
      TOARU_PRESET_COLORS.majutsu.startColor,
      TOARU_PRESET_COLORS.majutsu.stopColor,
    ]);
  });

  it("keeps the custom colors", () => {
    expect(resolveToaruColors(Preset.Custom, "#123456", "#abcdef")).toEqual([
      "#123456",
      "#abcdef",
    ]);
  });
});
