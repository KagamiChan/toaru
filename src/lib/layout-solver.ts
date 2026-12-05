import {
  type GlyphPlacement,
  type HighlightRect,
  type ToaruLayout,
} from "./glyph-layout";
import {
  buildRectProfiles,
  computeHighlightSquareBox,
  computeProfileClearance,
  type AnalyzedGlyph,
  type ClearanceBody,
  type PathBBox,
} from "./svg-geometry";
import { LayoutStyle } from "./toaru-options";

export interface GlyphOffset {
  dx: number;
  dy: number;
}

export interface SolvedSubtitle {
  x: number;
  y: number;
  transform?: string;
}

export interface SolvedToaruLayout {
  offsets: Record<string, GlyphOffset>;
  highlightRect?: HighlightRect;
  subtitle: SolvedSubtitle;
  groupTransform?: string;
}

interface Envelope extends ClearanceBody {
  id: string;
}

function estimateGlyphBBox(placement: GlyphPlacement): PathBBox {
  const height = placement.fontSize * 0.92;
  const width = placement.fontSize * 0.92;
  return {
    x: placement.x,
    y: placement.y - placement.fontSize * 0.84,
    width,
    height,
  };
}

function buildEnvelope(
  id: string,
  placement: GlyphPlacement,
  outline: AnalyzedGlyph | null | undefined,
  isHighlighted: boolean,
): Envelope {
  const ink = outline?.bbox ?? estimateGlyphBBox(placement);

  if (isHighlighted) {
    const box = computeHighlightSquareBox(ink, placement.fontSize);
    return {
      id,
      ...box,
      dx: 0,
      dy: 0,
      profiles: buildRectProfiles(box),
    };
  }

  return {
    id,
    x: ink.x,
    y: ink.y,
    width: ink.width,
    height: ink.height,
    dx: 0,
    dy: 0,
    profiles: outline?.profiles ?? buildRectProfiles(ink),
  };
}

function shiftEnv(env: Envelope, dx: number, dy: number) {
  env.x += dx;
  env.y += dy;
  env.dx += dx;
  env.dy += dy;
}

/**
 * Computes the minimum rightward shift `dx >= 0` needed for `right` so its
 * actual glyph contour maintains at least `gap` px clearance from `left`'s
 * contour (including radial `±gap` scanline neighbors so diagonal strokes do
 * not kiss). Returns 0 if the contours already clear each other — allowing
 * concave glyphs to interlock inside each other's bounding boxes!
 */
export function computeContourShiftRight(
  left: Envelope,
  right: Envelope,
  gap: number,
): number {
  return computeProfileClearance(left, right, gap, "horizontal");
}

/**
 * Computes the minimum downward shift `dy >= 0` needed for `bottom` so its
 * actual glyph contour maintains at least `gap` px clearance from `top`'s
 * contour (with `±gap` horizontal scanline dilation).
 */
export function computeContourShiftDown(
  top: Envelope,
  bottom: Envelope,
  gap: number,
): number {
  return computeProfileClearance(top, bottom, gap, "vertical");
}

function unionEnvelopes(envs: readonly Envelope[]): PathBBox {
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;

  for (const e of envs) {
    if (e.x < minX) minX = e.x;
    if (e.y < minY) minY = e.y;
    if (e.x + e.width > maxX) maxX = e.x + e.width;
    if (e.y + e.height > maxY) maxY = e.y + e.height;
  }

  return {
    x: minX,
    y: minY,
    width: Math.max(1, maxX - minX),
    height: Math.max(1, maxY - minY),
  };
}

export interface SolveLayoutInput {
  baseLayout: ToaruLayout;
  layoutStyle: LayoutStyle;
  outlines: Record<string, AnalyzedGlyph | null>;
  highlightedIndex?: number;
  hasSubtitle: boolean;
  subtitleLength: number;
}

interface EnvelopeSet {
  toaruEnvs: Envelope[];
  kagakuEnvs: Envelope[];
  noEnv: Envelope;
  railgunEnvs: Envelope[];
  primaryLine: Envelope[];
}

interface SolverContext extends EnvelopeSet {
  baseLayout: ToaruLayout;
  isItem: boolean;
  highlightedIndex?: number;
  hasSubtitle: boolean;
  subtitleLength: number;
}

interface SubtitleSolution {
  subtitle: SolvedSubtitle;
  subtitleBox: Envelope | null;
}

function buildEnvelopes({
  baseLayout,
  outlines,
  highlightedIndex,
}: Pick<
  SolveLayoutInput,
  "baseLayout" | "outlines" | "highlightedIndex"
>): EnvelopeSet {
  const toaruEnvs = baseLayout.glyphs.toaru.map((p, idx) =>
    buildEnvelope(`toaru-${idx}`, p, outlines[`toaru-${idx}`], false),
  );
  const kagakuEnvs = baseLayout.glyphs.kagaku.map((p, idx) =>
    buildEnvelope(`kagaku-${idx}`, p, outlines[`kagaku-${idx}`], false),
  );
  const noEnv = buildEnvelope(
    "no-0",
    baseLayout.glyphs.no,
    outlines["no-0"],
    false,
  );
  const railgunEnvs = baseLayout.glyphs.railgun.map((p, idx) =>
    buildEnvelope(
      `railgun-${idx}`,
      p,
      outlines[`railgun-${idx}`],
      idx === highlightedIndex,
    ),
  );

  return {
    toaruEnvs,
    kagakuEnvs,
    noEnv,
    railgunEnvs,
    primaryLine: [...toaruEnvs, ...kagakuEnvs, noEnv],
  };
}

function defaultSubtitle(baseLayout: ToaruLayout): SolvedSubtitle {
  return {
    x: baseLayout.subtitle.x,
    y: baseLayout.subtitle.y,
    transform: baseLayout.subtitle.transform,
  };
}

function makeSubtitleBox(subRect: PathBBox): Envelope {
  return {
    id: "subtitle",
    ...subRect,
    dx: 0,
    dy: 0,
    profiles: buildRectProfiles(subRect),
  };
}

function solveHorizontalLayout(ctx: SolverContext): SubtitleSolution {
  const {
    baseLayout,
    isItem,
    primaryLine,
    railgunEnvs,
    highlightedIndex,
    hasSubtitle,
    subtitleLength,
  } = ctx;

  const glyphGap = isItem ? 3 : 4;
  const kanaGap = isItem ? 2 : 3;
  const boxGap = isItem ? 5 : 6;

  let subtitle = defaultSubtitle(baseLayout);
  let subtitleBox: Envelope | null = null;

  // 1. Horizontal Row 1 contour sweep (とある + 科学 + の)
  for (let i = 1; i < primaryLine.length; i++) {
    const curr = primaryLine[i]!;
    const gap = i <= 2 ? kanaGap : glyphGap;
    let maxPush = 0;
    for (let j = Math.max(0, i - 2); j < i; j++) {
      const push = computeContourShiftRight(primaryLine[j]!, curr, gap);
      if (push > maxPush) maxPush = push;
    }
    if (maxPush > 0) {
      shiftEnv(curr, maxPush, 0);
    }
  }

  // 2. Horizontal Row 2 contour sweep (railgun 0..3)
  for (let i = 1; i < railgunEnvs.length; i++) {
    const curr = railgunEnvs[i]!;
    const touchesBox = i === highlightedIndex || i - 1 === highlightedIndex;
    const gap = touchesBox ? boxGap : glyphGap;
    let maxPush = 0;
    for (let j = Math.max(0, i - 2); j < i; j++) {
      const push = computeContourShiftRight(railgunEnvs[j]!, curr, gap);
      if (push > maxPush) maxPush = push;
    }
    if (maxPush > 0) {
      shiftEnv(curr, maxPush, 0);
    }
  }

  // 3. Contour-level Row 1 <-> Row 2 vertical separation
  const rowGap = isItem ? 3 : 5;
  let requiredRow2Dy = 0;
  for (const r1 of primaryLine) {
    for (const r2 of railgunEnvs) {
      const push = computeContourShiftDown(r1, r2, rowGap);
      if (push > requiredRow2Dy) {
        requiredRow2Dy = push;
      }
    }
  }
  if (requiredRow2Dy > 0) {
    for (const env of railgunEnvs) {
      shiftEnv(env, 0, requiredRow2Dy);
    }
  }

  // 4. Subtitle placement: snugly beneath non-boxed middle glyphs
  if (hasSubtitle) {
    const nonBoxEnvs = railgunEnvs.filter((_, idx) => idx !== highlightedIndex);
    const anchorEnvs = nonBoxEnvs.length > 0 ? nonBoxEnvs : railgunEnvs;
    const anchorLeft = anchorEnvs[0]!.x;
    const anchorBottom = Math.max(...anchorEnvs.map((e) => e.y + e.height));
    const subFontSize = baseLayout.subtitle.fontSize;
    const subX = Math.round(anchorLeft + 6);
    const subY = Math.round(anchorBottom + subFontSize + 2);
    subtitle = { x: subX, y: subY };
    const subRect: PathBBox = {
      x: subX,
      y: subY - subFontSize * 0.85,
      width: Math.max(1, subtitleLength) * subFontSize * 1.4,
      height: subFontSize,
    };
    subtitleBox = makeSubtitleBox(subRect);
  }

  return { subtitle, subtitleBox };
}

function solveVerticalLayout(ctx: SolverContext): SubtitleSolution {
  const {
    baseLayout,
    isItem,
    toaruEnvs,
    kagakuEnvs,
    noEnv,
    primaryLine,
    railgunEnvs,
    highlightedIndex,
    hasSubtitle,
    subtitleLength,
  } = ctx;

  const glyphGap = isItem ? 3 : 4;
  const kanaGap = isItem ? 2 : 3;
  const boxGap = isItem ? 5 : 6;

  let subtitle = defaultSubtitle(baseLayout);
  let subtitleBox: Envelope | null = null;

  // Vertical mode: Right column (とある + 科学 + の), Left column (railgun 0..3)
  const [toEnv, aEnv, ruEnv] = toaruEnvs;

  // 1a. Keep と -> あ contour-clear vertically
  if (toEnv && aEnv) {
    const push = computeContourShiftDown(toEnv, aEnv, kanaGap);
    if (push > 0) {
      shiftEnv(aEnv, 0, push);
    }
  }

  // 1b. Keep る contour-clear from と and あ while staying tightly staggered
  if (toEnv && ruEnv) {
    const pushFromTo = computeContourShiftDown(toEnv, ruEnv, kanaGap);
    if (pushFromTo > 0) shiftEnv(ruEnv, 0, pushFromTo);
  }
  if (aEnv && ruEnv) {
    const pushRight = computeContourShiftRight(ruEnv, aEnv, kanaGap);
    if (pushRight > 0 && pushRight < 36) {
      shiftEnv(aEnv, pushRight, 0);
    } else if (pushRight >= 36) {
      const pushDown = computeContourShiftDown(aEnv, ruEnv, kanaGap);
      if (pushDown > 0) shiftEnv(ruEnv, 0, pushDown);
    }
  }

  // 1c. Contour sweep for 暗・部・の below とある
  const rightTail = [...kagakuEnvs, noEnv];
  if (rightTail[0]) {
    let push = 0;
    for (const prev of toaruEnvs) {
      const p = computeContourShiftDown(prev, rightTail[0], glyphGap);
      if (p > push) push = p;
    }
    if (push > 0) shiftEnv(rightTail[0], 0, push);
  }
  for (let i = 1; i < rightTail.length; i++) {
    const curr = rightTail[i]!;
    const push = computeContourShiftDown(rightTail[i - 1]!, curr, glyphGap);
    if (push > 0) shiftEnv(curr, 0, push);
  }

  // 2. Vertical Left column contour sweep (railgun 0..3)
  for (let i = 1; i < railgunEnvs.length; i++) {
    const curr = railgunEnvs[i]!;
    const touchesBox = i === highlightedIndex || i - 1 === highlightedIndex;
    const gap = touchesBox ? boxGap : glyphGap;
    let maxPush = 0;
    for (let j = Math.max(0, i - 2); j < i; j++) {
      const push = computeContourShiftDown(railgunEnvs[j]!, curr, gap);
      if (push > maxPush) maxPush = push;
    }
    if (maxPush > 0) {
      shiftEnv(curr, 0, maxPush);
    }
  }

  // 3. Contour-level Left column <-> Right column horizontal separation
  const colGap = isItem ? 5 : 6;
  let requiredRightDx = 0;
  for (const left of railgunEnvs) {
    for (const right of primaryLine) {
      const push = computeContourShiftRight(left, right, colGap);
      if (push > requiredRightDx) {
        requiredRightDx = push;
      }
    }
  }
  if (requiredRightDx > 0) {
    for (const env of primaryLine) {
      shiftEnv(env, requiredRightDx, 0);
    }
  }

  // 4. Vertical subtitle: snugly to the left of the Left column
  if (hasSubtitle) {
    const leftMinX = Math.min(...railgunEnvs.map((e) => e.x));
    const subFontSize = baseLayout.subtitle.fontSize;
    const anchorY = Math.round((railgunEnvs[1]?.y ?? 280) + 4);
    const subX = Math.round(leftMinX - 10);
    subtitle = {
      x: subX,
      y: anchorY,
      transform: `rotate(90 ${subX} ${anchorY})`,
    };
    const subRect: PathBBox = {
      x: subX - subFontSize,
      y: anchorY,
      width: subFontSize,
      height: Math.max(1, subtitleLength) * subFontSize * 1.4,
    };
    subtitleBox = makeSubtitleBox(subRect);
  }

  return { subtitle, subtitleBox };
}

function fitToCanvasViewBox(
  baseLayout: ToaruLayout,
  envs: readonly Envelope[],
): string {
  const bounds = unionEnvelopes(envs);

  // Fit & optically center the solved composition inside the canvas viewBox
  const margin = 6;
  const availW = baseLayout.width - margin * 2;
  const availH = baseLayout.height - margin * 2;
  const fitScale = Math.min(1, availW / bounds.width, availH / bounds.height);
  const scaledW = bounds.width * fitScale;
  const scaledH = bounds.height * fitScale;
  const tx = (baseLayout.width - scaledW) / 2 - bounds.x * fitScale;
  const ty = (baseLayout.height - scaledH) / 2 - bounds.y * fitScale;

  return `translate(${tx.toFixed(2)} ${ty.toFixed(2)}) scale(${fitScale.toFixed(4)})`;
}

/**
 * Computes glyph offsets, highlight square bounds, subtitle placement, and
 * canvas-fitting transform for the selected layout style.
 *
 * All layout styles perform real glyph-contour (2px scanline profile)
 * collision avoidance so concave glyphs interlock tightly like hand-kerned
 * Toaru typography without ink strokes ever colliding; `item` uses tighter
 * gaps between primary-line and railgun glyphs.
 */
export function solveToaruLayout({
  baseLayout,
  layoutStyle,
  outlines,
  highlightedIndex,
  hasSubtitle,
  subtitleLength,
}: SolveLayoutInput): SolvedToaruLayout {
  const isVertical = baseLayout.height > baseLayout.width;
  const isItem = layoutStyle === LayoutStyle.Item;

  const envelopes = buildEnvelopes({
    baseLayout,
    outlines,
    highlightedIndex,
  });
  const ctx: SolverContext = {
    ...envelopes,
    baseLayout,
    isItem,
    highlightedIndex,
    hasSubtitle,
    subtitleLength,
  };

  const { subtitle, subtitleBox } = isVertical
    ? solveVerticalLayout(ctx)
    : solveHorizontalLayout(ctx);

  const allEnvs = [
    ...envelopes.primaryLine,
    ...envelopes.railgunEnvs,
    ...(subtitleBox ? [subtitleBox] : []),
  ];
  const groupTransform = fitToCanvasViewBox(baseLayout, allEnvs);

  const offsets: Record<string, GlyphOffset> = {};
  for (const env of [...envelopes.primaryLine, ...envelopes.railgunEnvs]) {
    offsets[env.id] = { dx: env.dx, dy: env.dy };
  }

  const boxEnv =
    highlightedIndex !== undefined
      ? envelopes.railgunEnvs[highlightedIndex]
      : undefined;
  const highlightRect: HighlightRect | undefined = boxEnv
    ? {
        x: boxEnv.x,
        y: boxEnv.y,
        width: boxEnv.width,
        height: boxEnv.height,
      }
    : undefined;

  return {
    offsets,
    highlightRect,
    subtitle,
    groupTransform,
  };
}
