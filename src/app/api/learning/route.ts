import { NextRequest, NextResponse } from "next/server";
import {
  applyExplicitUserCorrection,
  getLearningProfileSnapshot,
  learnFromSession,
} from "@/lib/learning-engine";
import { readStore } from "@/lib/store";

export async function GET(request: NextRequest) {
  const scenarioId = request.nextUrl.searchParams.get("scenarioId")?.trim();
  if (!scenarioId) {
    return NextResponse.json({ error: "scenarioId is required" }, { status: 400 });
  }
  const profile = await getLearningProfileSnapshot(scenarioId);
  return NextResponse.json({ profile });
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as {
    action?: "correct" | "learn_session";
    scenarioId?: string;
    sessionId?: string;
    userMessage?: string;
    badReply?: string;
    betterReply?: string;
    lessonNote?: string;
  };

  if (body.action === "learn_session" && body.sessionId) {
    const store = await readStore();
    const session = store.sessions.find((s) => s.id === body.sessionId);
    if (!session) {
      return NextResponse.json({ error: "Session not found" }, { status: 404 });
    }
    const scenario =
      session.scenarioSnapshot ??
      store.scenarios.find((s) => s.id === session.scenarioId) ??
      store.scenarios[0];
    const profile = await learnFromSession(session, scenario);
    return NextResponse.json({ profile });
  }

  if (!body.scenarioId || !body.badReply) {
    return NextResponse.json(
      { error: "scenarioId and badReply are required" },
      { status: 400 }
    );
  }

  const profile = await applyExplicitUserCorrection({
    scenarioId: body.scenarioId,
    userMessage: body.userMessage ?? "",
    badReply: body.badReply,
    betterReply: body.betterReply,
    lessonNote: body.lessonNote,
  });
  return NextResponse.json({ profile });
}
