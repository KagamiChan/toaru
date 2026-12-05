import type Session from "svg-text-to-path/entries/browser-fontkit";
import type {
  SvgTextToPathCache,
  SvgTextToPathOptions,
  SvgTextToPathStat,
} from "svg-text-to-path/entries/browser-fontkit";
import { analyzeGlyphPath, type AnalyzedGlyph } from "./svg-geometry";

const FONT_SOURCES = {
  "Noto Serif Local": { source: "/NotoSerifJP-Bold.otf" },
  "Noto Sans Local": { source: "/NotoSansJP-SemiBold.ttf" },
} as const;

const REQUIRED_FONT_FAMILIES = new Set(Object.keys(FONT_SOURCES));

type SessionConstructor = new (
  svg: string | SVGSVGElement,
  options?: SvgTextToPathOptions,
) => Session;

let sessionConstructorPromise: Promise<SessionConstructor> | undefined;
let sharedFontCache: SvgTextToPathCache | undefined;
const glyphOutlineCache = new Map<string, AnalyzedGlyph | null>();

export interface GlyphOutlineRequest {
  id: string;
  char: string;
  x: number;
  y: number;
  fontSize: number;
  fontFamily: string;
}

function escapeXml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function glyphCacheKey(req: GlyphOutlineRequest) {
  return `${req.fontFamily}|${req.fontSize}|${req.x}|${req.y}|${req.char}`;
}

function loadSessionConstructor() {
  sessionConstructorPromise ??=
    import("svg-text-to-path/entries/browser-fontkit").then(
      (module) => module.default,
    );

  return sessionConstructorPromise.catch((error: unknown) => {
    sessionConstructorPromise = undefined;
    throw error;
  });
}

function getSharedFontCache(Session: SessionConstructor) {
  if (!sharedFontCache) {
    const warmupSession = new Session(
      '<svg xmlns="http://www.w3.org/2000/svg"></svg>',
    );
    sharedFontCache = warmupSession.createCache();
    warmupSession.destroy();
  }

  return sharedFontCache;
}

function getFailedRequiredFontFamilies(stats: SvgTextToPathStat) {
  const failedFamilies = new Set([
    ...stats.missed,
    ...stats.errors.map((error) => error.family),
  ]);

  return [...REQUIRED_FONT_FAMILIES].filter((family) =>
    failedFamilies.has(family),
  );
}

/**
 * Extracts real vector contours and ink bounding boxes for the given glyphs
 * using the shared browser-fontkit cache. Already-resolved glyphs are served
 * synchronously from an in-memory cache.
 *
 * Preview path: font failures clear the shared cache and resolve with whatever
 * was already available so the preview can smoothly fall back to `<text>`.
 */
export async function extractGlyphOutlines(
  requests: readonly GlyphOutlineRequest[],
): Promise<Record<string, AnalyzedGlyph | null>> {
  const result: Record<string, AnalyzedGlyph | null> = {};
  const missing: GlyphOutlineRequest[] = [];

  for (const req of requests) {
    if (!req.char) {
      result[req.id] = null;
      continue;
    }

    const key = glyphCacheKey(req);
    if (glyphOutlineCache.has(key)) {
      result[req.id] = glyphOutlineCache.get(key) ?? null;
    } else {
      missing.push(req);
    }
  }

  if (missing.length === 0) {
    return result;
  }

  const textElements = missing
    .map(
      (req, index) =>
        `<text data-glyph-idx="${index}" x="${req.x}" y="${req.y}" font-size="${req.fontSize}" font-family="${escapeXml(req.fontFamily)}">${escapeXml(req.char)}</text>`,
    )
    .join("");

  const markup = `<svg xmlns="http://www.w3.org/2000/svg">${textElements}</svg>`;
  let session: Session | undefined;

  try {
    const Session = await loadSessionConstructor();
    session = new Session(markup, {
      fonts: FONT_SOURCES,
      fontCache: getSharedFontCache(Session),
    });

    const stats = await session.replaceAll();
    const failedFamilies = getFailedRequiredFontFamilies(stats);
    if (failedFamilies.length > 0) {
      sharedFontCache = undefined;
      return result;
    }

    const outSvg = session.getSvgString();
    const doc = new DOMParser().parseFromString(outSvg, "image/svg+xml");
    const paths = doc.querySelectorAll("path");

    missing.forEach((req, index) => {
      const pathEl = paths[index];
      const d = pathEl?.getAttribute("d") ?? "";
      const analyzed = d ? analyzeGlyphPath(d) : null;
      glyphOutlineCache.set(glyphCacheKey(req), analyzed);
      result[req.id] = analyzed;
    });
  } catch (error) {
    // Never let outline extraction break the preview; a later pass can retry
    // once the font cache has been dropped.
    console.error("Failed to extract glyph outlines", error);
    sharedFontCache = undefined;
    return result;
  } finally {
    session?.destroy();
  }

  return result;
}

export class FontLoadFailedError extends Error {
  readonly code = "font-load-failed" as const;

  constructor(failedFamilies: readonly string[]) {
    super(`Failed to load required font: ${failedFamilies.join(", ")}.`);
    this.name = "FontLoadFailedError";
  }
}

export function isFontLoadFailedError(
  error: unknown,
): error is FontLoadFailedError {
  return (
    error instanceof FontLoadFailedError && error.code === "font-load-failed"
  );
}

/**
 * Export path: converts live `<text>` elements to outlines, throwing a
 * recognizable `font-load-failed` error that `export-image.ts` exposes as
 * `ToaruExportError`.
 */
export async function convertSvgTextToPaths(
  svgMarkup: string,
): Promise<string> {
  const Session = await loadSessionConstructor();
  const session = new Session(svgMarkup, {
    fonts: FONT_SOURCES,
    fontCache: getSharedFontCache(Session),
  });

  try {
    const stats = await session.replaceAll();
    const failedFamilies = getFailedRequiredFontFamilies(stats);

    if (failedFamilies.length > 0) {
      // FontFactory caches the null result of a failed font fetch/parse.
      // Drop the shared cache so an immediate retry fetches the font again.
      sharedFontCache = undefined;
      throw new FontLoadFailedError(failedFamilies);
    }

    return session.getSvgString();
  } finally {
    session.destroy();
  }
}
