import { Globe } from "lucide-react";
import { useCallback } from "react";

import { useGeneratorState } from "~/components/generator-state";
import { m } from "~/paraglide/messages.js";
import { getLocale, locales, type Locale } from "~/paraglide/runtime.js";
import {
  Select,
  SelectValue,
  SelectTrigger,
  SelectContent,
  SelectItem,
} from "./ui/select";

const LOCALE_LABELS: Record<Locale, string> = {
  en: "English",
  zh: "中文",
  fr: "Français",
  ja: "日本語",
};

export const LanguageSelect = () => {
  const { changeLocale } = useGeneratorState();
  const currentLocale = getLocale();

  const handleChange = useCallback(
    (newLocale: string) => {
      const locale = locales.find((candidate) => candidate === newLocale);
      if (locale) {
        void changeLocale(locale).catch((error: unknown) => {
          console.error("Failed to switch language", error);
        });
      }
    },
    [changeLocale],
  );

  return (
    <Select onValueChange={handleChange} value={currentLocale}>
      <SelectTrigger
        size="sm"
        className="w-[8.5rem] bg-white/80 font-medium"
        aria-label={m.language()}
      >
        <Globe className="size-3.5 text-muted-foreground" />
        <SelectValue />
      </SelectTrigger>
      <SelectContent align="end">
        {locales.map((locale) => (
          <SelectItem key={locale} value={locale}>
            {LOCALE_LABELS[locale]}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
};
