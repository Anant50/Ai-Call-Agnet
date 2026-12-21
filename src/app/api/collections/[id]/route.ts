import { NextResponse } from "next/server";
import { readStore } from "@/lib/store";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const store = await readStore();
  const collection = store.collections.find((c) => c.id === id || c.slug === id);
  if (!collection) {
    return NextResponse.json({ error: "Collection not found" }, { status: 404 });
  }

  const modules = collection.modules.map((mod) => ({
    ...mod,
    scenarios: mod.scenarioIds
      .map((sid) => store.scenarios.find((s) => s.id === sid))
      .filter(Boolean),
  }));

  return NextResponse.json({
    collection: {
      ...collection,
      modules,
      completedScenarioIds: store.completedScenarioIds,
    },
  });
}
