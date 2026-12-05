import type Session from "svg-text-to-path/entries/browser-fontkit";
import type {
  SvgTextToPathCache,
  SvgTextToPathOptions,
  SvgTextToPathStat,
} from "svg-text-to-path/entries/browser-fontkit";
import { analyzeGlyphPath, type AnalyzedGlyph } from "./glyph-outlines";
import { type Format } from "./toaru-options";

const FONT_SOURCES = {
  "Noto Serif Local": { source: "/NotoSerifJP-Bold.otf" },
  "Noto Sans Local": { source: "/NotoSansJP-SemiBold.ttf" },
} as const;

const REQUIRED_FONT_FAMILIES = new Set(Object.keys(FONT_SOURCES));

const REVOKE_DELAY_MS = 60_000;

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

/**
 * Extracts real vector contours and ink bounding boxes for the given glyphs
 * using the shared browser-fontkit cache. Already-resolved glyphs are served
 * synchronously from an in-memory cache.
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
  const Session = await loadSessionConstructor();
  const session = new Session(markup, {
    fonts: FONT_SOURCES,
    fontCache: getSharedFontCache(Session),
  });

  try {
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
  } finally {
    session.destroy();
  }

  return result;
}

export type ExportDestination = "download" | "new-tab";

export type ToaruExportErrorCode = "popup-blocked" | "font-load-failed";

export class ToaruExportError extends Error {
  readonly code: ToaruExportErrorCode;

  constructor(message: string, code: ToaruExportErrorCode) {
    super(message);
    this.name = "ToaruExportError";
    this.code = code;
  }
}

export function isPopupBlockedError(error: unknown) {
  return error instanceof ToaruExportError && error.code === "popup-blocked";
}

export type ToaruClipboardErrorCode = "clipboard-unsupported";

export class ToaruClipboardError extends Error {
  readonly code: ToaruClipboardErrorCode;

  constructor(message: string, code: ToaruClipboardErrorCode) {
    super(message);
    this.name = "ToaruClipboardError";
    this.code = code;
  }
}

export function isClipboardUnsupportedError(error: unknown) {
  return (
    error instanceof ToaruClipboardError &&
    error.code === "clipboard-unsupported"
  );
}

function supportsPngClipboard() {
  if (
    typeof navigator === "undefined" ||
    typeof navigator.clipboard?.write !== "function" ||
    typeof ClipboardItem === "undefined"
  ) {
    return false;
  }

  return typeof ClipboardItem.supports !== "function"
    ? true
    : ClipboardItem.supports("image/png");
}

export interface ExportToaruOptions {
  format: Format;
  scale: number;
  destination: ExportDestination;
  optimizePng?: boolean;
}

export interface RenderedToaruImage {
  blob: Blob;
  filename: string;
  width: number;
  height: number;
  optimized: boolean;
}

interface UpngModule {
  encode: (
    imgs: ArrayBuffer[],
    w: number,
    h: number,
    cnum: number,
  ) => ArrayBuffer;
}

let upngPromise: Promise<UpngModule> | undefined;

function loadUpng(): Promise<UpngModule> {
  upngPromise ??= import("upng-js").then((mod) => {
    return (mod as { default?: UpngModule }).default ?? mod;
  });

  return upngPromise.catch((error: unknown) => {
    upngPromise = undefined;
    throw error;
  });
}

/**
 * Quantizes an RGBA pixel buffer into an indexed PNG-8 (with full alpha)
 * using UPNG.js, typically reducing Toaru logo PNG sizes by 60-75%.
 */
export async function encodeOptimizedPng(
  rgba: Uint8ClampedArray | Uint8Array,
  width: number,
  height: number,
  colors = 256,
): Promise<ArrayBuffer> {
  const upng = await loadUpng();
  const buffer =
    rgba.byteOffset === 0 &&
    rgba.byteLength === rgba.buffer.byteLength &&
    rgba.buffer instanceof ArrayBuffer
      ? rgba.buffer
      : rgba.slice().buffer;

  const encoded = upng.encode([buffer], width, height, colors);
  if (colors > 0) {
    const lossless = upng.encode([buffer], width, height, 0);
    return encoded.byteLength <= lossless.byteLength ? encoded : lossless;
  }
  return encoded;
}

function loadSessionConstructor() {
  sessionConstructorPromise ??= import(
    "svg-text-to-path/entries/browser-fontkit"
  ).then((module) => module.default);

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

function getBaseSize(svg: SVGSVGElement) {
  const viewBox = svg.viewBox.baseVal;
  if (viewBox.width > 0 && viewBox.height > 0) {
    return { width: viewBox.width, height: viewBox.height };
  }

  throw new Error("The preview SVG does not have a valid viewBox.");
}

function prepareSvgForExport(svg: SVGSVGElement, scale: number) {
  if (!Number.isFinite(scale) || scale <= 0) {
    throw new Error("The export scale must be a positive number.");
  }

  const baseSize = getBaseSize(svg);
  const width = Math.max(1, Math.round(baseSize.width * scale));
  const height = Math.max(1, Math.round(baseSize.height * scale));

  const clone = svg.cloneNode(true) as SVGSVGElement;
  clone.setAttribute("width", String(width));
  clone.setAttribute("height", String(height));
  clone.removeAttribute("class");
  clone.removeAttribute("style");

  return {
    width,
    height,
    markup: new XMLSerializer().serializeToString(clone),
  };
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

async function convertSvgTextToPaths(svgMarkup: string) {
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
      throw new ToaruExportError(
        `Failed to load required font: ${failedFamilies.join(", ")}.`,
        "font-load-failed",
      );
    }

    return session.getSvgString();
  } finally {
    session.destroy();
  }
}

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.addEventListener("load", () => resolve(image));
    image.addEventListener("error", () =>
      reject(new Error("Failed to load the generated SVG image.")),
    );
    image.src = src;
  });
}

function canvasToPngBlob(canvas: HTMLCanvasElement) {
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) {
        resolve(blob);
      } else {
        reject(new Error("Failed to create the PNG image."));
      }
    }, "image/png");
  });
}

async function svgBlobToPngBlob(
  svgBlob: Blob,
  width: number,
  height: number,
  optimizePng: boolean,
): Promise<{ blob: Blob; optimized: boolean }> {
  const svgUrl = URL.createObjectURL(svgBlob);

  try {
    const image = await loadImage(svgUrl);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;

    const context = canvas.getContext("2d");
    if (!context) {
      throw new Error("Failed to create the canvas context.");
    }

    context.drawImage(image, 0, 0, width, height);

    if (optimizePng) {
      try {
        const imageData = context.getImageData(0, 0, width, height);
        const [encoded, rawBlob] = await Promise.all([
          encodeOptimizedPng(imageData.data, width, height, 256),
          canvasToPngBlob(canvas),
        ]);
        if (encoded.byteLength < rawBlob.size) {
          return {
            blob: new Blob([encoded], { type: "image/png" }),
            optimized: true,
          };
        }
        return {
          blob: rawBlob,
          optimized: true,
        };
      } catch (error) {
        console.warn("PNG optimization failed, falling back to raw PNG", error);
      }
    }

    return {
      blob: await canvasToPngBlob(canvas),
      optimized: false,
    };
  } finally {
    URL.revokeObjectURL(svgUrl);
  }
}

function revokeObjectUrlLater(url: string) {
  window.setTimeout(() => URL.revokeObjectURL(url), REVOKE_DELAY_MS);
}

function downloadBlobUrl(url: string, filename: string) {
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.style.display = "none";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
}

export async function renderToaruImage(
  svg: SVGSVGElement,
  {
    format,
    scale,
    optimizePng = true,
  }: Pick<ExportToaruOptions, "format" | "scale" | "optimizePng">,
): Promise<RenderedToaruImage> {
  const prepared = prepareSvgForExport(svg, scale);
  const convertedSvg = await convertSvgTextToPaths(prepared.markup);
  const svgBlob = new Blob([convertedSvg], {
    type: "image/svg+xml;charset=utf-8",
  });
  const timestamp = Date.now();

  if (format === "svg") {
    return {
      blob: svgBlob,
      filename: `toaru-${timestamp}.svg`,
      width: prepared.width,
      height: prepared.height,
      optimized: false,
    };
  }

  const png = await svgBlobToPngBlob(
    svgBlob,
    prepared.width,
    prepared.height,
    optimizePng,
  );

  return {
    blob: png.blob,
    filename: `toaru-${timestamp}.png`,
    width: prepared.width,
    height: prepared.height,
    optimized: png.optimized,
  };
}

export function copyToaruPngToClipboard(
  svg: SVGSVGElement,
  scale: number,
  optimizePng = true,
): Promise<void> {
  if (!supportsPngClipboard()) {
    throw new ToaruClipboardError(
      "This browser does not support copying PNG images to the clipboard.",
      "clipboard-unsupported",
    );
  }

  // The promise is created during the click gesture and handed to
  // ClipboardItem without awaiting, which keeps Safari's user-activation
  // requirements intact while the PNG is rendered asynchronously.
  const pngPromise = renderToaruImage(svg, {
    format: "png",
    scale,
    optimizePng,
  }).then((rendered) => rendered.blob);

  // Mark the rendering promise as observed even if constructing the
  // ClipboardItem throws before the write consumes it.
  void pngPromise.catch(() => undefined);

  const item = new ClipboardItem({ "image/png": pngPromise });
  return navigator.clipboard.write([item]);
}

export async function exportToaruImage(
  svg: SVGSVGElement,
  options: ExportToaruOptions,
): Promise<RenderedToaruImage> {
  const popup =
    options.destination === "new-tab"
      ? window.open("", "_blank")
      : null;

  if (options.destination === "new-tab" && !popup) {
    throw new ToaruExportError(
      "A new tab could not be opened. Please allow popups for this site.",
      "popup-blocked",
    );
  }

  try {
    const rendered = await renderToaruImage(svg, options);
    const url = URL.createObjectURL(rendered.blob);
    revokeObjectUrlLater(url);

    if (popup) {
      popup.location.href = url;
      try {
        popup.opener = null;
      } catch {
        // Some browsers do not allow changing opener after opening the tab.
      }
    } else {
      downloadBlobUrl(url, rendered.filename);
    }

    return rendered;
  } catch (error) {
    if (popup && !popup.closed) {
      popup.close();
    }
    throw error;
  }
}
