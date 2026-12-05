import { createFileRoute } from "@tanstack/react-router";

import { Footer } from "~/components/footer";
import { GeneratorControls } from "~/components/generator-controls";
import { GeneratorStateProvider } from "~/components/generator-state";
import { LanguageSelect } from "~/components/language-select";
import { generatorSearchSchema } from "~/lib/generator-schema";

export const Route = createFileRoute("/")({
  validateSearch: (search) => generatorSearchSchema.parse(search),
  component: HomePage,
});

function HomePage() {
  return (
    <GeneratorStateProvider>
      <main className="flex min-h-screen flex-col items-center">
        <GeneratorControls />
        <LanguageSelect />
        <Footer />
      </main>
    </GeneratorStateProvider>
  );
}
