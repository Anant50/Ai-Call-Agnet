import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { readStore } from "@/lib/store";
import { Activity, ArrowRight, CheckCircle2, Clock } from "lucide-react";

async function SessionsContent() {
  await connection();
  const store = await readStore();
  const completed = store.sessions.filter((s) => s.status === "completed");
  const avgScore =
    completed.length > 0
      ? Math.round(
          completed.reduce((sum, s) => sum + (s.overallScore ?? 0), 0) /
            completed.length
        )
      : 0;

  return (
    <div className="min-h-full bg-white px-4 py-8 pb-20 md:px-10">
      <div className="mx-auto max-w-5xl">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-zinc-950">
              Sessions & Evaluations
            </h1>
            <p className="mt-1 text-xs text-zinc-500">
              Inspect transcripts, rubric scores, and coaching feedback across every voice session.
            </p>
          </div>
          <Link
            href="/library"
            className="rounded-lg bg-[#0070f3] px-4 py-2 text-xs font-semibold text-white hover:bg-[#005cc5]"
          >
            New Practice Session
          </Link>
        </div>

        {/* Summary Metrics */}
        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-zinc-200 bg-zinc-50/50 p-5">
            <div className="text-[11px] text-zinc-500">Total Sessions</div>
            <div className="mt-1.5 text-2xl font-bold text-zinc-950">
              {store.sessions.length}
            </div>
          </div>
          <div className="rounded-2xl border border-zinc-200 bg-zinc-50/50 p-5">
            <div className="text-[11px] text-zinc-500">Completed & Scored</div>
            <div className="mt-1.5 text-2xl font-bold text-emerald-600">
              {completed.length}
            </div>
          </div>
          <div className="rounded-2xl border border-zinc-200 bg-zinc-50/50 p-5">
            <div className="text-[11px] text-zinc-500">Average Rubric Score</div>
            <div className="mt-1.5 text-2xl font-bold text-[#0070f3]">
              {avgScore}/100
            </div>
          </div>
        </div>

        {/* Sessions List */}
        <div className="mt-6 space-y-3">
          {store.sessions.map((ses) => (
            <Link
              key={ses.id}
              href={`/sessions/${ses.id}`}
              className="card-elevated flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-zinc-200 bg-white p-5 transition hover:border-zinc-300"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <Activity className="h-4 w-4 text-[#0070f3]" />
                  <h2 className="truncate text-sm font-bold text-zinc-950">
                    {ses.scenarioTitle}
                  </h2>
                </div>
                <div className="mt-1.5 flex flex-wrap items-center gap-3 text-[11px] text-zinc-500">
                  <span>With {ses.personaName}</span>
                  <span>·</span>
                  <span>{ses.channel}</span>
                  <span>·</span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    {Math.floor(ses.durationSec / 60)}m {ses.durationSec % 60}s
                  </span>
                  <span>·</span>
                  <span>{ses.transcript.length} turns</span>
                </div>
              </div>

              <div className="flex items-center gap-3">
                {ses.overallScore !== undefined ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-[#0070f3]">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {ses.overallScore}/100
                  </span>
                ) : (
                  <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-700">
                    In Progress
                  </span>
                )}
                <ArrowRight className="h-4 w-4 text-zinc-400" />
              </div>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function SessionsPage() {
  return (
    <Suspense fallback={<div className="p-8 text-xs text-zinc-400">Loading sessions...</div>}>
      <SessionsContent />
    </Suspense>
  );
}
