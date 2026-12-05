import { createFileRoute } from "@tanstack/react-router";

import { Footer } from "~/components/footer";
import { GeneratorControls } from "~/components/generator-controls";
import { GeneratorStateProvider } from "~/components/generator-state";
import { Header } from "~/components/header";
import { generatorSearchSchema } from "~/lib/generator-schema";

export const Route = createFileRoute("/")({
  validateSearch: (search) => generatorSearchSchema.parse(search),
  component: HomePage,
});

function HomePage() {
  return (
    <GeneratorStateProvider>
      <div className="bg-academy-grid flex min-h-screen flex-col">
        <Header />
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <GeneratorControls />
        </main>
        <Footer />
      </div>
    </GeneratorStateProvider>
  );
}
