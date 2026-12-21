import { NextResponse } from "next/server";
import { readStore } from "@/lib/store";

export async function GET() {
  const store = await readStore();
  const collections = store.collections.map((col) => {
    const scenarioIds = col.modules.flatMap((m) => m.scenarioIds);
    const scenarios = scenarioIds
      .map((id) => store.scenarios.find((s) => s.id === id))
      .filter(Boolean);
    return {
      ...col,
      scenarioCount: scenarios.length,
      completedCount: scenarioIds.filter((id) => store.completedScenarioIds.includes(id)).length,
    };
  });
  return NextResponse.json({ collections });
}
