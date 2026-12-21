"use client";

import React, { useEffect, useState } from "react";
import {
  CheckCircle2,
  Copy,
  Cpu,
  Key,
  LogIn,
  RefreshCw,
  Save,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { useApp } from "@/components/AppContext";

interface ProviderStatusItem {
  configured: boolean;
  masked: string;
  voiceId?: string;
}

interface ProvidersApiResponse {
  preferredBrain: "auto" | "gemini" | "openai" | "ollama";
  providers: {
    gemini: ProviderStatusItem;
    openai: ProviderStatusItem;
    deepgram: ProviderStatusItem;
    cartesia: ProviderStatusItem;
    elevenlabs: ProviderStatusItem;
  };
}

export default function SettingsPage() {
  const { user, setSignInOpen, signOut, showToast, refreshUser } = useApp();
  const [rotating, setRotating] = useState(false);
  const [savingProviders, setSavingProviders] = useState(false);

  const [preferredBrain, setPreferredBrain] =
    useState<ProvidersApiResponse["preferredBrain"]>("auto");
  const [status, setStatus] = useState<ProvidersApiResponse["providers"] | null>(null);

  const [geminiKey, setGeminiKey] = useState("");
  const [openaiKey, setOpenaiKey] = useState("");
  const [deepgramKey, setDeepgramKey] = useState("");
  const [cartesiaKey, setCartesiaKey] = useState("");
  const [cartesiaVoiceId, setCartesiaVoiceId] = useState("");
  const [elevenLabsKey, setElevenLabsKey] = useState("");
  const [elevenLabsVoiceId, setElevenLabsVoiceId] = useState("");

  useEffect(() => {
    let active = true;
    fetch("/api/settings/providers")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: ProvidersApiResponse | null) => {
        if (!active || !data) return;
        setPreferredBrain(data.preferredBrain);
        setStatus(data.providers);
        setCartesiaVoiceId(data.providers.cartesia.voiceId ?? "");
        setElevenLabsVoiceId(data.providers.elevenlabs.voiceId ?? "");
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const rotateApiKey = async () => {
    setRotating(true);
    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "rotate_key" }),
      });
      if (res.ok) {
        await refreshUser();
        showToast("Generated new API key");
      }
    } finally {
      setRotating(false);
    }
  };

  const saveProviders = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProviders(true);
    try {
      const res = await fetch("/api/settings/providers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          preferredBrain,
          ...(geminiKey.trim() ? { geminiApiKey: geminiKey.trim() } : {}),
          ...(openaiKey.trim() ? { openaiApiKey: openaiKey.trim() } : {}),
          ...(deepgramKey.trim() ? { deepgramApiKey: deepgramKey.trim() } : {}),
          ...(cartesiaKey.trim() ? { cartesiaApiKey: cartesiaKey.trim() } : {}),
          cartesiaVoiceId,
          ...(elevenLabsKey.trim() ? { elevenLabsApiKey: elevenLabsKey.trim() } : {}),
          elevenLabsVoiceId,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as ProvidersApiResponse;
        setStatus(data.providers);
        setPreferredBrain(data.preferredBrain);
        setGeminiKey("");
        setOpenaiKey("");
        setDeepgramKey("");
        setCartesiaKey("");
        setElevenLabsKey("");
        showToast("AI Brain & Voice Provider settings saved!");
      }
    } finally {
      setSavingProviders(false);
    }
  };

  const clearProvider = async (
    clearProviderKey: "gemini" | "openai" | "deepgram" | "cartesia" | "elevenlabs"
  ) => {
    const res = await fetch("/api/settings/providers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ clearProvider: clearProviderKey }),
    });
    if (res.ok) {
      const data = (await res.json()) as ProvidersApiResponse;
      setStatus(data.providers);
      showToast(`Removed ${clearProviderKey} key`);
    }
  };

  return (
    <div className="min-h-full bg-white px-4 py-8 pb-20 dark:bg-[#090b0f] md:px-10">
      <div className="mx-auto max-w-4xl">
        <h1 className="text-2xl font-bold text-zinc-950 dark:text-zinc-50">
          Workspace Settings &amp; AI Providers
        </h1>
        <p className="mt-1 text-xs text-zinc-500">
          Manage unlimited voice minutes, API keys, and plug-and-play cloud/local voice engines.
        </p>

        {!user ? (
          <div className="mt-8 rounded-2xl border border-zinc-200 bg-zinc-50 p-8 text-center dark:border-zinc-800 dark:bg-[#111317]">
            <h2 className="text-sm font-bold text-zinc-950 dark:text-zinc-50">
              Sign in to manage your workspace
            </h2>
            <p className="mt-2 text-xs text-zinc-500">
              Sign in to manage unlimited calls, analytics, and your REST/MCP API key.
            </p>
            <button
              type="button"
              onClick={() => setSignInOpen(true)}
              className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[#0070f3] px-5 py-2.5 text-xs font-semibold text-white"
            >
              <LogIn className="h-3.5 w-3.5" /> Sign in
            </button>
          </div>
        ) : (
          <div className="mt-6 space-y-5">
            <div className="rounded-2xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-[#111317]">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="text-xs text-zinc-500">Signed in as</div>
                  <div className="mt-1 text-sm font-bold text-zinc-950 dark:text-zinc-50">
                    {user.name} ({user.email})
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void signOut()}
                  className="rounded-lg border border-zinc-200 px-3.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300"
                >
                  Sign out
                </button>
              </div>

              <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="rounded-xl bg-blue-50/60 p-4 dark:bg-blue-950/30">
                  <div className="text-[11px] text-zinc-600 dark:text-zinc-400">Current Plan</div>
                  <div className="mt-1 text-lg font-bold text-[#0070f3]">
                    Voxdeskk Unlimited
                  </div>
                </div>
                <div className="rounded-xl bg-emerald-50/60 p-4 dark:bg-emerald-950/30">
                  <div className="text-[11px] text-zinc-600 dark:text-zinc-400">
                    Voice &amp; Calling Quota
                  </div>
                  <div className="mt-1 text-lg font-bold text-emerald-700 dark:text-emerald-400">
                    Unlimited (No time limit)
                  </div>
                </div>
              </div>
            </div>

            {/* AI Brain & Voice Providers (ToughTongue-grade Cloud + Local Hybrid) */}
            <form
              onSubmit={saveProviders}
              className="rounded-2xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-[#111317]"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="flex items-center gap-2 text-sm font-bold text-zinc-950 dark:text-zinc-50">
                    <Cpu className="h-4 w-4 text-[#0070f3]" /> AI Brain, Realtime WebRTC &amp; Voice Providers
                  </h2>
                  <p className="mt-1 text-[11px] text-zinc-500">
                    Leave blank to run 100% free locally (Ollama + Faster-Whisper + Azure Edge Neural TTS). Add optional keys to unlock cloud Gemini 2.5, OpenAI WebRTC Native Audio, Deepgram Nova, Cartesia Sonic, or ElevenLabs.
                  </p>
                </div>
              </div>

              <div className="mt-4">
                <label className="field-label">Preferred AI Brain Mode</label>
                <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {(
                    [
                      { id: "auto", label: "Auto (Cloud -> Local)" },
                      { id: "gemini", label: "Gemini 2.5 Flash" },
                      { id: "openai", label: "OpenAI GPT-4o" },
                      { id: "ollama", label: "Local Ollama (Free)" },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setPreferredBrain(opt.id)}
                      className={`rounded-lg border px-3 py-2 text-left text-xs font-medium transition ${
                        preferredBrain === opt.id
                          ? "border-[#0070f3] bg-blue-50 text-[#0070f3] dark:bg-blue-950/40 dark:text-sky-400"
                          : "border-zinc-200 text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-5 grid grid-cols-1 gap-4 text-xs sm:grid-cols-2">
                <div className="rounded-xl border border-zinc-200 p-3.5 dark:border-zinc-800">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                      Google Gemini (Galaxy Brain)
                    </span>
                    {status?.gemini.configured ? (
                      <button
                        type="button"
                        onClick={() => void clearProvider("gemini")}
                        className="inline-flex items-center gap-1 text-[11px] text-emerald-600 hover:text-red-500"
                      >
                        <CheckCircle2 className="h-3 w-3" /> {status.gemini.masked} <Trash2 className="h-3 w-3" />
                      </button>
                    ) : (
                      <span className="text-[10px] text-zinc-400">Optional</span>
                    )}
                  </div>
                  <input
                    type="password"
                    value={geminiKey}
                    onChange={(e) => setGeminiKey(e.target.value)}
                    placeholder="AIza... (Gemini API Key)"
                    className="field-input mt-2 w-full rounded-lg border px-3 py-1.5 outline-none"
                  />
                </div>

                <div className="rounded-xl border border-zinc-200 p-3.5 dark:border-zinc-800">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                      OpenAI (Ocean WebRTC + GPT-4o)
                    </span>
                    {status?.openai.configured ? (
                      <button
                        type="button"
                        onClick={() => void clearProvider("openai")}
                        className="inline-flex items-center gap-1 text-[11px] text-emerald-600 hover:text-red-500"
                      >
                        <CheckCircle2 className="h-3 w-3" /> {status.openai.masked} <Trash2 className="h-3 w-3" />
                      </button>
                    ) : (
                      <span className="text-[10px] text-zinc-400">Optional</span>
                    )}
                  </div>
                  <input
                    type="password"
                    value={openaiKey}
                    onChange={(e) => setOpenaiKey(e.target.value)}
                    placeholder="sk-... (OpenAI API Key)"
                    className="field-input mt-2 w-full rounded-lg border px-3 py-1.5 outline-none"
                  />
                </div>

                <div className="rounded-xl border border-zinc-200 p-3.5 dark:border-zinc-800">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                      Deepgram Nova-2 (Cascade STT)
                    </span>
                    {status?.deepgram.configured ? (
                      <button
                        type="button"
                        onClick={() => void clearProvider("deepgram")}
                        className="inline-flex items-center gap-1 text-[11px] text-emerald-600 hover:text-red-500"
                      >
                        <CheckCircle2 className="h-3 w-3" /> {status.deepgram.masked} <Trash2 className="h-3 w-3" />
                      </button>
                    ) : (
                      <span className="text-[10px] text-zinc-400">Fallback: Local Whisper</span>
                    )}
                  </div>
                  <input
                    type="password"
                    value={deepgramKey}
                    onChange={(e) => setDeepgramKey(e.target.value)}
                    placeholder="Deepgram API Key"
                    className="field-input mt-2 w-full rounded-lg border px-3 py-1.5 outline-none"
                  />
                </div>

                <div className="rounded-xl border border-zinc-200 p-3.5 dark:border-zinc-800">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                      Cartesia Sonic (Cascade TTS / Clone)
                    </span>
                    {status?.cartesia.configured ? (
                      <button
                        type="button"
                        onClick={() => void clearProvider("cartesia")}
                        className="inline-flex items-center gap-1 text-[11px] text-emerald-600 hover:text-red-500"
                      >
                        <CheckCircle2 className="h-3 w-3" /> {status.cartesia.masked} <Trash2 className="h-3 w-3" />
                      </button>
                    ) : (
                      <span className="text-[10px] text-zinc-400">Fallback: Edge Neural TTS</span>
                    )}
                  </div>
                  <input
                    type="password"
                    value={cartesiaKey}
                    onChange={(e) => setCartesiaKey(e.target.value)}
                    placeholder="Cartesia API Key"
                    className="field-input mt-2 w-full rounded-lg border px-3 py-1.5 outline-none"
                  />
                  <input
                    type="text"
                    value={cartesiaVoiceId}
                    onChange={(e) => setCartesiaVoiceId(e.target.value)}
                    placeholder="Optional Cartesia Voice ID"
                    className="field-input mt-2 w-full rounded-lg border px-3 py-1.5 outline-none"
                  />
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between gap-3">
                <span className="flex items-center gap-1.5 text-[11px] text-zinc-500">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                  Keys are saved securely server-side in your workspace store.
                </span>
                <button
                  type="submit"
                  disabled={savingProviders}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0070f3] px-4 py-2 text-xs font-semibold text-white hover:bg-[#005cc5] disabled:opacity-50"
                >
                  <Save className="h-3.5 w-3.5" />
                  {savingProviders ? "Saving..." : "Save Provider Settings"}
                </button>
              </div>
            </form>

            <div className="rounded-2xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-[#111317]">
              <h2 className="flex items-center gap-2 text-sm font-bold text-zinc-950 dark:text-zinc-50">
                <Key className="h-4 w-4 text-[#0070f3]" /> Developer API Key
              </h2>
              <div className="mt-3 flex items-center gap-2">
                <input
                  readOnly
                  value={user.apiKey}
                  className="flex-1 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-800 dark:border-zinc-700 dark:bg-[#0d0f13] dark:text-zinc-200"
                />
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard?.writeText(user.apiKey);
                    showToast("API key copied");
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 px-3.5 py-2 text-xs font-medium text-zinc-800 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-200"
                >
                  <Copy className="h-3.5 w-3.5" /> Copy
                </button>
                <button
                  type="button"
                  disabled={rotating}
                  onClick={() => void rotateApiKey()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 px-3.5 py-2 text-xs font-medium text-zinc-800 hover:bg-zinc-50 disabled:opacity-50 dark:border-zinc-700 dark:text-zinc-200"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${rotating ? "animate-spin" : ""}`} />
                  Rotate
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
