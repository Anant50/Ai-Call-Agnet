import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { readStore } from "@/lib/store";
import { AvatarBadge } from "@/components/AvatarBadge";
import { Edit, Play, Plus } from "lucide-react";

async function WorkspaceContent() {
  await connection();
  const store = await readStore();
  const customScenarios = store.scenarios.filter((s) => s.createdBy !== "voxdeskk-team");
  const allScenarios = customScenarios.length > 0 ? customScenarios : store.scenarios.slice(0, 6);

  return (
    <div className="dot-grid-bg min-h-full px-4 py-8 pb-20 md:px-10">
      <div className="mx-auto max-w-5xl">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-zinc-950">My Workspace</h1>
            <p className="mt-1 text-xs text-zinc-500">
              Your custom voice agents, drafts, and recent evaluations.
            </p>
          </div>
          <Link
            href="/studio"
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0070f3] px-4 py-2 text-xs font-semibold text-white hover:bg-[#005cc5]"
          >
            <Plus className="h-3.5 w-3.5" /> New Agent
          </Link>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {allScenarios.map((scn) => (
            <div
              key={scn.id}
              className="card-elevated flex flex-col justify-between rounded-2xl border border-zinc-200 bg-white p-5"
            >
              <div>
                <div className="flex items-center gap-3">
                  <AvatarBadge
                    initials={scn.avatarInitials}
                    bg={scn.avatarBg}
                    fg={scn.avatarFg}
                    size="sm"
                  />
                  <div className="min-w-0">
                    <Link
                      href={`/library/${scn.slug}`}
                      className="block truncate text-xs font-bold text-zinc-950 hover:text-[#0070f3]"
                    >
                      {scn.title}
                    </Link>
                    <div className="text-[11px] text-zinc-500">
                      {scn.voice} · {scn.category}
                    </div>
                  </div>
                </div>
                <p className="mt-3 line-clamp-2 text-[11px] leading-relaxed text-zinc-600">
                  {scn.description}
                </p>
              </div>

              <div className="mt-4 flex gap-2">
                <Link
                  href={`/library/edit/${scn.id}?view=preview`}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#0070f3] py-1.5 text-xs font-semibold text-white hover:bg-[#005cc5]"
                >
                  <Play className="h-3 w-3 fill-white" /> Preview
                </Link>
                <Link
                  href={`/library/edit/${scn.id}`}
                  className="inline-flex items-center justify-center gap-1 rounded-lg border border-zinc-200 px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
                >
                  <Edit className="h-3 w-3" /> Edit
                </Link>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function WorkspacePage() {
  return (
    <Suspense fallback={<div className="p-8 text-xs text-zinc-400">Loading workspace...</div>}>
      <WorkspaceContent />
    </Suspense>
  );
}
