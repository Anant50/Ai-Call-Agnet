import { NextResponse } from "next/server";
import { warmLocalLLM } from "@/lib/ai-engine";
import { resolveSpokenLanguage } from "@/lib/languages";
import { getResolvedProviders } from "@/lib/provider-config";
import { readStore } from "@/lib/store";
import { resolveVoicePreset } from "@/lib/voices";
import type { Scenario } from "@/lib/types";

function computeActiveBrain(
  pipeline: string,
  providers: Awaited<ReturnType<typeof getResolvedProviders>>
): string {
  if (
    providers.preferredBrain !== "ollama" &&
    providers.geminiApiKey &&
    (pipeline === "galaxy" ||
      providers.preferredBrain === "gemini" ||
      !providers.openaiApiKey)
  ) {
    return "gemini-2.5-flash";
  }
  if (providers.preferredBrain !== "ollama" && providers.openaiApiKey) {
    return "gpt-4o-mini";
  }
  return "ollama-local";
}

function brainToBadge(
  pipeline: string,
  activeBrain: string,
  hasOpenAiWebRtc: boolean
): string {
  if (pipeline === "ocean" && hasOpenAiWebRtc) return "WebRTC Live";
  if (activeBrain === "gemini-2.5-flash") return "Gemini 2.5";
  if (activeBrain === "gpt-4o-mini") return "GPT-4o Mini";
  return "Local Ollama";
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const pipeline = searchParams.get("pipeline") || "galaxy";
  const providers = await getResolvedProviders();
  const activeBrain = computeActiveBrain(pipeline, providers);
  const badge = brainToBadge(
    pipeline,
    activeBrain,
    Boolean(providers.openaiApiKey && providers.preferredBrain !== "gemini" && providers.preferredBrain !== "ollama")
  );
  return NextResponse.json({
    pipeline,
    activeBrain,
    badge,
    preferredBrain: providers.preferredBrain,
  });
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as {
    scenarioId?: string;
    scenarioSnapshot?: Scenario;
  };

  const store = await readStore();
  const scenario =
    body.scenarioSnapshot ??
    store.scenarios.find(
      (s) => s.id === body.scenarioId || s.slug === body.scenarioId
    ) ??
    store.scenarios[0];

  if (!scenario) {
    return NextResponse.json({ error: "Scenario not found" }, { status: 404 });
  }

  const pipeline = scenario.aiPipeline || "galaxy";
  const preset = resolveVoicePreset(scenario.voice);
  const lang = resolveSpokenLanguage(scenario.spokenLanguage);
  const providers = await getResolvedProviders();

  // 1. OpenAI WebRTC Native Audio-to-Audio when Ocean pipeline is selected & OpenAI key is configured
  if (pipeline === "ocean" && providers.openaiApiKey) {
    try {
      const instructions = [
        `Roleplay as ${scenario.personaName}, ${scenario.personaRole}.`,
        scenario.systemPrompt,
        scenario.knowledgeNotes ? `Script & Facts:\n${scenario.knowledgeNotes}` : "",
        lang.replyInstruction,
      ]
        .filter(Boolean)
        .join("\n\n");

      const res = await fetch("https://api.openai.com/v1/realtime/sessions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${providers.openaiApiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "gpt-4o-realtime-preview",
          voice: preset.openaiVoice,
          instructions,
          turn_detection: {
            type: "server_vad",
            threshold: 0.5,
            prefix_padding_ms: 250,
            silence_duration_ms: 400,
          },
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          id?: string;
          client_secret?: { value?: string };
        };
        if (data.client_secret?.value) {
          return NextResponse.json({
            transport: "openai-webrtc",
            model: "gpt-4o-realtime-preview",
            sessionId: data.id,
            ephemeralKey: data.client_secret.value,
            voice: preset.openaiVoice,
            language: lang.code,
          });
        }
      }
    } catch {
      // Fall back to streaming pipeline cleanly
    }
  }

  // Always warm local Ollama + Edge TTS cleanly when using local/hybrid streaming
  void warmLocalLLM(scenario.spokenLanguage);

  const activeBrain = computeActiveBrain(pipeline, providers);

  const sttProvider = providers.deepgramApiKey
    ? "deepgram-nova-2"
    : providers.openaiApiKey
      ? "openai-whisper"
      : "faster-whisper-local";

  const ttsProvider = providers.cartesiaApiKey
    ? "cartesia-sonic"
    : providers.elevenLabsApiKey
      ? "elevenlabs"
      : providers.openaiApiKey
        ? "openai-tts"
        : "edge-neural";

  return NextResponse.json({
    transport: "voxdeskk-stream",
    pipeline,
    activeBrain,
    sttProvider,
    ttsProvider,
    voice: preset.id,
    language: lang.code,
    sampleRate: 16000,
    outputSampleRate: 24000,
  });
}
