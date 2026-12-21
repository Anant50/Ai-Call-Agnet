import { readStore } from "./store";
import type { ProviderSettings } from "./types";

export interface ResolvedProviderConfig {
  geminiApiKey?: string;
  openaiApiKey?: string;
  deepgramApiKey?: string;
  cartesiaApiKey?: string;
  cartesiaVoiceId?: string;
  elevenLabsApiKey?: string;
  elevenLabsVoiceId?: string;
  preferredBrain: NonNullable<ProviderSettings["preferredBrain"]>;
}

export async function getResolvedProviders(): Promise<ResolvedProviderConfig> {
  const store = await readStore().catch(() => null);
  const saved = store?.providerSettings ?? {};

  return {
    geminiApiKey:
      saved.geminiApiKey?.trim() || process.env.GEMINI_API_KEY?.trim() || undefined,
    openaiApiKey:
      saved.openaiApiKey?.trim() || process.env.OPENAI_API_KEY?.trim() || undefined,
    deepgramApiKey:
      saved.deepgramApiKey?.trim() || process.env.DEEPGRAM_API_KEY?.trim() || undefined,
    cartesiaApiKey:
      saved.cartesiaApiKey?.trim() || process.env.CARTESIA_API_KEY?.trim() || undefined,
    cartesiaVoiceId:
      saved.cartesiaVoiceId?.trim() || process.env.CARTESIA_VOICE_ID?.trim() || undefined,
    elevenLabsApiKey:
      saved.elevenLabsApiKey?.trim() ||
      process.env.ELEVENLABS_API_KEY?.trim() ||
      undefined,
    elevenLabsVoiceId:
      saved.elevenLabsVoiceId?.trim() ||
      process.env.ELEVENLABS_VOICE_ID?.trim() ||
      undefined,
    preferredBrain: saved.preferredBrain ?? "auto",
  };
}

export function maskSecret(secret?: string): string {
  if (!secret || secret.length < 8) return "";
  return `${secret.slice(0, 4)}••••${secret.slice(-4)}`;
}
