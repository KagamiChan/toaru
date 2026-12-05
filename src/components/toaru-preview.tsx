import { forwardRef, useEffect, useMemo, useRef, useState } from "react";

import { Skeleton } from "~/components/ui/skeleton";
import {
  GRADIENT_ID,
  ITEM_BOX_GRADIENT_ID,
  ITEM_SUBTITLE_GRADIENT_ID,
  ToaruSvgDefs,
} from "~/components/toaru-svg-defs";
import {
  extractGlyphOutlines,
  type GlyphOutlineRequest,
} from "~/lib/font-outlines";
import {
  getToaruLayout,
  type GlyphPlacement,
  type ToaruLayout,
} from "~/lib/glyph-layout";
import {
  assignItemComponentFills,
  ITEM_KAGAKU_FALLBACK_FILLS,
  ITEM_NO_FALLBACK_FILL,
  ITEM_RAILGUN_FALLBACK_FILLS,
  ITEM_TOARU_FALLBACK_FILLS,
  type ItemSlotGroup,
} from "~/lib/item-coloring";
import { solveToaruLayout } from "~/lib/layout-solver";
import type { AnalyzedGlyph } from "~/lib/svg-geometry";
import {
  HighlightBox,
  Preset,
  resolveToaruGradientStops,
  type ToaruConfig,
} from "~/lib/toaru-options";
import { m } from "~/paraglide/messages.js";

export interface ToaruPreviewProps {
  config: ToaruConfig;
  onReadyChange?: (isReady: boolean) => void;
}

function PreviewSkeleton({ layout }: { layout: ToaruLayout }) {
  const isVertical = layout.height > layout.width;

  return (
    <div
      className={
        isVertical
          ? "w-full max-w-[260px] sm:max-w-[280px]"
          : "w-full max-w-[640px]"
      }
    >
      <Skeleton
        className="flex w-full flex-col items-center justify-center gap-2 rounded-lg border border-border/60 bg-slate-200/70 px-4 text-center"
        style={{ aspectRatio: `${layout.width} / ${layout.height}` }}
      >
        <span className="inline-flex items-center gap-2 font-mono text-xs tracking-wider text-slate-600">
          <span className="size-2 animate-pulse rounded-full bg-amber-500" />
          {m.connecting_to_misaka_network()}
        </span>
      </Skeleton>
    </div>
  );
}

export const ToaruPreview = forwardRef<SVGSVGElement, ToaruPreviewProps>(
  function ToaruPreview({ config, onReadyChange }, ref) {
    const [isLoading, setIsLoading] = useState(true);
    const [outlineResult, setOutlineResult] = useState<{
      requests: readonly GlyphOutlineRequest[];
      glyphs: Record<string, AnalyzedGlyph | null>;
    }>();

    const layout = getToaruLayout(config.direction, config.layout);
    const gradientStops = resolveToaruGradientStops(
      config.preset,
      config.startColor,
      config.stopColor,
    );
    const highlightedIndex =
      config.box === HighlightBox.None ? undefined : Number(config.box);

    const onReadyChangeRef = useRef(onReadyChange);
    useEffect(() => {
      onReadyChangeRef.current = onReadyChange;
    }, [onReadyChange]);

    useEffect(() => {
      let cancelled = false;

      const loadFonts = async () => {
        try {
          await Promise.all([
            document.fonts.load('1em "Noto Serif Local"'),
            document.fonts.load('1em "Noto Sans Local"'),
          ]);
        } catch (error) {
          console.error("Failed to load preview fonts", error);
        } finally {
          if (!cancelled) {
            setIsLoading(false);
            onReadyChangeRef.current?.(true);
          }
        }
      };

      void loadFonts();

      return () => {
        cancelled = true;
      };
    }, []);

    const isItemPreset = config.preset === Preset.Item;

    const outlineRequests = useMemo<readonly GlyphOutlineRequest[]>(() => {
      const reqs: GlyphOutlineRequest[] = [];
      const toaruChars = Array.from(config.toaru);
      const kagakuChars = Array.from(config.kagaku);
      const railgunChars = Array.from(config.railgun);

      layout.glyphs.toaru.forEach((p, idx) => {
        reqs.push({
          id: `toaru-${idx}`,
          char: toaruChars[idx] ?? "",
          x: p.x,
          y: p.y,
          fontSize: p.fontSize,
          fontFamily: layout.serifFamily,
        });
      });
      layout.glyphs.kagaku.forEach((p, idx) => {
        reqs.push({
          id: `kagaku-${idx}`,
          char: kagakuChars[idx] ?? "",
          x: p.x,
          y: p.y,
          fontSize: p.fontSize,
          fontFamily: layout.serifFamily,
        });
      });
      reqs.push({
        id: "no-0",
        char: config.no,
        x: layout.glyphs.no.x,
        y: layout.glyphs.no.y,
        fontSize: layout.glyphs.no.fontSize,
        fontFamily: layout.serifFamily,
      });
      layout.glyphs.railgun.forEach((p, idx) => {
        reqs.push({
          id: `railgun-${idx}`,
          char: railgunChars[idx] ?? "",
          x: p.x,
          y: p.y,
          fontSize: p.fontSize,
          fontFamily: layout.serifFamily,
        });
      });

      return reqs;
    }, [config.kagaku, config.no, config.railgun, config.toaru, layout]);

    useEffect(() => {
      if (isLoading || outlineRequests.length === 0) {
        return;
      }

      let cancelled = false;
      void extractGlyphOutlines(outlineRequests)
        .then((next) => {
          if (!cancelled) {
            setOutlineResult({ requests: outlineRequests, glyphs: next });
          }
        })
        .catch((error: unknown) => {
          console.error("Failed to extract glyph outlines", error);
        });

      return () => {
        cancelled = true;
      };
    }, [isLoading, outlineRequests]);

    if (isLoading) {
      return <PreviewSkeleton layout={layout} />;
    }

    const mainFill = `url(#${GRADIENT_ID})`;
    const boxFill = isItemPreset ? `url(#${ITEM_BOX_GRADIENT_ID})` : mainFill;
    const subtitleFill = isItemPreset
      ? `url(#${ITEM_SUBTITLE_GRADIENT_ID})`
      : mainFill;
    const isVertical = layout.height > layout.width;

    const outlines =
      outlineResult?.requests === outlineRequests ? outlineResult.glyphs : {};
    const solved = solveToaruLayout({
      baseLayout: layout,
      layoutStyle: config.layout,
      outlines,
      highlightedIndex,
      hasSubtitle: config.nato.length > 0,
      subtitleLength: Array.from(config.nato).length,
    });

    const { highlightRect } = solved;

    const renderSlotGlyphs = (
      value: string,
      placements: readonly GlyphPlacement[],
      group: ItemSlotGroup,
      fallbackFills?: readonly string[],
    ) => {
      const characters = group === "no" ? [value] : Array.from(value);

      return placements.map((placement, index) => {
        const id = `${group}-${index}`;
        const offset = solved.offsets[id];
        const dx = offset?.dx ?? 0;
        const dy = offset?.dy ?? 0;
        const isHighlighted =
          group === "railgun" && index === highlightedIndex;
        const analyzed = isItemPreset ? outlines[id] : undefined;

        if (isItemPreset && analyzed) {
          const translate =
            dx !== 0 || dy !== 0
              ? `translate(${dx.toFixed(2)} ${dy.toFixed(2)})`
              : undefined;

          if (isHighlighted) {
            return (
              <path
                key={id}
                d={analyzed.d}
                fill="#fff"
                transform={translate}
              />
            );
          }

          const componentFills = assignItemComponentFills(
            analyzed,
            group,
            index,
          );

          return (
            <g key={id} transform={translate}>
              {analyzed.components.map((component, compIdx) => (
                <path
                  key={`${id}-c${compIdx}`}
                  d={component.d}
                  fill={componentFills[compIdx] ?? mainFill}
                />
              ))}
            </g>
          );
        }

        const fill = isHighlighted
          ? "#fff"
          : isItemPreset
            ? (fallbackFills?.[index] ?? mainFill)
            : mainFill;

        return (
          <text
            key={id}
            x={placement.x + dx}
            y={placement.y + dy}
            fontSize={placement.fontSize}
            fontFamily={layout.serifFamily}
            fill={fill}
          >
            {characters[index]}
          </text>
        );
      });
    };

    return (
      <div
        className={
          isVertical
            ? "w-full max-w-[260px] sm:max-w-[280px]"
            : "w-full max-w-[640px]"
        }
        style={{
          aspectRatio: `${layout.width} / ${layout.height}`,
        }}
      >
        <svg
          ref={ref}
          width="100%"
          height="100%"
          viewBox={`0 0 ${layout.width} ${layout.height}`}
          xmlns="http://www.w3.org/2000/svg"
          xmlnsXlink="http://www.w3.org/1999/xlink"
          className="block h-full w-full"
          role="img"
          aria-label={[
            config.toaru,
            config.kagaku,
            config.no,
            config.railgun,
            config.nato,
          ]
            .filter(Boolean)
            .join(" ")}
        >
          <ToaruSvgDefs
            gradientStops={gradientStops}
            isItemPreset={isItemPreset}
          />
          <g transform={solved.groupTransform}>
            {highlightRect && (
              <rect
                x={highlightRect.x}
                y={highlightRect.y}
                width={highlightRect.width}
                height={highlightRect.height}
                fill={boxFill}
              />
            )}
            {renderSlotGlyphs(
              config.toaru,
              layout.glyphs.toaru,
              "toaru",
              ITEM_TOARU_FALLBACK_FILLS,
            )}
            {renderSlotGlyphs(
              config.kagaku,
              layout.glyphs.kagaku,
              "kagaku",
              ITEM_KAGAKU_FALLBACK_FILLS,
            )}
            {renderSlotGlyphs(config.no, [layout.glyphs.no], "no", [
              ITEM_NO_FALLBACK_FILL,
            ])}
            {renderSlotGlyphs(
              config.railgun,
              layout.glyphs.railgun,
              "railgun",
              ITEM_RAILGUN_FALLBACK_FILLS,
            )}
            <text
              x={layout.subtitle.textX}
              y={layout.subtitle.textY}
              fill={subtitleFill}
              fontFamily={layout.sansFamily}
              letterSpacing={layout.subtitle.letterSpacing}
              transform={solved.subtitle.transform}
            >
              <tspan
                x={solved.subtitle.x}
                y={solved.subtitle.y}
                fontSize={layout.subtitle.fontSize}
              >
                {config.nato}
              </tspan>
            </text>
          </g>
        </svg>
      </div>
    );
  },
);
