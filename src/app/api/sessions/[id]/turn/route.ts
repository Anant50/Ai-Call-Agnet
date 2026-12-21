import { NextResponse } from "next/server";
import { generateAssistantTurn } from "@/lib/ai-engine";
import { readStore, updateStore } from "@/lib/store";
import type { TranscriptTurn } from "@/lib/types";

function formatElapsed(startedAt: string): string {
  const sec = Math.max(1, Math.floor((Date.now() - new Date(startedAt).getTime()) / 1000));
  const mm = String(Math.floor(sec / 60)).padStart(2, "0");
  const ss = String(sec % 60).padStart(2, "0");
  return `${mm}:${ss}`;
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const wantsStream = new URL(request.url).searchParams.get("stream") === "1";
  const body = (await request.json()) as { text?: string };
  const text = body.text?.trim();
  if (!text) {
    return NextResponse.json({ error: "text is required" }, { status: 400 });
  }

  const store = await readStore();
  const existingSession = store.sessions.find((s) => s.id === id);
  if (!existingSession) {
    return NextResponse.json({ error: "Session not found" }, { status: 404 });
  }
  const scenario =
    existingSession.scenarioSnapshot ??
    store.scenarios.find((s) => s.id === existingSession.scenarioId) ??
    store.scenarios[0];

  const persistTurn = async (turnResult: Awaited<ReturnType<typeof generateAssistantTurn>>) => {
    return updateStore((s) => {
      const target = s.sessions.find((item) => item.id === id);
      if (!target) return null;

      const userTurn: TranscriptTurn = {
        id: `t-${Date.now()}-u`,
        speaker: "user",
        text,
        timestamp: formatElapsed(target.startedAt),
      };
      const aiTurn: TranscriptTurn = {
        id: `t-${Date.now() + 1}-a`,
        speaker: "assistant",
        text: turnResult.reply,
        timestamp: formatElapsed(target.startedAt),
      };

      target.transcript.push(userTurn, aiTurn);
      if (turnResult.artifact) {
        target.artifacts = target.artifacts ?? [];
        target.artifacts.push(turnResult.artifact);
      }
      if (turnResult.conductorHint) {
        target.conductorHints = target.conductorHints ?? [];
        target.conductorHints.push(turnResult.conductorHint);
      }

      target.durationSec = Math.max(
        target.durationSec + 18,
        Math.floor((Date.now() - new Date(target.startedAt).getTime()) / 1000)
      );
      return {
        session: target,
        reply: aiTurn,
        provider: turnResult.provider,
        artifact: turnResult.artifact,
        conductorHint: turnResult.conductorHint,
      };
    });
  };

  if (wantsStream) {
    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        try {
          const turnResult = await generateAssistantTurn(
            scenario,
            existingSession.transcript,
            text,
            existingSession.variables,
            (delta) => {
              controller.enqueue(
                encoder.encode(JSON.stringify({ type: "delta", delta }) + "\n")
              );
            }
          );
          const updated = await persistTurn(turnResult);
          if (updated) {
            controller.enqueue(
              encoder.encode(JSON.stringify({ type: "done", ...updated }) + "\n")
            );
          }
        } catch (err) {
          controller.enqueue(
            encoder.encode(
              JSON.stringify({
                type: "error",
                error: err instanceof Error ? err.message : "Turn failed",
              }) + "\n"
            )
          );
        } finally {
          controller.close();
        }
      },
    });

    return new NextResponse(stream, {
      status: 200,
      headers: {
        "Content-Type": "application/x-ndjson",
        "Cache-Control": "no-store",
      },
    });
  }

  const turnResult = await generateAssistantTurn(
    scenario,
    existingSession.transcript,
    text,
    existingSession.variables
  );

  const updated = await persistTurn(turnResult);
  if (!updated) {
    return NextResponse.json({ error: "Session not found" }, { status: 404 });
  }

  return NextResponse.json(updated);
}
