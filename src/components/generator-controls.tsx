import { useAutoAnimate } from "@formkit/auto-animate/react";
import { zodResolver } from "@hookform/resolvers/zod";
import { DownloadIcon, OpenInNewWindowIcon } from "@radix-ui/react-icons";
import { ParaglideMessage } from "@inlang/paraglide-js-react";
import { useCallback, useRef, useState } from "react";
import { useForm } from "react-hook-form";

import { ToaruPreview } from "~/components/toaru-preview";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "~/components/ui/card";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
} from "~/components/ui/form";
import { Input } from "~/components/ui/input";
import { RadioGroup, RadioGroupItem } from "~/components/ui/radio-group";
import { Slider } from "~/components/ui/slider";
import {
  GENERATOR_DEFAULTS,
  FormSchema,
  TEXT_DEFAULTS,
  TEXT_FIELDS,
  type GeneratorFormValues,
  type TextField,
} from "~/lib/generator-form";
import {
  exportToaruImage,
  isPopupBlockedError,
  type ExportDestination,
} from "~/lib/export-image";
import { Direction, Format, Preset } from "~/lib/toaru-options";
import { m } from "~/paraglide/messages.js";

const FORMAT_LABELS: Record<Format, string> = {
  [Format.PNG]: "PNG",
  [Format.SVG]: "SVG",
};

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

export const GeneratorControls = () => {
  const form = useForm<GeneratorFormValues>({
    resolver: zodResolver(FormSchema),
    defaultValues: GENERATOR_DEFAULTS,
  });

  const [parent] = useAutoAnimate();
  const svgRef = useRef<SVGSVGElement>(null);
  const [isPreviewReady, setIsPreviewReady] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  const values = form.watch();

  const handleExport = useCallback(
    (destination: ExportDestination) => {
      const svg = svgRef.current;
      if (!svg) {
        setExportError(m.export_failed());
        return;
      }

      setExportError(null);
      setIsExporting(true);

      void exportToaruImage(svg, {
        format: values.format,
        scale: values.scale,
        destination,
      })
        .catch((error: unknown) => {
          console.error("Failed to export image", error);
          setExportError(
            isPopupBlockedError(error) ? m.popup_blocked() : m.export_failed(),
          );
        })
        .finally(() => {
          setIsExporting(false);
        });
    },
    [values.format, values.scale],
  );

  const optimizationLink =
    values.format === Format.PNG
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

  return (
    <Form {...form}>
      <ToaruPreview
        ref={svgRef}
        config={{
          preset: values.preset,
          direction: values.direction,
          toaru: values.toaru,
          kagaku: values.kagaku,
          no: values.no,
          railgun: values.railgun,
          nato: values.nato,
          startColor: values.startColor,
          stopColor: values.stopColor,
        }}
        onReadyChange={setIsPreviewReady}
      />
      <Card className="sticky bottom-0">
        <CardHeader>
          <CardTitle>{m.parameters()}</CardTitle>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={(event) => event.preventDefault()}
            className="flex flex-col space-y-4"
            ref={parent}
          >
            <FormItem>
              <FormLabel>{m.text()}</FormLabel>
              <div className="flex space-x-4">
                {TEXT_FIELDS.map((name: TextField) => (
                  <FormField
                    key={name}
                    control={form.control}
                    name={name}
                    render={({ field }) => (
                      <>
                        <FormControl>
                          <Input {...field} list={name} />
                        </FormControl>
                        <datalist id={name}>
                          <option value={TEXT_DEFAULTS[name]} />
                        </datalist>
                      </>
                    )}
                  />
                ))}
              </div>
            </FormItem>
            <FormField
              control={form.control}
              name="preset"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{m.preset()}</FormLabel>
                  <FormControl>
                    <RadioGroup
                      value={field.value}
                      onValueChange={field.onChange}
                      className="flex space-x-2"
                    >
                      {Object.values(Preset).map((preset) => (
                        <FormItem
                          key={preset}
                          className="flex items-center space-x-1 space-y-0"
                        >
                          <FormControl>
                            <RadioGroupItem value={preset} />
                          </FormControl>
                          <FormLabel>{presetLabel(preset)}</FormLabel>
                        </FormItem>
                      ))}
                    </RadioGroup>
                  </FormControl>
                </FormItem>
              )}
            />
            {values.preset === Preset.Custom && (
              <FormItem>
                <FormLabel>{m.custom_gradient()}</FormLabel>
                <div className="flex space-x-4 space-y-0">
                  {(["startColor", "stopColor"] as const).map((name) => (
                    <FormItem key={name} className="w-16">
                      <FormField
                        control={form.control}
                        name={name}
                        render={({ field }) => (
                          <FormControl>
                            <Input {...field} type="color" />
                          </FormControl>
                        )}
                      />
                    </FormItem>
                  ))}
                </div>
              </FormItem>
            )}
            <FormField
              control={form.control}
              name="direction"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{m.direction()}</FormLabel>
                  <FormControl>
                    <RadioGroup
                      value={field.value}
                      onValueChange={field.onChange}
                      className="flex space-x-2"
                    >
                      {Object.values(Direction).map((direction) => (
                        <FormItem
                          key={direction}
                          className="flex items-center space-x-1 space-y-0"
                        >
                          <FormControl>
                            <RadioGroupItem value={direction} />
                          </FormControl>
                          <FormLabel>{directionLabel(direction)}</FormLabel>
                        </FormItem>
                      ))}
                    </RadioGroup>
                  </FormControl>
                </FormItem>
              )}
            />

            <FormItem>
              <FormLabel>{m.scale()}</FormLabel>

              <div className="flex space-x-4">
                <Badge variant="secondary">{values.scale}</Badge>
                <FormField
                  control={form.control}
                  name="scale"
                  render={({ field }) => (
                    <FormControl>
                      <Slider
                        value={[field.value]}
                        onValueChange={([value]) => {
                          if (typeof value === "number") {
                            field.onChange(value);
                          }
                        }}
                        min={0.1}
                        max={4}
                        step={0.1}
                      />
                    </FormControl>
                  )}
                />
              </div>
            </FormItem>
            <FormField
              control={form.control}
              name="format"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{m.format()}</FormLabel>
                  <FormControl>
                    <RadioGroup
                      value={field.value}
                      onValueChange={field.onChange}
                      className="flex space-x-2"
                    >
                      {Object.values(Format).map((format) => (
                        <FormItem
                          key={format}
                          className="flex items-center space-x-1 space-y-0"
                        >
                          <FormControl>
                            <RadioGroupItem value={format} />
                          </FormControl>
                          <FormLabel>{FORMAT_LABELS[format]}</FormLabel>
                        </FormItem>
                      ))}
                    </RadioGroup>
                  </FormControl>
                </FormItem>
              )}
            />
            <Button
              disabled={!isPreviewReady || isExporting}
              onClick={(event) => {
                event.preventDefault();
                handleExport("download");
              }}
            >
              {isExporting ? m.exporting() : m.download()} <DownloadIcon />
            </Button>
            <Button
              variant="secondary"
              disabled={!isPreviewReady || isExporting}
              onClick={(event) => {
                event.preventDefault();
                handleExport("new-tab");
              }}
            >
              {m.open_in_new_tab()} <OpenInNewWindowIcon />
            </Button>
            {exportError && (
              <p role="alert" className="text-sm text-destructive">
                {exportError}
              </p>
            )}
          </form>
        </CardContent>
      </Card>
      <div className="mt-4">
        <p>
          <ParaglideMessage
            message={m.optimization_warning}
            inputs={{}}
            markup={optimizationMarkup}
          />
        </p>
      </div>
    </Form>
  );
};
