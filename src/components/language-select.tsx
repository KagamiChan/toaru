import { GlobeIcon } from "@radix-ui/react-icons";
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
      <SelectTrigger className="w-[10em]" aria-label={m.language()}>
        <GlobeIcon />
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {locales.map((locale) => (
          <SelectItem key={locale} value={locale}>
            {LOCALE_LABELS[locale]}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
};
