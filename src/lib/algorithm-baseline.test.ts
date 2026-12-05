import { describe, expect, it } from "vitest";

import baselineJson from "./__fixtures__/algorithm-baseline.json";
import { horizontalLayout, verticalLayout } from "./glyph-layout";
import { assignItemComponentFills, type ItemSlotGroup } from "./item-coloring";
import { solveToaruLayout } from "./layout-solver";
import { analyzeGlyphPath } from "./svg-geometry";
import { LayoutStyle } from "./toaru-options";

interface BaselineLayoutCase {
  direction: "horizontal" | "vertical";
  layoutStyle: string;
  highlightedIndex: number | null;
  hasSubtitle: boolean;
  solved: unknown;
}

interface Baseline {
  geometryCases: Record<string, string>;
  glyphs: Record<string, unknown>;
  coloringCases: Record<string, readonly string[]>;
  layoutCases: BaselineLayoutCase[];
}

const baseline = baselineJson as unknown as Baseline;

function toJsonSafe(value: unknown): unknown {
  if (value instanceof Float32Array) {
    return Array.from(value, (entry) =>
      Number.isFinite(entry) ? entry : null,
    );
  }
  if (Array.isArray(value)) {
    return value.map(toJsonSafe);
  }
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value)
        .filter(([, entry]) => entry !== undefined)
        .map(([key, entry]) => [key, toJsonSafe(entry)]),
    );
  }
  return value;
}

describe("algorithm refactor baseline", () => {
  it("produces identical glyph bboxes, components, and profiles", () => {
    for (const [name, pathD] of Object.entries(baseline.geometryCases)) {
      expect(
        toJsonSafe(analyzeGlyphPath(pathD)),
        `geometry case: ${name}`,
      ).toEqual(baseline.glyphs[name]);
    }
  });

  it("produces identical Item component fills", () => {
    const compound = analyzeGlyphPath(baseline.geometryCases.compound!)!;
    const hole = analyzeGlyphPath(baseline.geometryCases.hole!)!;

    const groups: readonly ItemSlotGroup[] = [
      "toaru",
      "kagaku",
      "no",
      "railgun",
    ];

    for (const group of groups) {
      for (let slotIndex = 0; slotIndex < 4; slotIndex++) {
        const key = (glyph: "compound" | "hole") =>
          `${glyph}:${group}:${slotIndex}`;

        expect(
          assignItemComponentFills(compound, group, slotIndex),
          key("compound"),
        ).toEqual(baseline.coloringCases[key("compound")]);
        expect(
          assignItemComponentFills(hole, group, slotIndex),
          key("hole"),
        ).toEqual(baseline.coloringCases[key("hole")]);
      }
    }
  });

  it("produces identical solved layouts for every sampled combination", () => {
    const lShape = analyzeGlyphPath(
      "M0 0 L25 0 L25 70 L100 70 L100 100 L0 100 Z",
    )!;
    const pocketGlyph = analyzeGlyphPath("M45 10 L85 10 L85 50 L45 50 Z")!;

    for (const [index, sample] of baseline.layoutCases.entries()) {
      const baseLayout =
        sample.direction === "horizontal" ? horizontalLayout : verticalLayout;
      const isOutlinesCase = sample.layoutStyle === "outlines";

      const solved = solveToaruLayout({
        baseLayout,
        layoutStyle: isOutlinesCase
          ? LayoutStyle.Railgun
          : (sample.layoutStyle as LayoutStyle),
        outlines: isOutlinesCase
          ? { "toaru-0": lShape, "toaru-1": pocketGlyph }
          : {},
        highlightedIndex: sample.highlightedIndex ?? undefined,
        hasSubtitle: sample.hasSubtitle,
        subtitleLength: isOutlinesCase ? 0 : 5,
      });

      expect(toJsonSafe(solved), `layout case #${index}`).toEqual(
        sample.solved,
      );
    }
  });
});
