import { NextResponse } from "next/server";
import { evaluateSessionTranscript } from "@/lib/ai-engine";
import { learnFromSession } from "@/lib/learning-engine";
import { readStore, updateStore } from "@/lib/store";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const store = await readStore();
  const session = store.sessions.find((s) => s.id === id);
  if (!session) {
    return NextResponse.json({ error: "Session not found" }, { status: 404 });
  }

  const scenario =
    session.scenarioSnapshot ??
    store.scenarios.find((s) => s.id === session.scenarioId) ??
    store.scenarios[0];

  const evaluation = await evaluateSessionTranscript(scenario, session.transcript);

  const updated = await updateStore((s) => {
    const target = s.sessions.find((item) => item.id === id);
    if (!target) return null;

    target.status = "completed";
    target.endedAt = new Date().toISOString();
    target.durationSec = Math.max(
      15,
      target.durationSec,
      Math.floor((Date.now() - new Date(target.startedAt).getTime()) / 1000)
    );
    target.rubricScores = evaluation.rubricScores;
    target.overallScore = evaluation.overallScore;
    target.summary = evaluation.summary;
    target.strengths = evaluation.strengths;
    target.improvements = evaluation.improvements;

    if (!s.completedScenarioIds.includes(target.scenarioId)) {
      s.completedScenarioIds.push(target.scenarioId);
    }

    return target;
  });

  if (updated) {
    await learnFromSession(updated, scenario).catch(() => undefined);
  }

  return NextResponse.json({ session: updated });
}
