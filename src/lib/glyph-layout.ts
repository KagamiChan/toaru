import { Direction, LayoutStyle } from "./toaru-options";

export interface GlyphPlacement {
  x: number;
  y: number;
  fontSize: number;
}

export interface HighlightRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface RailgunGlyphPlacement extends GlyphPlacement {
  boxRect: HighlightRect;
}

export interface SubtitlePlacement {
  textX: number;
  textY: number;
  x: number;
  y: number;
  fontSize: number;
  letterSpacing: string;
  transform?: string;
}

export interface ToaruLayout {
  width: number;
  height: number;
  serifFamily: string;
  sansFamily: string;
  glyphs: {
    toaru: readonly GlyphPlacement[];
    kagaku: readonly GlyphPlacement[];
    no: GlyphPlacement;
    railgun: readonly RailgunGlyphPlacement[];
  };
  subtitle: SubtitlePlacement;
}

function makeRailgunSlot(
  x: number,
  y: number,
  fontSize: number,
): RailgunGlyphPlacement {
  return {
    x,
    y,
    fontSize,
    boxRect: {
      x,
      y: Math.round(y - fontSize * 0.85),
      width: fontSize,
      height: fontSize,
    },
  };
}

/**
 * Railgun / Index official proportions:
 * Large と, medium あ, raised small る, commanding 科/魔, steady 学/術 & の;
 * Second row: solid box 禁/超, shorter middle pair (leaving room for subtitle),
 * bold oversized finale 録/砲.
 */
export const horizontalLayout: ToaruLayout = {
  width: 640,
  height: 300,
  serifFamily: "Noto Serif Local",
  sansFamily: "Noto Sans Local",
  glyphs: {
    toaru: [
      { x: 0, y: 126, fontSize: 146 },
      { x: 112, y: 124, fontSize: 86 },
      { x: 174, y: 86, fontSize: 66 },
    ],
    kagaku: [
      { x: 224, y: 128, fontSize: 148 },
      { x: 364, y: 116, fontSize: 112 },
    ],
    no: { x: 472, y: 120, fontSize: 108 },
    railgun: [
      makeRailgunSlot(56, 266, 134),
      makeRailgunSlot(198, 246, 106),
      makeRailgunSlot(304, 248, 118),
      makeRailgunSlot(424, 276, 152),
    ],
  },
  subtitle: {
    textX: 0,
    textY: 0,
    x: 204,
    y: 286,
    fontSize: 28,
    letterSpacing: "0.45em",
  },
};

export const verticalLayout: ToaruLayout = {
  width: 300,
  height: 640,
  serifFamily: "Noto Serif Local",
  sansFamily: "Noto Sans Local",
  glyphs: {
    toaru: [
      { x: 152, y: 116, fontSize: 142 },
      { x: 208, y: 184, fontSize: 82 },
      { x: 156, y: 214, fontSize: 68 },
    ],
    kagaku: [
      { x: 158, y: 332, fontSize: 136 },
      { x: 168, y: 446, fontSize: 114 },
    ],
    no: { x: 166, y: 552, fontSize: 110 },
    railgun: [
      makeRailgunSlot(16, 262, 136),
      makeRailgunSlot(42, 372, 106),
      makeRailgunSlot(34, 484, 118),
      makeRailgunSlot(14, 616, 148),
    ],
  },
  subtitle: {
    textX: 0,
    textY: 0,
    x: 15,
    y: 300,
    fontSize: 28,
    letterSpacing: "0.45em",
    transform: "rotate(90 15 300)",
  },
};

/**
 * Accelerator official proportions:
 * Tighter, heavier bottom row (一方通行) with smaller, crisp katakana subtitle
 * running along the base.
 */
const acceleratorHorizontalLayout: ToaruLayout = {
  width: 640,
  height: 300,
  serifFamily: "Noto Serif Local",
  sansFamily: "Noto Sans Local",
  glyphs: {
    toaru: [
      { x: 0, y: 122, fontSize: 134 },
      { x: 108, y: 120, fontSize: 84 },
      { x: 168, y: 84, fontSize: 62 },
    ],
    kagaku: [
      { x: 216, y: 126, fontSize: 142 },
      { x: 352, y: 116, fontSize: 106 },
    ],
    no: { x: 458, y: 120, fontSize: 114 },
    railgun: [
      makeRailgunSlot(60, 264, 130),
      makeRailgunSlot(198, 254, 122),
      makeRailgunSlot(322, 250, 114),
      makeRailgunSlot(436, 272, 146),
    ],
  },
  subtitle: {
    textX: 0,
    textY: 0,
    x: 202,
    y: 288,
    fontSize: 24,
    letterSpacing: "0.38em",
  },
};

const acceleratorVerticalLayout: ToaruLayout = {
  width: 300,
  height: 640,
  serifFamily: "Noto Serif Local",
  sansFamily: "Noto Sans Local",
  glyphs: {
    toaru: [
      { x: 154, y: 114, fontSize: 134 },
      { x: 208, y: 182, fontSize: 80 },
      { x: 158, y: 210, fontSize: 64 },
    ],
    kagaku: [
      { x: 160, y: 328, fontSize: 136 },
      { x: 168, y: 440, fontSize: 108 },
    ],
    no: { x: 166, y: 548, fontSize: 112 },
    railgun: [
      makeRailgunSlot(18, 260, 132),
      makeRailgunSlot(28, 376, 120),
      makeRailgunSlot(34, 486, 114),
      makeRailgunSlot(16, 616, 144),
    ],
  },
  subtitle: {
    textX: 0,
    textY: 0,
    x: 15,
    y: 300,
    fontSize: 24,
    letterSpacing: "0.38em",
    transform: "rotate(90 15 300)",
  },
};

/**
 * ITEM (とある暗部の少女共棲) official proportions:
 * Dominant opening 少, balanced 女/共, grounded boxed 棲; steady 暗/部 with
 * compact closing の, and bolder アイテム subtitle.
 */
const itemHorizontalLayout: ToaruLayout = {
  width: 640,
  height: 300,
  serifFamily: "Noto Serif Local",
  sansFamily: "Noto Sans Local",
  glyphs: {
    toaru: [
      { x: 0, y: 118, fontSize: 130 },
      { x: 106, y: 118, fontSize: 72 },
      { x: 160, y: 84, fontSize: 66 },
    ],
    kagaku: [
      { x: 214, y: 122, fontSize: 128 },
      { x: 342, y: 120, fontSize: 124 },
    ],
    no: { x: 466, y: 116, fontSize: 100 },
    railgun: [
      makeRailgunSlot(46, 268, 150),
      makeRailgunSlot(198, 248, 112),
      makeRailgunSlot(310, 252, 116),
      makeRailgunSlot(428, 268, 138),
    ],
  },
  subtitle: {
    textX: 0,
    textY: 0,
    x: 196,
    y: 288,
    fontSize: 32,
    letterSpacing: "0.42em",
  },
};

const itemVerticalLayout: ToaruLayout = {
  width: 300,
  height: 640,
  serifFamily: "Noto Serif Local",
  sansFamily: "Noto Sans Local",
  glyphs: {
    toaru: [
      { x: 158, y: 110, fontSize: 128 },
      { x: 212, y: 176, fontSize: 70 },
      { x: 162, y: 204, fontSize: 66 },
    ],
    kagaku: [
      { x: 164, y: 318, fontSize: 126 },
      { x: 164, y: 440, fontSize: 124 },
    ],
    no: { x: 172, y: 540, fontSize: 98 },
    railgun: [
      makeRailgunSlot(12, 268, 152),
      makeRailgunSlot(40, 380, 112),
      makeRailgunSlot(36, 492, 116),
      makeRailgunSlot(18, 616, 136),
    ],
  },
  subtitle: {
    textX: 0,
    textY: 0,
    x: 15,
    y: 300,
    fontSize: 32,
    letterSpacing: "0.42em",
    transform: "rotate(90 15 300)",
  },
};

const LAYOUT_BY_STYLE: Record<
  LayoutStyle,
  { horizontal: ToaruLayout; vertical: ToaruLayout }
> = {
  [LayoutStyle.Railgun]: {
    horizontal: horizontalLayout,
    vertical: verticalLayout,
  },
  [LayoutStyle.Accelerator]: {
    horizontal: acceleratorHorizontalLayout,
    vertical: acceleratorVerticalLayout,
  },
  [LayoutStyle.Item]: {
    horizontal: itemHorizontalLayout,
    vertical: itemVerticalLayout,
  },
};

export function getToaruLayout(
  direction: Direction,
  layoutStyle: LayoutStyle = LayoutStyle.Railgun,
): ToaruLayout {
  const pair = LAYOUT_BY_STYLE[layoutStyle];
  return direction === Direction.Vertical ? pair.vertical : pair.horizontal;
}
