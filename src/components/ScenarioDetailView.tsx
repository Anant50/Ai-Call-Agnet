"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  BarChart3,
  BookOpen,
  CheckCircle2,
  Copy,
  Lightbulb,
  MessageSquare,
  MoreVertical,
  Play,
  Rocket,
  Share2,
  Shuffle,
  Target,
  UserCheck,
  X,
} from "lucide-react";
import { AvatarBadge } from "./AvatarBadge";
import { useApp } from "./AppContext";
import type { Scenario, SessionRecord } from "@/lib/types";

interface ScenarioDetailViewProps {
  scenario: Scenario;
  sessions: SessionRecord[];
}

export function ScenarioDetailView({
  scenario,
  sessions,
}: ScenarioDetailViewProps) {
  const { startLiveSession, showToast } = useApp();
  const [tab, setTab] = useState<"details" | "sessions" | "analytics">("details");
  const [guideOpen, setGuideOpen] = useState(false);

  const handleShare = async () => {
    const url = window.location.href;
    try {
      await navigator.clipboard.writeText(url);
      showToast("Scenario link copied to clipboard");
    } catch {
      showToast(url);
    }
  };

  const handleCopyPrompt = async () => {
    const prompt = `Improve this Voxdeskk scenario ("${scenario.title}", id=${scenario.id}) using MCP: refine system prompt and add sharper rubric edge cases.`;
    try {
      await navigator.clipboard.writeText(prompt);
      showToast("Copied agent prompt to clipboard");
    } catch {
      showToast("Copied agent prompt");
    }
  };

  const completed = sessions.filter((s) => s.status === "completed");
  const avgScore =
    completed.length > 0
      ? Math.round(
          completed.reduce((sum, s) => sum + (s.overallScore ?? 0), 0) /
            completed.length
        )
      : null;

  return (
    <div className="min-h-full bg-white px-4 py-6 pb-20 md:px-10">
      <div className="mx-auto max-w-4xl">
        {/* Breadcrumb */}
        <div className="flex items-center gap-2 text-xs text-zinc-500">
          <Link href="/" className="hover:text-zinc-900">
            Home
          </Link>
          <span>&gt;</span>
          <Link href="/library" className="hover:text-zinc-900">
            Library
          </Link>
          <span>&gt;</span>
          <span className="truncate text-zinc-900">{scenario.title}</span>
        </div>

        {/* Title */}
        <h1 className="mt-3 text-2xl font-bold tracking-tight text-zinc-950 sm:text-3xl">
          {scenario.title}
        </h1>

        {/* Action Row */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => startLiveSession(scenario)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-blue-300 bg-white px-4 py-1.5 text-xs font-medium text-[#0070f3] transition hover:bg-blue-50"
            >
              <Play className="h-3.5 w-3.5" /> Join
            </button>
            <button
              type="button"
              onClick={() => void handleShare()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-300 bg-white px-4 py-1.5 text-xs font-medium text-cyan-700 transition hover:bg-cyan-50"
            >
              <Share2 className="h-3.5 w-3.5" /> Share
            </button>
            <Link
              href={`/studio?remix=${encodeURIComponent(scenario.slug)}`}
              title="Remix in Studio"
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
            >
              <Shuffle className="h-3.5 w-3.5" /> Remix
            </Link>
            <Link
              href={`/library/edit/${encodeURIComponent(scenario.id)}`}
              aria-label="Edit scenario"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-200 text-zinc-600 hover:bg-zinc-50"
            >
              <MoreVertical className="h-3.5 w-3.5" />
            </Link>
          </div>

          <button
            type="button"
            onClick={() => void handleCopyPrompt()}
            className="inline-flex items-center gap-2 rounded-lg border border-zinc-200 bg-white px-3.5 py-1.5 text-xs text-zinc-700 hover:bg-zinc-50"
          >
            <span>Improve in your agent</span>
            <Copy className="h-3.5 w-3.5 text-zinc-400" />
          </button>
        </div>

        {/* Sub-tabs */}
        <div className="mt-6 flex justify-center">
          <div className="inline-flex rounded-xl border border-zinc-200 bg-white p-1">
            {(
              [
                { id: "details", label: "Details" },
                { id: "sessions", label: `Sessions (${sessions.length})` },
                { id: "analytics", label: "Analytics" },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`rounded-lg px-5 py-1.5 text-xs transition ${
                  tab === t.id
                    ? "bg-zinc-200/80 font-bold text-zinc-950"
                    : "text-zinc-500 hover:text-zinc-800"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {/* Tab Body */}
        {tab === "details" && (
          <div className="mt-6 rounded-2xl border border-zinc-200 bg-white p-6 md:p-10">
            <div className="flex flex-col items-center border-b border-zinc-100 pb-7">
              <AvatarBadge
                initials={scenario.avatarInitials}
                bg={scenario.avatarBg}
                fg={scenario.avatarFg}
                size="xl"
              />
              <div className="mt-3 text-xs font-semibold text-zinc-900">
                {scenario.personaName}
              </div>
              <div className="text-[11px] text-zinc-500">
                {scenario.personaRole} · {scenario.voice}
              </div>
            </div>

            <div className="mt-7 space-y-7 text-xs leading-relaxed text-zinc-700">
              <section className="border-b border-zinc-100 pb-6">
                <h2 className="flex items-center gap-2 text-sm font-bold text-[#0070f3]">
                  <MessageSquare className="h-4 w-4" /> Overview
                </h2>
                <p className="mt-2">{scenario.overview}</p>
              </section>

              <section className="border-b border-zinc-100 pb-6">
                <h2 className="flex items-center gap-2 text-sm font-bold text-[#0070f3]">
                  <UserCheck className="h-4 w-4" /> Your Instructions
                </h2>
                <p className="mt-2">{scenario.instructions}</p>
              </section>

              <section className="border-b border-zinc-100 pb-6">
                <h2 className="flex items-center gap-2 text-sm font-bold text-pink-600">
                  <Target className="h-4 w-4" /> Your Goal
                </h2>
                <p className="mt-2">{scenario.goal}</p>
              </section>

              <section className="border-b border-zinc-100 pb-6">
                <h2 className="flex items-center gap-2 text-sm font-bold text-zinc-900">
                  What to Expect from {scenario.personaName}
                </h2>
                <ul className="mt-2.5 list-disc space-y-1.5 pl-5">
                  {scenario.whatToExpect.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              </section>

              <section className="border-b border-zinc-100 pb-6">
                <h2 className="flex items-center gap-2 text-sm font-bold text-zinc-900">
                  <BarChart3 className="h-4 w-4 text-[#0070f3]" /> Success Metrics
                </h2>
                <ul className="mt-2.5 space-y-2">
                  {scenario.rubric.map((r) => (
                    <li key={r.id} className="flex items-start gap-2">
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                      <span>
                        <strong>{r.name} ({r.weight}%):</strong> {r.description}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>

              <section className="border-b border-zinc-100 pb-6">
                <h2 className="flex items-center gap-2 text-sm font-bold text-zinc-900">
                  <Lightbulb className="h-4 w-4 text-amber-500" /> Pro Tips
                </h2>
                <ul className="mt-2.5 list-disc space-y-1.5 pl-5">
                  {scenario.proTips.map((tip, idx) => (
                    <li key={idx}>{tip}</li>
                  ))}
                </ul>
              </section>

              <section>
                <h2 className="flex items-center gap-2 text-sm font-bold text-zinc-900">
                  <Rocket className="h-4 w-4 text-[#0070f3]" /> Ready to Start?
                </h2>
                <p className="mt-2 text-zinc-600">
                  Click Join below to launch an interactive live voice or text session and get an automated rubric scorecard at the end.
                </p>
                <button
                  type="button"
                  onClick={() => startLiveSession(scenario)}
                  className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[#0070f3] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#005cc5]"
                >
                  <Play className="h-3.5 w-3.5 fill-white" /> Join Session
                </button>
              </section>
            </div>
          </div>
        )}

        {tab === "sessions" && (
          <div className="mt-6 space-y-3">
            {sessions.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-zinc-200 p-10 text-center">
                <p className="text-xs text-zinc-500">
                  No recorded sessions for this scenario yet.
                </p>
                <button
                  type="button"
                  onClick={() => startLiveSession(scenario)}
                  className="mt-4 rounded-lg bg-[#0070f3] px-4 py-2 text-xs font-semibold text-white"
                >
                  Start First Session
                </button>
              </div>
            ) : (
              sessions.map((ses) => (
                <Link
                  key={ses.id}
                  href={`/sessions/${ses.id}`}
                  className="flex items-center justify-between rounded-xl border border-zinc-200 bg-white p-4 transition hover:border-zinc-300"
                >
                  <div>
                    <div className="text-xs font-bold text-zinc-900">
                      Session · {new Date(ses.startedAt).toLocaleString()}
                    </div>
                    <div className="mt-1 text-[11px] text-zinc-500">
                      {ses.channel} · {Math.round(ses.durationSec / 60)}m{" "}
                      {ses.durationSec % 60}s · {ses.transcript.length} turns
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    {ses.overallScore !== undefined ? (
                      <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-[#0070f3]">
                        {ses.overallScore}/100
                      </span>
                    ) : (
                      <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-700">
                        {ses.status}
                      </span>
                    )}
                    <span className="text-xs text-[#0070f3]">View →</span>
                  </div>
                </Link>
              ))
            )}
          </div>
        )}

        {tab === "analytics" && (
          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-zinc-200 bg-white p-5">
              <div className="text-[11px] text-zinc-500">Total Runs</div>
              <div className="mt-2 text-2xl font-bold text-zinc-950">
                {sessions.length}
              </div>
            </div>
            <div className="rounded-2xl border border-zinc-200 bg-white p-5">
              <div className="text-[11px] text-zinc-500">Average Score</div>
              <div className="mt-2 text-2xl font-bold text-[#0070f3]">
                {avgScore !== null ? `${avgScore}/100` : "—"}
              </div>
            </div>
            <div className="rounded-2xl border border-zinc-200 bg-white p-5">
              <div className="text-[11px] text-zinc-500">Deployment Channels</div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {scenario.channels.map((ch) => (
                  <span
                    key={ch}
                    className="rounded-full border border-zinc-200 bg-zinc-50 px-2.5 py-0.5 text-[10px] font-medium text-zinc-700"
                  >
                    {ch}
                  </span>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Floating How to Use button */}
      <button
        type="button"
        onClick={() => setGuideOpen(true)}
        className="fixed right-6 bottom-6 z-30 inline-flex items-center gap-2 rounded-xl bg-[#0070f3] px-4 py-2.5 text-xs font-semibold text-white shadow-lg hover:bg-[#005cc5]"
      >
        <BookOpen className="h-3.5 w-3.5" /> How to Use
      </button>

      {guideOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onClick={() => setGuideOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-zinc-900">
                How to Use This Scenario
              </h3>
              <button
                type="button"
                onClick={() => setGuideOpen(false)}
                className="rounded p-1 text-zinc-400 hover:bg-zinc-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <ol className="mt-4 list-decimal space-y-2 pl-4 text-xs text-zinc-600">
              <li>Click <strong>Join</strong> to launch the live voice & text simulator.</li>
              <li>Use your microphone or type responses naturally across 3–6 turns.</li>
              <li>Click <strong>End & Score</strong> to generate a rubric breakdown saved under Sessions.</li>
              <li>Click <strong>Remix</strong> to clone and customize the persona or rubric in Studio.</li>
            </ol>
          </div>
        </div>
      )}
    </div>
  );
}
