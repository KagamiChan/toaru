import { defineConfig } from "@inlang/paraglide-js";

export default defineConfig({
  outdir: "./src/paraglide",
  outputStructure: "message-modules",
  cookieName: "NEXT_LOCALE",
  strategy: ["url", "cookie", "preferredLanguage", "baseLocale"],
  trailingSlash: "never",
  emitTsDeclarations: true,
  urlPatterns: [
    {
      pattern: "/",
      localized: [
        ["en", "/en"],
        ["zh", "/zh"],
        ["ja", "/ja"],
        ["fr", "/fr"],
      ],
    },
    {
      pattern: "/:path(.*)?",
      localized: [
        ["en", "/en/:path(.*)?"],
        ["zh", "/zh/:path(.*)?"],
        ["ja", "/ja/:path(.*)?"],
        ["fr", "/fr/:path(.*)?"],
      ],
    },
  ],
});
