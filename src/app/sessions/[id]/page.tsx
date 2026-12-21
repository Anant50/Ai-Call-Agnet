import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { notFound } from "next/navigation";
import { readStore } from "@/lib/store";
import { ArrowLeft, CheckCircle2, Sparkles, TrendingUp } from "lucide-react";

async function SessionDetailContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await connection();
  const { id } = await params;
  const store = await readStore();
  const session = store.sessions.find((s) => s.id === id);
  if (!session) {
    notFound();
  }

  return (
    <div className="min-h-full bg-white px-4 py-8 pb-20 md:px-10">
      <div className="mx-auto max-w-5xl">
        <Link
          href="/sessions"
          className="inline-flex items-center gap-1.5 text-xs text-zinc-500 hover:text-zinc-950"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Sessions
        </Link>

        <div className="mt-4 flex flex-wrap items-start justify-between gap-4 border-b border-zinc-200 pb-5">
          <div>
            <h1 className="text-2xl font-bold text-zinc-950">
              {session.scenarioTitle}
            </h1>
            <p className="mt-1 text-xs text-zinc-500">
              Persona: {session.personaName} · Channel: {session.channel} · Duration:{" "}
              {Math.floor(session.durationSec / 60)}m {session.durationSec % 60}s
            </p>
          </div>
          {session.overallScore !== undefined && (
            <div className="rounded-2xl border border-blue-200 bg-blue-50 px-5 py-3 text-center">
              <div className="text-[10px] font-bold tracking-wider text-blue-700 uppercase">
                Overall Score
              </div>
              <div className="text-2xl font-bold text-[#0070f3]">
                {session.overallScore} / 100
              </div>
            </div>
          )}
        </div>

        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* Transcript */}
          <div className="rounded-2xl border border-zinc-200 bg-white p-5 lg:col-span-2">
            <h2 className="text-sm font-bold text-zinc-950">
              Conversation Transcript
            </h2>
            <div className="mt-4 space-y-4">
              {session.transcript.map((turn) => (
                <div
                  key={turn.id}
                  className={`flex flex-col ${
                    turn.speaker === "user" ? "items-end" : "items-start"
                  }`}
                >
                  <div className="mb-1 flex items-center gap-2 text-[10px] text-zinc-400">
                    <span>
                      {turn.speaker === "user" ? "You" : session.personaName}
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
            </div>
          </div>

          {/* Rubric Scorecard */}
          <div className="space-y-4">
            <div className="rounded-2xl border border-zinc-200 bg-white p-5">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-[#0070f3]" />
                <h2 className="text-sm font-bold text-zinc-950">
                  Rubric Breakdown
                </h2>
              </div>
              {session.summary && (
                <p className="mt-2 text-xs leading-relaxed text-zinc-600">
                  {session.summary}
                </p>
              )}
              <div className="mt-4 space-y-3">
                {session.rubricScores.map((r) => (
                  <div key={r.criterionId} className="rounded-xl bg-zinc-50 p-3">
                    <div className="flex items-center justify-between text-xs font-bold text-zinc-900">
                      <span>{r.criterionName}</span>
                      <span className="text-[#0070f3]">
                        {r.score}/{r.maxScore}
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-zinc-200">
                      <div
                        className="h-full rounded-full bg-[#0070f3]"
                        style={{
                          width: `${Math.min(100, Math.round((r.score / r.maxScore) * 100))}%`,
                        }}
                      />
                    </div>
                    <p className="mt-1.5 text-[11px] text-zinc-500">
                      {r.feedback}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {session.strengths && session.strengths.length > 0 && (
              <div className="rounded-2xl border border-zinc-200 bg-white p-5">
                <h3 className="flex items-center gap-1.5 text-xs font-bold text-emerald-700">
                  <CheckCircle2 className="h-4 w-4" /> Strengths
                </h3>
                <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-zinc-600">
                  {session.strengths.map((s, idx) => (
                    <li key={idx}>{s}</li>
                  ))}
                </ul>

                {session.improvements && session.improvements.length > 0 && (
                  <>
                    <h3 className="mt-4 flex items-center gap-1.5 text-xs font-bold text-amber-700">
                      <TrendingUp className="h-4 w-4" /> Next Focus
                    </h3>
                    <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-zinc-600">
                      {session.improvements.map((s, idx) => (
                        <li key={idx}>{s}</li>
                      ))}
                    </ul>
                  </>
                )}
              </div>
            )}

            <Link
              href={`/library/${session.scenarioSlug}`}
              className="block w-full rounded-xl border border-blue-300 py-2.5 text-center text-xs font-semibold text-[#0070f3] hover:bg-blue-50"
            >
              Retry Scenario →
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function SessionDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<div className="p-8 text-xs text-zinc-400">Loading session...</div>}>
      <SessionDetailContent params={params} />
    </Suspense>
  );
}
