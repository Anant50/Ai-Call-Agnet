import { Suspense } from "react";
import { connection } from "next/server";
import { readStore } from "@/lib/store";
import { HomeWorkspace } from "@/components/HomeWorkspace";

async function HomeContent() {
  await connection();
  const store = await readStore();
  const collections = store.collections.map((col) => ({
    ...col,
    scenarioCount: col.modules.reduce((acc, m) => acc + m.scenarioIds.length, 0),
  }));

  return (
    <HomeWorkspace
      initialScenarios={store.scenarios}
      initialCollections={collections}
    />
  );
}

export default function HomePage() {
  return (
    <Suspense fallback={<div className="p-8 text-xs text-zinc-400">Loading workspace...</div>}>
      <HomeContent />
    </Suspense>
  );
}
