import { describe, expect, it } from "vitest";

import {
  getToaruLayout,
  horizontalLayout,
  verticalLayout,
} from "./glyph-layout";
import { Direction } from "./toaru-options";

describe("getToaruLayout", () => {
  it("returns the horizontal layout by default", () => {
    expect(getToaruLayout(Direction.Horizontal)).toBe(horizontalLayout);
    expect(horizontalLayout.width).toBe(640);
    expect(horizontalLayout.height).toBe(300);
  });

  it("returns the vertical layout with the export-safe rotation", () => {
    expect(getToaruLayout(Direction.Vertical)).toBe(verticalLayout);
    expect(verticalLayout.width).toBe(300);
    expect(verticalLayout.height).toBe(640);
    expect(verticalLayout.subtitle.transform).toBe("rotate(90 15 300)");
    expect(verticalLayout.subtitle.letterSpacing).toBe("0.45em");
  });

  it("returns distinct official proportions per series layout style", () => {
    expect(horizontalLayout.glyphs.railgun).toHaveLength(4);
    expect(verticalLayout.glyphs.railgun).toHaveLength(4);
    expect(getToaruLayout(Direction.Horizontal, "item").glyphs.railgun[0]!.fontSize).toBeGreaterThan(
      getToaruLayout(Direction.Horizontal, "railgun").glyphs.railgun[0]!.fontSize,
    );
    expect(getToaruLayout(Direction.Horizontal, "accelerator").subtitle.fontSize).toBeLessThan(
      getToaruLayout(Direction.Horizontal, "item").subtitle.fontSize,
    );
  });
});
