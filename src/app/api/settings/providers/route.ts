import { NextResponse } from "next/server";
import { getResolvedProviders, maskSecret } from "@/lib/provider-config";
import { updateStore } from "@/lib/store";
import type { ProviderSettings } from "@/lib/types";

export async function GET() {
  const resolved = await getResolvedProviders();
  return NextResponse.json({
    preferredBrain: resolved.preferredBrain,
    providers: {
      gemini: {
        configured: Boolean(resolved.geminiApiKey),
        masked: maskSecret(resolved.geminiApiKey),
      },
      openai: {
        configured: Boolean(resolved.openaiApiKey),
        masked: maskSecret(resolved.openaiApiKey),
      },
      deepgram: {
        configured: Boolean(resolved.deepgramApiKey),
        masked: maskSecret(resolved.deepgramApiKey),
      },
      cartesia: {
        configured: Boolean(resolved.cartesiaApiKey),
        masked: maskSecret(resolved.cartesiaApiKey),
        voiceId: resolved.cartesiaVoiceId ?? "",
      },
      elevenlabs: {
        configured: Boolean(resolved.elevenLabsApiKey),
        masked: maskSecret(resolved.elevenLabsApiKey),
        voiceId: resolved.elevenLabsVoiceId ?? "",
      },
    },
  });
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as Partial<ProviderSettings> & {
    clearProvider?: "gemini" | "openai" | "deepgram" | "cartesia" | "elevenlabs";
  };

  await updateStore((data) => {
    const prev = data.providerSettings ?? {};
    const next: ProviderSettings = { ...prev };

    if (body.clearProvider === "gemini") delete next.geminiApiKey;
    if (body.clearProvider === "openai") delete next.openaiApiKey;
    if (body.clearProvider === "deepgram") delete next.deepgramApiKey;
    if (body.clearProvider === "cartesia") {
      delete next.cartesiaApiKey;
      delete next.cartesiaVoiceId;
    }
    if (body.clearProvider === "elevenlabs") {
      delete next.elevenLabsApiKey;
      delete next.elevenLabsVoiceId;
    }

    if (typeof body.geminiApiKey === "string" && body.geminiApiKey.trim()) {
      next.geminiApiKey = body.geminiApiKey.trim();
    }
    if (typeof body.openaiApiKey === "string" && body.openaiApiKey.trim()) {
      next.openaiApiKey = body.openaiApiKey.trim();
    }
    if (typeof body.deepgramApiKey === "string" && body.deepgramApiKey.trim()) {
      next.deepgramApiKey = body.deepgramApiKey.trim();
    }
    if (typeof body.cartesiaApiKey === "string" && body.cartesiaApiKey.trim()) {
      next.cartesiaApiKey = body.cartesiaApiKey.trim();
    }
    if (typeof body.cartesiaVoiceId === "string") {
      next.cartesiaVoiceId = body.cartesiaVoiceId.trim() || undefined;
    }
    if (typeof body.elevenLabsApiKey === "string" && body.elevenLabsApiKey.trim()) {
      next.elevenLabsApiKey = body.elevenLabsApiKey.trim();
    }
    if (typeof body.elevenLabsVoiceId === "string") {
      next.elevenLabsVoiceId = body.elevenLabsVoiceId.trim() || undefined;
    }
    if (
      body.preferredBrain &&
      ["auto", "gemini", "openai", "ollama"].includes(body.preferredBrain)
    ) {
      next.preferredBrain = body.preferredBrain;
    }

    data.providerSettings = next;
    return next;
  });

  return GET();
}
