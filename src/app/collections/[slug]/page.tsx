import { Suspense } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { readStore } from "@/lib/store";
import { CollectionDetailView } from "@/components/CollectionDetailView";

async function CollectionDetailContent({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  await connection();
  const { slug } = await params;
  const store = await readStore();
  const collection = store.collections.find(
    (c) => c.slug === slug || c.id === slug
  );
  if (!collection) {
    notFound();
  }

  const modules = collection.modules.map((mod) => ({
    id: mod.id,
    title: mod.title,
    scenarios: mod.scenarioIds
      .map((sid) => store.scenarios.find((s) => s.id === sid))
      .filter((s): s is NonNullable<typeof s> => Boolean(s)),
  }));

  return (
    <CollectionDetailView
      collection={collection}
      modules={modules}
      completedScenarioIds={store.completedScenarioIds}
    />
  );
}

export default function CollectionDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <Suspense fallback={<div className="p-8 text-xs text-zinc-400">Loading course...</div>}>
      <CollectionDetailContent params={params} />
    </Suspense>
  );
}
