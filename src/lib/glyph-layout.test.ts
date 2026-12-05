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
    expect(verticalLayout.subtitle.transform).toBe("rotate(90 15 310)");
    expect(verticalLayout.subtitle.letterSpacing).toBe("0.5em");
  });

  it("keeps the expected glyph positions for both directions", () => {
    expect(horizontalLayout.glyphs.railgun).toHaveLength(4);
    expect(verticalLayout.glyphs.railgun).toHaveLength(4);
    expect(horizontalLayout.glyphs.toaru[0]).toMatchObject({
      x: 0,
      y: 120,
      fontSize: 140,
    });
    expect(verticalLayout.glyphs.toaru[0]).toMatchObject({
      x: 150,
      y: 115,
      fontSize: 140,
    });
  });
});
