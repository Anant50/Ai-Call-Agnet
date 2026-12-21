"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  ArrowUp,
  Check,
  Copy,
  FilePlus2,
  Search,
  Sparkles,
  Zap,
} from "lucide-react";
import type { Scenario, ScenarioAgentMessage } from "@/lib/types";

interface ScenarioAgentSidebarProps {
  scenarioId: string | null;
  draftScenario: Scenario;
  messages: ScenarioAgentMessage[];
  onMessagesChange: React.Dispatch<React.SetStateAction<ScenarioAgentMessage[]>>;
  onApplyPatch: (patch: Partial<Scenario>, savedScenario?: Scenario | null) => void;
  savingState?: "saved" | "saving" | "unsaved";
}

function formatMessageTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  } catch {
    return "Just now";
  }
}

export function ScenarioAgentSidebar({
  scenarioId,
  draftScenario,
  messages,
  onMessagesChange,
  onApplyPatch,
  savingState = "saved",
}: ScenarioAgentSidebarProps) {
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [streamingText, setStreamingText] = useState("");
  const [deepResearch, setDeepResearch] = useState(false);
  const [flashMode, setFlashMode] = useState(true);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, streamingText]);

  const handleCopy = (text: string, id: string) => {
    void navigator.clipboard?.writeText(text);
    setCopiedId(id);
    window.setTimeout(() => setCopiedId(null), 1600);
  };

  const handleSend = async (overridePrompt?: string) => {
    const prompt = (overridePrompt ?? input).trim();
    if (!prompt || streaming) return;

    if (!overridePrompt) setInput("");
    setStreaming(true);
    setStreamingText("");

    const optimisticUser: ScenarioAgentMessage = {
      id: `msg-${Date.now()}-u`,
      role: "user",
      content: prompt,
      createdAt: new Date().toISOString(),
    };
    onMessagesChange((prev) => [...prev, optimisticUser]);

    try {
      const res = await fetch("/api/scenario-agent/stream", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt,
          scenario_id: scenarioId,
          scenarioSnapshot: draftScenario,
          enable_flash_mode: flashMode,
          deep_research: deepResearch,
        }),
      });

      if (res.ok && res.body) {
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buf = "";
        let accum = "";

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
                text?: string;
                assistantMessage?: string;
                scenarioPatch?: Partial<Scenario>;
                assistantRecord?: ScenarioAgentMessage;
                scenario?: Scenario | null;
              };
              if (evt.type === "delta" && evt.text) {
                accum += evt.text;
                setStreamingText(accum);
              } else if (evt.type === "done") {
                const finalMsg: ScenarioAgentMessage =
                  evt.assistantRecord ?? {
                    id: `msg-${Date.now()}-a`,
                    role: "assistant",
                    content: evt.assistantMessage ?? accum,
                    createdAt: new Date().toISOString(),
                    appliedPatch: true,
                  };
                onMessagesChange((prev) => [...prev, finalMsg]);
                setStreamingText("");
                if (evt.scenarioPatch) {
                  onApplyPatch(evt.scenarioPatch, evt.scenario);
                }
              }
            } catch {
              // ignore malformed stream line
            }
          }
        }
      }
    } finally {
      setStreaming(false);
      setStreamingText("");
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    e.target.value = "";
    setMenuOpen(false);
    if (text.trim()) {
      void handleSend(text.trim());
    }
  };

  const hasScenarioContent = Boolean(
    draftScenario.title.trim() ||
      draftScenario.openingLine.trim() ||
      draftScenario.knowledgeNotes?.trim()
  );

  const latestAssistant =
    [...messages].reverse().find((m) => m.role === "assistant")?.content ??
    (hasScenarioContent
      ? `# ${draftScenario.title || "Draft Scenario"}\n\n**AI VOICE ASSISTANT:**\n${draftScenario.openingLine || "(No opening line set yet)"}${
          draftScenario.knowledgeNotes ? `\n\n${draftScenario.knowledgeNotes}` : ""
        }`
      : "");

  return (
    <div className="flex h-full min-h-[560px] flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-xs dark:border-zinc-800 dark:bg-[#111317]">
      {/* Top Bar */}
      <div className="flex items-center justify-between border-b border-zinc-200 px-3.5 py-2.5 dark:border-zinc-800">
        <div className="flex items-center gap-2 text-xs font-semibold text-zinc-900 dark:text-zinc-100">
          <Sparkles className="h-3.5 w-3.5 text-sky-500" />
          <span>AI Scenario Agent</span>
          <span className="rounded bg-sky-500/15 px-1.5 py-0.5 text-[10px] font-medium text-sky-600 dark:text-sky-400">
            Script &amp; Scheme Sync
          </span>
        </div>
        {latestAssistant && (
          <button
            type="button"
            onClick={() => handleCopy(latestAssistant, "top")}
            title="Copy latest script"
            className="inline-flex items-center gap-1 rounded-md border border-zinc-200 px-2 py-1 text-[11px] text-zinc-600 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            {copiedId === "top" ? (
              <>
                <Check className="h-3 w-3 text-emerald-500" /> Copied
              </>
            ) : (
              <>
                <Copy className="h-3 w-3" /> Copy
              </>
            )}
          </button>
        )}
      </div>

      {/* Scrollable Script / Conversation History */}
      <div
        ref={scrollRef}
        className="flex-1 space-y-3 overflow-y-auto p-3.5 font-mono text-xs"
      >
        {messages.length === 0 ? (
          hasScenarioContent ? (
            <div className="space-y-3">
              <div className="text-center text-[10px] text-zinc-400">
                {formatMessageTime(draftScenario.createdAt)}
              </div>
              <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3.5 leading-relaxed text-zinc-800 dark:border-zinc-800 dark:bg-[#1a1d23] dark:text-zinc-100">
                <div className="whitespace-pre-wrap">{latestAssistant}</div>
              </div>
            </div>
          ) : (
            <div className="flex h-full min-h-[240px] items-center justify-center p-4 text-center">
              <p className="max-w-xs text-[11px] leading-relaxed text-zinc-500 dark:text-zinc-400">
                Paste your full script or describe your agent below. All Studio fields and Live Preview will automatically match your script&apos;s language.
              </p>
            </div>
          )
        ) : (
          messages.map((msg) => (
            <div key={msg.id} className="space-y-1">
              <div className="text-center text-[10px] text-zinc-400">
                {formatMessageTime(msg.createdAt)}
              </div>
              {msg.role === "user" ? (
                <div className="ml-6 rounded-xl border border-blue-200 bg-blue-50/70 p-3 whitespace-pre-wrap leading-relaxed text-zinc-900 dark:border-blue-800/50 dark:bg-blue-950/35 dark:text-zinc-100">
                  {msg.content}
                </div>
              ) : (
                <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3.5 leading-relaxed text-zinc-800 dark:border-zinc-800 dark:bg-[#1a1d23] dark:text-zinc-100">
                  <div className="whitespace-pre-wrap">{msg.content}</div>
                  {msg.appliedPatch && (
                    <div className="mt-2.5 inline-flex items-center gap-1 rounded-md bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">
                      <Check className="h-3 w-3" /> All Studio fields auto-filled &amp; synced
                    </div>
                  )}
                </div>
              )}
            </div>
          ))
        )}

        {streaming && (
          <div className="rounded-xl border border-sky-500/40 bg-zinc-50 p-3.5 leading-relaxed text-zinc-800 dark:bg-[#1a1d23] dark:text-zinc-100">
            <div className="whitespace-pre-wrap">
              {streamingText || "Writing script & updating AI voice agent..."}
            </div>
          </div>
        )}
      </div>

      {/* Bottom Composer matching ToughTongue Image 1 */}
      <div className="border-t border-zinc-200 p-3 dark:border-zinc-800">
        <div className="relative rounded-xl border border-zinc-300 bg-zinc-50 p-2.5 focus-within:border-sky-500 dark:border-zinc-700 dark:bg-[#07090c]">
          <textarea
            rows={3}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void handleSend();
              }
            }}
            placeholder="Describe how you'd like to edit your scenario or paste your scheme script..."
            className="w-full resize-none bg-transparent font-mono text-xs text-zinc-900 outline-none placeholder:text-zinc-500 dark:text-zinc-100"
          />

          <div className="mt-2 flex items-center justify-between gap-2">
            <div className="relative flex flex-wrap items-center gap-1.5">
              <input
                ref={fileInputRef}
                type="file"
                accept=".txt,.md,.json,.csv"
                onChange={(e) => void handleFileUpload(e)}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => setMenuOpen((p) => !p)}
                title="Attach script file or quick paste"
                className="flex h-7 w-7 items-center justify-center rounded-full border border-zinc-300 text-xs font-bold text-zinc-600 hover:bg-zinc-200 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
              >
                +
              </button>

              {menuOpen && (
                <div className="absolute bottom-9 left-0 z-20 w-52 rounded-xl border border-zinc-200 bg-white p-1.5 shadow-xl dark:border-zinc-700 dark:bg-[#141517]">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[11px] text-zinc-800 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800"
                  >
                    <FilePlus2 className="h-3.5 w-3.5 text-sky-500" />
                    Upload Script / Scheme (.txt, .md)
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={() => setDeepResearch((p) => !p)}
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
                  deepResearch
                    ? "border-sky-500 bg-sky-500/15 text-sky-600 dark:text-sky-400"
                    : "border-zinc-300 text-zinc-600 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-400 dark:hover:bg-zinc-800"
                }`}
              >
                <Search className="h-3 w-3" /> Deep Research
              </button>

              <button
                type="button"
                onClick={() => setFlashMode((p) => !p)}
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
                  flashMode
                    ? "border-amber-500 bg-amber-500/15 text-amber-600 dark:text-amber-400"
                    : "border-zinc-300 text-zinc-600 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-400 dark:hover:bg-zinc-800"
                }`}
              >
                <Zap className="h-3 w-3" /> Flash Mode
              </button>
            </div>

            <div className="flex items-center gap-2">
              {(input.trim().length > 100 || input.includes("\n")) && (
                <button
                  type="button"
                  disabled={streaming}
                  onClick={() => void handleSend()}
                  className="inline-flex items-center gap-1 rounded-full bg-sky-500/15 px-2.5 py-1 text-[10.5px] font-semibold text-sky-600 transition hover:bg-sky-500/25 dark:text-sky-400"
                >
                  <Sparkles className="h-3 w-3" /> Auto-Fill All Fields
                </button>
              )}
              <button
                type="button"
                disabled={streaming || !input.trim()}
                onClick={() => void handleSend()}
                title="Send to Scenario Agent"
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-zinc-900 text-white transition hover:bg-zinc-700 disabled:opacity-40 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-zinc-300"
              >
                <ArrowUp className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>

        <div className="mt-2 flex items-center justify-between px-1 text-[11px] text-zinc-500">
          <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
            <Check className="h-3 w-3" />
            {streaming
              ? "Updating agent..."
              : savingState === "saving"
                ? "Saving..."
                : "All saved"}
          </span>
          <span className="text-[10px] text-zinc-400">
            Shift+Enter for new line
          </span>
        </div>
      </div>
    </div>
  );
}
