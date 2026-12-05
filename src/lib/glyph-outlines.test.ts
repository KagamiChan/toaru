import { describe, expect, it } from "vitest";

import {
  ITEM_COLORS,
  analyzeGlyphPath,
  assignItemComponentFills,
  fitHighlightSquare,
} from "./glyph-outlines";

describe("analyzeGlyphPath", () => {
  it("merges enclosed counter holes into their parent outer contour", () => {
    // Outer square 0..100 + inner hole 20..80 + separate small dot 120..140
    const d =
      "M0 0 L100 0 L100 100 L0 100 Z M20 20 L80 20 L80 80 L20 80 Z M120 10 L140 10 L140 30 L120 30 Z";
    const result = analyzeGlyphPath(d);

    expect(result).not.toBeNull();
    expect(result!.components).toHaveLength(2);
    // Larger component contains both the outer square and its hole
    expect(result!.components[0]!.d).toContain("M20 20");
    expect(result!.bbox).toEqual({ x: 0, y: 0, width: 140, height: 100 });
  });

  it("assigns whole-stroke Item colors to a 4-stroke glyph like 少", () => {
    // Simulate 少: center vertical, lower sweep, left dot, right dot
    const d = [
      "M45 0 L55 0 L55 55 L45 55 Z", // center vertical
      "M10 60 L75 50 L65 100 L10 100 Z", // lower sweep (largest)
      "M5 35 L25 35 L25 60 L5 60 Z", // left dot
      "M75 30 L95 30 L95 55 L75 55 Z", // right dot
    ].join(" ");

    const glyph = analyzeGlyphPath(d)!;
    const fills = assignItemComponentFills(glyph, "railgun", 0);

    expect(fills).toContain(ITEM_COLORS.cyan);
    expect(fills).toContain(ITEM_COLORS.violet);
    expect(fills).toContain(ITEM_COLORS.pink);
  });

  it("keeps un-sliced zones smooth without cyan cuts", () => {
    const d = "M0 0 L100 0 L100 100 L0 100 Z M120 0 L160 0 L160 100 L120 100 Z";
    const glyph = analyzeGlyphPath(d)!;

    expect(assignItemComponentFills(glyph, "kagaku", 0)).toEqual([
      "url(#toaru-item-an)",
      "url(#toaru-item-an)",
    ]);
    expect(assignItemComponentFills(glyph, "no", 0)).toEqual([
      "url(#toaru-item-no)",
      "url(#toaru-item-no)",
    ]);
  });

  it("fits an optically centered highlight square clamped to the canvas", () => {
    const rect = fitHighlightSquare(
      { x: 20, y: 500, width: 130, height: 130 },
      150,
      300,
      640,
    );

    expect(rect.width).toBe(150);
    expect(rect.height).toBe(150);
    expect(rect.x).toBeGreaterThanOrEqual(0);
    expect(rect.y + rect.height).toBeLessThanOrEqual(640);
  });
});
