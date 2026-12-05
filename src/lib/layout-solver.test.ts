import { describe, expect, it } from "vitest";

import { horizontalLayout, verticalLayout } from "./glyph-layout";
import { analyzeGlyphPath } from "./glyph-outlines";
import { solveToaruLayout } from "./layout-solver";
import { LayoutStyle } from "./toaru-options";

describe("solveToaruLayout", () => {
  it("solves railgun default proportions with optical centering", () => {
    const solved = solveToaruLayout({
      baseLayout: horizontalLayout,
      layoutStyle: LayoutStyle.Railgun,
      outlines: {},
      highlightedIndex: 0,
      hasSubtitle: true,
      subtitleLength: 5,
    });

    expect(solved.groupTransform).toContain("translate(");
    expect(solved.highlightRect).toBeDefined();
  });

  it("prevents railgun glyphs from overlapping the 4th-slot highlight square in horizontal mode", () => {
    const solved = solveToaruLayout({
      baseLayout: horizontalLayout,
      layoutStyle: LayoutStyle.Item,
      outlines: {},
      highlightedIndex: 3,
      hasSubtitle: true,
      subtitleLength: 4,
    });

    const rg2Placement = horizontalLayout.glyphs.railgun[2]!;
    const rg2Right =
      rg2Placement.x +
      (solved.offsets["railgun-2"]?.dx ?? 0) +
      rg2Placement.fontSize * 0.92;

    expect(solved.highlightRect).toBeDefined();
    expect(rg2Right).toBeLessThanOrEqual(solved.highlightRect!.x);
    expect(solved.groupTransform).toContain("translate(");
  });

  it("prevents vertical column collisions and clears the bottom highlight square", () => {
    const solved = solveToaruLayout({
      baseLayout: verticalLayout,
      layoutStyle: LayoutStyle.Railgun,
      outlines: {},
      highlightedIndex: 3,
      hasSubtitle: true,
      subtitleLength: 4,
    });

    const rg2Placement = verticalLayout.glyphs.railgun[2]!;
    const rg2Bottom =
      rg2Placement.y -
      rg2Placement.fontSize * 0.84 +
      (solved.offsets["railgun-2"]?.dy ?? 0) +
      rg2Placement.fontSize * 0.92;

    expect(solved.highlightRect).toBeDefined();
    expect(rg2Bottom).toBeLessThanOrEqual(solved.highlightRect!.y);
    expect(solved.subtitle.transform).toContain("rotate(90");
  });

  it("allows concave glyph silhouettes to interlock inside each other's bounding boxes", () => {
    // Glyph 0 (toaru-0): L-shape occupying x:0..100, y:0..100, with empty upper-right (x:30..100, y:0..60)
    const lShape = analyzeGlyphPath(
      "M0 0 L25 0 L25 70 L100 70 L100 100 L0 100 Z",
    )!;
    // Glyph 1 (toaru-1): small square sitting inside the empty upper-right pocket (x:45..85, y:10..50)
    const pocketGlyph = analyzeGlyphPath("M45 10 L85 10 L85 50 L45 50 Z")!;

    const solved = solveToaruLayout({
      baseLayout: horizontalLayout,
      layoutStyle: LayoutStyle.Railgun,
      outlines: {
        "toaru-0": lShape,
        "toaru-1": pocketGlyph,
      },
      highlightedIndex: 0,
      hasSubtitle: false,
      subtitleLength: 0,
    });

    // Despite overlapping AABBs (45 < 100), real contours have >= 20px clearance so zero push is needed!
    expect(solved.offsets["toaru-1"]?.dx).toBe(0);
  });
});
