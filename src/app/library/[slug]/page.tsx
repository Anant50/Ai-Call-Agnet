import { Suspense } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { readStore } from "@/lib/store";
import { ScenarioDetailView } from "@/components/ScenarioDetailView";

async function ScenarioDetailContent({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  await connection();
  const { slug } = await params;
  const store = await readStore();
  const scenario = store.scenarios.find(
    (s) => s.slug === slug || s.id === slug
  );
  if (!scenario) {
    notFound();
  }
  const sessions = store.sessions.filter((s) => s.scenarioId === scenario.id);

  return <ScenarioDetailView scenario={scenario} sessions={sessions} />;
}

export default function ScenarioDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <Suspense fallback={<div className="p-8 text-xs text-zinc-400">Loading scenario...</div>}>
      <ScenarioDetailContent params={params} />
    </Suspense>
  );
}
