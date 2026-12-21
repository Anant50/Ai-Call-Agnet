export interface VoicePreset {
  id: string;
  name: string;
  label: string;
  description: string;
  gender: "female" | "male" | "neutral";
  accent: string;
  openaiVoice: string;
  geminiVoice: string;
  pitch: number;
  rate: number;
  preferredBrowserVoices: string[];
  sampleLine: string;
}

export const VOICE_PRESETS: VoicePreset[] = [
  {
    id: "Aoede",
    name: "Aoede",
    label: "Aoede · Warm Female",
    description: "Expressive, warm conversational female voice",
    gender: "female",
    accent: "US English",
    openaiVoice: "coral",
    geminiVoice: "Aoede",
    pitch: 1.08,
    rate: 1.0,
    preferredBrowserVoices: ["Aria", "Ava", "Jenny", "Zira", "Samantha", "Google US English"],
    sampleLine: "Hi, I'm Aoede. Warm, clear, and ready to walk through your scenario.",
  },
  {
    id: "Charon",
    name: "Charon",
    label: "Charon · Deep Male",
    description: "Authoritative, grounded low-register male voice",
    gender: "male",
    accent: "US English",
    openaiVoice: "onyx",
    geminiVoice: "Charon",
    pitch: 0.74,
    rate: 0.93,
    preferredBrowserVoices: ["Andrew", "Guy", "Christopher", "David", "Daniel", "Google UK English Male"],
    sampleLine: "I'm Charon. Direct, composed, and built for executive conversations.",
  },
  {
    id: "Fenrir",
    name: "Fenrir",
    label: "Fenrir · Strong Male",
    description: "Energetic, assertive male voice for high-tempo drills",
    gender: "male",
    accent: "US English",
    openaiVoice: "echo",
    geminiVoice: "Fenrir",
    pitch: 0.86,
    rate: 1.07,
    preferredBrowserVoices: ["Brian", "Eric", "Mark", "Ryan", "Alex", "David"],
    sampleLine: "Fenrir here. Let's push the pace and test your objection handling.",
  },
  {
    id: "Kore",
    name: "Kore",
    label: "Kore · Soft Female",
    description: "Calm, reassuring female voice for coaching & interviews",
    gender: "female",
    accent: "US English",
    openaiVoice: "shimmer",
    geminiVoice: "Kore",
    pitch: 1.18,
    rate: 0.95,
    preferredBrowserVoices: ["Emma", "Michelle", "Ana", "Victoria", "Zira", "Google UK English Female"],
    sampleLine: "Hello, I'm Kore. Thoughtful, steady, and focused on your goals.",
  },
  {
    id: "Leda",
    name: "Leda",
    label: "Leda · Gentle Female",
    description: "Polished, articulate British/neutral female voice",
    gender: "female",
    accent: "UK / Neutral",
    openaiVoice: "sage",
    geminiVoice: "Leda",
    pitch: 1.04,
    rate: 0.92,
    preferredBrowserVoices: ["Sonia", "Libby", "Hazel", "Susan", "Google UK English Female", "Samantha"],
    sampleLine: "Good day, I'm Leda. Measured, clear, and attentive to every detail.",
  },
  {
    id: "Orus",
    name: "Orus",
    label: "Orus · Calm Male",
    description: "Steady, analytical male voice for technical & QBR loops",
    gender: "male",
    accent: "US / UK",
    openaiVoice: "ash",
    geminiVoice: "Orus",
    pitch: 0.88,
    rate: 0.92,
    preferredBrowserVoices: ["Steffan", "George", "Roger", "David", "Daniel"],
    sampleLine: "I'm Orus. Let's break down the architecture and metrics step by step.",
  },
  {
    id: "Puck",
    name: "Puck",
    label: "Puck · Playful Male",
    description: "Upbeat, quick-witted voice for dynamic roleplay",
    gender: "male",
    accent: "US English",
    openaiVoice: "ballad",
    geminiVoice: "Puck",
    pitch: 1.14,
    rate: 1.1,
    preferredBrowserVoices: ["Ryan", "Mark", "Eric", "Fred", "Google US English"],
    sampleLine: "Hey! I'm Puck. Fast, curious, and ready to keep you on your toes.",
  },
  {
    id: "Zephyr",
    name: "Zephyr",
    label: "Zephyr · Airy Neutral",
    description: "Crisp, bright, light-cadence voice",
    gender: "neutral",
    accent: "International EN",
    openaiVoice: "alloy",
    geminiVoice: "Zephyr",
    pitch: 1.24,
    rate: 1.03,
    preferredBrowserVoices: ["Natasha", "Clara", "Jenny", "Ava", "Karen", "Tessa"],
    sampleLine: "Hi there, I'm Zephyr. Crisp, bright, and ready whenever you are.",
  },
];

export const AI_PIPELINES = [
  { id: "galaxy", label: "Galaxy (Realtime Native Audio)", model: "gemini-live-2.5" },
  { id: "ocean", label: "Ocean (OpenAI Realtime)", model: "gpt-4o-realtime" },
  { id: "half-cascade", label: "Half-Cascade (Realtime + Custom TTS)", model: "hybrid-tts" },
  { id: "cascade", label: "Cascade (Deepgram STT + LLM + TTS)", model: "cascade-v3" },
] as const;

export function resolveVoicePreset(voiceStr?: string): VoicePreset {
  if (!voiceStr) return VOICE_PRESETS[0];
  const lower = voiceStr.toLowerCase();
  const exact = VOICE_PRESETS.find(
    (v) =>
      v.id.toLowerCase() === lower ||
      v.label.toLowerCase() === lower ||
      lower.includes(v.id.toLowerCase()) ||
      lower.includes(v.openaiVoice.toLowerCase())
  );
  return exact ?? VOICE_PRESETS[0];
}

export function pickBrowserVoice(
  voices: SpeechSynthesisVoice[],
  preset: VoicePreset,
  languageCode?: string
): SpeechSynthesisVoice | null {
  if (!voices.length) return null;
  const targetPrefix = (languageCode || "en").split("-")[0].toLowerCase();
  const langMatches = voices.filter((v) =>
    v.lang.toLowerCase().startsWith(targetPrefix)
  );
  const english = voices.filter((v) => v.lang.toLowerCase().startsWith("en"));
  const pool = langMatches.length ? langMatches : english.length ? english : voices;

  for (const preferred of preset.preferredBrowserVoices) {
    const match = pool.find((v) =>
      v.name.toLowerCase().includes(preferred.toLowerCase())
    );
    if (match) return match;
  }

  // Fallback gender heuristics on remaining English voices
  const femaleHints = ["female", "zira", "hazel", "susan", "aria", "jenny", "ava", "emma", "sonia", "libby", "samantha"];
  const maleHints = ["male", "david", "mark", "george", "andrew", "guy", "brian", "eric", "daniel", "roger"];
  const hints = preset.gender === "male" ? maleHints : femaleHints;
  const byGender = pool.find((v) =>
    hints.some((h) => v.name.toLowerCase().includes(h))
  );
  if (byGender) return byGender;

  // Deterministic spread across available voices so presets still differ
  const idx = VOICE_PRESETS.findIndex((p) => p.id === preset.id);
  return pool[Math.abs(idx) % pool.length] ?? pool[0];
}

const activeUtterances = new Set<SpeechSynthesisUtterance>();
let speakGeneration = 0;
let serverTtsMode: "unknown" | "openai" | "edge" | "browser" = "unknown";
let activeSpeechAudio: HTMLAudioElement | null = null;
let ttsAudioQueue: Promise<void> = Promise.resolve();
let activeAudioRaf: number | null = null;

function stopLevelMeter(onLevel?: (bars: number[]) => void): void {
  if (activeAudioRaf !== null && typeof window !== "undefined") {
    window.cancelAnimationFrame(activeAudioRaf);
    activeAudioRaf = null;
  }
  onLevel?.([0.2, 0.2, 0.2, 0.2, 0.2]);
}

function attachAudioAnalyzer(
  audio: HTMLAudioElement,
  gen: number,
  onLevel?: (bars: number[]) => void
): () => void {
  if (!onLevel || typeof window === "undefined") return () => undefined;

  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;

  if (!AudioCtx) {
    // Fallback speech cadence animation synced to active audio element
    const started = performance.now();
    const tick = () => {
      if (gen !== speakGeneration || audio.paused || audio.ended) {
        stopLevelMeter(onLevel);
        return;
      }
      const t = (performance.now() - started) / 140;
      onLevel([
        0.28 + Math.abs(Math.sin(t * 1.1)) * 0.52,
        0.25 + Math.abs(Math.sin(t * 1.6 + 0.9)) * 0.65,
        0.34 + Math.abs(Math.sin(t * 1.3 + 1.8)) * 0.66,
        0.25 + Math.abs(Math.sin(t * 1.7 + 2.6)) * 0.62,
        0.26 + Math.abs(Math.sin(t * 1.2 + 3.4)) * 0.5,
      ]);
      activeAudioRaf = window.requestAnimationFrame(tick);
    };
    activeAudioRaf = window.requestAnimationFrame(tick);
    return () => stopLevelMeter(onLevel);
  }

  let ctx: AudioContext | null = null;
  try {
    ctx = new AudioCtx();
    const src = ctx.createMediaElementSource(audio);
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 64;
    analyser.smoothingTimeConstant = 0.68;
    src.connect(analyser);
    analyser.connect(ctx.destination);
    const bins = new Uint8Array(analyser.frequencyBinCount);

    const tick = () => {
      if (gen !== speakGeneration || audio.paused || audio.ended) {
        stopLevelMeter(onLevel);
        return;
      }
      analyser.getByteFrequencyData(bins);
      const bandRanges = [
        [1, 3],
        [3, 6],
        [6, 10],
        [10, 15],
        [15, 22],
      ];
      const next = bandRanges.map(([start, end], idx) => {
        let sum = 0;
        let count = 0;
        for (let i = start; i < end && i < bins.length; i++) {
          sum += bins[i];
          count += 1;
        }
        const avg = count ? sum / count / 255 : 0;
        const shaped = Math.min(1, Math.max(0.18, avg * 1.65 + (idx === 2 ? 0.08 : 0.03)));
        return Number(shaped.toFixed(3));
      });
      onLevel(next);
      activeAudioRaf = window.requestAnimationFrame(tick);
    };
    activeAudioRaf = window.requestAnimationFrame(tick);
  } catch {
    // Fallback if createMediaElementSource fails on a given browser
  }

  return () => {
    stopLevelMeter(onLevel);
    if (ctx && ctx.state !== "closed") {
      void ctx.close().catch(() => undefined);
    }
  };
}

/**
 * Cancels any queued or active spoken audio across browser & HTMLAudio players.
 */
export function stopAllVoicePlayback(
  audioElRef?: { current: HTMLAudioElement | null }
): void {
  speakGeneration++;
  ttsAudioQueue = Promise.resolve();
  activeUtterances.clear();
  stopLevelMeter();
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
  if (activeSpeechAudio) {
    activeSpeechAudio.pause();
    activeSpeechAudio = null;
  }
  if (audioElRef?.current) {
    audioElRef.current.pause();
    audioElRef.current = null;
  }
}

/**
 * Preloads browser speech voices and detects whether server neural TTS is active.
 */
export function preloadVoiceSupport(): void {
  if (typeof window === "undefined") return;
  if ("speechSynthesis" in window) {
    window.speechSynthesis.getVoices();
  }
  if (serverTtsMode === "unknown") {
    void fetch("/api/tts")
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { mode?: string } | null) => {
        if (data?.mode === "openai") {
          serverTtsMode = "openai";
        } else if (data?.mode === "edge") {
          serverTtsMode = "edge";
        } else {
          serverTtsMode = "browser";
        }
      })
      .catch(() => {
        serverTtsMode = "browser";
      });
  }
}

/**
 * Plays a distinct spoken sample or live AI turn using OpenAI TTS or local Edge Neural TTS
 * (Hindi, English, and multilingual voices), falling back to browser SpeechSynthesis.
 * Pass `append: true` to queue successive sentences seamlessly without overlap during live streaming.
 */
export async function speakWithVoicePreset(
  text: string,
  voiceStr: string | undefined,
  speed = 1.0,
  callbacks?: {
    language?: string;
    append?: boolean;
    onStart?: () => void;
    onEnd?: () => void;
    onLevel?: (bars: number[]) => void;
    audioElRef?: { current: HTMLAudioElement | null };
  }
): Promise<void> {
  const preset = resolveVoicePreset(voiceStr);
  if (typeof window === "undefined") return;

  const isAppend = Boolean(callbacks?.append);
  const gen = isAppend ? speakGeneration : ++speakGeneration;
  let ended = false;
  let utterRef: SpeechSynthesisUtterance | null = null;
  let cadenceTimer: number | null = null;

  const finishOnce = () => {
    if (cadenceTimer !== null) {
      window.clearInterval(cadenceTimer);
      cadenceTimer = null;
    }
    if (ended || gen !== speakGeneration) return;
    ended = true;
    if (utterRef) {
      activeUtterances.delete(utterRef);
      utterRef = null;
    }
    callbacks?.onLevel?.([0.2, 0.2, 0.2, 0.2, 0.2]);
    callbacks?.onEnd?.();
  };

  if (!isAppend) {
    ttsAudioQueue = Promise.resolve();
    activeUtterances.clear();
    stopLevelMeter(callbacks?.onLevel);
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    if (activeSpeechAudio) {
      activeSpeechAudio.pause();
      activeSpeechAudio = null;
    }
    if (callbacks?.audioElRef?.current) {
      callbacks.audioElRef.current.pause();
      callbacks.audioElRef.current = null;
    }
  }

  const hasDevanagari = /[\u0900-\u097F]/.test(text);
  const resolvedLanguage = hasDevanagari
    ? "hi-IN"
    : callbacks?.language || "en-US";
  const isEnglish = !resolvedLanguage.toLowerCase().startsWith("en")
    ? false
    : !hasDevanagari;
  const hasBrowserVoice =
    typeof window !== "undefined" &&
    "speechSynthesis" in window &&
    window.speechSynthesis.getVoices().length > 0;
  const preferInstantEnglish =
    isEnglish && hasBrowserVoice && serverTtsMode !== "openai";

  // Try server neural TTS for OpenAI, non-English languages (e.g. Hindi), or browsers without local voices
  if (serverTtsMode !== "browser" && !preferInstantEnglish) {
    try {
      const fetchAudio = fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text,
          voiceId: preset.id,
          speed,
          language: resolvedLanguage,
        }),
      });

      const playSequential = async () => {
        const res = await fetchAudio;
        if (gen !== speakGeneration) return false;

        if (res.ok && res.headers.get("content-type")?.includes("audio/")) {
          const providerHeader = res.headers.get("X-TTS-Provider") || "edge";
          serverTtsMode = providerHeader === "openai" ? "openai" : "edge";
          const blob = await res.blob();
          if (gen !== speakGeneration) return false;
          const url = URL.createObjectURL(blob);

          return await new Promise<boolean>((resolve) => {
            const audio = new Audio(url);
            activeSpeechAudio = audio;
            if (callbacks?.audioElRef) callbacks.audioElRef.current = audio;
            let detachAnalyzer: () => void = () => undefined;

            const cleanup = (didPlay: boolean) => {
              detachAnalyzer();
              if (activeSpeechAudio === audio) activeSpeechAudio = null;
              URL.revokeObjectURL(url);
              finishOnce();
              resolve(didPlay);
            };

            audio.onplay = () => {
              if (gen === speakGeneration) {
                callbacks?.onStart?.();
                detachAnalyzer = attachAudioAnalyzer(audio, gen, callbacks?.onLevel);
              }
            };
            audio.onended = () => cleanup(true);
            audio.onerror = () => cleanup(false);

            void audio.play().catch(() => {
              detachAnalyzer();
              URL.revokeObjectURL(url);
              resolve(false);
            });
          });
        }
        return false;
      };

      const nextPlay = ttsAudioQueue.then(playSequential).catch(() => false);
      ttsAudioQueue = nextPlay.then(() => undefined);
      const played = await nextPlay;
      if (played || gen !== speakGeneration) return;
    } catch {
      // Fall through to browser SpeechSynthesis
    }
  }

  if (gen !== speakGeneration) return;

  if (!("speechSynthesis" in window)) {
    finishOnce();
    return;
  }

  const runUtter = () => {
    if (gen !== speakGeneration) return;
    const voices = window.speechSynthesis.getVoices();
    const matched = pickBrowserVoice(voices, preset, resolvedLanguage);
    const utter = new SpeechSynthesisUtterance(text);
    utterRef = utter;
    activeUtterances.add(utter);
    if (matched) utter.voice = matched;
    utter.lang = resolvedLanguage;
    utter.pitch = preset.pitch;
    utter.rate = Math.max(0.6, Math.min(2.0, preset.rate * speed));

    const wordCount = text.trim().split(/\s+/).filter(Boolean).length;
    const maxDurationMs = Math.max(6000, wordCount * 550 + 3000);

    let pollId: number | null = null;
    const cleanupTimers = () => {
      if (pollId !== null) {
        window.clearInterval(pollId);
        pollId = null;
      }
      window.clearTimeout(watchdogId);
    };

    const complete = () => {
      cleanupTimers();
      finishOnce();
    };

    const watchdogId = window.setTimeout(complete, maxDurationMs);

    utter.onstart = () => {
      if (gen === speakGeneration) {
        callbacks?.onStart?.();
        if (callbacks?.onLevel) {
          const t0 = performance.now();
          cadenceTimer = window.setInterval(() => {
            if (gen !== speakGeneration || ended) return;
            const t = (performance.now() - t0) / 130;
            callbacks.onLevel?.([
              0.26 + Math.abs(Math.sin(t * 1.1)) * 0.54,
              0.30 + Math.abs(Math.sin(t * 1.6 + 0.8)) * 0.64,
              0.38 + Math.abs(Math.sin(t * 1.3 + 1.6)) * 0.62,
              0.28 + Math.abs(Math.sin(t * 1.7 + 2.4)) * 0.60,
              0.24 + Math.abs(Math.sin(t * 1.2 + 3.2)) * 0.52,
            ]);
          }, 75);
        }
      }
    };
    utter.onend = complete;
    utter.onerror = complete;

    // Slight delay if cancel() just ran in Chromium so the new utterance is never silently dropped
    window.setTimeout(() => {
      if (ended || gen !== speakGeneration) return;
      window.speechSynthesis.speak(utter);
      if (window.speechSynthesis.paused) {
        window.speechSynthesis.resume();
      }
    }, isAppend ? 0 : 45);

    window.setTimeout(() => {
      if (ended || gen !== speakGeneration) return;
      pollId = window.setInterval(() => {
        if (ended || gen !== speakGeneration) {
          cleanupTimers();
          return;
        }
        if (
          !window.speechSynthesis.speaking &&
          !window.speechSynthesis.pending
        ) {
          complete();
        }
      }, 280);
    }, 900);
  };

  if (window.speechSynthesis.getVoices().length === 0) {
    let fired = false;
    const once = () => {
      if (fired) return;
      fired = true;
      runUtter();
    };
    window.speechSynthesis.addEventListener("voiceschanged", once, { once: true });
    window.setTimeout(once, 250);
  } else {
    runUtter();
  }
}
