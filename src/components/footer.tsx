import { ParaglideMessage } from "@inlang/paraglide-js-react";
import type { ReactNode } from "react";

import { m } from "~/paraglide/messages.js";

function ExternalLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  );
}

export function Footer() {
  return (
    <footer className="text-center">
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
              <ExternalLink href="https://kagami.moe">{children}</ExternalLink>
            ),
          }}
        />
      </p>
      <div>
        <ExternalLink href="https://github.com/kagamichan/toaru">
          GitHub
        </ExternalLink>
      </div>
    </footer>
  );
}
