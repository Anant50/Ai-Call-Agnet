"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Eye, Keyboard, Mic, MicOff, Send, Square } from "lucide-react";
import {
  AUDIO_WORKLET_PROCESSOR_NAME,
  createPcm16WorkletBlobUrl,
  encodePcm16ToWavBlob,
} from "@/lib/audio-worklet";
import { WebRtcRealtimeClient } from "@/lib/webrtc-realtime";
import {
  preloadVoiceSupport,
  resolveVoicePreset,
  speakWithVoicePreset,
  stopAllVoicePlayback,
} from "@/lib/voices";
import { resolveSpokenLanguage, resolveTranscriptionLanguage } from "@/lib/languages";
import type { Scenario, SessionRecord } from "@/lib/types";

interface SpeechRecEvent {
  resultIndex: number;
  results: ArrayLike<{
    isFinal: boolean;
    0: { transcript: string };
  }>;
}

interface SpeechRec {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((e: SpeechRecEvent) => void) | null;
  onerror: ((e: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

export interface MinimalEmbedPreviewProps {
  scenario: Scenario;
  showHeader?: boolean;
  showChrome?: boolean;
  subtitle?: string;
  pulse?: boolean;
  transcribe?: boolean;
  supportsMic?: boolean;
  autostart?: boolean;
  hidePoweredBy?: boolean;
  buttonStartLabel?: string;
  buttonStopLabel?: string;
  heightClass?: string;
}

const IDLE_BAR_HEIGHTS = [32, 20, 44, 20, 32];

function detectReplySpeechLang(text: string, fallbackLang: string): string {
  if (/[\u0900-\u097F]/.test(text)) return "hi-IN";
  const hiMatches = text.match(
    /\b(namaste|namaskar|aap|aapke|aapko|hum|humare|hamare|ji|haan|nahi|kya|kaise|kitna|bataiye|samjhao|byaj|yojana|dhanyavaad|shukriya|bilkul|chahiye|hai|hain|hoon)\b/gi
  );
  if ((hiMatches?.length ?? 0) >= 2) return "hi-IN";
  return fallbackLang || "en-US";
}

export function MinimalEmbedPreview({
  scenario,
  showHeader = true,
  showChrome = true,
  subtitle = "Preview updates automatically when saved.",
  pulse = true,
  transcribe = true,
  supportsMic = true,
  autostart = false,
  hidePoweredBy = true,
  buttonStartLabel = "Start",
  buttonStopLabel = "End",
  heightClass = "min-h-[265px]",
}: MinimalEmbedPreviewProps) {
  const [active, setActive] = useState(false);
  const [micPaused, setMicPaused] = useState(false);
  const [aiSpeaking, setAiSpeaking] = useState(false);
  const [thinking, setThinking] = useState(false);
  const [barHeights, setBarHeights] = useState<number[]>(IDLE_BAR_HEIGHTS);
  const [caption, setCaption] = useState(scenario.openingLine);
  const [chatLog, setChatLog] = useState<Array<{ id: string; speaker: "user" | "assistant"; text: string }>>([]);
  const [learningVersion, setLearningVersion] = useState<number>(1);
  const [editingMsgId, setEditingMsgId] = useState<string | null>(null);
  const [correctionDraft, setCorrectionDraft] = useState("");
  const [statusLabel, setStatusLabel] = useState<string>("Ready");
  const [transportBadge, setTransportBadge] = useState<string>("Stream");
  const [showTextBox, setShowTextBox] = useState(false);
  const [typedInput, setTypedInput] = useState("");
  const [micUnavailable, setMicUnavailable] = useState(false);
  const chatScrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [chatLog, caption, thinking]);

  const scenarioRef = useRef(scenario);
  useEffect(() => {
    scenarioRef.current = scenario;
  }, [scenario]);

  const activeRef = useRef(false);
  const rtcClientRef = useRef<WebRtcRealtimeClient | null>(null);
  const micPausedRef = useRef(false);
  const aiSpeakingRef = useRef(false);
  const thinkingRef = useRef(false);
  const sendingTurnRef = useRef(false);
  const streamDoneRef = useRef(true);
  const pendingChunksRef = useRef(0);

  const sessionRef = useRef<SessionRecord | null>(null);
  const sessionPromiseRef = useRef<Promise<SessionRecord | null> | null>(null);
  const audioElRef = useRef<HTMLAudioElement | null>(null);

  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const workletNodeRef = useRef<AudioWorkletNode | null>(null);
  const workletBlobUrlRef = useRef<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recRef = useRef<SpeechRec | null>(null);
  const fallbackChunksRef = useRef<Blob[]>([]);

  // Circular pre-speech PCM16 buffer + active utterance PCM16 chunks from AudioWorklet
  const preRollRef = useRef<Int16Array[]>([]);
  const pcmChunksRef = useRef<Int16Array[]>([]);
  const sampleRateRef = useRef<number>(16000);

  const hadSpeechRef = useRef(false);
  const speechStartedAtRef = useRef(0);
  const lastVoiceAtRef = useRef(0);
  const fgFramesRef = useRef(0);
  const bargeInFramesRef = useRef(0);
  const fgUntilRef = useRef(0);
  const noiseFloorRef = useRef(0.012);
  const speechRecWorkedRef = useRef(false);
  const finalBufRef = useRef("");
  const interimBufRef = useRef("");
  const flushingRef = useRef(false);
  const startRecRef = useRef<() => void>(() => undefined);
  const autostartDoneRef = useRef(false);

  useEffect(() => {
    activeRef.current = active;
  }, [active]);
  useEffect(() => {
    micPausedRef.current = micPaused;
  }, [micPaused]);
  useEffect(() => {
    aiSpeakingRef.current = aiSpeaking;
  }, [aiSpeaking]);
  useEffect(() => {
    thinkingRef.current = thinking;
  }, [thinking]);

  const displayedCaption = active
    ? caption
    : scenario.openingLine || "Click Start to test your AI agent live.";

  useEffect(() => {
    preloadVoiceSupport();
    void fetch("/api/tts").catch(() => undefined);
    let mounted = true;
    const pipeline = scenario.aiPipeline || "galaxy";
    fetch(`/api/realtime/session?pipeline=${encodeURIComponent(pipeline)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((meta: { badge?: string; activeBrain?: string; pipeline?: string } | null) => {
        if (!mounted || !meta) return;
        if (meta.badge) {
          setTransportBadge(meta.badge);
        } else if (meta.activeBrain === "gemini-2.5-flash") {
          setTransportBadge("Gemini 2.5");
        } else if (meta.activeBrain === "gpt-4o-mini") {
          setTransportBadge("GPT-4o Mini");
        } else {
          setTransportBadge("Local Ollama");
        }
      })
      .catch(() => undefined);
    fetch(`/api/learning?scenarioId=${encodeURIComponent(scenario.id)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { profile?: { version?: number } } | null) => {
        if (mounted && d?.profile?.version) setLearningVersion(d.profile.version);
      })
      .catch(() => undefined);
    return () => {
      mounted = false;
    };
  }, [scenario.id, scenario.aiPipeline]);

  // ToughTongue-exact 5-bar pulse equation driven by output/voice RMS volume (0..1)
  const applyPulseVolume = useCallback((vol: number, isAi: boolean) => {
    const v = Math.max(0, Math.min(0.45, vol));
    const next = [0, 1, 2, 3, 4].map((idx) => {
      const weight = idx === 2 ? 300 : idx % 2 === 0 ? 200 : 150;
      const sign = idx % 2 === 0 ? 1 : -1;
      const target = Math.round(Math.max(8, Math.min(88, 32 + v * weight * sign)));
      return isAi ? Math.max(10, target) : Math.max(14, Math.round(target * 0.72));
    });
    setBarHeights(next);
  }, []);

  const stopMicHardware = useCallback(() => {
    try {
      recRef.current?.abort();
    } catch {
      // ignore
    }
    recRef.current = null;
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      try {
        mediaRecorderRef.current.onstop = null;
        mediaRecorderRef.current.stop();
      } catch {
        // ignore
      }
    }
    mediaRecorderRef.current = null;

    if (workletNodeRef.current) {
      try {
        workletNodeRef.current.disconnect();
      } catch {
        // ignore
      }
      workletNodeRef.current = null;
    }
    if (workletBlobUrlRef.current) {
      URL.revokeObjectURL(workletBlobUrlRef.current);
      workletBlobUrlRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }
    if (audioCtxRef.current && audioCtxRef.current.state !== "closed") {
      void audioCtxRef.current.close().catch(() => undefined);
    }
    audioCtxRef.current = null;
    pcmChunksRef.current = [];
    preRollRef.current = [];
  }, []);

  const stopUtteranceCapture = useCallback(() => {
    try {
      recRef.current?.abort();
    } catch {
      // ignore
    }
    recRef.current = null;
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      try {
        mediaRecorderRef.current.onstop = null;
        mediaRecorderRef.current.stop();
      } catch {
        // ignore
      }
    }
    mediaRecorderRef.current = null;
    fallbackChunksRef.current = [];
    pcmChunksRef.current = [];
    hadSpeechRef.current = false;
    fgFramesRef.current = 0;
  }, []);

  useEffect(() => {
    return () => {
      rtcClientRef.current?.disconnect();
      rtcClientRef.current = null;
      stopAllVoicePlayback(audioElRef);
      stopMicHardware();
    };
  }, [stopMicHardware]);

  const startCaptureSegment = useCallback(() => {
    if (!activeRef.current || micPausedRef.current || aiSpeakingRef.current) return;
    pcmChunksRef.current = [...preRollRef.current];
    fallbackChunksRef.current = [];
    hadSpeechRef.current = false;
    fgFramesRef.current = 0;
    finalBufRef.current = "";
    interimBufRef.current = "";

    // MediaRecorder stays only as fallback if AudioWorklet didn't initialize
    if (!workletNodeRef.current && mediaStreamRef.current && typeof MediaRecorder !== "undefined") {
      try {
        const mime = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
          ? "audio/webm;codecs=opus"
          : MediaRecorder.isTypeSupported("audio/webm")
            ? "audio/webm"
            : "";
        const recorder = mime
          ? new MediaRecorder(mediaStreamRef.current, { mimeType: mime })
          : new MediaRecorder(mediaStreamRef.current);
        recorder.ondataavailable = (evt) => {
          if (evt.data && evt.data.size > 0) fallbackChunksRef.current.push(evt.data);
        };
        recorder.start(200);
        mediaRecorderRef.current = recorder;
      } catch {
        // ignore
      }
    }
    startRecRef.current();
  }, []);

  const resumeListening = useCallback(() => {
    if (!activeRef.current || micPausedRef.current) return;
    setStatusLabel("Listening...");
    setBarHeights(IDLE_BAR_HEIGHTS);
    window.setTimeout(() => {
      if (activeRef.current && !micPausedRef.current && !aiSpeakingRef.current) {
        startCaptureSegment();
      }
    }, 100);
  }, [startCaptureSegment]);

  const ensureSession = useCallback(async (): Promise<SessionRecord | null> => {
    if (sessionRef.current) return sessionRef.current;
    if (sessionPromiseRef.current) return sessionPromiseRef.current;

    const current = scenarioRef.current;
    const promise = (async () => {
      try {
        // Initialize realtime session + scenario access token cleanly in parallel
        void fetch("/api/public/scenario-access-token", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ scenarioId: current.id }),
        }).catch(() => undefined);
        void fetch("/api/realtime/session", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ scenarioId: current.id, scenarioSnapshot: current }),
        })
          .then((r) => (r.ok ? r.json() : null))
          .then(
            (meta: { transport?: string; activeBrain?: string; pipeline?: string } | null) => {
              if (!meta) return;
              if (meta.transport === "openai-webrtc") {
                setTransportBadge("WebRTC Live");
              } else if (meta.activeBrain === "gemini-2.5-flash") {
                setTransportBadge("Gemini 2.5");
              } else if (meta.activeBrain === "gpt-4o-mini") {
                setTransportBadge("GPT-4o Mini");
              } else {
                setTransportBadge(
                  meta.pipeline === "cascade" ? "Cascade" : "Local Ollama"
                );
              }
            }
          )
          .catch(() => undefined);

        for (let attempt = 0; attempt < 2; attempt++) {
          const res = await fetch("/api/sessions", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              scenarioId: current.id,
              scenarioSnapshot: current,
              channel: "Website",
            }),
          });
          if (res.ok) {
            const data = (await res.json()) as { session: SessionRecord };
            sessionRef.current = data.session;
            return data.session;
          }
          await new Promise((r) => setTimeout(r, 180));
        }
      } catch {
        // ignore
      } finally {
        sessionPromiseRef.current = null;
      }
      return null;
    })();
    sessionPromiseRef.current = promise;
    return promise;
  }, []);

  const sendTurnText = useCallback(
    async (contentRaw: string) => {
      const content = contentRaw.trim();
      if (!content || sendingTurnRef.current) return;

      sendingTurnRef.current = true;
      // Interrupt any active AI speech cleanly so new user message/speech never deadlocks playback
      stopAllVoicePlayback(audioElRef);
      aiSpeakingRef.current = false;
      setAiSpeaking(false);
      setThinking(true);
      setStatusLabel("Thinking...");
      stopUtteranceCapture();

      const userEntryId = `u-${Date.now()}`;
      const aiEntryId = `a-${Date.now() + 1}`;
      setChatLog((prev) => [...prev, { id: userEntryId, speaker: "user", text: content }]);
      setCaption(`You: ${content}`);

      const currentScenario = scenarioRef.current;
      const preset = resolveVoicePreset(currentScenario.voice);
      const langCode = currentScenario.spokenLanguage || "en-US";

      const upsertAiEntry = (replyText: string) => {
        setChatLog((prev) => {
          const exists = prev.some((m) => m.id === aiEntryId);
          if (exists) {
            return prev.map((m) => (m.id === aiEntryId ? { ...m, text: replyText } : m));
          }
          return [...prev, { id: aiEntryId, speaker: "assistant", text: replyText }];
        });
      };

      const activeSession = await ensureSession();
      if (!activeSession) {
        const msg = "Could not start preview session. Please click Start or refresh.";
        upsertAiEntry(msg);
        setCaption(msg);
        setStatusLabel("Ready");
        sendingTurnRef.current = false;
        setThinking(false);
        resumeListening();
        return;
      }

      streamDoneRef.current = false;
      pendingChunksRef.current = 0;
      let queuedAny = false;

      const enqueueSpeech = (sentenceRaw: string) => {
        const cleaned = sentenceRaw.replace(/\[ARTIFACT:[^\]]*\]?/gi, "").trim();
        if (!cleaned || !activeRef.current) return;
        const first = !queuedAny;
        queuedAny = true;
        pendingChunksRef.current += 1;
        aiSpeakingRef.current = true;
        setAiSpeaking(true);
        setStatusLabel("Speaking...");
        if (first) {
          stopUtteranceCapture();
        }

        const replyVoiceLang = detectReplySpeechLang(cleaned, langCode);
        void speakWithVoicePreset(cleaned, preset.id, 1.0, {
          language: replyVoiceLang,
          append: !first,
          audioElRef,
          onStart: () => {
            if (!activeRef.current) return;
            aiSpeakingRef.current = true;
            setAiSpeaking(true);
            setStatusLabel("Speaking...");
          },
          onLevel: (levels) => {
            if (activeRef.current && aiSpeakingRef.current) {
              const avg = levels.reduce((a, b) => a + b, 0) / levels.length;
              applyPulseVolume(Math.max(0.05, (avg - 0.16) * 0.45), true);
            }
          },
          onEnd: () => {
            pendingChunksRef.current = Math.max(0, pendingChunksRef.current - 1);
            if (streamDoneRef.current && pendingChunksRef.current === 0) {
              aiSpeakingRef.current = false;
              setAiSpeaking(false);
              setBarHeights(IDLE_BAR_HEIGHTS);
              resumeListening();
            }
          },
        });
      };

      try {
        const res = await fetch(`/api/sessions/${activeSession.id}/turn?stream=1`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: content }),
        });

        if (res.ok && res.body) {
          const reader = res.body.getReader();
          const decoder = new TextDecoder();
          let buf = "";
          let streamed = "";
          let spokenIdx = 0;
          let finalReplyText = "";
          let streamErr = "";

          while (true) {
            const { value, done } = await reader.read();
            if (done) break;
            buf += decoder.decode(value, { stream: true });
            const lines = buf.split(/\r?\n/);
            buf = lines.pop() ?? "";
            for (const line of lines) {
              if (!line.trim()) continue;
              try {
                const evt = JSON.parse(line) as {
                  type?: string;
                  delta?: string;
                  error?: string;
                  reply?: { text?: string };
                  session?: SessionRecord;
                };
                if (evt.type === "delta" && evt.delta) {
                  streamed += evt.delta;
                  const cleanVisible = streamed.replace(/\[ARTIFACT:[^\]]*\]?/gi, "").trim();
                  if (cleanVisible) {
                    setCaption(cleanVisible);
                    upsertAiEntry(cleanVisible);
                  }

                  let scan = true;
                  while (scan) {
                    const tail = streamed.slice(spokenIdx);
                    const pattern = queuedAny
                      ? /^([\s\S]{10,}?[।.!?])(?=\s|$)/
                      : /^([\s\S]{16,}?[।.!?,;—])(?=\s|$)/;
                    const m = tail.match(pattern);
                    if (m) {
                      spokenIdx += m[1].length;
                      enqueueSpeech(m[1]);
                    } else {
                      scan = false;
                    }
                  }
                } else if (evt.type === "done" && evt.session && evt.reply?.text) {
                  sessionRef.current = evt.session;
                  finalReplyText = evt.reply.text;
                  setCaption(finalReplyText);
                  upsertAiEntry(finalReplyText);
                } else if (evt.type === "error" && evt.error) {
                  streamErr = evt.error;
                }
              } catch {
                // ignore malformed chunk
              }
            }
          }

          streamDoneRef.current = true;

          const resolvedFinal =
            finalReplyText ||
            streamed.replace(/\[ARTIFACT:[^\]]*\]?/gi, "").trim();

          if (!resolvedFinal) {
            const recovery =
              streamErr ||
              "Sorry, I missed that for a moment. Could you please repeat or rephrase?";
            upsertAiEntry(recovery);
            setCaption(recovery);
            enqueueSpeech(recovery);
            return;
          }

          if (!queuedAny) {
            enqueueSpeech(resolvedFinal);
          } else {
            const tail = streamed
              .slice(spokenIdx)
              .replace(/\[ARTIFACT:[^\]]*\]?/gi, "")
              .trim();
            if (tail) {
              enqueueSpeech(tail);
            } else if (pendingChunksRef.current === 0) {
              aiSpeakingRef.current = false;
              setAiSpeaking(false);
              resumeListening();
            }
          }
          return;
        }

        const fallbackMsg = "Connection interrupted—please try your message again.";
        upsertAiEntry(fallbackMsg);
        setCaption(fallbackMsg);
        setStatusLabel("Listening...");
        resumeListening();
      } catch {
        const fallbackMsg = "Network issue reaching AI agent—please send again.";
        upsertAiEntry(fallbackMsg);
        setCaption(fallbackMsg);
        setStatusLabel("Listening...");
        resumeListening();
      } finally {
        streamDoneRef.current = true;
        sendingTurnRef.current = false;
        setThinking(false);
      }
    },
    [applyPulseVolume, ensureSession, resumeListening, stopUtteranceCapture]
  );

  const transcribeAudioBlob = useCallback(async (blob: Blob, filename: string) => {
    if (blob.size < 400) return "";
    setStatusLabel("Transcribing...");
    try {
      const current = scenarioRef.current;
      const tLang = resolveTranscriptionLanguage(
        current.transcriptionLanguage,
        current.spokenLanguage
      );
      const fd = new FormData();
      fd.append("audio", blob, filename);
      if (tLang.whisperCode) fd.append("language", tLang.whisperCode);
      fd.append("prompt", `${current.title}. ${current.personaName}.`);
      const res = await fetch("/api/stt", { method: "POST", body: fd });
      if (res.ok) {
        const data = (await res.json()) as { text?: string };
        const txt = data.text?.trim() ?? "";
        return /^[\s.,!?'"-]+$/.test(txt) ? "" : txt;
      }
    } catch {
      // ignore
    }
    return "";
  }, []);

  const flushSpeech = useCallback(async () => {
    if (flushingRef.current || !activeRef.current || micPausedRef.current || aiSpeakingRef.current) {
      return;
    }
    flushingRef.current = true;
    hadSpeechRef.current = false;

    try {
      const browserPhrase = `${finalBufRef.current} ${interimBufRef.current}`
        .replace(/\s+/g, " ")
        .trim();
      finalBufRef.current = "";
      interimBufRef.current = "";

      // Instant 0ms fast-path when foreground-gated SpeechRecognition captured words
      if (browserPhrase.length >= 2 && speechRecWorkedRef.current) {
        stopUtteranceCapture();
        setCaption(`You: ${browserPhrase}`);
        await sendTurnText(browserPhrase);
        return;
      }

      const pcm = pcmChunksRef.current.slice();
      pcmChunksRef.current = [];
      let transcript = "";

      if (pcm.length > 0) {
        // Zero-lag synchronous WAV encode (<1ms) directly from AudioWorklet PCM16 frames
        const wavBlob = encodePcm16ToWavBlob(pcm, sampleRateRef.current);
        transcript = (await transcribeAudioBlob(wavBlob, "speech.wav")) || browserPhrase;
      } else {
        const mr = mediaRecorderRef.current;
        mediaRecorderRef.current = null;
        const chunks = await new Promise<Blob[]>((resolve) => {
          if (!mr || mr.state === "inactive") {
            resolve(fallbackChunksRef.current.slice());
            return;
          }
          let settled = false;
          const done = () => {
            if (settled) return;
            settled = true;
            resolve(fallbackChunksRef.current.slice());
          };
          mr.onstop = done;
          try {
            mr.requestData();
            mr.stop();
          } catch {
            done();
          }
          window.setTimeout(done, 150);
        });
        fallbackChunksRef.current = [];
        if (chunks.length) {
          const webmBlob = new Blob(chunks, { type: chunks[0].type || "audio/webm" });
          transcript = (await transcribeAudioBlob(webmBlob, "speech.webm")) || browserPhrase;
        }
      }

      if (transcript && activeRef.current) {
        setCaption(`You: ${transcript}`);
        await sendTurnText(transcript);
      } else if (activeRef.current && !micPausedRef.current && !aiSpeakingRef.current) {
        resumeListening();
      }
    } finally {
      flushingRef.current = false;
    }
  }, [resumeListening, sendTurnText, stopUtteranceCapture, transcribeAudioBlob]);

  const initMicLoop = useCallback(async () => {
    if (!supportsMic) return;
    if (!navigator.mediaDevices?.getUserMedia) {
      setMicUnavailable(true);
      setShowTextBox(true);
      setStatusLabel("Type below (no mic detected)");
      return;
    }

    try {
      const strictFocus = scenarioRef.current.noiseCancellation !== false;
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: strictFocus,
          autoGainControl: false,
          channelCount: 1,
        },
      });
      if (!activeRef.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      mediaStreamRef.current = stream;

      const win = window as unknown as {
        SpeechRecognition?: new () => SpeechRec;
        webkitSpeechRecognition?: new () => SpeechRec;
      };
      const RecCtor = win.SpeechRecognition || win.webkitSpeechRecognition;

      startRecRef.current = () => {
        if (!RecCtor || !activeRef.current || micPausedRef.current || aiSpeakingRef.current) return;
        try {
          recRef.current?.abort();
        } catch {
          // ignore
        }
        const r = new RecCtor();
        const tLang = resolveTranscriptionLanguage(
          scenarioRef.current.transcriptionLanguage,
          scenarioRef.current.spokenLanguage
        );
        r.lang = tLang.speechRecLang || "en-US";
        r.interimResults = true;
        r.continuous = true;
        r.onresult = (event) => {
          if (aiSpeakingRef.current || thinkingRef.current || micPausedRef.current) return;
          if (scenarioRef.current.noiseCancellation !== false && performance.now() > fgUntilRef.current) {
            return;
          }
          let finalized = "";
          let interim = "";
          for (let i = event.resultIndex; i < event.results.length; i++) {
            const res = event.results[i];
            if (res.isFinal) finalized += res[0].transcript + " ";
            else interim += res[0].transcript + " ";
          }
          if (finalized.trim() || interim.trim()) {
            speechRecWorkedRef.current = true;
            hadSpeechRef.current = true;
            lastVoiceAtRef.current = performance.now();
          }
          if (finalized.trim()) {
            finalBufRef.current = `${finalBufRef.current} ${finalized}`.trim();
          }
          interimBufRef.current = interim.trim();
          if (interimBufRef.current) {
            setCaption(`You: ${finalBufRef.current ? `${finalBufRef.current} ` : ""}${interimBufRef.current}`);
          }
        };
        r.onerror = () => undefined;
        r.onend = () => {
          if (
            activeRef.current &&
            !micPausedRef.current &&
            !aiSpeakingRef.current &&
            !flushingRef.current &&
            recRef.current === r
          ) {
            window.setTimeout(() => {
              if (activeRef.current && !micPausedRef.current && !aiSpeakingRef.current) {
                try {
                  r.start();
                } catch {
                  // ignore
                }
              }
            }, 120);
          }
        };
        recRef.current = r;
        try {
          r.start();
        } catch {
          // ignore
        }
      };

      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      let ctx: AudioContext;
      try {
        ctx = new AudioCtx({ sampleRate: 16000 });
      } catch {
        ctx = new AudioCtx();
      }
      if (ctx.state === "suspended") await ctx.resume();
      audioCtxRef.current = ctx;
      sampleRateRef.current = ctx.sampleRate;

      const src = ctx.createMediaStreamSource(stream);
      const hp = ctx.createBiquadFilter();
      hp.type = "highpass";
      hp.frequency.value = 110;
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 3800;

      src.connect(hp);
      hp.connect(lp);

      if (ctx.audioWorklet) {
        const blobUrl = createPcm16WorkletBlobUrl(1600);
        workletBlobUrlRef.current = blobUrl;
        await ctx.audioWorklet.addModule(blobUrl);
        const node = new AudioWorkletNode(ctx, AUDIO_WORKLET_PROCESSOR_NAME);
        workletNodeRef.current = node;
        lp.connect(node);

        node.port.onmessage = (evt: MessageEvent<{ event?: string; data?: { pcm16?: ArrayBuffer; avgVolume?: number } }>) => {
          if (!activeRef.current || evt.data?.event !== "chunk" || !evt.data.data?.pcm16) return;
          const pcm = new Int16Array(evt.data.data.pcm16);
          const avgVol = evt.data.data.avgVolume ?? 0;
          const now = performance.now();

          // Keep rolling 300ms pre-roll so the opening syllable is never clipped
          preRollRef.current.push(pcm);
          if (preRollRef.current.length > 3) preRollRef.current.shift();

          if (micPausedRef.current) return;

          const strict = scenarioRef.current.noiseCancellation !== false;
          const voiceThreshold = strict
            ? Math.max(0.022, noiseFloorRef.current * 2.5 + 0.008)
            : Math.max(0.014, noiseFloorRef.current * 1.9 + 0.005);

          // Barge-in interruption: user clearly talks over AI -> interrupt TTS & listen
          if (aiSpeakingRef.current) {
            if (avgVol > Math.max(0.055, voiceThreshold * 2.1)) {
              bargeInFramesRef.current += 1;
              if (bargeInFramesRef.current >= 3) {
                bargeInFramesRef.current = 0;
                stopAllVoicePlayback(audioElRef);
                aiSpeakingRef.current = false;
                setAiSpeaking(false);
                hadSpeechRef.current = true;
                speechStartedAtRef.current = now;
                lastVoiceAtRef.current = now;
                pcmChunksRef.current = [...preRollRef.current];
                setStatusLabel("Hearing you...");
                startRecRef.current();
              }
            } else {
              bargeInFramesRef.current = Math.max(0, bargeInFramesRef.current - 1);
            }
            return;
          }

          if (thinkingRef.current || flushingRef.current) return;

          if (avgVol < voiceThreshold) {
            noiseFloorRef.current = noiseFloorRef.current * 0.94 + Math.min(avgVol, 0.04) * 0.06;
          }

          if (avgVol > voiceThreshold) {
            fgFramesRef.current += 1;
            fgUntilRef.current = now + 1100;
            if (!hadSpeechRef.current && fgFramesRef.current >= 2) {
              hadSpeechRef.current = true;
              speechStartedAtRef.current = now;
              pcmChunksRef.current = [...preRollRef.current];
              setStatusLabel("Hearing you...");
            } else if (hadSpeechRef.current) {
              pcmChunksRef.current.push(pcm);
            }
            lastVoiceAtRef.current = now;
          } else {
            fgFramesRef.current = Math.max(0, fgFramesRef.current - 1);
            if (hadSpeechRef.current) {
              pcmChunksRef.current.push(pcm);
              if (pcmChunksRef.current.length > 220) pcmChunksRef.current.shift();
              if (
                now - speechStartedAtRef.current > 240 &&
                now - lastVoiceAtRef.current > 380
              ) {
                void flushSpeech();
              }
            }
          }

          applyPulseVolume(avgVol * 1.4, false);
        };
      }

      if (!aiSpeakingRef.current && scenarioRef.current.userSpeaksFirst) {
        resumeListening();
      }
    } catch {
      setMicUnavailable(true);
      setShowTextBox(true);
      setStatusLabel("Mic blocked — use text below");
    }
  }, [applyPulseVolume, flushSpeech, resumeListening, supportsMic]);

  const handleStart = useCallback(async () => {
    preloadVoiceSupport();
    sessionRef.current = null;
    sessionPromiseRef.current = null;
    rtcClientRef.current?.disconnect();
    rtcClientRef.current = null;

    activeRef.current = true;
    micPausedRef.current = false;
    sendingTurnRef.current = false;
    setActive(true);
    setMicPaused(false);
    setChatLog([]);

    const current = scenarioRef.current;
    const preset = resolveVoicePreset(current.voice);
    const contextLang = detectReplySpeechLang(
      `${current.openingLine || ""} ${current.systemPrompt || ""} ${current.description || ""}`,
      current.spokenLanguage || "en-US"
    );
    const isHindiFallback = contextLang === "hi-IN";
    const speakerTitle = current.personaName?.trim() || (isHindiFallback ? "Priya Sharma" : preset.name);
    const opening =
      (current.openingLine?.trim() && !/alex mercer|ready whenever you are/i.test(current.openingLine)
        ? current.openingLine.trim()
        : "") ||
      (isHindiFallback
        ? `Namaste ji! Main ${speakerTitle} bol rahi hoon. Main aapki kaise madad kar sakti hoon?`
        : `Hello! This is ${speakerTitle}. How can I help you today?`);
    const langCode = detectReplySpeechLang(opening, contextLang);

    // Try native WebRTC Audio-to-Audio when Ocean pipeline & OpenAI key are active
    if (current.aiPipeline === "ocean") {
      try {
        const rtRes = await fetch("/api/realtime/session", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ scenarioId: current.id, scenarioSnapshot: current }),
        });
        if (rtRes.ok && activeRef.current) {
          const rtData = (await rtRes.json()) as {
            transport?: string;
            ephemeralKey?: string;
            model?: string;
          };
          if (rtData.transport === "openai-webrtc" && rtData.ephemeralKey) {
            setTransportBadge("WebRTC Live");
            setStatusLabel("Connecting WebRTC...");
            const client = new WebRtcRealtimeClient();
            rtcClientRef.current = client;
            await client.connect({
              ephemeralKey: rtData.ephemeralKey,
              model: rtData.model,
              openingLine: opening,
              userSpeaksFirst: current.userSpeaksFirst,
              onStatus: (st) => setStatusLabel(st),
              onUserTranscript: (txt) => setCaption(`You: ${txt}`),
              onAssistantDelta: (delta) => {
                aiSpeakingRef.current = true;
                setAiSpeaking(true);
                setCaption(delta);
              },
              onAssistantDone: (finalText) => {
                aiSpeakingRef.current = false;
                setAiSpeaking(false);
                setCaption(finalText);
              },
              onAudioLevel: (vol, isAi) => applyPulseVolume(vol, isAi),
              onError: () => setStatusLabel("WebRTC error — check API key"),
            });
            void ensureSession();
            return;
          }
        }
      } catch {
        rtcClientRef.current?.disconnect();
        rtcClientRef.current = null;
      }
    }

    void ensureSession();

    if (!current.userSpeaksFirst) {
      aiSpeakingRef.current = true;
      setAiSpeaking(true);
      setCaption(opening);
      setChatLog([{ id: "open-0", speaker: "assistant", text: opening }]);
      setStatusLabel("Speaking...");

      void speakWithVoicePreset(opening, preset.id, 1.0, {
        language: langCode,
        audioElRef,
        onStart: () => {
          if (!activeRef.current) return;
          aiSpeakingRef.current = true;
          setAiSpeaking(true);
          setStatusLabel("Speaking...");
        },
        onLevel: (levels) => {
          if (activeRef.current && aiSpeakingRef.current) {
            const avg = levels.reduce((a, b) => a + b, 0) / levels.length;
            applyPulseVolume(Math.max(0.05, (avg - 0.16) * 0.45), true);
          }
        },
        onEnd: () => {
          aiSpeakingRef.current = false;
          setAiSpeaking(false);
          setBarHeights(IDLE_BAR_HEIGHTS);
          if (activeRef.current) {
            resumeListening();
          }
        },
      });
    } else {
      setStatusLabel("Listening...");
    }

    void initMicLoop();
  }, [applyPulseVolume, ensureSession, initMicLoop, resumeListening]);

  useEffect(() => {
    if (autostart && !autostartDoneRef.current) {
      autostartDoneRef.current = true;
      const t = window.setTimeout(() => void handleStart(), 250);
      return () => window.clearTimeout(t);
    }
  }, [autostart, handleStart]);

  const handleEnd = () => {
    activeRef.current = false;
    aiSpeakingRef.current = false;
    thinkingRef.current = false;
    sendingTurnRef.current = false;
    setActive(false);
    setAiSpeaking(false);
    setThinking(false);
    setMicPaused(false);
    setBarHeights(IDLE_BAR_HEIGHTS);
    setStatusLabel("Ready");
    rtcClientRef.current?.disconnect();
    rtcClientRef.current = null;
    stopAllVoicePlayback(audioElRef);
    stopMicHardware();

    if (sessionRef.current?.id) {
      const endedId = sessionRef.current.id;
      void fetch("/api/learning", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "learn_session", sessionId: endedId }),
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((d: { profile?: { version?: number } } | null) => {
          if (d?.profile?.version) setLearningVersion(d.profile.version);
        })
        .catch(() => undefined);
    }
  };

  const handleToggleMic = () => {
    if (!active) {
      void handleStart();
      return;
    }
    const next = !micPaused;
    micPausedRef.current = next;
    setMicPaused(next);
    if (rtcClientRef.current) {
      rtcClientRef.current.setMuted(next);
      setStatusLabel(next ? "Mic muted" : "Listening (WebRTC Live)...");
      if (next) setBarHeights(IDLE_BAR_HEIGHTS);
      return;
    }
    if (next) {
      stopUtteranceCapture();
      setStatusLabel("Mic muted");
      setBarHeights(IDLE_BAR_HEIGHTS);
    } else if (!aiSpeakingRef.current) {
      resumeListening();
    }
  };

  const langMeta = resolveSpokenLanguage(scenario.spokenLanguage);
  const presetMeta = resolveVoicePreset(scenario.voice);

  return (
    <div className="space-y-3">
      {showHeader && (
        <div>
          <div className="flex items-center gap-2 text-base font-bold text-zinc-950 dark:text-zinc-50">
            <Eye className="h-4 w-4 text-sky-500" />
            <span>Live Preview</span>
          </div>
          <p className="mt-1 text-xs text-zinc-500">{subtitle}</p>
        </div>
      )}

      <div className="overflow-hidden rounded-xl border border-zinc-200 bg-[#090b0f] shadow-lg dark:border-zinc-800">
        {showChrome && (
          <div className="flex items-center justify-between border-b border-zinc-800/90 bg-[#0f1116] px-3.5 py-2.5">
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[#ff5f57]" />
                <span className="h-2.5 w-2.5 rounded-full bg-[#febc2e]" />
                <span className="h-2.5 w-2.5 rounded-full bg-[#28c840]" />
              </div>
              <span className="font-mono text-[11px] font-medium text-zinc-300">
                Minimal Embed
              </span>
            </div>
            <div className="flex items-center gap-2 font-mono text-[10px] text-zinc-400">
              <span
                title="Self-learning AI memory version (auto-improves from every call & correction)"
                className="rounded border border-violet-500/30 bg-violet-500/10 px-2 py-0.5 text-violet-300"
              >
                Self-Learn v{learningVersion}
              </span>
              <span className="rounded border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-emerald-400">
                {transportBadge}
              </span>
              <span className="rounded border border-zinc-800 bg-zinc-900/90 px-2 py-0.5 text-sky-400">
                {langMeta.label}
              </span>
              <span className="hidden text-zinc-500 sm:inline">{presetMeta.name}</span>
            </div>
          </div>
        )}

        {/* Grid Visualizer + Live Caption Canvas */}
        <div
          className={`relative flex ${heightClass} flex-col items-center justify-between px-4 py-6`}
          style={{
            backgroundColor: "#07090c",
            backgroundImage:
              "linear-gradient(to right, rgba(255,255,255,0.035) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.035) 1px, transparent 1px)",
            backgroundSize: "30px 30px",
          }}
        >
          <div className="flex w-full items-center justify-between gap-2 font-mono text-[10px]">
            {!showChrome ? (
              <div className="flex items-center gap-1.5">
                <span
                  title="Self-learning AI memory version (auto-improves from every call & correction)"
                  className="rounded border border-violet-500/30 bg-violet-500/10 px-2 py-0.5 text-violet-300"
                >
                  Self-Learn v{learningVersion}
                </span>
                <span
                  className={`rounded border px-2 py-0.5 ${
                    transportBadge === "Gemini 2.5" || transportBadge === "WebRTC Live"
                      ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
                      : transportBadge === "GPT-4o Mini"
                        ? "border-sky-500/30 bg-sky-500/10 text-sky-400"
                        : "border-amber-500/30 bg-amber-500/10 text-amber-300"
                  }`}
                >
                  {transportBadge}
                </span>
              </div>
            ) : (
              <span />
            )}
            <div className="flex items-center gap-2 rounded-full border border-zinc-800/80 bg-[#0f1217]/90 px-2.5 py-0.5 text-zinc-400">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  aiSpeaking
                    ? "animate-pulse bg-sky-400"
                    : thinking
                      ? "animate-pulse bg-amber-400"
                      : active && !micPaused
                        ? "bg-emerald-400"
                        : "bg-zinc-500"
                }`}
              />
              <span>{statusLabel}</span>
            </div>
          </div>

          {pulse && (
            <div
              className="my-5 flex h-24 items-center justify-center gap-3"
              aria-label="Live voice waveform"
            >
              {barHeights.map((h, idx) => (
                <span
                  key={idx}
                  style={{
                    height: `${h}px`,
                    transform: `scaleY(${active ? 1 : 0.9})`,
                  }}
                  className={`w-4 min-h-[10px] rounded-full transition-all duration-100 ease-out ${
                    aiSpeaking
                      ? "bg-white shadow-[0_0_16px_rgba(255,255,255,0.45)]"
                      : "bg-zinc-100/95"
                  }`}
                />
              ))}
            </div>
          )}

          {transcribe && (
            <div
              ref={chatScrollRef}
              className="max-h-32 w-full space-y-1.5 overflow-y-auto rounded-lg border border-zinc-700/75 bg-[#0f1217]/95 px-3.5 py-2.5 text-left font-mono text-[11.5px] leading-relaxed text-zinc-100 shadow-inner"
            >
              {chatLog.length > 0 ? (
                chatLog.map((msg, mIdx) => {
                  const prevUserText =
                    chatLog
                      .slice(0, mIdx)
                      .reverse()
                      .find((m) => m.speaker === "user")?.text ?? "";
                  return (
                    <div key={msg.id} className="space-y-1">
                      <p
                        className={
                          msg.speaker === "user" ? "text-sky-300" : "text-zinc-100"
                        }
                      >
                        <span className="font-semibold text-zinc-400">
                          {msg.speaker === "user"
                            ? "You: "
                            : `${scenario.personaName?.trim() || presetMeta.name}: `}
                        </span>
                        {msg.text}
                        {msg.speaker === "assistant" && msg.id !== "open-0" && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingMsgId(editingMsgId === msg.id ? null : msg.id);
                              setCorrectionDraft("");
                            }}
                            className="ml-2 rounded border border-zinc-700 px-1.5 py-0.5 text-[9.5px] text-zinc-400 hover:border-violet-500 hover:text-violet-300"
                          >
                            Teach Fix
                          </button>
                        )}
                      </p>
                      {editingMsgId === msg.id && (
                        <div className="flex items-center gap-1.5 pl-2">
                          <input
                            type="text"
                            value={correctionDraft}
                            onChange={(e) => setCorrectionDraft(e.target.value)}
                            placeholder="Write ideal reply so AI learns & never repeats mistake..."
                            className="flex-1 rounded border border-violet-500/40 bg-[#080a0d] px-2 py-1 text-[10.5px] text-zinc-100 outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const better = correctionDraft.trim();
                              if (!better) return;
                              setEditingMsgId(null);
                              setCorrectionDraft("");
                              setChatLog((prev) =>
                                prev.map((m) => (m.id === msg.id ? { ...m, text: better } : m))
                              );
                              void fetch("/api/learning", {
                                method: "POST",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({
                                  action: "correct",
                                  scenarioId: scenario.id,
                                  userMessage: prevUserText,
                                  badReply: msg.text,
                                  betterReply: better,
                                }),
                              })
                                .then((r) => (r.ok ? r.json() : null))
                                .then((d: { profile?: { version?: number } } | null) => {
                                  if (d?.profile?.version) setLearningVersion(d.profile.version);
                                  setStatusLabel("Learned fix!");
                                })
                                .catch(() => undefined);
                            }}
                            className="rounded bg-violet-600 px-2 py-1 text-[10px] font-semibold text-white hover:bg-violet-500"
                          >
                            Save Lesson
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })
              ) : (
                <p className="line-clamp-3">{displayedCaption}</p>
              )}
              {thinking && (
                <p className="text-[10.5px] text-amber-300 animate-pulse">
                  {scenario.personaName?.trim() || presetMeta.name} is thinking...
                </p>
              )}
            </div>
          )}
        </div>

        {/* Bottom Call Controls matching Minimal Embed UI */}
        <div className="border-t border-zinc-800/80 bg-[#0d1015] px-4 py-3">
          <div className="flex items-center justify-center gap-3">
            {supportsMic && (
              <button
                type="button"
                onClick={handleToggleMic}
                title={micPaused ? "Unmute mic" : "Mute / activate mic"}
                className={`flex h-9 w-9 items-center justify-center rounded-full text-white shadow-sm transition ${
                  active && micPaused
                    ? "bg-zinc-700 hover:bg-zinc-600"
                    : "bg-[#ff3b1f] hover:bg-[#e03319]"
                }`}
              >
                {active && micPaused ? (
                  <MicOff className="h-4 w-4" />
                ) : (
                  <Mic className="h-4 w-4" />
                )}
              </button>
            )}

            {active ? (
              <button
                type="button"
                onClick={handleEnd}
                className="inline-flex h-9 items-center gap-2 rounded-xl border border-blue-500/40 bg-[#1e3a8a] px-6 font-mono text-xs font-semibold text-white shadow-sm transition hover:bg-[#1d4ed8]"
              >
                <span>{buttonStopLabel}</span>
                <Square className="h-3.5 w-3.5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void handleStart()}
                className="inline-flex h-9 items-center gap-2 rounded-xl bg-[#0070f3] px-6 font-mono text-xs font-semibold text-white shadow-sm transition hover:bg-[#005cc5]"
              >
                <span>{buttonStartLabel}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowTextBox((p) => !p)}
              title="Toggle quick text input"
              className={`flex h-9 w-9 items-center justify-center rounded-full border transition ${
                showTextBox
                  ? "border-sky-500 bg-sky-500/15 text-sky-400"
                  : "border-zinc-700 text-zinc-400 hover:border-zinc-500 hover:text-zinc-200"
              }`}
            >
              <Keyboard className="h-4 w-4" />
            </button>
          </div>

          {showTextBox && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!typedInput.trim()) return;
                if (!activeRef.current) {
                  activeRef.current = true;
                  setActive(true);
                }
                const txt = typedInput;
                setTypedInput("");
                setCaption(`You: ${txt}`);
                if (rtcClientRef.current) {
                  rtcClientRef.current.sendUserText(txt);
                } else {
                  void sendTurnText(txt);
                }
              }}
              className="mt-2.5 flex items-center gap-2"
            >
              <input
                type="text"
                value={typedInput}
                onChange={(e) => setTypedInput(e.target.value)}
                placeholder={
                  micUnavailable
                    ? `Type in ${langMeta.label}...`
                    : `Optional text turn (${langMeta.label})...`
                }
                className="flex-1 rounded-lg border border-zinc-700 bg-[#080a0d] px-3 py-1.5 font-mono text-xs text-zinc-100 outline-none focus:border-sky-500"
              />
              <button
                type="submit"
                disabled={thinking || !typedInput.trim()}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#0070f3] text-white hover:bg-[#005cc5] disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" />
              </button>
            </form>
          )}

          {!hidePoweredBy && (
            <div className="mt-2 text-right font-mono text-[10px] text-zinc-500">
              powered by <span className="text-sky-400">Voxdeskk AI</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
