import { describe, expect, it } from "vitest";

import {
  Preset,
  SERIES_TEMPLATES,
  TOARU_PRESET_COLORS,
  resolveToaruColors,
  resolveToaruGradientStops,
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

  it("resolves multi-stop gradients for Item and two-stop gradients for others", () => {
    expect(
      resolveToaruGradientStops(Preset.Item, "#000000", "#ffffff"),
    ).toHaveLength(4);
    expect(
      resolveToaruGradientStops(Preset.Accelerator, "#000000", "#ffffff"),
    ).toHaveLength(2);
    expect(
      resolveToaruGradientStops(Preset.MentalOut, "#000000", "#ffffff"),
    ).toHaveLength(2);
  });

  it("keeps the custom colors", () => {
    expect(resolveToaruColors(Preset.Custom, "#123456", "#abcdef")).toEqual([
      "#123456",
      "#abcdef",
    ]);
  });

  it("places the highlight box on the fourth glyph for Item template", () => {
    const item = SERIES_TEMPLATES.find((t) => t.id === Preset.Item);
    expect(item?.box).toBe("3");
    expect(item?.text.railgun).toBe("少女共棲");
  });
});
