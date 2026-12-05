import { createRouter } from "@tanstack/react-router";

import {
  parseGeneratorSearch,
  stringifyGeneratorSearch,
} from "~/lib/generator-schema";
import { deLocalizeUrl, localizeUrl } from "~/paraglide/runtime.js";
import { routeTree } from "./routeTree.gen";

export function getRouter() {
  return createRouter({
    routeTree,
    scrollRestoration: true,
    defaultPreload: "intent",
    parseSearch: parseGeneratorSearch,
    stringifySearch: stringifyGeneratorSearch,
    rewrite: {
      input: ({ url }) => deLocalizeUrl(url),
      output: ({ url }) => localizeUrl(url),
    },
  });
}
