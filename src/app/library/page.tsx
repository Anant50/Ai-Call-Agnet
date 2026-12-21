import { Suspense } from "react";
import { connection } from "next/server";
import { readStore } from "@/lib/store";
import { LibraryBrowser } from "@/components/LibraryBrowser";

async function LibraryContent() {
  await connection();
  const store = await readStore();
  const collections = store.collections.map((col) => ({
    ...col,
    scenarioCount: col.modules.reduce((acc, m) => acc + m.scenarioIds.length, 0),
  }));

  return (
    <LibraryBrowser
      scenarios={store.scenarios}
      collections={collections}
    />
  );
}

export default function LibraryPage() {
  return (
    <Suspense fallback={<div className="p-8 text-xs text-zinc-400">Loading library...</div>}>
      <LibraryContent />
    </Suspense>
  );
}
