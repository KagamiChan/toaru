import { ParaglideMessage } from "@inlang/paraglide-js-react";
import type { ReactNode } from "react";

import { m } from "~/paraglide/messages.js";

function ExternalLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="font-medium text-foreground/85 underline decoration-border underline-offset-4 transition-colors hover:text-foreground hover:decoration-foreground/60"
    >
      {children}
    </a>
  );
}

export function Footer() {
  return (
    <footer className="mt-auto border-t border-border/70 bg-white/60 backdrop-blur-xs">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 py-6 text-center text-xs leading-relaxed text-muted-foreground sm:px-6 lg:flex-row lg:px-8 lg:text-left">
        <div className="space-y-1">
          <p>
            <ParaglideMessage
              message={m.attribution}
              inputs={{}}
              markup={{
                generator: ({ children }) => (
                  <ExternalLink href="https://tools.incognitas.net/toaru/">
                    {children}
                  </ExternalLink>
                ),
                article: ({ children }) => (
                  <ExternalLink href="https://cpplover.blogspot.com/2009/12/blog-post_7606.html">
                    {children}
                  </ExternalLink>
                ),
                sakura: ({ children }) => (
                  <ExternalLink href="http://to-a.ru/">{children}</ExternalLink>
                ),
              }}
            />
          </p>
          <p>
            <ParaglideMessage
              message={m.copyright}
              inputs={{}}
              markup={{
                author: ({ children }) => (
                  <ExternalLink href="https://kagami.moe">
                    {children}
                  </ExternalLink>
                ),
              }}
            />
          </p>
        </div>
        <div className="shrink-0 font-mono text-[11px] tracking-wider uppercase">
          <ExternalLink href="https://github.com/kagamichan/toaru">
            GitHub
          </ExternalLink>
        </div>
      </div>
    </footer>
  );
}
