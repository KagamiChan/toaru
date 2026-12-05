import { useAutoAnimate } from "@formkit/auto-animate/react";
import { ParaglideMessage } from "@inlang/paraglide-js-react";
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Grid2x2,
  Link2,
  Moon,
  MoveHorizontal,
  MoveVertical,
  RotateCcw,
  Sun,
} from "lucide-react";
import { useCallback, useEffect, useId, useRef, useState } from "react";

import { useGeneratorState } from "~/components/generator-state";
import { ToaruPreview } from "~/components/toaru-preview";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { RadioGroup, RadioGroupItem } from "~/components/ui/radio-group";
import { Slider } from "~/components/ui/slider";
import {
  copyToaruPngToClipboard,
  exportToaruImage,
  isClipboardUnsupportedError,
  isPopupBlockedError,
  type ExportDestination,
} from "~/lib/export-image";
import {
  TEXT_DEFAULTS,
  type TextField,
} from "~/lib/generator-schema";
import { getToaruLayout } from "~/lib/glyph-layout";
import {
  Direction,
  Format,
  HighlightBox,
  LayoutStyle,
  Preset,
  SERIES_TEMPLATES,
  resolveToaruGradientStops,
  toCssLinearGradient,
} from "~/lib/toaru-options";
import { m } from "~/paraglide/messages.js";

const FORMAT_LABELS: Record<Format, string> = {
  [Format.PNG]: "PNG",
  [Format.SVG]: "SVG",
};

const SCALE_PRESETS = [0.5, 1, 2, 4] as const;

const FEEDBACK_TIMEOUT_MS = 2_000;

type CopyTarget = "link" | "image";
type CanvasBackdrop = "checker" | "light" | "dark";

type Feedback =
  | { kind: "success"; target: CopyTarget }
  | { kind: "error"; message: string };

interface TextSlotMeta {
  field: TextField;
  index: string;
  charsHint: string;
  featured?: boolean;
}

const PRIMARY_ROW_SLOTS: readonly TextSlotMeta[] = [
  { field: "toaru", index: "01", charsHint: "3" },
  { field: "kagaku", index: "02", charsHint: "2" },
  { field: "no", index: "03", charsHint: "1" },
];

const SECONDARY_ROW_SLOTS: readonly TextSlotMeta[] = [
  { field: "railgun", index: "04", charsHint: "4", featured: true },
  { field: "nato", index: "05", charsHint: "SUB" },
];

function presetLabel(preset: Preset) {
  switch (preset) {
    case Preset.Kagaku:
      return m.preset_kagaku();
    case Preset.Majutsu:
      return m.preset_majutsu();
    case Preset.Accelerator:
      return m.preset_accelerator();
    case Preset.Item:
      return m.preset_item();
    case Preset.MentalOut:
      return m.preset_mentalout();
    case Preset.Custom:
      return m.preset_custom();
  }
}

function directionLabel(direction: Direction) {
  switch (direction) {
    case Direction.Horizontal:
      return m.horizontal();
    case Direction.Vertical:
      return m.vertical();
  }
}

function layoutStyleLabel(layoutStyle: LayoutStyle) {
  switch (layoutStyle) {
    case LayoutStyle.Railgun:
      return m.layout_railgun();
    case LayoutStyle.Accelerator:
      return m.layout_accelerator();
    case LayoutStyle.Item:
      return m.layout_item();
  }
}

function textFieldLabel(field: TextField) {
  switch (field) {
    case "toaru":
      return m.text_toaru();
    case "kagaku":
      return m.text_kagaku();
    case "no":
      return m.text_no();
    case "railgun":
      return m.text_railgun();
    case "nato":
      return m.text_nato();
  }
}

export const GeneratorControls = () => {
  const {
    search,
    text,
    effective,
    setTextField,
    setSearchOption,
    applyTemplate,
    beginTextComposition,
    endTextComposition,
    flushText,
    reset,
    buildShareUrl,
  } = useGeneratorState();

  const formId = useId();
  const [parent] = useAutoAnimate();
  const svgRef = useRef<SVGSVGElement>(null);
  const [isPreviewReady, setIsPreviewReady] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [isCopyingLink, setIsCopyingLink] = useState(false);
  const [isCopyingImage, setIsCopyingImage] = useState(false);
  const [optimizePng, setOptimizePng] = useState(true);
  const [backdrop, setBackdrop] = useState<CanvasBackdrop>("checker");
  const [feedback, setFeedback] = useState<Feedback | null>(null);

  const feedbackTimerRef = useRef<number | undefined>(undefined);

  const clearFeedbackTimer = useCallback(() => {
    if (feedbackTimerRef.current !== undefined) {
      window.clearTimeout(feedbackTimerRef.current);
      feedbackTimerRef.current = undefined;
    }
  }, []);

  const showFeedback = useCallback(
    (next: Feedback, autoClear: boolean) => {
      clearFeedbackTimer();
      setFeedback(next);

      if (autoClear) {
        feedbackTimerRef.current = window.setTimeout(() => {
          feedbackTimerRef.current = undefined;
          setFeedback(null);
        }, FEEDBACK_TIMEOUT_MS);
      }
    },
    [clearFeedbackTimer],
  );

  useEffect(() => () => clearFeedbackTimer(), [clearFeedbackTimer]);

  const handleExport = useCallback(
    (destination: ExportDestination) => {
      const svg = svgRef.current;
      if (!svg) {
        showFeedback({ kind: "error", message: m.export_failed() }, false);
        return;
      }

      setFeedback(null);
      setIsExporting(true);

      void exportToaruImage(svg, {
        format: effective.format,
        scale: effective.scale,
        destination,
        optimizePng,
      })
        .catch((error: unknown) => {
          console.error("Failed to export image", error);
          showFeedback(
            {
              kind: "error",
              message: isPopupBlockedError(error)
                ? m.popup_blocked()
                : m.export_failed(),
            },
            false,
          );
        })
        .finally(() => {
          setIsExporting(false);
        });
    },
    [effective.format, effective.scale, optimizePng, showFeedback],
  );

  const handleCopyLink = useCallback(() => {
    setFeedback(null);
    setIsCopyingLink(true);

    const url = buildShareUrl();
    let writePromise: Promise<void>;

    try {
      if (!navigator.clipboard?.writeText) {
        throw new Error("The text clipboard is unavailable.");
      }
      writePromise = navigator.clipboard.writeText(url);
    } catch (error) {
      console.error("Failed to copy the share link", error);
      showFeedback({ kind: "error", message: m.copy_failed() }, false);
      setIsCopyingLink(false);
      return;
    }

    // Flush the draft as part of the same action so the copied URL and the
    // address bar cannot disagree.
    void Promise.all([writePromise, flushText()])
      .then(() => {
        showFeedback({ kind: "success", target: "link" }, true);
      })
      .catch((error: unknown) => {
        console.error("Failed to copy the share link", error);
        showFeedback({ kind: "error", message: m.copy_failed() }, false);
      })
      .finally(() => {
        setIsCopyingLink(false);
      });
  }, [buildShareUrl, flushText, showFeedback]);

  const handleCopyImage = useCallback(() => {
    const svg = svgRef.current;
    if (!svg) {
      showFeedback({ kind: "error", message: m.export_failed() }, false);
      return;
    }

    setFeedback(null);
    setIsCopyingImage(true);

    let writePromise: Promise<void>;
    try {
      // This must stay inside the click gesture: the PNG promise is handed
      // to ClipboardItem before any await so Safari accepts the write.
      writePromise = copyToaruPngToClipboard(svg, effective.scale, optimizePng);
    } catch (error) {
      console.error("Failed to copy the image", error);
      showFeedback(
        {
          kind: "error",
          message: isClipboardUnsupportedError(error)
            ? m.clipboard_unsupported()
            : m.copy_failed(),
        },
        false,
      );
      setIsCopyingImage(false);
      return;
    }

    void writePromise
      .then(() => {
        showFeedback({ kind: "success", target: "image" }, true);
      })
      .catch((error: unknown) => {
        console.error("Failed to copy the image", error);
        showFeedback(
          {
            kind: "error",
            message: isClipboardUnsupportedError(error)
              ? m.clipboard_unsupported()
              : m.copy_failed(),
          },
          false,
        );
      })
      .finally(() => {
        setIsCopyingImage(false);
      });
  }, [effective.scale, optimizePng, showFeedback]);

  const handleReset = useCallback(() => {
    setFeedback(null);
    reset();
  }, [reset]);

  const layout = getToaruLayout(search.direction, search.layout);
  const outputWidth = Math.max(1, Math.round(layout.width * search.scale));
  const outputHeight = Math.max(1, Math.round(layout.height * search.scale));
  const activeGradientStops = resolveToaruGradientStops(
    search.preset,
    search.startColor,
    search.stopColor,
  );
  const activeHorizontalGradient = toCssLinearGradient(
    activeGradientStops,
    "90deg",
  );
  const activeDiagonalGradient = toCssLinearGradient(
    activeGradientStops,
    "135deg",
  );
  const railgunChars = Array.from(text.railgun);

  const optimizationLink =
    search.format === Format.PNG
      ? { href: "https://tinypng.com/", label: "TinyPNG" }
      : { href: "https://jakearchibald.github.io/svgomg/", label: "SVGOMG" };

  const optimizationMarkup = {
    provider: () => (
      <a
        href={optimizationLink.href}
        target="_blank"
        rel="noopener noreferrer"
        className="font-medium text-foreground underline decoration-border underline-offset-4 transition-colors hover:decoration-foreground"
      >
        {optimizationLink.label}
      </a>
    ),
  };

  const successMessage =
    feedback?.kind === "success"
      ? feedback.target === "link"
        ? m.link_copied()
        : m.image_copied()
      : null;

  const backdropSurfaceClass =
    backdrop === "checker"
      ? "bg-checkerboard"
      : backdrop === "dark"
        ? "bg-slate-950"
        : "bg-white";

  const cornerBracketClass =
    backdrop === "dark" ? "border-slate-600/80" : "border-slate-400/70";

  const renderTextSlot = ({ field, index, charsHint, featured }: TextSlotMeta) => (
    <div key={field} className="min-w-0 space-y-1">
      <div className="flex items-center justify-between gap-1">
        <Label
          htmlFor={`${formId}-text-${field}`}
          className="truncate font-mono text-[11px] font-medium text-muted-foreground"
        >
          <span className="text-foreground/45">{index}</span>{" "}
          {TEXT_DEFAULTS[field]}
        </Label>
        <span
          className={
            featured
              ? "rounded px-1 py-0.5 font-mono text-[9px] font-semibold text-white"
              : "rounded bg-muted px-1 py-0.5 font-mono text-[9px] text-muted-foreground"
          }
          style={
            featured
              ? {
                  backgroundImage: activeDiagonalGradient,
                }
              : undefined
          }
          aria-hidden="true"
        >
          {charsHint}
        </span>
      </div>
      <Input
        id={`${formId}-text-${field}`}
        aria-label={textFieldLabel(field)}
        value={text[field]}
        placeholder={TEXT_DEFAULTS[field]}
        list={`${formId}-text-${field}-default`}
        onChange={(event) => setTextField(field, event.target.value)}
        onCompositionStart={beginTextComposition}
        onCompositionEnd={endTextComposition}
        autoComplete="off"
        spellCheck={false}
        className="h-9 bg-white text-sm font-medium"
      />
      <datalist id={`${formId}-text-${field}-default`}>
        <option value={TEXT_DEFAULTS[field]} />
      </datalist>
    </div>
  );

  const backdropOptions: readonly {
    value: CanvasBackdrop;
    label: string;
    icon: typeof Grid2x2;
  }[] = [
    { value: "checker", label: m.bg_checker(), icon: Grid2x2 },
    { value: "light", label: m.bg_light(), icon: Sun },
    { value: "dark", label: m.bg_dark(), icon: Moon },
  ];

  return (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_420px] xl:grid-cols-[minmax(0,1fr)_440px]">
      {/* Left: Academy City Monitor Preview Stage */}
      <section className="flex flex-col overflow-hidden rounded-xl border border-border/90 bg-white/90 shadow-sm backdrop-blur-md lg:sticky lg:top-20">
        {/* Stage HUD Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/80 bg-slate-50/90 px-4 py-2.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-medium tracking-wider text-slate-700">
              <span
                className={`size-2 rounded-full ${
                  isPreviewReady
                    ? "bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.65)]"
                    : "animate-pulse bg-amber-500"
                }`}
              />
              {isPreviewReady
                ? m.misaka_online()
                : m.connecting_to_misaka_network()}
            </span>
            <Badge
              variant="secondary"
              className="border border-border/70 bg-white font-mono text-[11px] font-medium tabular-nums"
              title={m.output_size()}
            >
              {outputWidth} × {outputHeight} px · {FORMAT_LABELS[search.format]}
            </Badge>
          </div>

          <div
            role="group"
            aria-label={m.canvas_background()}
            className="inline-flex items-center rounded-lg border border-border/80 bg-white p-0.5 shadow-2xs"
          >
            {backdropOptions.map(({ value, label, icon: Icon }) => {
              const active = backdrop === value;
              return (
                <button
                  key={value}
                  type="button"
                  aria-pressed={active}
                  aria-label={label}
                  title={label}
                  onClick={() => setBackdrop(value)}
                  className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium transition-colors ${
                    active
                      ? "bg-slate-900 text-white shadow-2xs"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <Icon className="size-3.5" />
                  <span className="hidden sm:inline">{label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Canvas Viewport */}
        <div
          className={`relative flex min-h-[280px] items-center justify-center p-6 transition-colors duration-200 sm:min-h-[380px] sm:p-10 lg:min-h-[480px] ${backdropSurfaceClass}`}
        >
          {/* Optical Monitor Corner Ticks */}
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute top-3 left-3 size-3.5 border-t-2 border-l-2 ${cornerBracketClass}`}
          />
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute top-3 right-3 size-3.5 border-t-2 border-r-2 ${cornerBracketClass}`}
          />
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute bottom-3 left-3 size-3.5 border-b-2 border-l-2 ${cornerBracketClass}`}
          />
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute right-3 bottom-3 size-3.5 border-r-2 border-b-2 ${cornerBracketClass}`}
          />

          <ToaruPreview
            ref={svgRef}
            config={{
              preset: search.preset,
              direction: search.direction,
              layout: search.layout,
              box: search.box,
              toaru: text.toaru,
              kagaku: text.kagaku,
              no: text.no,
              railgun: text.railgun,
              nato: text.nato,
              startColor: search.startColor,
              stopColor: search.stopColor,
            }}
            onReadyChange={setIsPreviewReady}
          />
        </div>

        {/* Stage Footer Tip */}
        <div className="border-t border-border/80 bg-slate-50/75 px-4 py-2.5 text-center text-xs text-muted-foreground sm:text-left">
          {search.format === Format.PNG && optimizePng ? (
            <span>{m.png_optimized_note()}</span>
          ) : (
            <ParaglideMessage
              message={m.optimization_warning}
              inputs={{}}
              markup={optimizationMarkup}
            />
          )}
        </div>
      </section>

      {/* Right: Control Console */}
      <aside className="overflow-hidden rounded-xl border border-border/90 bg-white/95 shadow-sm backdrop-blur-md">
        <div
          className="h-1 w-full transition-[background] duration-300"
          style={{
            backgroundImage: activeHorizontalGradient,
          }}
        />
        <div className="flex items-center justify-between border-b border-border/70 px-5 py-3.5">
          <div>
            <h2 className="text-sm font-semibold tracking-tight text-foreground">
              {m.parameters()}
            </h2>
            <p className="font-mono text-[10px] tracking-[0.16em] text-muted-foreground uppercase">
              CONTROL CONSOLE
            </p>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleReset}
            className="h-8 gap-1.5 text-xs text-muted-foreground hover:text-foreground"
          >
            <RotateCcw className="size-3.5" />
            {m.reset()}
          </Button>
        </div>

        <form
          onSubmit={(event) => event.preventDefault()}
          className="flex flex-col divide-y divide-border/70"
          ref={parent}
          noValidate
        >
          {/* Section 01: Text Slots & Series Templates */}
          <fieldset className="space-y-3 p-5">
            <div className="flex items-center justify-between">
              <legend className="text-xs font-semibold tracking-wide text-foreground uppercase">
                {m.text()}
              </legend>
              <span className="font-mono text-[10px] tracking-widest text-muted-foreground">
                01 // GLYPHS
              </span>
            </div>

            <div className="space-y-1.5">
              <span className="block text-[11px] font-medium text-muted-foreground">
                {m.series_templates()}
              </span>
              <div className="flex flex-wrap gap-1.5">
                {SERIES_TEMPLATES.map((template) => {
                  const templateStops = resolveToaruGradientStops(
                    template.preset,
                    search.startColor,
                    search.stopColor,
                  );
                  return (
                    <button
                      key={template.id}
                      type="button"
                      onClick={() => applyTemplate(template)}
                      className="inline-flex items-center gap-1.5 rounded-md border border-border/80 bg-slate-50/90 px-2 py-1 text-xs font-medium text-foreground transition-colors hover:border-slate-400 hover:bg-white"
                    >
                      <span
                        className="size-2.5 shrink-0 rounded-full"
                        style={{
                          backgroundImage: toCssLinearGradient(
                            templateStops,
                            "135deg",
                          ),
                        }}
                        aria-hidden="true"
                      />
                      <span>{template.text.railgun}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              {PRIMARY_ROW_SLOTS.map(renderTextSlot)}
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {SECONDARY_ROW_SLOTS.map(renderTextSlot)}
            </div>
          </fieldset>

          {/* Section 02: Palette / Preset */}
          <fieldset className="space-y-3 p-5">
            <div className="flex items-center justify-between">
              <legend className="text-xs font-semibold tracking-wide text-foreground uppercase">
                {m.preset()}
              </legend>
              <span className="font-mono text-[10px] tracking-widest text-muted-foreground">
                02 // PALETTE
              </span>
            </div>

            <RadioGroup
              value={search.preset}
              onValueChange={(value) =>
                setSearchOption("preset", value as Preset)
              }
              className="grid grid-cols-3 gap-2"
              aria-label={m.preset()}
            >
              {Object.values(Preset).map((preset) => {
                const selected = search.preset === preset;
                const stops = resolveToaruGradientStops(
                  preset,
                  search.startColor,
                  search.stopColor,
                );
                const dotColor = stops[stops.length - 1]?.color ?? "#000";

                return (
                  <label
                    key={preset}
                    htmlFor={`${formId}-preset-${preset}`}
                    className={`group relative flex cursor-pointer flex-col gap-1.5 rounded-lg border p-2 transition-all ${
                      selected
                        ? "border-slate-900 bg-slate-50 shadow-2xs ring-1 ring-slate-900/15"
                        : "border-border/80 bg-white hover:border-slate-400"
                    }`}
                  >
                    <RadioGroupItem
                      id={`${formId}-preset-${preset}`}
                      value={preset}
                      className="sr-only"
                    />
                    <div
                      className="h-4 w-full rounded-sm shadow-inner"
                      style={{
                        backgroundImage: toCssLinearGradient(stops, "135deg"),
                      }}
                    />
                    <span className="flex items-center justify-between gap-1 text-[11px] font-medium text-foreground">
                      <span className="truncate">{presetLabel(preset)}</span>
                      {selected && (
                        <span
                          className="size-1.5 shrink-0 rounded-full"
                          style={{ backgroundColor: dotColor }}
                        />
                      )}
                    </span>
                  </label>
                );
              })}
            </RadioGroup>

            {search.preset === Preset.Custom && (
              <div className="grid grid-cols-2 gap-3 rounded-lg border border-border/70 bg-slate-50/80 p-3">
                <div className="space-y-1.5">
                  <Label
                    htmlFor={`${formId}-start-color`}
                    className="text-xs text-muted-foreground"
                  >
                    {m.start_color()}
                  </Label>
                  <div className="flex items-center gap-2 rounded-md border border-input bg-white px-2 py-1">
                    <Input
                      id={`${formId}-start-color`}
                      type="color"
                      className="h-6 w-8 shrink-0 cursor-pointer border-0 bg-transparent p-0 shadow-none"
                      value={search.startColor}
                      onChange={(event) =>
                        setSearchOption("startColor", event.target.value)
                      }
                    />
                    <span className="font-mono text-xs text-foreground uppercase">
                      {search.startColor}
                    </span>
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label
                    htmlFor={`${formId}-stop-color`}
                    className="text-xs text-muted-foreground"
                  >
                    {m.stop_color()}
                  </Label>
                  <div className="flex items-center gap-2 rounded-md border border-input bg-white px-2 py-1">
                    <Input
                      id={`${formId}-stop-color`}
                      type="color"
                      className="h-6 w-8 shrink-0 cursor-pointer border-0 bg-transparent p-0 shadow-none"
                      value={search.stopColor}
                      onChange={(event) =>
                        setSearchOption("stopColor", event.target.value)
                      }
                    />
                    <span className="font-mono text-xs text-foreground uppercase">
                      {search.stopColor}
                    </span>
                  </div>
                </div>
              </div>
            )}
          </fieldset>

          {/* Section 03: Layout & Output */}
          <div className="space-y-4 p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold tracking-wide text-foreground uppercase">
                {m.direction()} & {m.format()}
              </span>
              <span className="font-mono text-[10px] tracking-widest text-muted-foreground">
                03 // OUTPUT
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <fieldset className="space-y-1.5">
                <legend className="text-xs font-medium text-muted-foreground">
                  {m.direction()}
                </legend>
                <RadioGroup
                  value={search.direction}
                  onValueChange={(value) =>
                    setSearchOption("direction", value as Direction)
                  }
                  className="grid grid-cols-2 gap-1 rounded-lg border border-border/80 bg-slate-100/80 p-1"
                  aria-label={m.direction()}
                >
                  {Object.values(Direction).map((direction) => {
                    const selected = search.direction === direction;
                    const Icon =
                      direction === Direction.Horizontal
                        ? MoveHorizontal
                        : MoveVertical;
                    return (
                      <label
                        key={direction}
                        htmlFor={`${formId}-direction-${direction}`}
                        className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-medium transition-all ${
                          selected
                            ? "bg-white text-foreground shadow-xs"
                            : "text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        <RadioGroupItem
                          id={`${formId}-direction-${direction}`}
                          value={direction}
                          className="sr-only"
                        />
                        <Icon className="size-3.5 shrink-0" />
                        <span className="truncate">
                          {directionLabel(direction)}
                        </span>
                      </label>
                    );
                  })}
                </RadioGroup>
              </fieldset>

              <fieldset className="space-y-1.5">
                <legend className="text-xs font-medium text-muted-foreground">
                  {m.format()}
                </legend>
                <RadioGroup
                  value={search.format}
                  onValueChange={(value) =>
                    setSearchOption("format", value as Format)
                  }
                  className="grid grid-cols-2 gap-1 rounded-lg border border-border/80 bg-slate-100/80 p-1"
                  aria-label={m.format()}
                >
                  {Object.values(Format).map((format) => {
                    const selected = search.format === format;
                    return (
                      <label
                        key={format}
                        htmlFor={`${formId}-format-${format}`}
                        className={`flex cursor-pointer items-center justify-center rounded-md px-2 py-1.5 font-mono text-xs font-semibold transition-all ${
                          selected
                            ? "bg-white text-foreground shadow-xs"
                            : "text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        <RadioGroupItem
                          id={`${formId}-format-${format}`}
                          value={format}
                          className="sr-only"
                        />
                        {FORMAT_LABELS[format]}
                      </label>
                    );
                  })}
                </RadioGroup>
              </fieldset>
            </div>

            {/* Glyph Layout Style */}
            <fieldset className="space-y-1.5">
              <legend className="text-xs font-medium text-muted-foreground">
                {m.layout_style()}
              </legend>
              <RadioGroup
                value={search.layout}
                onValueChange={(value) =>
                  setSearchOption("layout", value as LayoutStyle)
                }
                className="grid grid-cols-3 gap-1 rounded-lg border border-border/80 bg-slate-100/80 p-1"
                aria-label={m.layout_style()}
              >
                {Object.values(LayoutStyle).map((layoutOption) => {
                  const selected = search.layout === layoutOption;
                  return (
                    <label
                      key={layoutOption}
                      htmlFor={`${formId}-layout-${layoutOption}`}
                      className={`flex cursor-pointer items-center justify-center rounded-md px-2 py-1.5 text-xs font-medium transition-all ${
                        selected
                          ? "bg-white text-foreground shadow-xs"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      <RadioGroupItem
                        id={`${formId}-layout-${layoutOption}`}
                        value={layoutOption}
                        className="sr-only"
                      />
                      <span className="truncate">
                        {layoutStyleLabel(layoutOption)}
                      </span>
                    </label>
                  );
                })}
              </RadioGroup>
            </fieldset>

            {/* Highlight Box Position */}
            <fieldset className="space-y-1.5">
              <legend className="text-xs font-medium text-muted-foreground">
                {m.highlight_box()}
              </legend>
              <RadioGroup
                value={search.box}
                onValueChange={(value) =>
                  setSearchOption("box", value as HighlightBox)
                }
                className="grid grid-cols-5 gap-1 rounded-lg border border-border/80 bg-slate-100/80 p-1"
                aria-label={m.highlight_box()}
              >
                {Object.values(HighlightBox).map((boxValue) => {
                  const selected = search.box === boxValue;
                  const glyphChar =
                    boxValue === HighlightBox.None
                      ? m.highlight_box_none()
                      : (railgunChars[Number(boxValue)] ??
                        `#${Number(boxValue) + 1}`);
                  return (
                    <label
                      key={boxValue}
                      htmlFor={`${formId}-box-${boxValue}`}
                      className={`flex cursor-pointer items-center justify-center rounded-md px-1.5 py-1.5 text-xs font-medium transition-all ${
                        selected
                          ? "bg-white text-foreground shadow-xs"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      <RadioGroupItem
                        id={`${formId}-box-${boxValue}`}
                        value={boxValue}
                        className="sr-only"
                      />
                      <span className="truncate">{glyphChar}</span>
                    </label>
                  );
                })}
              </RadioGroup>
            </fieldset>

            {/* PNG Optimizer Toggle */}
            {search.format === Format.PNG && (
              <label className="flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-border/70 bg-slate-50/80 px-3 py-2 text-xs">
                <span className="font-medium text-foreground">
                  {m.optimize_png()}
                </span>
                <input
                  type="checkbox"
                  checked={optimizePng}
                  onChange={(event) => setOptimizePng(event.target.checked)}
                  className="size-4 accent-slate-900"
                />
              </label>
            )}

            {/* Scale Slider + Quick Presets */}
            <fieldset className="space-y-2.5 pt-1">
              <div className="flex items-center justify-between gap-2">
                <legend className="text-xs font-medium text-muted-foreground">
                  {m.scale()}
                </legend>
                <div className="flex items-center gap-1.5">
                  {SCALE_PRESETS.map((presetScale) => (
                    <button
                      key={presetScale}
                      type="button"
                      onClick={() => setSearchOption("scale", presetScale)}
                      className={`rounded px-1.5 py-0.5 font-mono text-[11px] font-medium transition-colors ${
                        search.scale === presetScale
                          ? "bg-slate-900 text-white"
                          : "bg-slate-100 text-muted-foreground hover:bg-slate-200 hover:text-foreground"
                      }`}
                    >
                      {presetScale}×
                    </button>
                  ))}
                  <Badge
                    variant="secondary"
                    className="ml-1 font-mono text-xs tabular-nums"
                  >
                    {search.scale.toFixed(1)}×
                  </Badge>
                </div>
              </div>
              <Slider
                aria-label={m.scale()}
                value={[search.scale]}
                onValueChange={([value]) => {
                  if (typeof value === "number") {
                    setSearchOption("scale", value);
                  }
                }}
                min={0.1}
                max={4}
                step={0.1}
              />
            </fieldset>
          </div>

          {/* Section 04: Export & Share Actions */}
          <div className="space-y-3 bg-slate-50/70 p-5">
            <Button
              type="button"
              size="lg"
              disabled={!isPreviewReady || isExporting}
              onClick={() => handleExport("download")}
              className="w-full font-semibold text-white shadow-sm transition-opacity hover:opacity-95"
              style={{
                backgroundImage: activeDiagonalGradient,
              }}
            >
              <Download className="size-4" />
              {isExporting
                ? m.exporting()
                : `${m.download()} ${FORMAT_LABELS[search.format]}`}
            </Button>

            <div className="grid grid-cols-3 gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={!isPreviewReady || isExporting || isCopyingImage}
                onClick={handleCopyImage}
                className="bg-white text-xs"
              >
                {feedback?.kind === "success" && feedback.target === "image" ? (
                  <Check className="size-3.5 text-emerald-600" />
                ) : (
                  <Copy className="size-3.5" />
                )}
                <span className="truncate">
                  {isCopyingImage
                    ? m.copying()
                    : feedback?.kind === "success" &&
                        feedback.target === "image"
                      ? m.image_copied()
                      : m.copy_image()}
                </span>
              </Button>

              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isCopyingLink}
                onClick={handleCopyLink}
                className="bg-white text-xs"
              >
                {feedback?.kind === "success" && feedback.target === "link" ? (
                  <Check className="size-3.5 text-emerald-600" />
                ) : (
                  <Link2 className="size-3.5" />
                )}
                <span className="truncate">
                  {isCopyingLink
                    ? m.copying()
                    : feedback?.kind === "success" && feedback.target === "link"
                      ? m.link_copied()
                      : m.copy_link()}
                </span>
              </Button>

              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={!isPreviewReady || isExporting}
                onClick={() => handleExport("new-tab")}
                className="bg-white text-xs"
              >
                <ExternalLink className="size-3.5" />
                <span className="truncate">{m.open_in_new_tab()}</span>
              </Button>
            </div>

            {feedback && (
              <p
                role={feedback.kind === "error" ? "alert" : "status"}
                aria-live={feedback.kind === "error" ? "assertive" : "polite"}
                className={
                  feedback.kind === "error"
                    ? "rounded-md border border-destructive/20 bg-destructive/5 px-3 py-2 text-xs text-destructive"
                    : "rounded-md border border-emerald-500/20 bg-emerald-500/5 px-3 py-2 text-xs text-emerald-700"
                }
              >
                {feedback.kind === "error" ? feedback.message : successMessage}
              </p>
            )}
          </div>
        </form>
      </aside>
    </div>
  );
};
