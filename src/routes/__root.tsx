import {
  HeadContent,
  Scripts,
  createRootRoute,
} from "@tanstack/react-router";

import {
  getLocale,
  getUrlOrigin,
  localizeHref,
  locales,
} from "~/paraglide/runtime.js";
import appCss from "~/styles/app.css?url";

const SITE_TITLE = "とある画像の生成装置 | Toaru Image Generator";
const SITE_DESCRIPTION =
  "とあるスタイルの画像生成ツール | Toaru style image generation tool";

function languageAlternates(origin: string) {
  return [
    ...locales.map((locale) => ({
      rel: "alternate" as const,
      hrefLang: locale,
      href: new URL(localizeHref("/", { locale }), origin).href,
    })),
    {
      rel: "alternate" as const,
      hrefLang: "x-default",
      href: new URL(localizeHref("/", { locale: "en" }), origin).href,
    },
  ];
}

export const Route = createRootRoute({
  head: () => {
    const origin = getUrlOrigin();

    return {
      meta: [
        { charSet: "utf-8" },
        { name: "viewport", content: "width=device-width, initial-scale=1" },
        { title: SITE_TITLE },
        { name: "description", content: SITE_DESCRIPTION },
        { property: "og:title", content: SITE_TITLE },
        { property: "og:description", content: SITE_DESCRIPTION },
        { property: "og:type", content: "website" },
        { property: "og:image", content: new URL("/og.png", origin).href },
        { property: "og:image:width", content: "1280" },
        { property: "og:image:height", content: "600" },
        { property: "og:image:alt", content: SITE_TITLE },
        { name: "twitter:card", content: "summary_large_image" },
      ],
      links: [
        { rel: "icon", href: "/favicon.svg", type: "image/svg+xml" },
        { rel: "icon", href: "/favicon.png", type: "image/png" },
        { rel: "stylesheet", href: appCss },
        ...languageAlternates(origin),
      ],
    };
  },
  shellComponent: RootDocument,
});

function RootDocument({ children }: { children: React.ReactNode }) {
  return (
    <html lang={getLocale()}>
      <head>
        <HeadContent />
      </head>
      <body className="font-sans">
        {children}
        <Scripts />
      </body>
    </html>
  );
}
