import path from "node:path";
import { NextResponse } from "next/server";
import { warmLocalLLM } from "@/lib/ai-engine";
import { pickEdgeTtsVoice } from "@/lib/languages";
import { getResolvedProviders } from "@/lib/provider-config";
import { PythonJsonWorker } from "@/lib/python-worker";
import { resolveVoicePreset } from "@/lib/voices";

type EdgeTtsResponse = { audio_b64?: string; voice?: string };

const globalForTts = globalThis as unknown as {
  voxdeskkEdgeTts?: PythonJsonWorker<EdgeTtsResponse>;
};
const edgeTtsBridge = (globalForTts.voxdeskkEdgeTts ??= new PythonJsonWorker<EdgeTtsResponse>(
  path.join("scripts", "tts_worker.py"),
  "Edge TTS"
));

export async function GET() {
  void warmLocalLLM();
  void edgeTtsBridge.ensureStarted().catch(() => undefined);
  const providers = await getResolvedProviders();
  return NextResponse.json({
    mode: providers.cartesiaApiKey
      ? "cartesia"
      : providers.elevenLabsApiKey
        ? "elevenlabs"
        : providers.openaiApiKey
          ? "openai"
          : "edge",
  });
}

export async function POST(request: Request) {
  const body = (await request.json()) as {
    text?: string;
    voiceId?: string;
    speed?: number;
    language?: string;
  };
  const text = body.text?.trim();
  if (!text) {
    return NextResponse.json({ error: "text is required" }, { status: 400 });
  }

  const preset = resolveVoicePreset(body.voiceId);
  const speed = Math.max(0.5, Math.min(2.0, Number(body.speed ?? 1.0)));
  const providers = await getResolvedProviders();
  const shortLang = (body.language || "en-US").split("-")[0].toLowerCase();

  // 1. Cartesia Sonic TTS (ToughTongue Cascade ultra-low-latency neural voice / voice cloning)
  if (providers.cartesiaApiKey) {
    try {
      const voiceId =
        providers.cartesiaVoiceId ||
        (preset.gender === "male"
          ? "a0e99841-438c-4a64-b679-ae501e7d6091"
          : "79a125e8-cd45-4c13-8a67-188112f4dd22");
      const res = await fetch("https://api.cartesia.ai/tts/bytes", {
        method: "POST",
        headers: {
          "X-API-Key": providers.cartesiaApiKey,
          "Cartesia-Version": "2024-06-10",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model_id: "sonic-multilingual",
          transcript: text.slice(0, 2000),
          voice: { mode: "id", id: voiceId },
          language: shortLang || "en",
          output_format: { container: "mp3", bit_rate: 128000, sample_rate: 44100 },
        }),
      });
      if (res.ok) {
        const arrayBuf = await res.arrayBuffer();
        return new NextResponse(arrayBuf, {
          status: 200,
          headers: {
            "Content-Type": "audio/mpeg",
            "Cache-Control": "no-store",
            "X-TTS-Provider": "cartesia-sonic",
          },
        });
      }
    } catch {
      // Fall through to next provider
    }
  }

  // 2. ElevenLabs Neural TTS
  if (providers.elevenLabsApiKey) {
    try {
      const elVoice =
        providers.elevenLabsVoiceId ||
        (preset.gender === "male" ? "pNInz6obpgDQGcFmaJgB" : "EXAVITQu4vr4xnSDxMaL");
      const res = await fetch(
        `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(elVoice)}`,
        {
          method: "POST",
          headers: {
            "xi-api-key": providers.elevenLabsApiKey,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            text: text.slice(0, 2000),
            model_id: "eleven_multilingual_v2",
          }),
        }
      );
      if (res.ok) {
        const arrayBuf = await res.arrayBuffer();
        return new NextResponse(arrayBuf, {
          status: 200,
          headers: {
            "Content-Type": "audio/mpeg",
            "Cache-Control": "no-store",
            "X-TTS-Provider": "elevenlabs",
          },
        });
      }
    } catch {
      // Fall through to OpenAI / Edge TTS
    }
  }

  // 3. OpenAI TTS if key is configured
  if (providers.openaiApiKey) {
    try {
      const res = await fetch("https://api.openai.com/v1/audio/speech", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${providers.openaiApiKey}`,
        },
        body: JSON.stringify({
          model: "tts-1",
          voice: preset.openaiVoice,
          input: text.slice(0, 4096),
          speed,
        }),
      });

      if (res.ok) {
        const arrayBuf = await res.arrayBuffer();
        return new NextResponse(arrayBuf, {
          status: 200,
          headers: {
            "Content-Type": "audio/mpeg",
            "Cache-Control": "no-store",
            "X-TTS-Provider": "openai",
          },
        });
      }
    } catch {
      // Fallback to Edge Neural TTS
    }
  }

  // Local Azure Neural Edge TTS (works for Hindi (India) & all languages without API keys)
  try {
    const edgeVoice = pickEdgeTtsVoice(body.language, preset.gender);
    const result = await edgeTtsBridge.request(
      {
        text: text.slice(0, 2000),
        voice: edgeVoice,
        speed,
      },
      18000
    );
    if (result.audio_b64) {
      const buf = Buffer.from(result.audio_b64, "base64");
      return new NextResponse(buf, {
        status: 200,
        headers: {
          "Content-Type": "audio/mpeg",
          "Cache-Control": "no-store",
          "X-TTS-Provider": `edge:${edgeVoice}`,
        },
      });
    }
  } catch {
    // Fallback to browser SpeechSynthesis
  }

  return NextResponse.json({
    mode: "browser",
    preset,
  });
}
