"use client";

import { forwardRef, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import { Skeleton } from "~/components/ui/skeleton";
import {
  getToaruLayout,
  type GlyphPlacement,
  type ToaruLayout,
} from "~/lib/glyph-layout";
import { resolveToaruColors, type ToaruConfig } from "~/lib/toaru-options";

export interface ToaruPreviewProps {
  config: ToaruConfig;
  onReadyChange?: (isReady: boolean) => void;
}

const GRADIENT_ID = "toaru-fill-gradient";

function renderGlyphs(
  value: string,
  placements: readonly GlyphPlacement[],
  keyPrefix: string,
) {
  const characters = Array.from(value);

  return placements.map((placement, index) => (
    <tspan
      key={`${keyPrefix}-${index}`}
      x={placement.x}
      y={placement.y}
      fontSize={placement.fontSize}
      fill={placement.fill}
    >
      {characters[index]}
    </tspan>
  ));
}

function PreviewSkeleton({ layout }: { layout: ToaruLayout }) {
  const { t } = useTranslation();

  return (
    <div className="w-full" style={{ maxWidth: layout.width }}>
      <Skeleton
        className="flex w-full items-center justify-center"
        style={{ aspectRatio: `${layout.width} / ${layout.height}` }}
      >
        {t("Connecting to Misaka network")}
      </Skeleton>
    </div>
  );
}

export const ToaruPreview = forwardRef<SVGSVGElement, ToaruPreviewProps>(
  function ToaruPreview({ config, onReadyChange }, ref) {
    const [isLoading, setIsLoading] = useState(true);
    const layout = getToaruLayout(config.direction);
    const [startColor, stopColor] = resolveToaruColors(
      config.preset,
      config.startColor,
      config.stopColor,
    );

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

    if (isLoading) {
      return <PreviewSkeleton layout={layout} />;
    }

    return (
      <div
        className="w-full"
        style={{
          maxWidth: layout.width,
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
          <defs>
            <linearGradient
              id={GRADIENT_ID}
              x1="100%"
              y1="0"
              x2="0"
              y2="100%"
              gradientUnits="userSpaceOnUse"
            >
              <stop stopColor={startColor} offset="0%" />
              <stop stopColor={stopColor} offset="100%" />
            </linearGradient>
          </defs>
          <g>
            <rect
              x={config.direction === "horizontal" ? 70 : 15}
              y={config.direction === "horizontal" ? 150 : 142}
              width={config.direction === "horizontal" ? 140 : 150}
              height={config.direction === "horizontal" ? 140 : 150}
              fill={`url(#${GRADIENT_ID})`}
            />
            <text
              fill={`url(#${GRADIENT_ID})`}
              fontFamily={layout.serifFamily}
            >
              {renderGlyphs(config.toaru, layout.glyphs.toaru, "toaru")}
              {renderGlyphs(config.kagaku, layout.glyphs.kagaku, "kagaku")}
              <tspan
                x={layout.glyphs.no.x}
                y={layout.glyphs.no.y}
                fontSize={layout.glyphs.no.fontSize}
              >
                {config.no}
              </tspan>
              {renderGlyphs(config.railgun, layout.glyphs.railgun, "railgun")}
            </text>
            <text
              x={layout.subtitle.textX}
              y={layout.subtitle.textY}
              fill={`url(#${GRADIENT_ID})`}
              fontFamily={layout.sansFamily}
              letterSpacing={layout.subtitle.letterSpacing}
              transform={layout.subtitle.transform}
            >
              <tspan
                x={layout.subtitle.x}
                y={layout.subtitle.y}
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
