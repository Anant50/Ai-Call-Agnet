import { NextRequest, NextResponse } from "next/server";
import { interpolateVariables, warmLocalLLM } from "@/lib/ai-engine";
import { readStore, updateStore } from "@/lib/store";
import type { ChannelType, Scenario, SessionRecord } from "@/lib/types";

export async function GET(request: NextRequest) {
  const scenarioId = request.nextUrl.searchParams.get("scenarioId");
  const store = await readStore();
  let sessions = store.sessions;
  if (scenarioId) {
    sessions = sessions.filter((s) => s.scenarioId === scenarioId);
  }
  return NextResponse.json({ sessions });
}

export async function POST(request: Request) {
  const body = (await request.json()) as {
    scenarioId?: string;
    scenarioSnapshot?: Scenario;
    channel?: ChannelType;
    userEmail?: string;
    variables?: Record<string, string>;
  };

  const session = await updateStore((store) => {
    const scenario =
      body.scenarioSnapshot ??
      store.scenarios.find(
        (s) => s.id === body.scenarioId || s.slug === body.scenarioId
      ) ??
      store.scenarios[0];

    if (!scenario) return null;

    const opening = interpolateVariables(scenario.openingLine, body.variables);
    const record: SessionRecord = {
      id: `ses-${Date.now()}`,
      scenarioId: scenario.id,
      scenarioSlug: scenario.slug,
      scenarioTitle: scenario.title,
      personaName: scenario.personaName,
      status: "active",
      channel: body.channel ?? "Web",
      startedAt: new Date().toISOString(),
      durationSec: 0,
      variables: body.variables,
      scenarioSnapshot: body.scenarioSnapshot,
      artifacts: [],
      conductorHints: [],
      userEmail: body.userEmail || "demo@voxdeskk.ai",
      transcript: scenario.userSpeaksFirst
        ? []
        : [
            {
              id: `t-${Date.now()}`,
              speaker: "assistant",
              text: opening,
              timestamp: "00:00",
            },
          ],
      rubricScores: [],
    };

    store.sessions.unshift(record);
    return { record, scenario };
  });

  if (!session) {
    return NextResponse.json({ error: "No scenarios available" }, { status: 404 });
  }
  void warmLocalLLM(session.scenario.spokenLanguage);
  return NextResponse.json(
    { session: session.record, scenario: session.scenario },
    { status: 201 }
  );
}
