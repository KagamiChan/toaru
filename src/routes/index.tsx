import { createFileRoute } from "@tanstack/react-router";

import { Footer } from "~/components/footer";
import { GeneratorControls } from "~/components/generator-controls";
import { LanguageSelect } from "~/components/language-select";

export const Route = createFileRoute("/")({
  component: HomePage,
});

function HomePage() {
  return (
    <main className="flex min-h-screen flex-col items-center">
      <GeneratorControls />
      <LanguageSelect />
      <Footer />
    </main>
  );
}
