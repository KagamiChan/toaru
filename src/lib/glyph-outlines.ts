import { type HighlightRect } from "./glyph-layout";

export interface PathBBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface GlyphComponent {
  d: string;
  bbox: PathBBox;
  /** Center X in canvas coordinates */
  cx: number;
  /** Center Y in canvas coordinates */
  cy: number;
  /** Normalized center X (0..1) within the whole glyph's ink bbox */
  nx: number;
  /** Normalized center Y (0..1) within the whole glyph's ink bbox */
  ny: number;
  /** Bounding-box area in canvas square pixels */
  area: number;
}

export interface ScanlineProfile {
  /** Bin size in canvas units */
  step: number;
  /** Starting coordinate of bin 0 along the sweep axis (y for horizontal, x for vertical) */
  origin: number;
  /** Minimum ink coordinate in each bin (Infinity if empty) */
  min: Float32Array;
  /** Maximum ink coordinate in each bin (-Infinity if empty) */
  max: Float32Array;
}

export interface GlyphProfiles {
  /** Indexed by Y bin -> [minX, maxX] for left/right outline collision */
  horizontal: ScanlineProfile;
  /** Indexed by X bin -> [minY, maxY] for top/bottom outline collision */
  vertical: ScanlineProfile;
}

export interface AnalyzedGlyph {
  d: string;
  bbox: PathBBox;
  components: readonly GlyphComponent[];
  profiles: GlyphProfiles;
}

interface RawSubpath {
  d: string;
  bbox: PathBBox;
  area: number;
}

const TOKEN_RE = /[a-zA-Z]|[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g;
const PROFILE_STEP = 2;

interface Point {
  x: number;
  y: number;
}

function samplePathPoints(pathD: string): Point[] {
  const tokens = pathD.match(TOKEN_RE);
  if (!tokens) return [];

  const points: Point[] = [];
  let cx = 0;
  let cy = 0;
  let sx = 0;
  let sy = 0;
  let cmd = "";
  let i = 0;

  const pushLine = (x0: number, y0: number, x1: number, y1: number) => {
    const dist = Math.hypot(x1 - x0, y1 - y0);
    const steps = Math.max(1, Math.ceil(dist / PROFILE_STEP));
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      points.push({ x: x0 + (x1 - x0) * t, y: y0 + (y1 - y0) * t });
    }
  };

  const pushCubic = (
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    x3: number,
    y3: number,
  ) => {
    const approxLen =
      Math.hypot(x1 - x0, y1 - y0) +
      Math.hypot(x2 - x1, y2 - y1) +
      Math.hypot(x3 - x2, y3 - y2);
    const steps = Math.max(4, Math.min(24, Math.ceil(approxLen / (PROFILE_STEP * 1.5))));
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const mt = 1 - t;
      const x =
        mt * mt * mt * x0 +
        3 * mt * mt * t * x1 +
        3 * mt * t * t * x2 +
        t * t * t * x3;
      const y =
        mt * mt * mt * y0 +
        3 * mt * mt * t * y1 +
        3 * mt * t * t * y2 +
        t * t * t * y3;
      points.push({ x, y });
    }
  };

  const pushQuad = (
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    x2: number,
    y2: number,
  ) => {
    const approxLen =
      Math.hypot(x1 - x0, y1 - y0) + Math.hypot(x2 - x1, y2 - y1);
    const steps = Math.max(3, Math.min(18, Math.ceil(approxLen / (PROFILE_STEP * 1.5))));
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const mt = 1 - t;
      const x = mt * mt * x0 + 2 * mt * t * x1 + t * t * x2;
      const y = mt * mt * y0 + 2 * mt * t * y1 + t * t * y2;
      points.push({ x, y });
    }
  };

  const nextNum = () => {
    const val = Number(tokens[i++]);
    return Number.isFinite(val) ? val : 0;
  };

  while (i < tokens.length) {
    const tok = tokens[i]!;
    if (/^[a-zA-Z]$/.test(tok)) {
      cmd = tok;
      i++;
      if (cmd === "Z" || cmd === "z") {
        pushLine(cx, cy, sx, sy);
        cx = sx;
        cy = sy;
        continue;
      }
    }

    switch (cmd) {
      case "M": {
        cx = nextNum();
        cy = nextNum();
        sx = cx;
        sy = cy;
        points.push({ x: cx, y: cy });
        cmd = "L";
        break;
      }
      case "m": {
        cx += nextNum();
        cy += nextNum();
        sx = cx;
        sy = cy;
        points.push({ x: cx, y: cy });
        cmd = "l";
        break;
      }
      case "L": {
        const nx = nextNum();
        const ny = nextNum();
        pushLine(cx, cy, nx, ny);
        cx = nx;
        cy = ny;
        break;
      }
      case "l": {
        const nx = cx + nextNum();
        const ny = cy + nextNum();
        pushLine(cx, cy, nx, ny);
        cx = nx;
        cy = ny;
        break;
      }
      case "H": {
        const nx = nextNum();
        pushLine(cx, cy, nx, cy);
        cx = nx;
        break;
      }
      case "h": {
        const nx = cx + nextNum();
        pushLine(cx, cy, nx, cy);
        cx = nx;
        break;
      }
      case "V": {
        const ny = nextNum();
        pushLine(cx, cy, cx, ny);
        cy = ny;
        break;
      }
      case "v": {
        const ny = cy + nextNum();
        pushLine(cx, cy, cx, ny);
        cy = ny;
        break;
      }
      case "C": {
        const x1 = nextNum();
        const y1 = nextNum();
        const x2 = nextNum();
        const y2 = nextNum();
        const nx = nextNum();
        const ny = nextNum();
        pushCubic(cx, cy, x1, y1, x2, y2, nx, ny);
        cx = nx;
        cy = ny;
        break;
      }
      case "c": {
        const x1 = cx + nextNum();
        const y1 = cy + nextNum();
        const x2 = cx + nextNum();
        const y2 = cy + nextNum();
        const nx = cx + nextNum();
        const ny = cy + nextNum();
        pushCubic(cx, cy, x1, y1, x2, y2, nx, ny);
        cx = nx;
        cy = ny;
        break;
      }
      case "S":
      case "Q": {
        const x1 = nextNum();
        const y1 = nextNum();
        const nx = nextNum();
        const ny = nextNum();
        pushQuad(cx, cy, x1, y1, nx, ny);
        cx = nx;
        cy = ny;
        break;
      }
      case "s":
      case "q": {
        const x1 = cx + nextNum();
        const y1 = cy + nextNum();
        const nx = cx + nextNum();
        const ny = cy + nextNum();
        pushQuad(cx, cy, x1, y1, nx, ny);
        cx = nx;
        cy = ny;
        break;
      }
      case "T": {
        const nx = nextNum();
        const ny = nextNum();
        pushLine(cx, cy, nx, ny);
        cx = nx;
        cy = ny;
        break;
      }
      case "t": {
        const nx = cx + nextNum();
        const ny = cy + nextNum();
        pushLine(cx, cy, nx, ny);
        cx = nx;
        cy = ny;
        break;
      }
      case "A": {
        i += 5;
        const nx = nextNum();
        const ny = nextNum();
        pushLine(cx, cy, nx, ny);
        cx = nx;
        cy = ny;
        break;
      }
      case "a": {
        i += 5;
        const nx = cx + nextNum();
        const ny = cy + nextNum();
        pushLine(cx, cy, nx, ny);
        cx = nx;
        cy = ny;
        break;
      }
      default: {
        i++;
        break;
      }
    }
  }

  return points;
}

export function buildRectProfiles(rect: PathBBox): GlyphProfiles {
  const hOrigin = Math.floor(rect.y / PROFILE_STEP) * PROFILE_STEP;
  const hLen = Math.max(
    1,
    Math.ceil((rect.y + rect.height - hOrigin) / PROFILE_STEP) + 1,
  );
  const hMin = new Float32Array(hLen).fill(rect.x);
  const hMax = new Float32Array(hLen).fill(rect.x + rect.width);

  const vOrigin = Math.floor(rect.x / PROFILE_STEP) * PROFILE_STEP;
  const vLen = Math.max(
    1,
    Math.ceil((rect.x + rect.width - vOrigin) / PROFILE_STEP) + 1,
  );
  const vMin = new Float32Array(vLen).fill(rect.y);
  const vMax = new Float32Array(vLen).fill(rect.y + rect.height);

  return {
    horizontal: { step: PROFILE_STEP, origin: hOrigin, min: hMin, max: hMax },
    vertical: { step: PROFILE_STEP, origin: vOrigin, min: vMin, max: vMax },
  };
}

function buildPathProfiles(pathD: string, bbox: PathBBox): GlyphProfiles {
  const points = samplePathPoints(pathD);
  if (points.length === 0) {
    return buildRectProfiles(bbox);
  }

  const hOrigin = Math.floor(bbox.y / PROFILE_STEP) * PROFILE_STEP;
  const hLen = Math.max(
    1,
    Math.ceil((bbox.y + bbox.height - hOrigin) / PROFILE_STEP) + 1,
  );
  const hMin = new Float32Array(hLen).fill(Number.POSITIVE_INFINITY);
  const hMax = new Float32Array(hLen).fill(Number.NEGATIVE_INFINITY);

  const vOrigin = Math.floor(bbox.x / PROFILE_STEP) * PROFILE_STEP;
  const vLen = Math.max(
    1,
    Math.ceil((bbox.x + bbox.width - vOrigin) / PROFILE_STEP) + 1,
  );
  const vMin = new Float32Array(vLen).fill(Number.POSITIVE_INFINITY);
  const vMax = new Float32Array(vLen).fill(Number.NEGATIVE_INFINITY);

  for (const pt of points) {
    const hi = Math.floor((pt.y - hOrigin) / PROFILE_STEP);
    if (hi >= 0 && hi < hLen) {
      if (pt.x < hMin[hi]!) hMin[hi] = pt.x;
      if (pt.x > hMax[hi]!) hMax[hi] = pt.x;
    }

    const vi = Math.floor((pt.x - vOrigin) / PROFILE_STEP);
    if (vi >= 0 && vi < vLen) {
      if (pt.y < vMin[vi]!) vMin[vi] = pt.y;
      if (pt.y > vMax[vi]!) vMax[vi] = pt.y;
    }
  }

  return {
    horizontal: { step: PROFILE_STEP, origin: hOrigin, min: hMin, max: hMax },
    vertical: { step: PROFILE_STEP, origin: vOrigin, min: vMin, max: vMax },
  };
}

function computeSubpathBBox(subpathD: string): PathBBox | null {
  const tokens = subpathD.match(TOKEN_RE);
  if (!tokens) return null;

  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;

  let cx = 0;
  let cy = 0;
  let sx = 0;
  let sy = 0;
  let cmd = "";
  let i = 0;

  const record = (x: number, y: number) => {
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  };

  const nextNum = () => {
    const val = Number(tokens[i++]);
    return Number.isFinite(val) ? val : 0;
  };

  while (i < tokens.length) {
    const tok = tokens[i]!;
    if (/^[a-zA-Z]$/.test(tok)) {
      cmd = tok;
      i++;
      if (cmd === "Z" || cmd === "z") {
        cx = sx;
        cy = sy;
        continue;
      }
    }

    switch (cmd) {
      case "M": {
        cx = nextNum();
        cy = nextNum();
        sx = cx;
        sy = cy;
        record(cx, cy);
        cmd = "L";
        break;
      }
      case "m": {
        cx += nextNum();
        cy += nextNum();
        sx = cx;
        sy = cy;
        record(cx, cy);
        cmd = "l";
        break;
      }
      case "L": {
        cx = nextNum();
        cy = nextNum();
        record(cx, cy);
        break;
      }
      case "l": {
        cx += nextNum();
        cy += nextNum();
        record(cx, cy);
        break;
      }
      case "H": {
        cx = nextNum();
        record(cx, cy);
        break;
      }
      case "h": {
        cx += nextNum();
        record(cx, cy);
        break;
      }
      case "V": {
        cy = nextNum();
        record(cx, cy);
        break;
      }
      case "v": {
        cy += nextNum();
        record(cx, cy);
        break;
      }
      case "C": {
        const x1 = nextNum();
        const y1 = nextNum();
        const x2 = nextNum();
        const y2 = nextNum();
        cx = nextNum();
        cy = nextNum();
        record(x1, y1);
        record(x2, y2);
        record(cx, cy);
        break;
      }
      case "c": {
        const x1 = cx + nextNum();
        const y1 = cy + nextNum();
        const x2 = cx + nextNum();
        const y2 = cy + nextNum();
        cx += nextNum();
        cy += nextNum();
        record(x1, y1);
        record(x2, y2);
        record(cx, cy);
        break;
      }
      case "S":
      case "Q": {
        const x1 = nextNum();
        const y1 = nextNum();
        cx = nextNum();
        cy = nextNum();
        record(x1, y1);
        record(cx, cy);
        break;
      }
      case "s":
      case "q": {
        const x1 = cx + nextNum();
        const y1 = cy + nextNum();
        cx += nextNum();
        cy += nextNum();
        record(x1, y1);
        record(cx, cy);
        break;
      }
      case "T": {
        cx = nextNum();
        cy = nextNum();
        record(cx, cy);
        break;
      }
      case "t": {
        cx += nextNum();
        cy += nextNum();
        record(cx, cy);
        break;
      }
      case "A": {
        // rx, ry, x-axis-rotation, large-arc-flag, sweep-flag, x, y
        i += 5;
        cx = nextNum();
        cy = nextNum();
        record(cx, cy);
        break;
      }
      case "a": {
        i += 5;
        cx += nextNum();
        cy += nextNum();
        record(cx, cy);
        break;
      }
      default: {
        i++;
        break;
      }
    }
  }

  if (!Number.isFinite(minX)) return null;

  return {
    x: minX,
    y: minY,
    width: Math.max(0.01, maxX - minX),
    height: Math.max(0.01, maxY - minY),
  };
}

function splitPathIntoSubpaths(pathD: string): string[] {
  const parts = pathD
    .trim()
    .split(/(?=[M])/)
    .map((segment) => segment.trim())
    .filter(Boolean);

  return parts.length > 0 ? parts : [];
}

function containsBBox(outer: PathBBox, inner: PathBBox, tolerance = 1.5) {
  return (
    inner.x >= outer.x - tolerance &&
    inner.y >= outer.y - tolerance &&
    inner.x + inner.width <= outer.x + outer.width + tolerance &&
    inner.y + inner.height <= outer.y + outer.height + tolerance
  );
}

function unionBBox(boxes: readonly PathBBox[]): PathBBox {
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;

  for (const b of boxes) {
    if (b.x < minX) minX = b.x;
    if (b.y < minY) minY = b.y;
    if (b.x + b.width > maxX) maxX = b.x + b.width;
    if (b.y + b.height > maxY) maxY = b.y + b.height;
  }

  return {
    x: minX,
    y: minY,
    width: Math.max(0.01, maxX - minX),
    height: Math.max(0.01, maxY - minY),
  };
}

/**
 * Splits an SVG glyph path into independent visual stroke components while
 * keeping interior counters/holes merged with their enclosing outer contour.
 */
export function analyzeGlyphPath(pathD: string): AnalyzedGlyph | null {
  const rawSegments = splitPathIntoSubpaths(pathD);
  if (rawSegments.length === 0) return null;

  const raw: RawSubpath[] = [];
  for (const segment of rawSegments) {
    const bbox = computeSubpathBBox(segment);
    if (!bbox) continue;
    raw.push({
      d: segment,
      bbox,
      area: bbox.width * bbox.height,
    });
  }

  if (raw.length === 0) return null;

  // Sort largest-first so outer contours always precede their inner holes.
  raw.sort((a, b) => b.area - a.area);

  const merged: RawSubpath[] = [];
  for (const candidate of raw) {
    // Find the smallest already-accepted outer contour that strictly encloses
    // this subpath (a counter/hole such as inside 日, 口, の, 女).
    let parent: RawSubpath | undefined;
    for (const outer of merged) {
      if (outer.area > candidate.area * 1.05 && containsBBox(outer.bbox, candidate.bbox)) {
        if (!parent || outer.area < parent.area) {
          parent = outer;
        }
      }
    }

    if (parent) {
      parent.d = `${parent.d} ${candidate.d}`;
    } else {
      merged.push({ ...candidate });
    }
  }

  const glyphBBox = unionBBox(merged.map((m) => m.bbox));

  const components: GlyphComponent[] = merged.map((item) => {
    const cx = item.bbox.x + item.bbox.width / 2;
    const cy = item.bbox.y + item.bbox.height / 2;
    return {
      d: item.d,
      bbox: item.bbox,
      cx,
      cy,
      nx: (cx - glyphBBox.x) / glyphBBox.width,
      ny: (cy - glyphBBox.y) / glyphBBox.height,
      area: item.area,
    };
  });

  return {
    d: pathD,
    bbox: glyphBBox,
    components,
    profiles: buildPathProfiles(pathD, glyphBBox),
  };
}

/**
 * Fits a crisp square highlight box around a glyph's true ink bounding box,
 * keeping it optically centered and clamped inside the SVG canvas.
 */
export function fitHighlightSquare(
  inkBBox: PathBBox,
  fontSize: number,
  canvasWidth: number,
  canvasHeight: number,
): HighlightRect {
  const padding = Math.round(fontSize * 0.08);
  const minSize = Math.max(fontSize, Math.ceil(Math.max(inkBBox.width, inkBBox.height) + padding));
  const size = Math.min(minSize, canvasWidth, canvasHeight);

  const centerX = inkBBox.x + inkBBox.width / 2;
  const centerY = inkBBox.y + inkBBox.height / 2;

  const x = Math.max(0, Math.min(canvasWidth - size, Math.round(centerX - size / 2)));
  const y = Math.max(0, Math.min(canvasHeight - size, Math.round(centerY - size / 2)));

  return { x, y, width: size, height: size };
}

export const ITEM_COLORS = {
  cyan: "#00D6CC",
  violet: "#7670A9",
  magenta: "#FF14B1",
  pink: "#F74DBC",
  lime: "#3CF200",
} as const;

export type ItemSlotGroup = "toaru" | "kagaku" | "no" | "railgun";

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
    const fill = slotIndex === 0 ? "url(#toaru-item-an)" : "url(#toaru-item-bu)";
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
