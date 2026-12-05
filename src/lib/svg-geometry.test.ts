import { describe, expect, it } from "vitest";

import {
  analyzeGlyphPath,
  buildRectProfiles,
  computeHighlightSquareBox,
  computeProfileClearance,
  type ClearanceBody,
  type PathBBox,
} from "./svg-geometry";

function body(rect: PathBBox, dx = 0, dy = 0): ClearanceBody {
  return {
    ...rect,
    dx,
    dy,
    profiles: buildRectProfiles(rect),
  };
}

function profileMaxY(pathD: string): number {
  const glyph = analyzeGlyphPath(pathD)!;
  return Math.max(...Array.from(glyph.profiles.vertical.max));
}

describe("analyzeGlyphPath geometry observers", () => {
  it("keeps control-point bbox semantics while profiles sample the curve", () => {
    const glyph = analyzeGlyphPath("M0 0 Q50 100 100 0")!;

    // BBox includes the quadratic control point at y=100.
    expect(glyph.bbox).toEqual({ x: 0, y: 0, width: 100, height: 100 });
    // The sampled curve only reaches its y=50 apex.
    expect(profileMaxY("M0 0 Q50 100 100 0")).toBeGreaterThan(49);
    expect(profileMaxY("M0 0 Q50 100 100 0")).toBeLessThan(51);
  });

  it("keeps cubic control points in the bbox but not in the sampled profile", () => {
    const glyph = analyzeGlyphPath("M0 0 C0 100 100 100 100 0")!;

    expect(glyph.bbox).toEqual({ x: 0, y: 0, width: 100, height: 100 });
    // Cubic apex at t=0.5 is 75.
    expect(profileMaxY("M0 0 C0 100 100 100 100 0")).toBeGreaterThan(74);
    expect(profileMaxY("M0 0 C0 100 100 100 100 0")).toBeLessThan(76);
  });

  it("resolves relative commands and implicit line continuations", () => {
    const glyph = analyzeGlyphPath("m 10 10 l 80 0 l 0 60 z")!;

    expect(glyph.bbox).toEqual({ x: 10, y: 10, width: 80, height: 60 });
    expect(glyph.components).toHaveLength(1);
  });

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
});

describe("computeHighlightSquareBox", () => {
  it("fits an optically centered highlight square around the ink bbox", () => {
    const rect = computeHighlightSquareBox(
      { x: 20, y: 500, width: 130, height: 130 },
      150,
    );

    expect(rect).toEqual({ x: 10, y: 490, width: 150, height: 150 });
  });

  it("does not clamp to a canvas; fitting is left to fitToCanvasViewBox", () => {
    const rect = computeHighlightSquareBox(
      { x: 10, y: 600, width: 100, height: 100 },
      150,
    );

    expect(rect.width).toBe(150);
    expect(rect.height).toBe(150);
    // 600 + 50 - 75 = 575, which extends past a 640px canvas.
    expect(rect.y).toBe(575);
  });
});

describe("computeProfileClearance", () => {
  it("rejects bodies whose cross-axis AABBs are far apart", () => {
    const left = body({ x: 0, y: 0, width: 100, height: 10 });
    const right = body({ x: 0, y: 100, width: 100, height: 10 });

    expect(computeProfileClearance(left, right, 10, "horizontal")).toBe(0);
  });

  it("returns the same clearance when the axis is transposed", () => {
    const first = body({ x: 0, y: 0, width: 10, height: 10 });
    const second = body({ x: 12, y: 12, width: 10, height: 10 });

    const horizontal = computeProfileClearance(first, second, 3, "horizontal");
    const vertical = computeProfileClearance(first, second, 3, "vertical");

    expect(horizontal).toBe(vertical);
    expect(horizontal).toBeGreaterThan(0);
  });

  it("dilates diagonal stroke clearance by the requested gap", () => {
    const first = body({ x: 0, y: 0, width: 10, height: 10 });
    const second = body({ x: 12, y: 12, width: 10, height: 10 });

    const tight = computeProfileClearance(first, second, 0, "horizontal");
    const loose = computeProfileClearance(first, second, 4, "horizontal");

    expect(loose).toBeGreaterThan(tight);
  });

  it("applies accumulated dx offsets on either body", () => {
    const first = body({ x: 0, y: 0, width: 10, height: 10 });
    const second = body({ x: 10, y: 0, width: 10, height: 10 });

    expect(computeProfileClearance(first, second, 2, "horizontal")).toBe(2);
    expect(
      computeProfileClearance(
        body({ x: 0, y: 0, width: 10, height: 10 }, 5, 0),
        second,
        2,
        "horizontal",
      ),
    ).toBe(7);
    expect(
      computeProfileClearance(
        first,
        body({ x: 10, y: 0, width: 10, height: 10 }, 5, 0),
        2,
        "horizontal",
      ),
    ).toBe(0);
  });

  it("applies accumulated dy offsets on either body", () => {
    const first = body({ x: 0, y: 0, width: 10, height: 10 });
    const second = body({ x: 0, y: 10, width: 10, height: 10 });

    expect(computeProfileClearance(first, second, 2, "vertical")).toBe(2);
    expect(
      computeProfileClearance(
        body({ x: 0, y: 0, width: 10, height: 10 }, 0, 5),
        second,
        2,
        "vertical",
      ),
    ).toBe(7);
    expect(
      computeProfileClearance(
        first,
        body({ x: 0, y: 10, width: 10, height: 10 }, 0, 5),
        2,
        "vertical",
      ),
    ).toBe(0);
  });
});
