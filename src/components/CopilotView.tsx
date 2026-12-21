"use client";

import React, { useMemo, useState } from "react";
import {
  Download,
  Headphones,
  Info,
  Search,
  Shuffle,
  Sparkles,
  X,
} from "lucide-react";
import { AvatarBadge } from "./AvatarBadge";
import { useApp } from "./AppContext";
import type { CopilotAssistant } from "@/lib/types";

export function CopilotView({
  initialAssistants,
}: {
  initialAssistants: CopilotAssistant[];
}) {
  const { showToast } = useApp();
  const [assistants, setAssistants] = useState(initialAssistants);
  const [tab, setTab] = useState<"featured" | "mine">("featured");
  const [query, setQuery] = useState("");
  const [activeHud, setActiveHud] = useState<CopilotAssistant | null>(null);
  const [meetingCue, setMeetingCue] = useState("");
  const [hudFeed, setHudFeed] = useState<Array<{ cue: string; suggestion: string }>>([]);
  const [downloadModal, setDownloadModal] = useState<string | null>(null);

  const visible = useMemo(() => {
    let list = assistants;
    if (tab === "featured") {
      list = list.filter((a) => a.isFeatured);
    } else {
      list = list.filter((a) => !a.isFeatured || a.createdBy === "user");
    }
    if (query.trim()) {
      const q = query.trim().toLowerCase();
      list = list.filter(
        (a) =>
          a.title.toLowerCase().includes(q) ||
          a.description.toLowerCase().includes(q) ||
          a.category.toLowerCase().includes(q)
      );
    }
    return list;
  }, [assistants, tab, query]);

  const handleRemix = async (ast: CopilotAssistant) => {
    const res = await fetch("/api/copilot", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: `${ast.title} (My Copy)`,
        category: ast.category,
        description: ast.description,
        systemPrompt: ast.systemPrompt,
        triggerRules: ast.triggerRules,
        quickActions: ast.quickActions,
        avatarBg: ast.avatarBg,
        avatarFg: ast.avatarFg,
      }),
    });
    if (res.ok) {
      const { assistant } = (await res.json()) as { assistant: CopilotAssistant };
      setAssistants((prev) => [assistant, ...prev]);
      setTab("mine");
      showToast(`Remixed "${ast.title}" into My Assistants`);
    }
  };

  const [hudLoading, setHudLoading] = useState(false);

  const triggerSuggestion = async (cueText: string) => {
    if (!activeHud || !cueText.trim() || hudLoading) return;
    const text = cueText.trim();
    setMeetingCue("");
    setHudLoading(true);
    try {
      const res = await fetch("/api/copilot/assist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          assistantTitle: activeHud.title,
          systemPrompt: activeHud.systemPrompt,
          cueText: text,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { suggestion: string };
        setHudFeed((prev) => [{ cue: text, suggestion: data.suggestion }, ...prev]);
      }
    } finally {
      setHudLoading(false);
    }
  };

  return (
    <div className="min-h-full bg-white px-4 py-8 pb-20 md:px-10">
      <div className="mx-auto max-w-6xl">
        {/* Hero */}
        <div className="text-center">
          <div className="inline-flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-zinc-950 sm:text-3xl">
              Voxdeskk Copilot - Meeting Assistant
            </h1>
            <Info className="h-4 w-4 text-zinc-400" />
          </div>
          <p className="mx-auto mt-2.5 max-w-2xl text-xs leading-relaxed text-zinc-500">
            Real-time AI in your corner — scenario-configured, action-capable, invisible to screen share.
          </p>

          {/* Desktop Download Pills */}
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
            {[
              "macOS · Apple Silicon",
              "macOS · Intel",
              "Windows · x64",
            ].map((target) => (
              <button
                key={target}
                type="button"
                onClick={() => setDownloadModal(target)}
                className="inline-flex items-center gap-2 rounded-full bg-[#0070f3] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#005cc5]"
              >
                <span>{target}</span>
                <Download className="h-3.5 w-3.5" />
              </button>
            ))}
          </div>

          {/* Search */}
          <div className="mx-auto mt-6 flex max-w-xl items-center gap-2.5 rounded-xl border border-zinc-200 bg-white px-4 py-2.5 shadow-xs focus-within:border-[#0070f3]">
            <Search className="h-4 w-4 text-zinc-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search assistants… (⌘K)"
              className="w-full bg-transparent text-xs text-zinc-900 outline-none placeholder:text-zinc-400"
            />
          </div>

          {/* Tabs */}
          <div className="mt-5 flex justify-center">
            <div className="inline-flex rounded-xl border border-zinc-200 bg-white p-1">
              <button
                type="button"
                onClick={() => setTab("featured")}
                className={`rounded-lg px-6 py-1.5 text-xs transition ${
                  tab === "featured"
                    ? "bg-zinc-200/80 font-bold text-zinc-950"
                    : "text-zinc-500 hover:text-zinc-800"
                }`}
              >
                Featured
              </button>
              <button
                type="button"
                onClick={() => setTab("mine")}
                className={`rounded-lg px-6 py-1.5 text-xs transition ${
                  tab === "mine"
                    ? "bg-zinc-200/80 font-bold text-zinc-950"
                    : "text-zinc-500 hover:text-zinc-800"
                }`}
              >
                My Assistants
              </button>
            </div>
          </div>
        </div>

        {/* Grid */}
        <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {visible.map((ast) => (
            <div
              key={ast.id}
              className="card-elevated flex flex-col justify-between overflow-hidden rounded-2xl border border-zinc-200 bg-white"
            >
              <div>
                <div
                  className="flex h-44 items-center justify-center border-b border-zinc-100"
                  style={{ backgroundColor: `${ast.avatarBg}88` }}
                >
                  <AvatarBadge
                    initials={ast.avatarInitials}
                    bg={ast.avatarBg}
                    fg={ast.avatarFg}
                    size="xl"
                  />
                </div>
                <div className="p-4 text-center">
                  <h2 className="text-xs font-bold text-zinc-950">{ast.title}</h2>
                  <p className="mt-1.5 line-clamp-2 text-[11px] leading-relaxed text-zinc-500">
                    {ast.description}
                  </p>
                </div>
              </div>

              <div className="flex gap-2 px-4 pb-4">
                <button
                  type="button"
                  onClick={() => void handleRemix(ast)}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-blue-300 py-1.5 text-xs font-medium text-[#0070f3] hover:bg-blue-50"
                >
                  <Shuffle className="h-3.5 w-3.5" /> Remix
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveHud(ast);
                    setHudFeed([]);
                  }}
                  className="inline-flex items-center justify-center gap-1 rounded-lg bg-zinc-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-zinc-800"
                  title="Launch web Copilot HUD"
                >
                  <Headphones className="h-3.5 w-3.5" /> HUD
                </button>
              </div>
            </div>
          ))}
        </div>

        {visible.length === 0 && (
          <div className="mt-10 rounded-2xl border border-dashed border-zinc-200 p-10 text-center text-xs text-zinc-500">
            No custom assistants yet. Click <strong>Remix</strong> on any Featured assistant to clone it here.
          </div>
        )}
      </div>

      {/* Live Copilot HUD Modal */}
      {activeHud && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
          onClick={() => setActiveHud(null)}
        >
          <div
            className="w-full max-w-lg rounded-2xl border border-zinc-200 bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-zinc-100 pb-3">
              <div className="flex items-center gap-2.5">
                <Sparkles className="h-4 w-4 text-[#0070f3]" />
                <h3 className="text-sm font-bold text-zinc-950">
                  {activeHud.title} — Live HUD
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveHud(null)}
                className="rounded p-1 text-zinc-400 hover:bg-zinc-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 flex flex-wrap gap-1.5">
              {activeHud.quickActions.map((qa) => (
                <button
                  key={qa}
                  type="button"
                  onClick={() => triggerSuggestion(qa)}
                  className="rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-[11px] font-medium text-[#0070f3] hover:bg-blue-100"
                >
                  {qa}
                </button>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                triggerSuggestion(meetingCue);
              }}
              className="mt-4 flex gap-2"
            >
              <input
                type="text"
                value={meetingCue}
                onChange={(e) => setMeetingCue(e.target.value)}
                placeholder="Paste what the other person just said (e.g. 'Your pricing is too high')..."
                className="flex-1 rounded-lg border border-zinc-200 px-3 py-2 text-xs outline-none focus:border-[#0070f3]"
              />
              <button
                type="submit"
                disabled={hudLoading}
                className="rounded-lg bg-[#0070f3] px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
              >
                {hudLoading ? "..." : "Assist"}
              </button>
            </form>

            <div className="mt-4 max-h-60 space-y-2.5 overflow-y-auto">
              {hudFeed.length === 0 ? (
                <div className="rounded-xl bg-zinc-50 p-4 text-xs text-zinc-500">
                  Trigger rules active:
                  <ul className="mt-2 list-disc space-y-1 pl-4">
                    {activeHud.triggerRules.map((r, i) => (
                      <li key={i}>{r}</li>
                    ))}
                  </ul>
                </div>
              ) : (
                hudFeed.map((item, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-xs"
                  >
                    <div className="text-[10px] text-zinc-400">
                      Cue: &ldquo;{item.cue}&rdquo;
                    </div>
                    <div className="mt-1 font-semibold text-zinc-900">
                      Suggested Response: {item.suggestion}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Companion App Modal */}
      {downloadModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onClick={() => setDownloadModal(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-zinc-950">
                Voxdeskk Copilot ({downloadModal})
              </h3>
              <button
                type="button"
                onClick={() => setDownloadModal(null)}
                className="rounded p-1 text-zinc-400 hover:bg-zinc-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-zinc-600">
              Your web Copilot HUD is already active right here in Voxdeskk (click <strong>HUD</strong> on any assistant card). To connect the local desktop overlay via MCP or CLI, use your workspace MCP endpoint:
            </p>
            <pre className="mt-3 overflow-x-auto rounded-lg bg-zinc-900 p-3 text-[11px] text-zinc-100">
              {`# Connect Copilot HUD to Voxdeskk MCP\nURL: http://localhost:3000/api/mcp`}
            </pre>
            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={() => setDownloadModal(null)}
                className="rounded-lg bg-[#0070f3] px-4 py-2 text-xs font-semibold text-white"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
