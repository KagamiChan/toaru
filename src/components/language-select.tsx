import { GlobeIcon } from "@radix-ui/react-icons";
import { useCallback } from "react";

import { getLocale, locales, setLocale } from "~/paraglide/runtime.js";
import {
  Select,
  SelectValue,
  SelectTrigger,
  SelectContent,
  SelectItem,
} from "./ui/select";

const LOCALE_LABELS: Record<string, string> = {
  en: "English",
  zh: "中文",
  fr: "Français",
  ja: "日本語",
};

export const LanguageSelect = () => {
  const currentLocale = getLocale();

  const handleChange = useCallback((newLocale: string) => {
    const locale = locales.find((candidate) => candidate === newLocale);
    if (locale) {
      void setLocale(locale);
    }
  }, []);

  return (
    <Select onValueChange={handleChange} value={currentLocale}>
      <SelectTrigger className="w-[10em]">
        <GlobeIcon />
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {locales.map((locale) => (
          <SelectItem key={locale} value={locale}>
            {LOCALE_LABELS[locale] ?? locale}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
};
