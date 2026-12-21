"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Lightbulb,
  Mic,
  MicOff,
  Monitor,
  PhoneCall,
  PhoneOff,
  Presentation,
  Send,
  Sparkles,
  Video,
  VideoOff,
  Volume2,
  VolumeX,
} from "lucide-react";
import { AvatarBadge } from "./AvatarBadge";
import { useApp } from "./AppContext";
import {
  VOICE_PRESETS,
  preloadVoiceSupport,
  resolveVoicePreset,
  speakWithVoicePreset,
  stopAllVoicePlayback,
} from "@/lib/voices";
import { resolveTranscriptionLanguage } from "@/lib/languages";
import type {
  ChannelType,
  Scenario,
  SessionRecord,
  SlideArtifact,
  TranscriptTurn,
} from "@/lib/types";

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

interface LiveConversationPlayerProps {
  scenario: Scenario;
  channel?: ChannelType;
  embedded?: boolean;
  onSessionCompleted?: (session: SessionRecord) => void;
  headerExtra?: React.ReactNode;
}

export function LiveConversationPlayer({
  scenario,
  channel = "Web",
  embedded = false,
  onSessionCompleted,
  headerExtra,
}: LiveConversationPlayerProps) {
  const { user, language, showToast, refreshUser } = useApp();

  const [session, setSession] = useState<SessionRecord | null>(null);
  const [turns, setTurns] = useState<TranscriptTurn[]>([]);
  const [artifacts, setArtifacts] = useState<SlideArtifact[]>([]);
  const [conductorHints, setConductorHints] = useState<string[]>([]);
  const [input, setInput] = useState("");
  const [interimText, setInterimText] = useState("");
  const [streamingReply, setStreamingReply] = useState("");
  const [transcribing, setTranscribing] = useState(false);
  const [sending, setSending] = useState(false);
  const [evaluating, setEvaluating] = useState(false);

  const [listening, setListening] = useState(false);
  const [handsFree, setHandsFree] = useState(false);
  const [micPaused, setMicPaused] = useState(false);
  const [aiSpeaking, setAiSpeaking] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  const [micStatus, setMicStatus] = useState<string>(
    "Click Start for automatic hands-free conversation"
  );
  const [micLevels, setMicLevels] = useState<number[]>([0.2, 0.2, 0.2, 0.2, 0.2, 0.2, 0.2]);

  const [ttsEnabled, setTtsEnabled] = useState(true);
  const [speed, setSpeed] = useState(1.0);
  const [activeVoice, setActiveVoice] = useState(() => resolveVoicePreset(scenario.voice).id);
  const [voiceFocusMode, setVoiceFocusMode] = useState<"strict" | "sensitive">(() =>
    scenario.noiseCancellation === false ? "sensitive" : "strict"
  );
  const [cameraOn, setCameraOn] = useState(false);
  const [screenOn, setScreenOn] = useState(false);
  const [rightTab, setRightTab] = useState<"rubric" | "slides">("rubric");
  const [elapsed, setElapsed] = useState(0);

  const recRef = useRef<SpeechRec | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const recorderStreamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const silenceTimerRef = useRef<number | null>(null);
  const hadSpeechRef = useRef(false);
  const speechRecWorkedRef = useRef(false);
  const finalBufferRef = useRef<string>("");
  const interimBufferRef = useRef<string>("");
  const speechStartedAtRef = useRef<number>(0);
  const lastVoiceAtRef = useRef<number>(0);
  const foregroundFramesRef = useRef<number>(0);
  const foregroundActiveUntilRef = useRef<number>(0);
  const noiseFloorRef = useRef<number>(2.5);
  const flushingRef = useRef(false);
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const cameraStreamRef = useRef<MediaStream | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const cameraVideoRef = useRef<HTMLVideoElement | null>(null);
  const screenVideoRef = useRef<HTMLVideoElement | null>(null);
  const sessionRef = useRef<SessionRecord | null>(null);
  const sessionPromiseRef = useRef<Promise<SessionRecord | null> | null>(null);

  const handsFreeRef = useRef(false);
  const micPausedRef = useRef(false);
  const aiSpeakingRef = useRef(false);
  const sendingRef = useRef(false);
  const transcribingRef = useRef(false);
  const streamDoneRef = useRef(true);
  const pendingSpeechChunksRef = useRef(0);
  const activeVoiceRef = useRef(activeVoice);
  const voiceFocusModeRef = useRef(voiceFocusMode);
  const speedRef = useRef(speed);
  const ttsEnabledRef = useRef(ttsEnabled);
  const startSpeechRecRef = useRef<() => void>(() => undefined);

  useEffect(() => {
    sessionRef.current = session;
  }, [session]);
  useEffect(() => {
    handsFreeRef.current = handsFree;
  }, [handsFree]);
  useEffect(() => {
    voiceFocusModeRef.current = voiceFocusMode;
  }, [voiceFocusMode]);
  useEffect(() => {
    micPausedRef.current = micPaused;
  }, [micPaused]);
  useEffect(() => {
    aiSpeakingRef.current = aiSpeaking;
  }, [aiSpeaking]);
  useEffect(() => {
    sendingRef.current = sending;
  }, [sending]);
  useEffect(() => {
    transcribingRef.current = transcribing;
  }, [transcribing]);
  useEffect(() => {
    activeVoiceRef.current = activeVoice;
  }, [activeVoice]);
  useEffect(() => {
    speedRef.current = speed;
  }, [speed]);
  useEffect(() => {
    ttsEnabledRef.current = ttsEnabled;
  }, [ttsEnabled]);

  const stopRecorderOnly = useCallback(() => {
    if (silenceTimerRef.current) {
      window.clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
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
    recordedChunksRef.current = [];
    hadSpeechRef.current = false;
    speechStartedAtRef.current = 0;
    lastVoiceAtRef.current = 0;
    foregroundFramesRef.current = 0;
    foregroundActiveUntilRef.current = 0;
    finalBufferRef.current = "";
    interimBufferRef.current = "";
    setInterimText("");
  }, []);

  const startFreshRecorder = useCallback((stream: MediaStream) => {
    if (typeof MediaRecorder === "undefined") return;
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      try {
        mediaRecorderRef.current.onstop = null;
        mediaRecorderRef.current.stop();
      } catch {
        // ignore
      }
    }
    recordedChunksRef.current = [];
    hadSpeechRef.current = false;
    try {
      const mr = new MediaRecorder(stream);
      mr.ondataavailable = (e) => {
        if (e.data.size > 0) {
          recordedChunksRef.current.push(e.data);
        }
      };
      mr.start(250);
      mediaRecorderRef.current = mr;
    } catch {
      // ignore
    }
  }, []);

  const resumeListeningLoop = useCallback(() => {
    if (!handsFreeRef.current || micPausedRef.current || !mediaStreamRef.current) {
      return;
    }
    if (
      aiSpeakingRef.current ||
      sendingRef.current ||
      transcribingRef.current ||
      flushingRef.current
    ) {
      return;
    }
    hadSpeechRef.current = false;
    speechStartedAtRef.current = 0;
    lastVoiceAtRef.current = 0;
    foregroundFramesRef.current = 0;
    foregroundActiveUntilRef.current = 0;
    finalBufferRef.current = "";
    interimBufferRef.current = "";
    setInterimText("");
    startFreshRecorder(recorderStreamRef.current ?? mediaStreamRef.current);
    startSpeechRecRef.current();
    setListening(true);
    setMicStatus(
      voiceFocusModeRef.current === "strict"
        ? "Listening (Foreground Focus) — background noise filtered"
        : "Listening — speak now; AI replies automatically when you pause"
    );
  }, [startFreshRecorder]);

  const stopMicHardware = useCallback(() => {
    if (silenceTimerRef.current) {
      window.clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    stopRecorderOnly();
    recorderStreamRef.current = null;
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => undefined);
      audioCtxRef.current = null;
    }
    setMicLevels([0.2, 0.2, 0.2, 0.2, 0.2, 0.2, 0.2]);
    setListening(false);
    setMicPaused(false);
    micPausedRef.current = false;
  }, [stopRecorderOnly]);

  const speakText = useCallback(
    (text: string, onDoneCallback?: () => void) => {
      if (!ttsEnabledRef.current) {
        onDoneCallback?.();
        resumeListeningLoop();
        return;
      }
      aiSpeakingRef.current = true;
      setAiSpeaking(true);
      // Pause mic capture while AI speaks so speaker audio never feeds back into STT
      stopRecorderOnly();
      setListening(false);

      void speakWithVoicePreset(text, activeVoiceRef.current, speedRef.current, {
        language: scenario.spokenLanguage || "en-US",
        audioElRef,
        onStart: () => {
          aiSpeakingRef.current = true;
          setAiSpeaking(true);
        },
        onEnd: () => {
          aiSpeakingRef.current = false;
          setAiSpeaking(false);
          onDoneCallback?.();
          resumeListeningLoop();
        },
      });
    },
    [resumeListeningLoop, scenario.spokenLanguage, stopRecorderOnly]
  );

  const stopMediaVisuals = useCallback(() => {
    if (cameraStreamRef.current) {
      cameraStreamRef.current.getTracks().forEach((t) => t.stop());
      cameraStreamRef.current = null;
    }
    if (screenStreamRef.current) {
      screenStreamRef.current.getTracks().forEach((t) => t.stop());
      screenStreamRef.current = null;
    }
    if (cameraVideoRef.current) cameraVideoRef.current.srcObject = null;
    if (screenVideoRef.current) screenVideoRef.current.srcObject = null;
    setCameraOn(false);
    setScreenOn(false);
  }, []);

  const ensureSession = useCallback(async (): Promise<SessionRecord | null> => {
    if (sessionRef.current) return sessionRef.current;
    if (sessionPromiseRef.current) return sessionPromiseRef.current;

    const p = fetch("/api/sessions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        scenarioId: scenario.id,
        channel,
        userEmail: user?.email ?? "demo@voxdeskk.ai",
      }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { session?: SessionRecord } | null) => {
        if (data?.session) {
          sessionRef.current = data.session;
          setSession(data.session);
          return data.session;
        }
        return null;
      })
      .catch(() => {
        showToast("Could not initialize voice session");
        return null;
      })
      .finally(() => {
        sessionPromiseRef.current = null;
      });

    sessionPromiseRef.current = p;
    return p;
  }, [scenario.id, channel, user?.email, showToast]);

  // Preload voice presets & warm local LLM cleanly without creating empty ghost sessions
  useEffect(() => {
    preloadVoiceSupport();
    return () => {
      stopAllVoicePlayback(audioElRef);
      stopMicHardware();
      stopMediaVisuals();
    };
  }, [stopMicHardware, stopMediaVisuals]);

  // Session timer counts once Start is clicked or a conversation turn begins
  const hasUserTurn = turns.some((t) => t.speaker === "user");
  useEffect(() => {
    if (session?.status === "completed") return;
    if (!handsFree && !hasUserTurn) return;
    const timer = window.setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => window.clearInterval(timer);
  }, [session?.status, handsFree, hasUserTurn]);

  useEffect(() => {
    scrollRef.current?.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [turns, interimText, streamingReply]);

  const sendTurn = useCallback(
    async (textToSend?: string) => {
      const content = (textToSend ?? input).trim();
      if (!content || sendingRef.current || sessionRef.current?.status === "completed") return;

      const activeSession = await ensureSession();
      if (!activeSession) return;

      stopAllVoicePlayback(audioElRef);
      aiSpeakingRef.current = false;
      setAiSpeaking(false);
      sendingRef.current = true;
      setSending(true);
      setStreamingReply("");
      setInterimText("");
      finalBufferRef.current = "";
      if (!textToSend) setInput("");

      const optimisticTurn: TranscriptTurn = {
        id: `opt-${Date.now()}`,
        speaker: "user",
        text: content,
        timestamp: `${String(Math.floor(elapsed / 60)).padStart(2, "0")}:${String(elapsed % 60).padStart(2, "0")}`,
      };
      setTurns((prev) => [...prev, optimisticTurn]);

      streamDoneRef.current = false;
      pendingSpeechChunksRef.current = 0;
      let queuedAnySpeech = false;

      const pushSentenceToSpeech = (sentenceRaw: string) => {
        const cleaned = sentenceRaw.replace(/\[ARTIFACT:[^\]]*\]?/gi, "").trim();
        if (!cleaned || !ttsEnabledRef.current) return;
        const isFirstChunk = !queuedAnySpeech;
        queuedAnySpeech = true;
        pendingSpeechChunksRef.current += 1;
        aiSpeakingRef.current = true;
        setAiSpeaking(true);
        if (isFirstChunk) {
          stopRecorderOnly();
          setListening(false);
        }

        void speakWithVoicePreset(cleaned, activeVoiceRef.current, speedRef.current, {
          language: scenario.spokenLanguage || "en-US",
          append: !isFirstChunk,
          audioElRef,
          onStart: () => {
            aiSpeakingRef.current = true;
            setAiSpeaking(true);
          },
          onEnd: () => {
            pendingSpeechChunksRef.current = Math.max(0, pendingSpeechChunksRef.current - 1);
            if (streamDoneRef.current && pendingSpeechChunksRef.current === 0) {
              aiSpeakingRef.current = false;
              setAiSpeaking(false);
              resumeListeningLoop();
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
          let streamedAccum = "";
          let spokenUpToIndex = 0;
          let finalData: {
            session: SessionRecord;
            reply: TranscriptTurn;
            artifact?: SlideArtifact;
            conductorHint?: string;
          } | null = null;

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
                  session?: SessionRecord;
                  reply?: TranscriptTurn;
                  artifact?: SlideArtifact;
                  conductorHint?: string;
                };
                if (evt.type === "delta" && evt.delta) {
                  streamedAccum += evt.delta;
                  const visible = streamedAccum.replace(/\[ARTIFACT:[^\]]*\]?/gi, "").trim();
                  setStreamingReply(visible);

                  // Speak each completed sentence right away while later words still stream
                  let scanning = true;
                  while (scanning) {
                    const unqueued = streamedAccum.slice(spokenUpToIndex);
                    const pattern = queuedAnySpeech
                      ? /^([\s\S]{10,}?[।.!?])(?=\s|$)/
                      : /^([\s\S]{16,}?[।.!?,;—])(?=\s|$)/;
                    const sentMatch = unqueued.match(pattern);
                    if (sentMatch) {
                      spokenUpToIndex += sentMatch[1].length;
                      pushSentenceToSpeech(sentMatch[1]);
                    } else {
                      scanning = false;
                    }
                  }
                } else if (evt.type === "done" && evt.session && evt.reply) {
                  finalData = {
                    session: evt.session,
                    reply: evt.reply,
                    artifact: evt.artifact,
                    conductorHint: evt.conductorHint,
                  };
                }
              } catch {
                // ignore malformed chunk
              }
            }
          }

          setStreamingReply("");
          streamDoneRef.current = true;
          if (finalData) {
            setSession(finalData.session);
            setTurns(finalData.session.transcript);
            if (finalData.artifact) {
              setArtifacts((prev) => [...prev, finalData.artifact!]);
              setRightTab("slides");
            }
            if (finalData.conductorHint) {
              setConductorHints((prev) => [finalData.conductorHint!, ...prev].slice(0, 5));
            }
            sendingRef.current = false;
            setSending(false);

            if (!queuedAnySpeech) {
              pushSentenceToSpeech(finalData.reply.text);
            } else {
              const tail = streamedAccum
                .slice(spokenUpToIndex)
                .replace(/\[ARTIFACT:[^\]]*\]?/gi, "")
                .trim();
              if (tail.length >= 2 && /[.!?a-zA-Z0-9]$/.test(tail)) {
                pushSentenceToSpeech(tail);
              }
            }

            if (pendingSpeechChunksRef.current === 0) {
              aiSpeakingRef.current = false;
              setAiSpeaking(false);
              resumeListeningLoop();
            }
            return;
          }
        }
      } finally {
        streamDoneRef.current = true;
        setStreamingReply("");
        if (sendingRef.current) {
          sendingRef.current = false;
          setSending(false);
        }
      }
    },
    [elapsed, ensureSession, input, resumeListeningLoop, scenario.spokenLanguage, stopRecorderOnly]
  );

  const transcribeRecordedClip = useCallback(
    async (chunks: Blob[]) => {
      if (!chunks.length) return "";
      const blob = new Blob(chunks, { type: chunks[0].type || "audio/webm" });
      if (blob.size < 400) return "";
      transcribingRef.current = true;
      setTranscribing(true);
      setMicStatus("Transcribing speech locally with Whisper...");
      try {
        const fd = new FormData();
        fd.append("audio", blob, "speech.webm");
        const tLang = resolveTranscriptionLanguage(
          scenario.transcriptionLanguage,
          scenario.spokenLanguage
        );
        if (tLang.whisperCode) {
          fd.append("language", tLang.whisperCode);
        }
        fd.append(
          "prompt",
          `${scenario.title}. ${scenario.personaName}. ${scenario.goal.slice(0, 120)}`
        );
        const res = await fetch("/api/stt", { method: "POST", body: fd });
        if (res.ok) {
          const data = (await res.json()) as {
            text?: string;
            provider?: string;
            error?: string;
          };
          if (data.error) {
            setMicError(data.error);
          }
          const cleaned = data.text?.trim() ?? "";
          if (/^[\s.,!?'"-]+$/.test(cleaned)) return "";
          return cleaned;
        }
      } catch {
        // ignore
      } finally {
        transcribingRef.current = false;
        setTranscribing(false);
      }
      return "";
    },
    [scenario.title, scenario.personaName, scenario.goal, scenario.spokenLanguage, scenario.transcriptionLanguage]
  );

  const flushAndSendAudio = useCallback(async () => {
    if (
      flushingRef.current ||
      sendingRef.current ||
      transcribingRef.current ||
      aiSpeakingRef.current
    ) {
      return;
    }
    flushingRef.current = true;
    if (silenceTimerRef.current) {
      window.clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }

    try {
      const browserText = finalBufferRef.current.trim();
      const interimFallback = interimBufferRef.current.trim();
      const capturedForegroundFrames = foregroundFramesRef.current;

      // Ignore brief background clicks/voices that didn't sustain close-mic foreground threshold
      if (capturedForegroundFrames < 4 && !browserText) {
        hadSpeechRef.current = false;
        speechStartedAtRef.current = 0;
        lastVoiceAtRef.current = 0;
        foregroundFramesRef.current = 0;
        finalBufferRef.current = "";
        interimBufferRef.current = "";
        setInterimText("");
        return;
      }

      // Fast path: if foreground-gated SpeechRecognition captured words (final or interim), skip Whisper completely (0ms)
      const instantPhrase = [browserText, interimFallback]
        .filter(Boolean)
        .join(" ")
        .replace(/\s+/g, " ")
        .trim();
      if (instantPhrase.length >= 2 && speechRecWorkedRef.current && capturedForegroundFrames >= 3) {
        stopRecorderOnly();
        hadSpeechRef.current = false;
        speechStartedAtRef.current = 0;
        lastVoiceAtRef.current = 0;
        foregroundFramesRef.current = 0;
        finalBufferRef.current = "";
        interimBufferRef.current = "";
        setInterimText("");
        setMicStatus(`Heard: "${instantPhrase.slice(0, 50)}"`);
        await sendTurn(instantPhrase);
        return;
      }

      const mr = mediaRecorderRef.current;
      let chunks: Blob[] = [];
      if (mr && mr.state !== "inactive") {
        // Stop current recorder to finalize complete WebM header+payload for Whisper (bounded wait)
        const chunksPromise = new Promise<Blob[]>((resolve) => {
          let resolved = false;
          const finish = () => {
            if (resolved) return;
            resolved = true;
            const captured = [...recordedChunksRef.current];
            recordedChunksRef.current = [];
            resolve(captured);
          };
          mr.onstop = finish;
          window.setTimeout(finish, 150);
        });

        try {
          recRef.current?.stop();
        } catch {
          // ignore
        }
        try {
          mr.stop();
        } catch {
          // ignore
        }
        chunks = await chunksPromise;
        mediaRecorderRef.current = null;
      } else {
        chunks = [...recordedChunksRef.current];
        recordedChunksRef.current = [];
      }

      hadSpeechRef.current = false;
      speechStartedAtRef.current = 0;
      lastVoiceAtRef.current = 0;
      foregroundFramesRef.current = 0;
      finalBufferRef.current = "";
      interimBufferRef.current = "";

      // Prioritize filtered vocal-bandpassed audio -> Whisper (falls back to gated SpeechRecognition)
      const whisperText =
        chunks.length && capturedForegroundFrames >= 4
          ? await transcribeRecordedClip(chunks)
          : "";
      const browserFallback =
        capturedForegroundFrames >= 5 ? browserText || interimFallback : "";
      const chosenText = whisperText || browserFallback;

      if (chosenText) {
        setMicStatus(`Heard: "${chosenText.slice(0, 50)}"`);
        await sendTurn(chosenText);
      }
    } finally {
      flushingRef.current = false;
      // Automatically resume listening for user's next turn if AI isn't currently speaking
      if (
        handsFreeRef.current &&
        !aiSpeakingRef.current &&
        !micPausedRef.current &&
        !sendingRef.current
      ) {
        resumeListeningLoop();
      }
    }
  }, [resumeListeningLoop, sendTurn, stopRecorderOnly, transcribeRecordedClip]);

  const startConversationLoop = async () => {
    setMicError(null);
    speechRecWorkedRef.current = false;
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setMicError("Microphone access requires HTTPS or localhost in a modern browser.");
      return;
    }

    // Ensure user clicks Start -> stop any voice-preview sample & trigger opening TTS synchronously within click gesture!
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    if (audioElRef.current) {
      audioElRef.current.pause();
      audioElRef.current = null;
    }
    aiSpeakingRef.current = false;
    setAiSpeaking(false);

    setHandsFree(true);
    handsFreeRef.current = true;
    setMicPaused(false);
    micPausedRef.current = false;

    const alreadyStartedChat = turns.some((t) => t.speaker === "user");
    const openingLine =
      session?.transcript?.[0]?.text ||
      scenario.openingLine?.trim() ||
      `Hi, I'm ${scenario.personaName}. Ready whenever you are—how can I help you today?`;

    if (!alreadyStartedChat && openingLine) {
      setTurns((prev) =>
        prev.length > 0
          ? prev
          : [
              {
                id: `open-${Date.now()}`,
                speaker: "assistant",
                text: openingLine,
                timestamp: "00:00",
              },
            ]
      );
      setMicStatus(`${scenario.personaName} is speaking opening line...`);
      speakText(openingLine);
    }

    // Create persistent backend session only when user actually starts the call
    void ensureSession();

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Microphone permission denied";
      setMicError(`Microphone blocked: ${msg}. Allow mic access in your browser address bar.`);
      setHandsFree(false);
      handsFreeRef.current = false;
      return;
    }

    mediaStreamRef.current = stream;
    noiseFloorRef.current = 2.5;
    hadSpeechRef.current = false;
    speechStartedAtRef.current = 0;
    lastVoiceAtRef.current = 0;

    const attachSpeechRecognition = () => {
      const win = window as unknown as {
        SpeechRecognition?: new () => SpeechRec;
        webkitSpeechRecognition?: new () => SpeechRec;
      };
      const RecCtor = win.SpeechRecognition || win.webkitSpeechRecognition;
      if (!RecCtor) return;

      try {
        recRef.current?.abort();
      } catch {
        // ignore
      }

      const rec = new RecCtor();
      const tLang = resolveTranscriptionLanguage(
        scenario.transcriptionLanguage,
        scenario.spokenLanguage
      );
      rec.lang = tLang.speechRecLang || language || "en-US";
      rec.interimResults = true;
      rec.continuous = true;

      rec.onresult = (event) => {
        if (
          aiSpeakingRef.current ||
          sendingRef.current ||
          micPausedRef.current ||
          flushingRef.current
        ) {
          return;
        }
        const now = performance.now();
        // Only capture browser speech captions when foreground close-mic energy is active
        if (
          voiceFocusModeRef.current === "strict" &&
          now > foregroundActiveUntilRef.current
        ) {
          return;
        }

        speechRecWorkedRef.current = true;
        let interim = "";
        let finals = "";
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const res = event.results[i];
          const piece = res[0]?.transcript ?? "";
          if (res.isFinal) finals += `${piece} `;
          else interim += piece;
        }
        if (finals.trim()) {
          finalBufferRef.current = `${finalBufferRef.current} ${finals}`.trim();
        }
        interimBufferRef.current = interim.trim();
        const combined = `${finalBufferRef.current} ${interim}`.trim();
        setInterimText(combined);

        if (combined && foregroundFramesRef.current >= 2) {
          hadSpeechRef.current = true;
          if (!speechStartedAtRef.current) speechStartedAtRef.current = now;
          lastVoiceAtRef.current = now;
        }
      };

      rec.onerror = (ev) => {
        if (ev.error === "not-allowed" || ev.error === "service-not-allowed") {
          setMicError("Browser speech permission blocked; using local Whisper recorder.");
        }
      };

      rec.onend = () => {
        if (
          handsFreeRef.current &&
          !micPausedRef.current &&
          !aiSpeakingRef.current &&
          !sendingRef.current &&
          !transcribingRef.current &&
          !flushingRef.current &&
          recRef.current === rec
        ) {
          try {
            rec.start();
          } catch {
            // ignore
          }
        }
      };

      recRef.current = rec;
      try {
        rec.start();
      } catch {
        // ignore
      }
    };

    startSpeechRecRef.current = attachSpeechRecognition;

    // Web Audio Speech Bandpass + Presence Filter -> Cleaned Stream + Foreground SNR VAD
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      const ctx = new AudioCtx();
      if (ctx.state === "suspended") {
        await ctx.resume();
      }
      audioCtxRef.current = ctx;
      const src = ctx.createMediaStreamSource(stream);

      // Isolate human vocal frequencies (110Hz - 3800Hz) & boost speech clarity
      const highpass = ctx.createBiquadFilter();
      highpass.type = "highpass";
      highpass.frequency.value = 110;
      highpass.Q.value = 0.8;

      const lowpass = ctx.createBiquadFilter();
      lowpass.type = "lowpass";
      lowpass.frequency.value = 3800;
      lowpass.Q.value = 0.8;

      const presence = ctx.createBiquadFilter();
      presence.type = "peaking";
      presence.frequency.value = 1800;
      presence.Q.value = 1.0;
      presence.gain.value = 4.0;

      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -24;
      compressor.knee.value = 18;
      compressor.ratio.value = 3;
      compressor.attack.value = 0.005;
      compressor.release.value = 0.15;

      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;

      src.connect(highpass);
      highpass.connect(lowpass);
      lowpass.connect(presence);
      presence.connect(compressor);
      compressor.connect(analyser);

      if (typeof ctx.createMediaStreamDestination === "function") {
        const dest = ctx.createMediaStreamDestination();
        compressor.connect(dest);
        recorderStreamRef.current = dest.stream;
      } else {
        recorderStreamRef.current = stream;
      }

      const timeData = new Uint8Array(analyser.fftSize);
      const freqData = new Uint8Array(analyser.frequencyBinCount);

      const tick = () => {
        analyser.getByteTimeDomainData(timeData);
        analyser.getByteFrequencyData(freqData);

        let sumSq = 0;
        for (let i = 0; i < timeData.length; i++) {
          const diff = timeData[i] - 128;
          sumSq += diff * diff;
        }
        const rms = Math.sqrt(sumSq / timeData.length);

        const bars = [0, 1, 2, 3, 4, 5, 6].map((i) =>
          Math.max(0.18, Math.min(1, (freqData[i * 3] ?? 0) / 135))
        );
        setMicLevels(bars);

        if (
          handsFreeRef.current &&
          !micPausedRef.current &&
          !aiSpeakingRef.current &&
          !sendingRef.current &&
          !transcribingRef.current &&
          !flushingRef.current
        ) {
          const now = performance.now();
          const speechThreshold =
            voiceFocusModeRef.current === "strict"
              ? Math.max(7.2, noiseFloorRef.current * 2.6 + 3.0)
              : Math.max(4.0, noiseFloorRef.current * 2.0 + 1.8);

          if (rms > speechThreshold) {
            hadSpeechRef.current = true;
            foregroundFramesRef.current += 1;
            foregroundActiveUntilRef.current = now + 1500;
            if (!speechStartedAtRef.current) {
              speechStartedAtRef.current = now;
            }
            lastVoiceAtRef.current = now;
          } else {
            // Adapt background noise floor slowly only during quiet/distant-noise frames
            noiseFloorRef.current = noiseFloorRef.current * 0.96 + rms * 0.04;

            if (
              hadSpeechRef.current &&
              lastVoiceAtRef.current > 0 &&
              now - lastVoiceAtRef.current >= 380
            ) {
              const spokeLongEnough =
                foregroundFramesRef.current >= 3 &&
                now - speechStartedAtRef.current >= 180;
              if (spokeLongEnough) {
                lastVoiceAtRef.current = 0;
                void flushAndSendAudio();
              } else {
                // Ignore brief clicks or distant background mumble
                hadSpeechRef.current = false;
                foregroundFramesRef.current = 0;
                speechStartedAtRef.current = 0;
                lastVoiceAtRef.current = 0;
                finalBufferRef.current = "";
                interimBufferRef.current = "";
                setInterimText("");
              }
            }
          }
        }

        rafRef.current = requestAnimationFrame(tick);
      };
      tick();
    } catch {
      recorderStreamRef.current = stream;
    }

    if (!aiSpeakingRef.current && !micPausedRef.current) {
      resumeListeningLoop();
    }
  };

  const toggleMicMute = () => {
    if (!handsFreeRef.current) return;
    if (micPausedRef.current) {
      setMicPaused(false);
      micPausedRef.current = false;
      resumeListeningLoop();
    } else {
      setMicPaused(true);
      micPausedRef.current = true;
      stopRecorderOnly();
      setListening(false);
      setMicStatus("Microphone muted (click Resume Mic or End)");
    }
  };

  const toggleCamera = async () => {
    if (cameraOn) {
      if (cameraStreamRef.current) {
        cameraStreamRef.current.getTracks().forEach((t) => t.stop());
        cameraStreamRef.current = null;
      }
      if (cameraVideoRef.current) cameraVideoRef.current.srcObject = null;
      setCameraOn(false);
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      showToast("Camera API unavailable in this browser");
      return;
    }
    try {
      const camStream = await navigator.mediaDevices.getUserMedia({ video: true });
      cameraStreamRef.current = camStream;
      setCameraOn(true);
      window.setTimeout(() => {
        if (cameraVideoRef.current) cameraVideoRef.current.srcObject = camStream;
      }, 40);
    } catch {
      showToast("Camera access denied");
    }
  };

  const toggleScreenShare = async () => {
    if (screenOn) {
      if (screenStreamRef.current) {
        screenStreamRef.current.getTracks().forEach((t) => t.stop());
        screenStreamRef.current = null;
      }
      if (screenVideoRef.current) screenVideoRef.current.srcObject = null;
      setScreenOn(false);
      return;
    }
    if (!navigator.mediaDevices?.getDisplayMedia) {
      showToast("Screen sharing unavailable in this browser");
      return;
    }
    try {
      const dispStream = await navigator.mediaDevices.getDisplayMedia({ video: true });
      const [track] = dispStream.getVideoTracks();
      if (track) {
        track.onended = () => {
          screenStreamRef.current = null;
          if (screenVideoRef.current) screenVideoRef.current.srcObject = null;
          setScreenOn(false);
        };
      }
      screenStreamRef.current = dispStream;
      setScreenOn(true);
      window.setTimeout(() => {
        if (screenVideoRef.current) screenVideoRef.current.srcObject = dispStream;
      }, 40);
    } catch {
      showToast("Screen share cancelled");
    }
  };

  const handleEndAndEvaluate = async () => {
    if (evaluating) return;
    setEvaluating(true);
    setHandsFree(false);
    handsFreeRef.current = false;
    stopMicHardware();
    stopMediaVisuals();
    pendingSpeechChunksRef.current = 0;
    streamDoneRef.current = true;
    stopAllVoicePlayback(audioElRef);

    try {
      const targetSession = await ensureSession();
      if (!targetSession) return;
      const res = await fetch(`/api/sessions/${targetSession.id}/evaluate`, {
        method: "POST",
      });
      if (res.ok) {
        const data = (await res.json()) as { session: SessionRecord };
        setSession(data.session);
        onSessionCompleted?.(data.session);
        void refreshUser();
      }
    } finally {
      setEvaluating(false);
    }
  };

  const mm = String(Math.floor(elapsed / 60)).padStart(2, "0");
  const ss = String(elapsed % 60).padStart(2, "0");

  return (
    <div
      className={`flex flex-col overflow-hidden bg-white ${
        embedded
          ? "h-[640px] rounded-2xl border border-zinc-200 shadow-sm"
          : "h-full"
      }`}
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 px-5 py-3">
        <div className="flex items-center gap-3">
          <AvatarBadge
            initials={scenario.avatarInitials}
            bg={scenario.avatarBg}
            fg={scenario.avatarFg}
            size="sm"
          />
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold text-zinc-900">{scenario.title}</h2>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                {session?.status === "completed" ? "Evaluated" : "Live"}
              </span>
            </div>
            <p className="text-[11px] text-zinc-500">
              {scenario.personaName} · {scenario.personaRole} · {channel} · {mm}:{ss}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Voice preset"
            value={activeVoice}
            onChange={(e) => {
              const next = e.target.value;
              setActiveVoice(next);
              const preset = resolveVoicePreset(next);
              speakText(preset.sampleLine);
            }}
            className="rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1 text-[11px] font-medium text-zinc-800 outline-none focus:border-[#0070f3]"
          >
            {VOICE_PRESETS.map((v) => (
              <option key={v.id} value={v.id}>
                {v.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setSpeed((s) => (s === 1.0 ? 1.2 : s === 1.2 ? 1.5 : 1.0))}
            className="rounded-lg border border-zinc-200 px-2.5 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
          >
            {speed.toFixed(1)}x
          </button>

          <button
            type="button"
            onClick={() => setTtsEnabled((v) => !v)}
            title={ttsEnabled ? "Mute AI voice" : "Unmute AI voice"}
            className="rounded-lg border border-zinc-200 p-1.5 text-zinc-600 hover:bg-zinc-50"
          >
            {ttsEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
          </button>

          {headerExtra}
        </div>
      </div>

      {/* Main Split */}
      <div className="grid min-h-0 flex-1 grid-cols-1 md:grid-cols-3">
        <div className="flex min-h-0 flex-col border-b border-zinc-200 md:col-span-2 md:border-r md:border-b-0">
          {/* Audio / Mic Meter Strip */}
          <div className="flex items-center justify-between border-b border-zinc-100 bg-zinc-50/70 px-5 py-2.5">
            <div className="flex items-center gap-3">
              <div className="flex h-6 items-center gap-1">
                {micLevels.map((lvl, idx) => (
                  <span
                    key={idx}
                    className={`w-1 rounded-full transition-all duration-75 ${
                      listening
                        ? "bg-emerald-500"
                        : aiSpeaking || sending || transcribing
                          ? "voice-bar bg-[#0070f3]"
                          : "bg-zinc-300"
                    }`}
                    style={{
                      height: listening
                        ? `${Math.round(lvl * 22)}px`
                        : aiSpeaking || sending || transcribing
                          ? "18px"
                          : "6px",
                    }}
                  />
                ))}
              </div>
              <span className="text-[11px] text-zinc-600">
                {transcribing
                  ? "Transcribing your voice via Whisper..."
                  : aiSpeaking
                    ? `${scenario.personaName} (${activeVoice}) is speaking...`
                    : sending
                      ? `${scenario.personaName} is thinking...`
                      : session?.status === "completed"
                        ? "Session completed"
                        : micStatus}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  setVoiceFocusMode((m) => (m === "strict" ? "sensitive" : "strict"))
                }
                title="Toggle background voice isolation"
                className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold transition ${
                  voiceFocusMode === "strict"
                    ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300"
                    : "border-zinc-200 bg-white text-zinc-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
                }`}
              >
                {voiceFocusMode === "strict" ? "Focus: Foreground Only" : "Focus: High Sensitivity"}
              </button>
              {cameraOn && (
                <span className="rounded bg-blue-50 px-2 py-0.5 text-[10px] font-medium text-[#0070f3]">
                  Camera
                </span>
              )}
              {screenOn && (
                <span className="rounded bg-purple-50 px-2 py-0.5 text-[10px] font-medium text-purple-700">
                  Screen
                </span>
              )}
            </div>
          </div>

          {micError && (
            <div className="flex items-center gap-2 border-b border-amber-200 bg-amber-50 px-4 py-2 text-[11px] text-amber-800">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              <span>{micError}</span>
            </div>
          )}

          {(cameraOn || screenOn) && (
            <div className="flex flex-wrap items-center gap-3 border-b border-zinc-200 bg-zinc-950/95 px-4 py-2.5">
              {screenOn && (
                <div className="relative overflow-hidden rounded-lg border border-zinc-700 bg-black">
                  <video
                    ref={screenVideoRef}
                    autoPlay
                    muted
                    playsInline
                    className="h-28 w-48 object-contain"
                  />
                  <span className="absolute bottom-1 left-1.5 rounded bg-black/70 px-1.5 py-0.5 text-[9px] text-white">
                    Screen Shared
                  </span>
                </div>
              )}
              {cameraOn && (
                <div className="relative overflow-hidden rounded-lg border border-zinc-700 bg-black">
                  <video
                    ref={cameraVideoRef}
                    autoPlay
                    muted
                    playsInline
                    className="h-28 w-40 object-cover"
                  />
                  <span className="absolute bottom-1 left-1.5 rounded bg-black/70 px-1.5 py-0.5 text-[9px] text-white">
                    Camera Live
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Transcript */}
          <div ref={scrollRef} className="min-h-0 flex-1 space-y-3.5 overflow-y-auto p-5">
            {!handsFree && session?.status !== "completed" && (
              <div className="rounded-xl border border-dashed border-emerald-200 bg-emerald-50/50 p-3.5 text-center text-xs text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300">
                Click <strong>Start</strong> below — <strong>{scenario.personaName}</strong> will
                speak the opening line first, then listen automatically while you talk until you
                click <strong>End</strong>.
              </div>
            )}
            {turns.length === 0 && handsFree && scenario.userSpeaksFirst && (
              <div className="rounded-xl border border-dashed border-zinc-200 p-4 text-center text-xs text-zinc-500">
                &ldquo;User speaks first&rdquo; is enabled. Open the conversation by speaking or typing below.
              </div>
            )}

            {turns.map((turn) => (
              <div
                key={turn.id}
                className={`flex flex-col ${
                  turn.speaker === "user" ? "items-end" : "items-start"
                }`}
              >
                <div className="mb-1 flex items-center gap-2 text-[10px] text-zinc-400">
                  <span>
                    {turn.speaker === "user" ? "You" : scenario.personaName}
                  </span>
                  <span>{turn.timestamp}</span>
                </div>
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-xs leading-relaxed ${
                    turn.speaker === "user"
                      ? "bg-[#0070f3] text-white"
                      : "border border-zinc-200 bg-zinc-50 text-zinc-800"
                  }`}
                >
                  {turn.text}
                </div>
              </div>
            ))}

            {interimText && (
              <div className="flex flex-col items-end">
                <div className="mb-1 text-[10px] text-red-500">Listening...</div>
                <div className="max-w-[85%] rounded-2xl border border-red-200 bg-red-50 px-4 py-2 text-xs italic text-red-800">
                  {interimText}
                </div>
              </div>
            )}

            {streamingReply && (
              <div className="flex flex-col items-start">
                <div className="mb-1 flex items-center gap-2 text-[10px] text-[#0070f3]">
                  <span>{scenario.personaName}</span>
                  <span>responding...</span>
                </div>
                <div className="max-w-[85%] rounded-2xl border border-blue-200 bg-zinc-50 px-4 py-2.5 text-xs leading-relaxed text-zinc-800">
                  {streamingReply}
                </div>
              </div>
            )}

            {session?.status === "completed" && session.overallScore !== undefined && (
              <div className="mt-4 rounded-xl border border-blue-200 bg-blue-50/50 p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-[#0070f3]" />
                    <h3 className="text-sm font-bold text-zinc-900">
                      Evaluation Scorecard
                    </h3>
                  </div>
                  <span className="rounded-full bg-[#0070f3] px-3 py-1 text-xs font-bold text-white">
                    {session.overallScore} / 100
                  </span>
                </div>
                <p className="mt-2 text-xs text-zinc-600">{session.summary}</p>
                <div className="mt-4 space-y-2.5">
                  {session.rubricScores.map((r) => (
                    <div key={r.criterionId} className="rounded-lg border border-zinc-200 bg-white p-3">
                      <div className="flex items-center justify-between text-xs font-semibold text-zinc-900">
                        <span>{r.criterionName}</span>
                        <span className="text-[#0070f3]">
                          {r.score}/{r.maxScore}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] text-zinc-500">{r.feedback}</p>
                    </div>
                  ))}
                </div>
                <div className="mt-4 flex justify-end">
                  <Link
                    href={`/sessions/${session.id}`}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-zinc-800"
                  >
                    Open Full Report <ExternalLink className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            )}
          </div>

          {/* Controls */}
          <div className="border-t border-zinc-200 bg-white p-3.5 dark:border-zinc-800 dark:bg-zinc-950">
            <div className="flex flex-wrap items-center gap-2">
              {!handsFree ? (
                <button
                  type="button"
                  onClick={() => void startConversationLoop()}
                  disabled={session?.status === "completed"}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full bg-emerald-600 px-4 text-xs font-semibold text-white shadow-xs transition hover:bg-emerald-700 disabled:opacity-40"
                  title="Start continuous hands-free voice conversation until you click End"
                >
                  <PhoneCall className="h-3.5 w-3.5" />
                  <span>Start</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={toggleMicMute}
                  disabled={session?.status === "completed"}
                  className={`inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold text-white transition ${
                    micPaused
                      ? "bg-amber-600 hover:bg-amber-700"
                      : listening
                        ? "bg-emerald-600 ring-4 ring-emerald-500/20 hover:bg-emerald-700"
                        : "bg-[#0070f3] hover:bg-[#005cc5]"
                  } disabled:opacity-40`}
                  title={micPaused ? "Resume microphone" : "Mute microphone temporarily"}
                >
                  {micPaused ? (
                    <>
                      <MicOff className="h-3.5 w-3.5" />
                      <span>Muted</span>
                    </>
                  ) : (
                    <>
                      <span className="h-2 w-2 animate-pulse rounded-full bg-white" />
                      <Mic className="h-3.5 w-3.5" />
                      <span>{aiSpeaking ? "AI Speaking" : "Listening"}</span>
                    </>
                  )}
                </button>
              )}

              <button
                type="button"
                onClick={() => void toggleScreenShare()}
                className={`inline-flex h-9 w-9 items-center justify-center rounded-full border transition ${
                  screenOn
                    ? "border-blue-300 bg-blue-50 text-[#0070f3]"
                    : "border-zinc-200 bg-zinc-50 text-zinc-600 hover:bg-zinc-100"
                }`}
                title="Toggle live screen share"
              >
                <Monitor className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={() => void toggleCamera()}
                className={`inline-flex h-9 w-9 items-center justify-center rounded-full border transition ${
                  cameraOn
                    ? "border-blue-300 bg-blue-50 text-[#0070f3]"
                    : "border-zinc-200 bg-zinc-50 text-zinc-600 hover:bg-zinc-100"
                }`}
                title="Toggle live camera"
              >
                {cameraOn ? <Video className="h-4 w-4" /> : <VideoOff className="h-4 w-4" />}
              </button>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void sendTurn();
                }}
                className="flex min-w-[180px] flex-1 items-center gap-2"
              >
                <input
                  type="text"
                  value={input}
                  disabled={session?.status === "completed" || sending}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Type or click Start to talk hands-free..."
                  className="h-9 flex-1 rounded-full border border-zinc-200 bg-zinc-50 px-4 text-xs text-zinc-900 outline-none focus:border-[#0070f3] focus:bg-white dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                />
                <button
                  type="submit"
                  disabled={!input.trim() || sending || session?.status === "completed"}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#0070f3] px-4 text-xs font-semibold text-white hover:bg-[#005cc5] disabled:opacity-40"
                >
                  <Send className="h-3.5 w-3.5" />
                </button>
              </form>

              {session?.status !== "completed" && (
                <button
                  type="button"
                  disabled={evaluating || (!session && !handsFree && turns.length === 0)}
                  onClick={() => void handleEndAndEvaluate()}
                  aria-label="End conversation and score"
                  title="End conversation & score"
                  className={`inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-xs font-semibold transition disabled:opacity-50 ${
                    handsFree
                      ? "bg-red-600 text-white hover:bg-red-700"
                      : "border border-red-200 bg-red-50 text-red-700 hover:bg-red-100 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300"
                  }`}
                >
                  <PhoneOff className="h-3.5 w-3.5" />
                  <span>{evaluating ? "Scoring..." : "End"}</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Right Panel: Rubric & Stages OR Slides & Conductor */}
        <div className="hidden min-h-0 flex-col overflow-y-auto bg-zinc-50/50 p-4 md:flex">
          <div className="mb-3 flex gap-1 rounded-lg border border-zinc-200 bg-white p-1">
            <button
              type="button"
              onClick={() => setRightTab("rubric")}
              className={`flex-1 rounded-md py-1 text-[11px] font-semibold ${
                rightTab === "rubric"
                  ? "bg-zinc-900 text-white"
                  : "text-zinc-600 hover:text-zinc-900"
              }`}
            >
              Goal & Rubric
            </button>
            <button
              type="button"
              onClick={() => setRightTab("slides")}
              className={`flex flex-1 items-center justify-center gap-1 rounded-md py-1 text-[11px] font-semibold ${
                rightTab === "slides"
                  ? "bg-zinc-900 text-white"
                  : "text-zinc-600 hover:text-zinc-900"
              }`}
            >
              <Presentation className="h-3 w-3" />
              Slides ({artifacts.length})
            </button>
          </div>

          {rightTab === "rubric" ? (
            <>
              <h3 className="text-[11px] font-bold tracking-wider text-zinc-500 uppercase">
                Scenario Goal
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-zinc-700">
                {scenario.goal}
              </p>

              {scenario.stages && scenario.stages.length > 0 && (
                <>
                  <h3 className="mt-4 text-[11px] font-bold tracking-wider text-zinc-500 uppercase">
                    Conversation Stages
                  </h3>
                  <ol className="mt-1.5 space-y-1.5 text-[11px] text-zinc-700">
                    {scenario.stages.map((st, idx) => (
                      <li key={st.id} className="rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5">
                        <strong>{idx + 1}. {st.title}:</strong> {st.objective}
                      </li>
                    ))}
                  </ol>
                </>
              )}

              {conductorHints.length > 0 && (
                <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-amber-800">
                    <Lightbulb className="h-3.5 w-3.5" /> Conductor Hint
                  </div>
                  <p className="mt-1 text-[11px] text-amber-900">
                    {conductorHints[0]}
                  </p>
                </div>
              )}

              <h3 className="mt-4 text-[11px] font-bold tracking-wider text-zinc-500 uppercase">
                Evaluation Rubric
              </h3>
              <div className="mt-2 space-y-2">
                {scenario.rubric.map((r) => (
                  <div
                    key={r.id}
                    className="rounded-lg border border-zinc-200 bg-white p-2.5"
                  >
                    <div className="flex items-center justify-between text-[11px] font-semibold text-zinc-900">
                      <span className="flex items-center gap-1.5">
                        <CheckCircle2 className="h-3.5 w-3.5 text-[#0070f3]" />
                        {r.name}
                      </span>
                      <span className="text-zinc-400">{r.weight}%</span>
                    </div>
                    <p className="mt-1 text-[11px] text-zinc-500">{r.description}</p>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="space-y-3">
              {artifacts.length === 0 ? (
                <div className="rounded-xl border border-dashed border-zinc-200 bg-white p-5 text-center text-[11px] text-zinc-500">
                  Visual slides, whiteboard notes, and tool outputs generated during the call appear here.
                </div>
              ) : (
                artifacts.map((art) => (
                  <div key={art.id} className="rounded-xl border border-zinc-200 bg-white p-3.5">
                    <div className="text-xs font-bold text-zinc-900">{art.title}</div>
                    <ul className="mt-2 list-disc space-y-1 pl-4 text-[11px] text-zinc-600">
                      {art.bullets.map((b, idx) => (
                        <li key={idx}>{b}</li>
                      ))}
                    </ul>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
