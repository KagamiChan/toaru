import { useNavigate, useSearch } from "@tanstack/react-router";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import {
  TEXT_DEFAULTS,
  generatorSearchSchema,
  parseGeneratorSearch,
  stringifyGeneratorSearch,
  type GeneratorSearch,
  type TextField,
} from "~/lib/generator-schema";
import { type SeriesTemplate } from "~/lib/toaru-options";
import { setLocale, type Locale } from "~/paraglide/runtime.js";

const TEXT_COMMIT_DELAY_MS = 300;

type TextValues = Record<TextField, string>;

export type SearchOptionKey =
  | "preset"
  | "direction"
  | "layout"
  | "box"
  | "format"
  | "scale"
  | "startColor"
  | "stopColor";

interface GeneratorStateValue {
  search: GeneratorSearch;
  text: TextValues;
  /** Search values with the latest (possibly not yet committed) text draft. */
  effective: GeneratorSearch;
  setTextField: (field: TextField, value: string) => void;
  setSearchOption: <Key extends SearchOptionKey>(
    key: Key,
    value: GeneratorSearch[Key],
  ) => void;
  applyTemplate: (template: SeriesTemplate) => void;
  beginTextComposition: () => void;
  endTextComposition: () => void;
  flushText: () => Promise<void>;
  reset: () => void;
  buildShareUrl: () => string;
  changeLocale: (locale: Locale) => Promise<void>;
}

const GeneratorStateContext = createContext<GeneratorStateValue | null>(null);

function pickTextValues(search: GeneratorSearch): TextValues {
  return {
    toaru: search.toaru,
    kagaku: search.kagaku,
    no: search.no,
    railgun: search.railgun,
    nato: search.nato,
  };
}

function clearTextTimer(timerRef: { current: number | undefined }) {
  if (timerRef.current !== undefined) {
    window.clearTimeout(timerRef.current);
    timerRef.current = undefined;
  }
}

export function GeneratorStateProvider({ children }: { children: ReactNode }) {
  const search = useSearch({ from: "/" });
  const navigate = useNavigate({ from: "/" });

  const [text, setText] = useState<TextValues>(() => pickTextValues(search));
  const textRef = useRef(text);
  const searchRef = useRef(search);
  const textTimerRef = useRef<number | undefined>(undefined);
  const isComposingRef = useRef(false);

  useEffect(() => {
    const handlePopState = () => {
      // Use the URL directly so a back/forward action wins immediately and
      // its navigation completion cannot later overwrite a newer draft.
      clearTextTimer(textTimerRef);
      isComposingRef.current = false;

      const nextSearch = generatorSearchSchema.parse(
        parseGeneratorSearch(window.location.search),
      );
      const nextText = pickTextValues(nextSearch);

      searchRef.current = nextSearch;
      textRef.current = nextText;
      setText(nextText);
    };

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  useEffect(() => () => clearTextTimer(textTimerRef), []);

  const applySearch = useCallback(
    (nextSearch: GeneratorSearch) => {
      searchRef.current = nextSearch;
      void navigate({ to: "/", search: nextSearch, replace: true });
    },
    [navigate],
  );

  const scheduleTextCommit = useCallback(() => {
    clearTextTimer(textTimerRef);
    textTimerRef.current = window.setTimeout(() => {
      textTimerRef.current = undefined;
      const nextSearch = generatorSearchSchema.parse({
        ...searchRef.current,
        ...textRef.current,
      });
      applySearch(nextSearch);
    }, TEXT_COMMIT_DELAY_MS);
  }, [applySearch]);

  const setTextField = useCallback(
    (field: TextField, value: string) => {
      const nextText = { ...textRef.current, [field]: value };
      textRef.current = nextText;
      setText(nextText);

      // Commit once the IME finishes composing instead of writing partial
      // conversion candidates into history.
      if (isComposingRef.current) {
        clearTextTimer(textTimerRef);
        return;
      }

      scheduleTextCommit();
    },
    [scheduleTextCommit],
  );

  const beginTextComposition = useCallback(() => {
    isComposingRef.current = true;
    clearTextTimer(textTimerRef);
  }, []);

  const endTextComposition = useCallback(() => {
    isComposingRef.current = false;
    scheduleTextCommit();
  }, [scheduleTextCommit]);

  const setSearchOption = useCallback(
    <Key extends SearchOptionKey>(
      key: Key,
      value: GeneratorSearch[Key],
    ) => {
      clearTextTimer(textTimerRef);
      const nextSearch = generatorSearchSchema.parse({
        ...searchRef.current,
        ...textRef.current,
        [key]: value,
      });
      applySearch(nextSearch);
    },
    [applySearch],
  );

  const applyTemplate = useCallback(
    (template: SeriesTemplate) => {
      clearTextTimer(textTimerRef);
      isComposingRef.current = false;

      const nextText: TextValues = { ...template.text };
      textRef.current = nextText;
      setText(nextText);

      const nextSearch = generatorSearchSchema.parse({
        ...searchRef.current,
        ...nextText,
        preset: template.preset,
        layout: template.layout,
        box: template.box,
      });
      applySearch(nextSearch);
    },
    [applySearch],
  );

  const flushText = useCallback(async () => {
    clearTextTimer(textTimerRef);
    const nextSearch = generatorSearchSchema.parse({
      ...searchRef.current,
      ...textRef.current,
    });
    searchRef.current = nextSearch;
    await navigate({ to: "/", search: nextSearch, replace: true });
  }, [navigate]);

  const reset = useCallback(() => {
    clearTextTimer(textTimerRef);
    isComposingRef.current = false;

    const defaultText = { ...TEXT_DEFAULTS };
    textRef.current = defaultText;
    setText(defaultText);

    const defaultSearch = generatorSearchSchema.parse({});
    applySearch(defaultSearch);
  }, [applySearch]);

  const buildShareUrl = useCallback(() => {
    const nextSearch = generatorSearchSchema.parse({
      ...searchRef.current,
      ...textRef.current,
    });
    const query = stringifyGeneratorSearch(nextSearch);
    return `${window.location.origin}${window.location.pathname}${query}`;
  }, []);

  const changeLocale = useCallback(
    async (locale: Locale) => {
      await flushText();
      await setLocale(locale);
    },
    [flushText],
  );

  const effective = useMemo<GeneratorSearch>(
    () => ({ ...search, ...text }),
    [search, text],
  );

  const value = useMemo<GeneratorStateValue>(
    () => ({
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
      changeLocale,
    }),
    [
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
      changeLocale,
    ],
  );

  return (
    <GeneratorStateContext.Provider value={value}>
      {children}
    </GeneratorStateContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useGeneratorState() {
  const value = useContext(GeneratorStateContext);
  if (!value) {
    throw new Error(
      "useGeneratorState must be used within a GeneratorStateProvider.",
    );
  }
  return value;
}
