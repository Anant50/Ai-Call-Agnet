import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { NextResponse } from "next/server";
import { getResolvedProviders } from "@/lib/provider-config";
import { PythonJsonWorker } from "@/lib/python-worker";

type WhisperResponse = { text?: string; language?: string };

const globalForStt = globalThis as unknown as {
  voxdeskkWhisper?: PythonJsonWorker<WhisperResponse>;
};
const whisperBridge = (globalForStt.voxdeskkWhisper ??= new PythonJsonWorker<WhisperResponse>(
  path.join("scripts", "stt_worker.py"),
  "Whisper STT"
));

export async function POST(request: Request) {
  const formData = await request.formData();
  const audio = formData.get("audio");
  const promptValue = formData.get("prompt");
  const languageValue = formData.get("language");
  const promptHint = typeof promptValue === "string" ? promptValue.trim().slice(0, 280) : undefined;
  const rawLang = typeof languageValue === "string" ? languageValue.trim() : "";
  const whisperLang =
    !rawLang || rawLang.toLowerCase() === "auto"
      ? undefined
      : rawLang.split("-")[0].toLowerCase();

  if (!audio || !(audio instanceof Blob)) {
    return NextResponse.json({ error: "audio file is required" }, { status: 400 });
  }

  if (audio.size < 256) {
    return NextResponse.json({ text: "", provider: "empty" });
  }

  const providers = await getResolvedProviders();

  // 1. Deepgram Nova-2 if API key is configured (ToughTongue Cascade ultra-low-latency STT)
  if (providers.deepgramApiKey) {
    try {
      const params = new URLSearchParams({
        model: "nova-2",
        smart_format: "true",
        punctuate: "true",
      });
      if (whisperLang) params.set("language", whisperLang);
      const audioBuf = await audio.arrayBuffer();
      const res = await fetch(`https://api.deepgram.com/v1/listen?${params.toString()}`, {
        method: "POST",
        headers: {
          Authorization: `Token ${providers.deepgramApiKey}`,
          "Content-Type": audio.type || "audio/wav",
        },
        body: audioBuf,
      });
      if (res.ok) {
        const dg = (await res.json()) as {
          results?: { channels?: Array<{ alternatives?: Array<{ transcript?: string }> }> };
        };
        const transcript = dg.results?.channels?.[0]?.alternatives?.[0]?.transcript?.trim() ?? "";
        if (transcript) {
          return NextResponse.json({
            text: transcript,
            language: whisperLang,
            provider: "deepgram-nova-2",
          });
        }
      }
    } catch {
      // Fall through to OpenAI / local Whisper
    }
  }

  // 2. OpenAI Whisper if API key is configured
  if (providers.openaiApiKey) {
    try {
      const upstream = new FormData();
      upstream.append("file", audio, "speech.webm");
      upstream.append("model", "whisper-1");
      if (whisperLang) {
        upstream.append("language", whisperLang);
      }

      const res = await fetch("https://api.openai.com/v1/audio/transcriptions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${providers.openaiApiKey}`,
        },
        body: upstream,
      });

      if (res.ok) {
        const data = (await res.json()) as { text?: string };
        return NextResponse.json({
          text: data.text ?? "",
          provider: "openai-whisper",
        });
      }
    } catch {
      // Fall through to local faster-whisper
    }
  }

  // 2. Local faster-whisper neural STT (offline, zero API key required)
  const ext = audio.type.includes("wav")
    ? ".wav"
    : audio.type.includes("ogg")
      ? ".ogg"
      : ".webm";
  const tmpFile = path.join(
    os.tmpdir(),
    `voxdeskk-stt-${Date.now()}-${Math.random().toString(36).slice(2, 7)}${ext}`
  );

  try {
    const buf = Buffer.from(await audio.arrayBuffer());
    await fs.writeFile(tmpFile, buf);
    const result = await whisperBridge.request({
      path: tmpFile,
      prompt: promptHint || undefined,
      language: whisperLang,
    });
    return NextResponse.json({
      text: result.text ?? "",
      language: result.language,
      provider: "faster-whisper-local",
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Local STT failed";
    return NextResponse.json(
      { text: "", provider: "error", error: msg },
      { status: 500 }
    );
  } finally {
    await fs.unlink(tmpFile).catch(() => undefined);
  }
}
