import { Suspense } from "react";
import { connection } from "next/server";
import { readStore } from "@/lib/store";
import { AgentStudio } from "@/components/AgentStudio";

async function StudioContent({
  searchParams,
}: {
  searchParams: Promise<{ id?: string; remix?: string; prompt?: string; view?: string }>;
}) {
  await connection();
  const { id, remix, prompt, view } = await searchParams;
  const store = await readStore();

  let initialScenario = null;
  let isEdit = false;

  if (id) {
    initialScenario =
      store.scenarios.find((s) => s.id === id || s.slug === id) ?? null;
    isEdit = Boolean(initialScenario);
  } else if (remix) {
    initialScenario =
      store.scenarios.find((s) => s.slug === remix || s.id === remix) ?? null;
    isEdit = false;
  }

  return (
    <AgentStudio
      initialScenario={initialScenario}
      isEdit={isEdit}
      initialPrompt={prompt ?? ""}
      initialView={view === "preview" ? "preview" : "editor"}
    />
  );
}

export default function StudioPage({
  searchParams,
}: {
  searchParams: Promise<{ id?: string; remix?: string; prompt?: string; view?: string }>;
}) {
  return (
    <Suspense fallback={<div className="p-8 text-xs text-zinc-400">Loading studio...</div>}>
      <StudioContent searchParams={searchParams} />
    </Suspense>
  );
}
