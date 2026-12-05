import type { GradientStop } from "~/lib/toaru-options";

export const GRADIENT_ID = "toaru-fill-gradient";
export const ITEM_BOX_GRADIENT_ID = "toaru-item-box-grad";
export const ITEM_SUBTITLE_GRADIENT_ID = "toaru-item-subtitle-fill";

export interface ToaruSvgDefsProps {
  gradientStops: readonly GradientStop[];
  isItemPreset: boolean;
}

/**
 * Pure presentation component for the main fill gradient and every Item-preset
 * gradient/pattern. Keeping it separate lets the preview stay focused on layout
 * and glyph rendering.
 */
export function ToaruSvgDefs({
  gradientStops,
  isItemPreset,
}: ToaruSvgDefsProps) {
  return (
    <defs>
      <linearGradient
        id={GRADIENT_ID}
        x1="100%"
        y1="0"
        x2="0"
        y2="100%"
        gradientUnits="userSpaceOnUse"
      >
        {gradientStops.map((stop, index) => (
          <stop
            key={`${stop.offset}-${index}`}
            stopColor={stop.color}
            offset={stop.offset}
          />
        ))}
      </linearGradient>
      {isItemPreset && (
        <>
          {/* Single-stroke fallback gradients (unified ~-32deg angle) */}
          <linearGradient
            id="toaru-item-to"
            x1="12%"
            y1="0%"
            x2="52%"
            y2="52%"
            gradientUnits="objectBoundingBox"
          >
            <stop offset="0%" stopColor="#FF14B1" />
            <stop offset="44%" stopColor="#FF14B1" />
            <stop offset="44%" stopColor="#00D6CC" />
            <stop offset="100%" stopColor="#00D6CC" />
          </linearGradient>

          <linearGradient
            id="toaru-item-a-base"
            x1="100%"
            y1="25%"
            x2="0%"
            y2="85%"
            gradientUnits="objectBoundingBox"
          >
            <stop offset="0%" stopColor="#F17930" />
            <stop offset="48%" stopColor="#E83179" />
            <stop offset="100%" stopColor="#FF14B1" />
          </linearGradient>
          <pattern
            id="toaru-item-a"
            patternContentUnits="objectBoundingBox"
            width="1"
            height="1"
          >
            <rect width="1" height="1" fill="url(#toaru-item-a-base)" />
            <rect x="0" y="0" width="1" height="0.34" fill="#00D6CC" />
          </pattern>

          {/* Un-sliced smooth gradients for 暗・部・の */}
          <linearGradient
            id="toaru-item-an"
            x1="100%"
            y1="0%"
            x2="15%"
            y2="100%"
            gradientUnits="objectBoundingBox"
          >
            <stop offset="0%" stopColor="#F17930" />
            <stop offset="42%" stopColor="#E83179" />
            <stop offset="100%" stopColor="#E83179" />
          </linearGradient>
          <linearGradient
            id="toaru-item-bu"
            x1="100%"
            y1="0%"
            x2="0%"
            y2="100%"
            gradientUnits="objectBoundingBox"
          >
            <stop offset="0%" stopColor="#E83179" />
            <stop offset="100%" stopColor="#C83D8A" />
          </linearGradient>
          <linearGradient
            id="toaru-item-no"
            x1="100%"
            y1="0%"
            x2="0%"
            y2="100%"
            gradientUnits="objectBoundingBox"
          >
            <stop offset="0%" stopColor="#D43580" />
            <stop offset="100%" stopColor="#B04DA0" />
          </linearGradient>

          {/* Single-stroke railgun glyphs (e.g. 女): clean -32deg diagonal cut */}
          <linearGradient
            id="toaru-item-single-tl"
            x1="0%"
            y1="0%"
            x2="75%"
            y2="62%"
            gradientUnits="objectBoundingBox"
          >
            <stop offset="0%" stopColor="#00D6CC" />
            <stop offset="42%" stopColor="#00D6CC" />
            <stop offset="42%" stopColor="#7670A9" />
            <stop offset="100%" stopColor="#7670A9" />
          </linearGradient>
          <linearGradient
            id="toaru-item-single-bl"
            x1="0%"
            y1="100%"
            x2="75%"
            y2="38%"
            gradientUnits="objectBoundingBox"
          >
            <stop offset="0%" stopColor="#00D6CC" />
            <stop offset="42%" stopColor="#00D6CC" />
            <stop offset="42%" stopColor="#7670A9" />
            <stop offset="100%" stopColor="#7670A9" />
          </linearGradient>

          <linearGradient
            id="toaru-item-rg3"
            x1="0%"
            y1="50%"
            x2="100%"
            y2="50%"
            gradientUnits="objectBoundingBox"
          >
            <stop offset="0%" stopColor="#00D6CC" />
            <stop offset="100%" stopColor="#7670A9" />
          </linearGradient>

          {/* Highlight box: un-sliced smooth cyan -> teal -> violet */}
          <linearGradient
            id={ITEM_BOX_GRADIENT_ID}
            x1="0%"
            y1="50%"
            x2="100%"
            y2="50%"
            gradientUnits="objectBoundingBox"
          >
            <stop offset="0%" stopColor="#00D6CC" />
            <stop offset="45%" stopColor="#4C9FAC" />
            <stop offset="100%" stopColor="#7670A9" />
          </linearGradient>

          {/* Subtitle アイテム: 3-band hard diagonal cut */}
          <linearGradient
            id={ITEM_SUBTITLE_GRADIENT_ID}
            x1="0%"
            y1="0%"
            x2="88%"
            y2="18%"
            gradientUnits="objectBoundingBox"
          >
            <stop offset="0%" stopColor="#3CF200" />
            <stop offset="34%" stopColor="#3CF200" />
            <stop offset="34%" stopColor="#FF14B1" />
            <stop offset="68%" stopColor="#FF14B1" />
            <stop offset="68%" stopColor="#00D6CC" />
            <stop offset="100%" stopColor="#00D6CC" />
          </linearGradient>
        </>
      )}
    </defs>
  );
}
