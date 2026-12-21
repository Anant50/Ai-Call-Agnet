import { NextResponse } from "next/server";
import { runScenarioAgentTurn } from "@/lib/ai-engine";
import { readStore, updateStore } from "@/lib/store";
import type { Scenario, ScenarioAgentMessage } from "@/lib/types";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as {
    prompt?: string;
    scenario_id?: string | null;
    scenarioSnapshot?: Partial<Scenario>;
    enable_flash_mode?: boolean;
    deep_research?: boolean;
  };

  const prompt = body.prompt?.trim();
  if (!prompt) {
    return NextResponse.json({ error: "prompt is required" }, { status: 400 });
  }

  const store = await readStore();
  const existing = body.scenario_id
    ? store.scenarios.find((s) => s.id === body.scenario_id || s.slug === body.scenario_id)
    : undefined;

  const baseScenario: Partial<Scenario> = {
    ...(existing ?? {}),
    ...(body.scenarioSnapshot ?? {}),
  };

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      try {
        const { assistantMessage, scenarioPatch } = await runScenarioAgentTurn({
          prompt,
          scenario: baseScenario,
          flashMode: Boolean(body.enable_flash_mode),
          deepResearch: Boolean(body.deep_research),
        });

        const nowIso = new Date().toISOString();
        const userMsg: ScenarioAgentMessage = {
          id: `msg-${Date.now()}-u`,
          role: "user",
          content: prompt,
          createdAt: nowIso,
        };
        const aiMsg: ScenarioAgentMessage = {
          id: `msg-${Date.now() + 1}-a`,
          role: "assistant",
          content: assistantMessage,
          createdAt: nowIso,
          appliedPatch: true,
        };

        let savedScenario: Scenario | null = null;
        if (existing) {
          savedScenario = await updateStore((s) => {
            const idx = s.scenarios.findIndex((item) => item.id === existing.id);
            if (idx === -1) return null;
            const prev = s.scenarios[idx];
            const nextThread = [...(prev.agentThread ?? []), userMsg, aiMsg].slice(-30);
            const updated: Scenario = {
              ...prev,
              ...scenarioPatch,
              id: prev.id,
              agentThread: nextThread,
            };
            s.scenarios[idx] = updated;
            return updated;
          });
        }

        // Stream assistant message smoothly in chunks so left chat UI renders progressively
        const words = assistantMessage.split(/(\s+)/);
        const step = Math.max(4, Math.ceil(words.length / 12));
        for (let i = 0; i < words.length; i += step) {
          const piece = words.slice(i, i + step).join("");
          if (piece) {
            controller.enqueue(
              encoder.encode(JSON.stringify({ type: "delta", text: piece }) + "\n")
            );
          }
        }

        controller.enqueue(
          encoder.encode(
            JSON.stringify({
              type: "done",
              assistantMessage,
              scenarioPatch,
              userMessage: userMsg,
              assistantRecord: aiMsg,
              scenario: savedScenario,
            }) + "\n"
          )
        );
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Scenario agent failed";
        controller.enqueue(
          encoder.encode(JSON.stringify({ type: "error", error: msg }) + "\n")
        );
      } finally {
        controller.close();
      }
    },
  });

  return new NextResponse(stream, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}
