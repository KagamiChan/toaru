import { GitHubLogoIcon } from "@radix-ui/react-icons";

import { useGeneratorState } from "~/components/generator-state";
import { LanguageSelect } from "~/components/language-select";
import { Button } from "~/components/ui/button";
import {
  resolveToaruGradientStops,
  toCssLinearGradient,
} from "~/lib/toaru-options";

export function Header() {
  const { search } = useGeneratorState();
  const gradientStops = resolveToaruGradientStops(
    search.preset,
    search.startColor,
    search.stopColor,
  );
  const horizontalGradient = toCssLinearGradient(gradientStops, "90deg");
  const badgeGradient = toCssLinearGradient(gradientStops, "135deg");

  return (
    <header className="sticky top-0 z-30 border-b border-border/80 bg-white/85 backdrop-blur-md">
      <div
        className="h-0.5 w-full transition-[background] duration-300"
        style={{
          backgroundImage: horizontalGradient,
        }}
      />
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <div className="flex min-w-0 items-center gap-3">
          <div
            className="flex size-8 shrink-0 items-center justify-center rounded-md text-sm font-bold text-white shadow-xs transition-[background] duration-300 select-none"
            style={{
              backgroundImage: badgeGradient,
              fontFamily: '"Noto Serif Local", serif',
            }}
            aria-hidden="true"
          >
            超
          </div>
          <div className="min-w-0">
            <h1 className="truncate text-sm font-semibold tracking-tight text-foreground sm:text-base">
              とある画像の生成装置
            </h1>
            <p className="hidden font-mono text-[10px] tracking-[0.18em] text-muted-foreground uppercase sm:block">
              ACADEMY CITY // TOARU GENERATOR
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <LanguageSelect />
          <Button variant="outline" size="icon-sm" asChild>
            <a
              href="https://github.com/kagamichan/toaru"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="GitHub"
            >
              <GitHubLogoIcon className="size-4" />
            </a>
          </Button>
        </div>
      </div>
    </header>
  );
}
