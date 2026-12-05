import { type Format } from "./toaru-options";
import type Session from "svg-text-to-path/entries/browser-fontkit";
import type {
  SvgTextToPathCache,
  SvgTextToPathOptions,
} from "svg-text-to-path/entries/browser-fontkit";

const FONT_SOURCES = {
  "Noto Serif Local": { source: "/NotoSerifJP-Bold.otf" },
  "Noto Sans Local": { source: "/NotoSansJP-SemiBold.ttf" },
} as const;

const REVOKE_DELAY_MS = 60_000;

type SessionConstructor = new (
  svg: string | SVGSVGElement,
  options?: SvgTextToPathOptions,
) => Session;

let sessionConstructorPromise: Promise<SessionConstructor> | undefined;
let sharedFontCache: SvgTextToPathCache | undefined;

export type ExportDestination = "download" | "new-tab";

export interface ExportToaruOptions {
  format: Format;
  scale: number;
  destination: ExportDestination;
}

export interface RenderedToaruImage {
  blob: Blob;
  filename: string;
  width: number;
  height: number;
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

async function convertSvgTextToPaths(svgMarkup: string) {
  const Session = await loadSessionConstructor();
  const session = new Session(svgMarkup, {
    fonts: FONT_SOURCES,
    fontCache: getSharedFontCache(Session),
  });

  try {
    await session.replaceAll();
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
) {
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
    return await canvasToPngBlob(canvas);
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
  { format, scale }: Pick<ExportToaruOptions, "format" | "scale">,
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
    };
  }

  return {
    blob: await svgBlobToPngBlob(svgBlob, prepared.width, prepared.height),
    filename: `toaru-${timestamp}.png`,
    width: prepared.width,
    height: prepared.height,
  };
}

export async function exportToaruImage(
  svg: SVGSVGElement,
  options: ExportToaruOptions,
): Promise<void> {
  const popup =
    options.destination === "new-tab"
      ? window.open("", "_blank")
      : null;

  if (options.destination === "new-tab" && !popup) {
    throw new Error(
      "A new tab could not be opened. Please allow popups for this site.",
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
  } catch (error) {
    if (popup && !popup.closed) {
      popup.close();
    }
    throw error;
  }
}
