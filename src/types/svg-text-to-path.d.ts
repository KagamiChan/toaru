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

  export interface SvgTextToPathStatError {
    family: string;
    variant: SvgTextToPathFontSource;
  }

  export interface SvgTextToPathStat {
    total: number;
    replaced: number;
    used: unknown[];
    skipped: number;
    missed: string[];
    warnings: unknown[];
    errors: SvgTextToPathStatError[];
  }

  class Session {
    constructor(svg: string | SVGSVGElement, options?: SvgTextToPathOptions);
    replaceAll(selector?: string): Promise<SvgTextToPathStat>;
    getSvgString(): string;
    createCache(duration?: number): SvgTextToPathCache;
    destroy(): void;
  }

  export default Session;
}
