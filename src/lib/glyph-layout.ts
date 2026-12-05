import { Direction } from "./toaru-options";

export interface GlyphPlacement {
  x: number;
  y: number;
  fontSize: number;
  fill?: string;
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
    railgun: readonly GlyphPlacement[];
  };
  subtitle: SubtitlePlacement;
}

export const horizontalLayout: ToaruLayout = {
  width: 640,
  height: 300,
  serifFamily: "Noto Serif Local",
  sansFamily: "Noto Sans Local",
  glyphs: {
    toaru: [
      { x: 0, y: 120, fontSize: 140 },
      { x: 110, y: 120, fontSize: 80 },
      { x: 160, y: 90, fontSize: 70 },
    ],
    kagaku: [
      { x: 210, y: 120, fontSize: 130 },
      { x: 340, y: 110, fontSize: 100 },
    ],
    no: { x: 430, y: 120, fontSize: 120 },
    railgun: [
      { x: 70, y: 270, fontSize: 140, fill: "#fff" },
      { x: 205, y: 250, fontSize: 100 },
      { x: 290, y: 250, fontSize: 130 },
      { x: 410, y: 280, fontSize: 160 },
    ],
  },
  subtitle: {
    textX: 0,
    textY: 0,
    x: 220,
    y: 290,
    fontSize: 30,
    letterSpacing: "0.5em",
  },
};

export const verticalLayout: ToaruLayout = {
  width: 300,
  height: 640,
  serifFamily: "Noto Serif Local",
  sansFamily: "Noto Sans Local",
  glyphs: {
    toaru: [
      { x: 150, y: 115, fontSize: 140 },
      { x: 210, y: 185, fontSize: 80 },
      { x: 160, y: 220, fontSize: 80 },
    ],
    kagaku: [
      { x: 170, y: 325, fontSize: 120 },
      { x: 170, y: 440, fontSize: 120 },
    ],
    no: { x: 160, y: 550, fontSize: 120 },
    railgun: [
      { x: 15, y: 270, fontSize: 150, fill: "#fff" },
      { x: 60, y: 380, fontSize: 100 },
      { x: 40, y: 490, fontSize: 120 },
      { x: 15, y: 620, fontSize: 150 },
    ],
  },
  subtitle: {
    textX: 0,
    textY: 0,
    x: 15,
    y: 310,
    fontSize: 30,
    letterSpacing: "0.5em",
    transform: "rotate(90 15 310)",
  },
};

export function getToaruLayout(direction: Direction): ToaruLayout {
  return direction === Direction.Vertical ? verticalLayout : horizontalLayout;
}
