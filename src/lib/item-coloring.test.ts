import { describe, expect, it } from "vitest";

import {
  ITEM_COLORS,
  ITEM_KAGAKU_FALLBACK_FILLS,
  ITEM_NO_FALLBACK_FILL,
  ITEM_RAILGUN_FALLBACK_FILLS,
  ITEM_TOARU_FALLBACK_FILLS,
  assignItemComponentFills,
} from "./item-coloring";
import { analyzeGlyphPath } from "./svg-geometry";

const compound = analyzeGlyphPath(
  [
    "M45 0 L55 0 L55 55 L45 55 Z", // center vertical
    "M10 60 L75 50 L65 100 L10 100 Z", // lower sweep (largest)
    "M5 35 L25 35 L25 60 L5 60 Z", // left dot
    "M75 30 L95 30 L95 55 L75 55 Z", // right dot
  ].join(" "),
)!;

describe("assignItemComponentFills", () => {
  it("assigns whole-stroke Item colors to a 4-stroke glyph like 少", () => {
    const fills = assignItemComponentFills(compound, "railgun", 0);

    expect(fills).toContain(ITEM_COLORS.cyan);
    expect(fills).toContain(ITEM_COLORS.violet);
    expect(fills).toContain(ITEM_COLORS.pink);
  });

  it("keeps un-sliced zones smooth without cyan cuts", () => {
    const glyph = analyzeGlyphPath(
      "M0 0 L100 0 L100 100 L0 100 Z M120 0 L160 0 L160 100 L120 100 Z",
    )!;

    expect(assignItemComponentFills(glyph, "kagaku", 0)).toEqual([
      "url(#toaru-item-an)",
      "url(#toaru-item-an)",
    ]);
    expect(assignItemComponentFills(glyph, "kagaku", 1)).toEqual([
      "url(#toaru-item-bu)",
      "url(#toaru-item-bu)",
    ]);
    expect(assignItemComponentFills(glyph, "no", 0)).toEqual([
      "url(#toaru-item-no)",
      "url(#toaru-item-no)",
    ]);
  });

  it("falls back to a single hard-cut gradient for one-stroke glyphs", () => {
    const glyph = analyzeGlyphPath("M0 0 L100 0 L100 100 L0 100 Z")!;

    expect(assignItemComponentFills(glyph, "railgun", 0)).toEqual([
      "url(#toaru-item-single-bl)",
    ]);
    expect(assignItemComponentFills(glyph, "railgun", 1)).toEqual([
      "url(#toaru-item-single-tl)",
    ]);
    expect(assignItemComponentFills(glyph, "toaru", 0)).toEqual([
      "url(#toaru-item-to)",
    ]);
    expect(assignItemComponentFills(glyph, "toaru", 1)).toEqual([
      "url(#toaru-item-a)",
    ]);
  });

  it("exports the preview fallback fill tables", () => {
    expect(ITEM_TOARU_FALLBACK_FILLS).toHaveLength(3);
    expect(ITEM_KAGAKU_FALLBACK_FILLS).toHaveLength(2);
    expect(ITEM_NO_FALLBACK_FILL).toBe("url(#toaru-item-no)");
    expect(ITEM_RAILGUN_FALLBACK_FILLS).toHaveLength(4);
  });
});
