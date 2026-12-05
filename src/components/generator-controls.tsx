import { useAutoAnimate } from "@formkit/auto-animate/react";
import {
  CheckIcon,
  ClipboardCopyIcon,
  DownloadIcon,
  Link2Icon,
  OpenInNewWindowIcon,
  ResetIcon,
} from "@radix-ui/react-icons";
import { ParaglideMessage } from "@inlang/paraglide-js-react";
import { useCallback, useEffect, useId, useRef, useState } from "react";

import { useGeneratorState } from "~/components/generator-state";
import { ToaruPreview } from "~/components/toaru-preview";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "~/components/ui/card";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { RadioGroup, RadioGroupItem } from "~/components/ui/radio-group";
import { Slider } from "~/components/ui/slider";
import {
  TEXT_DEFAULTS,
  TEXT_FIELDS,
  type TextField,
} from "~/lib/generator-schema";
import {
  copyToaruPngToClipboard,
  exportToaruImage,
  isClipboardUnsupportedError,
  isPopupBlockedError,
  type ExportDestination,
} from "~/lib/export-image";
import { Direction, Format, Preset } from "~/lib/toaru-options";
import { m } from "~/paraglide/messages.js";

const FORMAT_LABELS: Record<Format, string> = {
  [Format.PNG]: "PNG",
  [Format.SVG]: "SVG",
};

const FEEDBACK_TIMEOUT_MS = 2_000;

type CopyTarget = "link" | "image";

type Feedback =
  | { kind: "success"; target: CopyTarget }
  | { kind: "error"; message: string };

function presetLabel(preset: Preset) {
  switch (preset) {
    case Preset.Kagaku:
      return m.preset_kagaku();
    case Preset.Majutsu:
      return m.preset_majutsu();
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
    [effective.format, effective.scale, showFeedback],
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
      writePromise = copyToaruPngToClipboard(svg, effective.scale);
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
  }, [effective.scale, showFeedback]);

  const handleReset = useCallback(() => {
    setFeedback(null);
    reset();
  }, [reset]);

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

  return (
    <>
      <ToaruPreview
        ref={svgRef}
        config={{
          preset: search.preset,
          direction: search.direction,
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
      <Card className="sticky bottom-0 w-full">
        <CardHeader>
          <CardTitle role="heading" aria-level={3}>{m.parameters()}</CardTitle>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={(event) => event.preventDefault()}
            className="flex flex-col space-y-5"
            ref={parent}
            noValidate
          >
            <fieldset className="space-y-2">
              <legend className="text-sm font-medium">{m.text()}</legend>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                {TEXT_FIELDS.map((field) => (
                  <div key={field} className="min-w-0">
                    <Label
                      htmlFor={`${formId}-text-${field}`}
                      className="sr-only"
                    >
                      {textFieldLabel(field)}
                    </Label>
                    <Input
                      id={`${formId}-text-${field}`}
                      value={text[field]}
                      list={`${formId}-text-${field}-default`}
                      onChange={(event) =>
                        setTextField(field, event.target.value)
                      }
                      onCompositionStart={beginTextComposition}
                      onCompositionEnd={endTextComposition}
                      autoComplete="off"
                      spellCheck={false}
                    />
                    <datalist id={`${formId}-text-${field}-default`}>
                      <option value={TEXT_DEFAULTS[field]} />
                    </datalist>
                  </div>
                ))}
              </div>
            </fieldset>

            <fieldset className="space-y-2">
              <legend className="text-sm font-medium">{m.preset()}</legend>
              <RadioGroup
                value={search.preset}
                onValueChange={(value) =>
                  setSearchOption("preset", value as Preset)
                }
                className="flex flex-wrap gap-4"
                aria-label={m.preset()}
              >
                {Object.values(Preset).map((preset) => (
                  <div key={preset} className="flex items-center gap-2">
                    <RadioGroupItem
                      id={`${formId}-preset-${preset}`}
                      value={preset}
                    />
                    <Label htmlFor={`${formId}-preset-${preset}`}>
                      {presetLabel(preset)}
                    </Label>
                  </div>
                ))}
              </RadioGroup>
            </fieldset>

            {search.preset === Preset.Custom && (
              <fieldset className="space-y-2">
                <legend className="text-sm font-medium">
                  {m.custom_gradient()}
                </legend>
                <div className="flex gap-4">
                  <div className="space-y-1">
                    <Label htmlFor={`${formId}-start-color`}>
                      {m.start_color()}
                    </Label>
                    <Input
                      id={`${formId}-start-color`}
                      type="color"
                      className="h-9 w-20 p-1"
                      value={search.startColor}
                      onChange={(event) =>
                        setSearchOption("startColor", event.target.value)
                      }
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor={`${formId}-stop-color`}>
                      {m.stop_color()}
                    </Label>
                    <Input
                      id={`${formId}-stop-color`}
                      type="color"
                      className="h-9 w-20 p-1"
                      value={search.stopColor}
                      onChange={(event) =>
                        setSearchOption("stopColor", event.target.value)
                      }
                    />
                  </div>
                </div>
              </fieldset>
            )}

            <fieldset className="space-y-2">
              <legend className="text-sm font-medium">{m.direction()}</legend>
              <RadioGroup
                value={search.direction}
                onValueChange={(value) =>
                  setSearchOption("direction", value as Direction)
                }
                className="flex flex-wrap gap-4"
                aria-label={m.direction()}
              >
                {Object.values(Direction).map((direction) => (
                  <div key={direction} className="flex items-center gap-2">
                    <RadioGroupItem
                      id={`${formId}-direction-${direction}`}
                      value={direction}
                    />
                    <Label htmlFor={`${formId}-direction-${direction}`}>
                      {directionLabel(direction)}
                    </Label>
                  </div>
                ))}
              </RadioGroup>
            </fieldset>

            <fieldset className="space-y-2">
              <legend className="text-sm font-medium">{m.scale()}</legend>
              <div className="flex items-center gap-4">
                <Badge variant="secondary" className="tabular-nums">
                  {search.scale}
                </Badge>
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
              </div>
            </fieldset>

            <fieldset className="space-y-2">
              <legend className="text-sm font-medium">{m.format()}</legend>
              <RadioGroup
                value={search.format}
                onValueChange={(value) =>
                  setSearchOption("format", value as Format)
                }
                className="flex flex-wrap gap-4"
                aria-label={m.format()}
              >
                {Object.values(Format).map((format) => (
                  <div key={format} className="flex items-center gap-2">
                    <RadioGroupItem
                      id={`${formId}-format-${format}`}
                      value={format}
                    />
                    <Label htmlFor={`${formId}-format-${format}`}>
                      {FORMAT_LABELS[format]}
                    </Label>
                  </div>
                ))}
              </RadioGroup>
            </fieldset>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <Button
                type="button"
                disabled={!isPreviewReady || isExporting}
                onClick={() => handleExport("download")}
              >
                {isExporting ? m.exporting() : m.download()} <DownloadIcon />
              </Button>
              <Button
                type="button"
                variant="secondary"
                disabled={!isPreviewReady || isExporting}
                onClick={() => handleExport("new-tab")}
              >
                {m.open_in_new_tab()} <OpenInNewWindowIcon />
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={isCopyingLink}
                onClick={handleCopyLink}
              >
                {isCopyingLink
                  ? m.copying()
                  : feedback?.kind === "success" &&
                      feedback.target === "link"
                    ? m.link_copied()
                    : m.copy_link()}
                {feedback?.kind === "success" &&
                feedback.target === "link" ? (
                  <CheckIcon />
                ) : (
                  <Link2Icon />
                )}
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={!isPreviewReady || isExporting || isCopyingImage}
                onClick={handleCopyImage}
              >
                {isCopyingImage
                  ? m.copying()
                  : feedback?.kind === "success" &&
                      feedback.target === "image"
                    ? m.image_copied()
                    : m.copy_image()}
                {feedback?.kind === "success" &&
                feedback.target === "image" ? (
                  <CheckIcon />
                ) : (
                  <ClipboardCopyIcon />
                )}
              </Button>
              <Button
                type="button"
                variant="ghost"
                className="sm:col-span-2"
                onClick={handleReset}
              >
                {m.reset()} <ResetIcon />
              </Button>
            </div>

            {feedback && (
              <p
                role={feedback.kind === "error" ? "alert" : "status"}
                aria-live={feedback.kind === "error" ? "assertive" : "polite"}
                className={
                  feedback.kind === "error"
                    ? "text-sm text-destructive"
                    : "text-sm text-muted-foreground"
                }
              >
                {feedback.kind === "error"
                  ? feedback.message
                  : successMessage}
              </p>
            )}
          </form>
        </CardContent>
      </Card>
      <div className="mt-4 px-4 text-center">
        <p>
          <ParaglideMessage
            message={m.optimization_warning}
            inputs={{}}
            markup={optimizationMarkup}
          />
        </p>
      </div>
    </>
  );
};
