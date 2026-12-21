import { Suspense } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { readStore } from "@/lib/store";
import { AgentStudio } from "@/components/AgentStudio";

async function EditScenarioContent({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ view?: string }>;
}) {
  await connection();
  const { id } = await params;
  const { view } = await searchParams;
  const store = await readStore();
  const scenario = store.scenarios.find(
    (s) => s.id === id || s.slug === id
  );
  if (!scenario) {
    notFound();
  }

  return (
    <AgentStudio
      initialScenario={scenario}
      isEdit
      initialView={view === "preview" ? "preview" : "editor"}
    />
  );
}

export default function LibraryEditScenarioPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ view?: string }>;
}) {
  return (
    <Suspense fallback={<div className="p-8 text-xs text-zinc-400">Loading editor...</div>}>
      <EditScenarioContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}
