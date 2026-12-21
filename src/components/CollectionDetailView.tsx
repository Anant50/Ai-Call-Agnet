"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  LayoutGrid,
  List,
  Play,
  Search,
  Share2,
  Tag,
} from "lucide-react";
import { AvatarBadge } from "./AvatarBadge";
import { useApp } from "./AppContext";
import type { Collection, Scenario } from "@/lib/types";

interface ResolvedModule {
  id: string;
  title: string;
  scenarios: Scenario[];
}

interface CollectionDetailViewProps {
  collection: Collection;
  modules: ResolvedModule[];
  completedScenarioIds: string[];
}

export function CollectionDetailView({
  collection,
  modules,
  completedScenarioIds,
}: CollectionDetailViewProps) {
  const { startLiveSession, setSignInOpen, user, showToast } = useApp();
  const [query, setQuery] = useState("");
  const [viewMode, setViewMode] = useState<"list" | "grid">("list");
  const [openModules, setOpenModules] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(modules.map((m, i) => [m.id, i === 0]))
  );
  const [selectedTag, setSelectedTag] = useState<string | null>(null);

  const allScenarios = useMemo(
    () => modules.flatMap((m) => m.scenarios),
    [modules]
  );

  const allTags = useMemo(
    () => Array.from(new Set(allScenarios.flatMap((s) => s.tags))),
    [allScenarios]
  );

  const toggleModule = (id: string) => {
    setOpenModules((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleShare = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      showToast("Course link copied");
    } catch {
      showToast("Link copied");
    }
  };

  return (
    <div className="min-h-full bg-white px-4 py-6 pb-20 md:px-10">
      <div className="mx-auto max-w-5xl">
        {/* Breadcrumb */}
        <div className="flex items-center gap-2 text-xs text-zinc-500">
          <Link href="/" className="hover:text-zinc-900">
            Home
          </Link>
          <span>&gt;</span>
          <Link href="/library" className="hover:text-zinc-900">
            Courses
          </Link>
          <span>&gt;</span>
          <span className="text-zinc-900">{collection.title}</span>
        </div>

        {/* Title + Actions */}
        <div className="mt-3 flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-zinc-950 sm:text-3xl">
              {collection.title}
            </h1>
            {!user && (
              <p className="mt-2 text-xs text-zinc-600">
                25 free minutes when you sign up.{" "}
                <button
                  type="button"
                  onClick={() => setSignInOpen(true)}
                  className="text-[#0070f3] underline"
                >
                  Sign in
                </button>
              </p>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                if (allScenarios[0]) startLiveSession(allScenarios[0]);
              }}
              className="inline-flex items-center gap-2 rounded-lg bg-[#db2777] px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-pink-700"
            >
              <Play className="h-3.5 w-3.5 fill-white" /> Play All
            </button>
            <button
              type="button"
              onClick={() => void handleShare()}
              className="inline-flex items-center gap-2 rounded-lg border border-cyan-300 bg-white px-4 py-2 text-xs font-medium text-cyan-700 hover:bg-cyan-50"
            >
              <Share2 className="h-3.5 w-3.5" /> Share
            </button>
          </div>
        </div>

        <p className="mt-4 max-w-3xl text-xs leading-relaxed text-zinc-700">
          {collection.description}
        </p>

        {/* Badges */}
        <div className="mt-3 flex items-center gap-2">
          <span className="rounded-full bg-zinc-100 px-3 py-1 text-[11px] font-medium text-zinc-700">
            {allScenarios.length} scenarios
          </span>
          {collection.isPublic && (
            <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-[11px] font-semibold text-emerald-700">
              Public
            </span>
          )}
        </div>

        {/* Search + Topics + View Mode */}
        <div className="mt-6 flex flex-wrap items-center gap-2.5">
          <div className="flex min-w-[220px] flex-1 items-center gap-2 rounded-xl border border-zinc-200 bg-white px-3.5 py-2 sm:max-w-sm">
            <Search className="h-3.5 w-3.5 text-zinc-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search scenarios... (⌘K)"
              className="w-full bg-transparent text-xs text-zinc-900 outline-none placeholder:text-zinc-400"
            />
          </div>

          <div className="relative flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs">
            <Tag className="h-3.5 w-3.5 text-zinc-500" />
            <select
              aria-label="Filter by topic"
              value={selectedTag ?? ""}
              onChange={(e) => setSelectedTag(e.target.value || null)}
              className="cursor-pointer bg-transparent text-xs text-zinc-700 outline-none"
            >
              <option value="">Topics</option>
              {allTags.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <div className="inline-flex rounded-xl border border-zinc-200 bg-zinc-50 p-1">
            <button
              type="button"
              onClick={() => setViewMode("list")}
              aria-label="List view"
              className={`rounded-lg p-1.5 ${
                viewMode === "list"
                  ? "bg-blue-50 text-[#0070f3]"
                  : "text-zinc-500 hover:text-zinc-800"
              }`}
            >
              <List className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode("grid")}
              aria-label="Grid view"
              className={`rounded-lg p-1.5 ${
                viewMode === "grid"
                  ? "bg-blue-50 text-[#0070f3]"
                  : "text-zinc-500 hover:text-zinc-800"
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Modules */}
        <div className="mt-6 space-y-3">
          {modules.map((mod) => {
            const filtered = mod.scenarios.filter((s) => {
              const matchesQ =
                !query.trim() ||
                s.title.toLowerCase().includes(query.toLowerCase()) ||
                s.description.toLowerCase().includes(query.toLowerCase());
              const matchesTag =
                !selectedTag || s.tags.includes(selectedTag);
              return matchesQ && matchesTag;
            });
            const doneCount = mod.scenarios.filter((s) =>
              completedScenarioIds.includes(s.id)
            ).length;
            const expanded = openModules[mod.id] ?? false;

            return (
              <div
                key={mod.id}
                className="overflow-hidden rounded-xl border border-zinc-200 bg-white"
              >
                <button
                  type="button"
                  onClick={() => toggleModule(mod.id)}
                  className="flex w-full items-center justify-between bg-zinc-50/90 px-4 py-3 text-left hover:bg-zinc-100/75"
                >
                  <span className="flex items-center gap-2 text-xs font-bold text-zinc-900">
                    {expanded ? (
                      <ChevronDown className="h-4 w-4 text-zinc-500" />
                    ) : (
                      <ChevronRight className="h-4 w-4 text-zinc-500" />
                    )}
                    {mod.title}
                  </span>
                  <span className="text-[11px] text-zinc-500">
                    {doneCount} of {mod.scenarios.length} calls done
                  </span>
                </button>

                {expanded && (
                  <div
                    className={
                      viewMode === "grid"
                        ? "grid grid-cols-1 gap-4 p-4 sm:grid-cols-2"
                        : "divide-y divide-zinc-100"
                    }
                  >
                    {filtered.map((scn, idx) => {
                      const isDone = completedScenarioIds.includes(scn.id);
                      return (
                        <div
                          key={scn.id}
                          className={`flex items-center justify-between gap-4 px-4 py-3.5 ${
                            viewMode === "grid"
                              ? "rounded-xl border border-zinc-200"
                              : ""
                          }`}
                        >
                          <div className="flex min-w-0 items-center gap-3.5">
                            <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-zinc-100 text-[11px] font-semibold text-zinc-600">
                              {isDone ? (
                                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                              ) : (
                                idx + 1
                              )}
                            </span>
                            <AvatarBadge
                              initials={scn.avatarInitials}
                              bg={scn.avatarBg}
                              fg={scn.avatarFg}
                              size="md"
                            />
                            <div className="min-w-0">
                              <Link
                                href={`/library/${scn.slug}`}
                                className="block truncate text-xs font-bold text-zinc-900 hover:text-[#0070f3]"
                              >
                                {scn.title}
                              </Link>
                              <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-zinc-500">
                                {scn.description}
                              </p>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => startLiveSession(scn)}
                            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#0070f3] px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-[#005cc5]"
                          >
                            <Play className="h-3 w-3 fill-white" /> Start
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
