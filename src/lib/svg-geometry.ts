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

/**
 * Visitor dispatched by {@link walkSvgPathCommands}. Every callback receives
 * absolute canvas coordinates and retains the original parser's quirks:
 * `S/s` are handled as quadratic curves (using their first control point) and
 * `A/a` are flattened to a straight line to the endpoint.
 */
export interface SvgPathVisitor {
  moveTo?: (x: number, y: number) => void;
  lineTo?: (x0: number, y0: number, x1: number, y1: number) => void;
  cubicTo?: (
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    x3: number,
    y3: number,
  ) => void;
  quadTo?: (
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    x2: number,
    y2: number,
  ) => void;
  closePath?: (x0: number, y0: number, x1: number, y1: number) => void;
}

/**
 * Single SVG path command state machine shared by every geometry observer.
 * Parses all absolute/relative commands, implicit coordinate continuations and
 * multiple subpaths while leaving the actual measurement to the visitor.
 */
export function walkSvgPathCommands(
  pathD: string,
  visitor: SvgPathVisitor,
): void {
  const tokens = pathD.match(TOKEN_RE);
  if (!tokens) return;

  let cx = 0;
  let cy = 0;
  let sx = 0;
  let sy = 0;
  let cmd = "";
  let i = 0;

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
        visitor.closePath?.(cx, cy, sx, sy);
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
        visitor.moveTo?.(cx, cy);
        cmd = "L";
        break;
      }
      case "m": {
        cx += nextNum();
        cy += nextNum();
        sx = cx;
        sy = cy;
        visitor.moveTo?.(cx, cy);
        cmd = "l";
        break;
      }
      case "L": {
        const nx = nextNum();
        const ny = nextNum();
        visitor.lineTo?.(cx, cy, nx, ny);
        cx = nx;
        cy = ny;
        break;
      }
      case "l": {
        const nx = cx + nextNum();
        const ny = cy + nextNum();
        visitor.lineTo?.(cx, cy, nx, ny);
        cx = nx;
        cy = ny;
        break;
      }
      case "H": {
        const nx = nextNum();
        visitor.lineTo?.(cx, cy, nx, cy);
        cx = nx;
        break;
      }
      case "h": {
        const nx = cx + nextNum();
        visitor.lineTo?.(cx, cy, nx, cy);
        cx = nx;
        break;
      }
      case "V": {
        const ny = nextNum();
        visitor.lineTo?.(cx, cy, cx, ny);
        cy = ny;
        break;
      }
      case "v": {
        const ny = cy + nextNum();
        visitor.lineTo?.(cx, cy, cx, ny);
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
        visitor.cubicTo?.(cx, cy, x1, y1, x2, y2, nx, ny);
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
        visitor.cubicTo?.(cx, cy, x1, y1, x2, y2, nx, ny);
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
        visitor.quadTo?.(cx, cy, x1, y1, nx, ny);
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
        visitor.quadTo?.(cx, cy, x1, y1, nx, ny);
        cx = nx;
        cy = ny;
        break;
      }
      case "T": {
        const nx = nextNum();
        const ny = nextNum();
        visitor.lineTo?.(cx, cy, nx, ny);
        cx = nx;
        cy = ny;
        break;
      }
      case "t": {
        const nx = cx + nextNum();
        const ny = cy + nextNum();
        visitor.lineTo?.(cx, cy, nx, ny);
        cx = nx;
        cy = ny;
        break;
      }
      case "A": {
        // rx, ry, x-axis-rotation, large-arc-flag, sweep-flag, x, y
        i += 5;
        const nx = nextNum();
        const ny = nextNum();
        visitor.lineTo?.(cx, cy, nx, ny);
        cx = nx;
        cy = ny;
        break;
      }
      case "a": {
        i += 5;
        const nx = cx + nextNum();
        const ny = cy + nextNum();
        visitor.lineTo?.(cx, cy, nx, ny);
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
}

/**
 * Samples points along the flattened path. Curves keep the original adaptive
 * sampling steps so profile bins stay byte-for-byte compatible.
 */
function samplePathPoints(pathD: string): Point[] {
  const points: Point[] = [];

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
    const steps = Math.max(
      4,
      Math.min(24, Math.ceil(approxLen / (PROFILE_STEP * 1.5))),
    );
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
    const steps = Math.max(
      3,
      Math.min(18, Math.ceil(approxLen / (PROFILE_STEP * 1.5))),
    );
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const mt = 1 - t;
      const x = mt * mt * x0 + 2 * mt * t * x1 + t * t * x2;
      const y = mt * mt * y0 + 2 * mt * t * y1 + t * t * y2;
      points.push({ x, y });
    }
  };

  walkSvgPathCommands(pathD, {
    moveTo: (x, y) => {
      points.push({ x, y });
    },
    lineTo: pushLine,
    cubicTo: pushCubic,
    quadTo: pushQuad,
    closePath: pushLine,
  });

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

/**
 * Ink bounding box using the original contour semantics: Bézier control points
 * and endpoints participate, so `M0 0 Q50 100 100 0` keeps a 100px height.
 */
function computeSubpathBBox(subpathD: string): PathBBox | null {
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;

  const record = (x: number, y: number) => {
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  };

  walkSvgPathCommands(subpathD, {
    moveTo: record,
    lineTo: (_x0, _y0, x1, y1) => {
      record(x1, y1);
    },
    cubicTo: (_x0, _y0, x1, y1, x2, y2, x3, y3) => {
      record(x1, y1);
      record(x2, y2);
      record(x3, y3);
    },
    quadTo: (_x0, _y0, x1, y1, x2, y2) => {
      record(x1, y1);
      record(x2, y2);
    },
  });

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
      if (
        outer.area > candidate.area * 1.05 &&
        containsBBox(outer.bbox, candidate.bbox)
      ) {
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
 * keeping it optically centered. Canvas fitting is handled separately by the
 * layout solver's `fitToCanvasViewBox`.
 */
export function computeHighlightSquareBox(
  inkBBox: PathBBox,
  fontSize: number,
): PathBBox {
  const padding = Math.round(fontSize * 0.08);
  const size = Math.max(
    fontSize,
    Math.ceil(Math.max(inkBBox.width, inkBBox.height) + padding),
  );

  const centerX = inkBBox.x + inkBBox.width / 2;
  const centerY = inkBBox.y + inkBBox.height / 2;

  return {
    x: Math.round(centerX - size / 2),
    y: Math.round(centerY - size / 2),
    width: size,
    height: size,
  };
}

export type ClearanceAxis = "horizontal" | "vertical";

/** Minimal body accepted by the shared scanline clearance kernel. */
export interface ClearanceBody {
  x: number;
  y: number;
  width: number;
  height: number;
  dx: number;
  dy: number;
  profiles: GlyphProfiles;
}

/**
 * Axis-agnostic scanline clearance kernel. Returns the minimum non-negative
 * shift needed for `second` to clear `first` along the sweep axis, preserving
 * the cross-axis AABB rejection, bin mapping and `±gap` dilation exactly.
 */
export function computeProfileClearance(
  first: ClearanceBody,
  second: ClearanceBody,
  gap: number,
  axis: ClearanceAxis,
): number {
  const firstCross = axis === "horizontal" ? first.y : first.x;
  const firstCrossSize = axis === "horizontal" ? first.height : first.width;
  const secondCross = axis === "horizontal" ? second.y : second.x;
  const secondCrossSize = axis === "horizontal" ? second.height : second.width;

  // Quick cross-axis AABB reject.
  if (
    secondCross + secondCrossSize + gap < firstCross ||
    secondCross - gap > firstCross + firstCrossSize
  ) {
    return 0;
  }

  const firstProfile =
    axis === "horizontal" ? first.profiles.horizontal : first.profiles.vertical;
  const secondProfile =
    axis === "horizontal"
      ? second.profiles.horizontal
      : second.profiles.vertical;

  const firstAlongOffset = axis === "horizontal" ? first.dx : first.dy;
  const secondAlongOffset = axis === "horizontal" ? second.dx : second.dy;
  const firstCrossOffset = axis === "horizontal" ? first.dy : first.dx;
  const secondCrossOffset = axis === "horizontal" ? second.dy : second.dx;

  const step = secondProfile.step;
  const padBins = Math.ceil(gap / step);

  let needed = 0;

  for (let si = 0; si < secondProfile.min.length; si++) {
    const secondMin = secondProfile.min[si]!;
    if (!Number.isFinite(secondMin)) continue;

    const worldCross = secondProfile.origin + si * step + secondCrossOffset;
    const firstCenterBin = Math.round(
      (worldCross - firstCrossOffset - firstProfile.origin) / step,
    );
    const firstStart = Math.max(0, firstCenterBin - padBins);
    const firstEnd = Math.min(
      firstProfile.max.length - 1,
      firstCenterBin + padBins,
    );

    for (let fi = firstStart; fi <= firstEnd; fi++) {
      const firstMax = firstProfile.max[fi]!;
      if (!Number.isFinite(firstMax)) continue;

      const firstEdge = firstMax + firstAlongOffset;
      const secondEdge = secondMin + secondAlongOffset;
      const push = firstEdge + gap - secondEdge;
      if (push > needed) {
        needed = push;
      }
    }
  }

  return needed;
}
