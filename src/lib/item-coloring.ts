import type { AnalyzedGlyph } from "./svg-geometry";

export const ITEM_COLORS = {
  cyan: "#00D6CC",
  violet: "#7670A9",
  magenta: "#FF14B1",
  pink: "#F74DBC",
  lime: "#3CF200",
} as const;

export type ItemSlotGroup = "toaru" | "kagaku" | "no" | "railgun";

export const ITEM_TOARU_FALLBACK_FILLS = [
  "url(#toaru-item-to)",
  "url(#toaru-item-a)",
  "#FF14B1",
] as const;

export const ITEM_KAGAKU_FALLBACK_FILLS = [
  "url(#toaru-item-an)",
  "url(#toaru-item-bu)",
] as const;

export const ITEM_NO_FALLBACK_FILL = "url(#toaru-item-no)";

export const ITEM_RAILGUN_FALLBACK_FILLS = [
  "url(#toaru-item-single-bl)",
  "url(#toaru-item-single-tl)",
  "url(#toaru-item-single-bl)",
  "url(#toaru-item-rg3)",
] as const;

/**
 * Assigns algorithmic, stroke-aware fills to each component of a glyph in the
 * Item preset:
 * - Un-sliced zones (`kagaku`, `no`, `toaru[2]`) stay smooth gradient / solid.
 * - Multi-stroke glyphs receive whole-stroke color assignments (no mid-stroke
 *   chopping).
 * - Single-stroke glyphs fall back to a unified angled hard-cut gradient.
 */
export function assignItemComponentFills(
  glyph: AnalyzedGlyph,
  group: ItemSlotGroup,
  slotIndex: number,
): readonly string[] {
  const { components } = glyph;

  if (group === "kagaku") {
    const fill =
      slotIndex === 0 ? "url(#toaru-item-an)" : "url(#toaru-item-bu)";
    return components.map(() => fill);
  }

  if (group === "no") {
    return components.map(() => "url(#toaru-item-no)");
  }

  if (group === "toaru") {
    if (slotIndex === 2) {
      return components.map(() => ITEM_COLORS.magenta);
    }

    if (slotIndex === 0) {
      if (components.length >= 2) {
        return components.map((comp) =>
          comp.nx < 0.48 && comp.ny < 0.55
            ? ITEM_COLORS.magenta
            : ITEM_COLORS.cyan,
        );
      }
      return ["url(#toaru-item-to)"];
    }

    // slotIndex === 1 (あ)
    if (components.length >= 2) {
      return components.map((comp) =>
        comp.ny < 0.36 ? ITEM_COLORS.cyan : "url(#toaru-item-a-base)",
      );
    }
    return ["url(#toaru-item-a)"];
  }

  // group === "railgun" (少女共棲)
  if (components.length === 1) {
    // Single connected component (e.g. 女): unified -32deg diagonal hard cut
    return [
      slotIndex % 2 === 1
        ? "url(#toaru-item-single-tl)"
        : "url(#toaru-item-single-bl)",
    ];
  }

  // Multi-component glyph (e.g. 少, 共, most kanji): whole-stroke assignment!
  const maxArea = Math.max(...components.map((c) => c.area));

  // Identify at most one restrained pink accent stroke on the upper-right
  // (e.g. the right dot of 少) for the leading glyph when it has >= 3 strokes.
  let pinkAccentIdx = -1;
  if (slotIndex === 0 && components.length >= 3) {
    let bestScore = -1;
    components.forEach((comp, idx) => {
      if (comp.nx > 0.62 && comp.ny < 0.65 && comp.area < maxArea * 0.55) {
        const score = comp.nx - comp.ny * 0.4;
        if (score > bestScore) {
          bestScore = score;
          pinkAccentIdx = idx;
        }
      }
    });
  }

  return components.map((comp, idx) => {
    if (idx === pinkAccentIdx) {
      return ITEM_COLORS.pink;
    }

    if (slotIndex === 0) {
      // Leading glyph (e.g. 少): keep left-most smaller stroke violet,
      // central/lower sweeping strokes electric cyan.
      const isLeftMinorStroke =
        comp.nx < 0.32 && comp.ny > 0.25 && comp.area < maxArea * 0.55;
      return isLeftMinorStroke ? ITEM_COLORS.violet : ITEM_COLORS.cyan;
    }

    if (slotIndex === 1) {
      // Second glyph: upper-left stroke(s) cyan, rest violet
      return comp.nx < 0.52 && comp.ny < 0.55
        ? ITEM_COLORS.cyan
        : ITEM_COLORS.violet;
    }

    // Third / fourth glyph (e.g. 共): lower-left stroke(s) cyan, rest violet
    return comp.nx < 0.52 && comp.ny > 0.48
      ? ITEM_COLORS.cyan
      : ITEM_COLORS.violet;
  });
}
