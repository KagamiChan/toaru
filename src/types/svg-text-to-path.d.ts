declare module "svg-text-to-path/entries/browser-fontkit" {
  export interface SvgTextToPathFontSource {
    source: string;
  }

  export interface SvgTextToPathCache {
    get(key: unknown): unknown;
    set(key: unknown, value: unknown, duration?: number): void;
  }

  export interface SvgTextToPathOptions {
    fonts?:
      | Record<string, SvgTextToPathFontSource>
      | Record<string, SvgTextToPathFontSource[]>;
    fontCache?: SvgTextToPathCache;
    noFontAction?: string;
  }

  class Session {
    constructor(svg: string | SVGSVGElement, options?: SvgTextToPathOptions);
    replaceAll(selector?: string): Promise<unknown>;
    getSvgString(): string;
    createCache(duration?: number): SvgTextToPathCache;
    destroy(): void;
  }

  export default Session;
}
