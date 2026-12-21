"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Play, Search } from "lucide-react";
import { AvatarBadge } from "./AvatarBadge";
import { useApp } from "./AppContext";
import type { Collection, Scenario } from "@/lib/types";

interface LibraryBrowserProps {
  scenarios: Scenario[];
  collections: Array<Collection & { scenarioCount: number }>;
}

const DOT_CATEGORIES = [
  { label: "Product Manager", dot: "#2563eb" },
  { label: "Software Engineer", dot: "#16a34a" },
  { label: "Leadership", dot: "#8b5cf6" },
  { label: "Sales", dot: "#d97706" },
  { label: "MBA", dot: "#db2777" },
] as const;

export function LibraryBrowser({ scenarios, collections }: LibraryBrowserProps) {
  const { startLiveSession, setCommandOpen } = useApp();
  const [tab, setTab] = useState<"scenarios" | "courses" | "coach">("scenarios");
  const [query, setQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);

  const visibleScenarios = useMemo(() => {
    let list = scenarios;
    if (tab === "coach") {
      list = list.filter((s) => s.isCoach || s.category === "Coaching");
    }
    if (selectedCategory) {
      list = list.filter(
        (s) =>
          s.category.toLowerCase() === selectedCategory.toLowerCase() ||
          s.tags.some((t) => t.toLowerCase() === selectedCategory.toLowerCase())
      );
    }
    if (query.trim()) {
      const q = query.trim().toLowerCase();
      list = list.filter(
        (s) =>
          s.title.toLowerCase().includes(q) ||
          s.description.toLowerCase().includes(q) ||
          s.personaName.toLowerCase().includes(q) ||
          s.category.toLowerCase().includes(q)
      );
    }
    return list;
  }, [scenarios, tab, selectedCategory, query]);

  const visibleCollections = useMemo(() => {
    if (!query.trim()) return collections;
    const q = query.trim().toLowerCase();
    return collections.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        c.description.toLowerCase().includes(q)
    );
  }, [collections, query]);

  return (
    <div className="min-h-full bg-white px-4 py-8 md:px-10">
      <div className="mx-auto max-w-6xl">
        {/* Header */}
        <div className="text-center">
          <h1 className="text-3xl font-bold tracking-tight text-zinc-950">
            Library
          </h1>
          <p className="mt-2 text-xs text-zinc-500 sm:text-sm">
            Scenarios, courses and coaches for high-stakes conversations.
          </p>

          {/* Search Box */}
          <div className="mx-auto mt-6 flex max-w-xl items-center gap-2.5 rounded-xl border border-zinc-200 bg-white px-4 py-2.5 shadow-xs focus-within:border-[#0070f3]">
            <Search className="h-4 w-4 text-zinc-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
                  e.preventDefault();
                  setCommandOpen(true);
                }
              }}
              placeholder="Search scenarios... (⌘K)"
              className="w-full bg-transparent text-xs text-zinc-900 outline-none placeholder:text-zinc-400"
            />
          </div>

          {/* Tabs: Scenarios | Courses | Coach */}
          <div className="mt-5 flex justify-center">
            <div className="inline-flex rounded-xl border border-zinc-200 bg-white p-1">
              {(
                [
                  { id: "scenarios", label: "Scenarios" },
                  { id: "courses", label: "Courses" },
                  { id: "coach", label: "Coach" },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`rounded-lg px-5 py-1.5 text-xs transition ${
                    tab === t.id
                      ? "bg-zinc-100 font-bold text-zinc-950"
                      : "text-zinc-500 hover:text-zinc-800"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {/* Colored Dot Category Pills */}
          {tab !== "courses" && (
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              {DOT_CATEGORIES.map((cat) => {
                const active = selectedCategory === cat.label;
                return (
                  <button
                    key={cat.label}
                    type="button"
                    onClick={() =>
                      setSelectedCategory((prev) =>
                        prev === cat.label ? null : cat.label
                      )
                    }
                    className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1 text-[11px] font-medium transition ${
                      active
                        ? "border-zinc-900 bg-zinc-900 text-white"
                        : "border-zinc-200 bg-white text-zinc-700 hover:border-zinc-300"
                    }`}
                  >
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: cat.dot }}
                    />
                    <span>{cat.label}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Content Grid */}
        {tab === "courses" ? (
          <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {visibleCollections.map((col) => (
              <Link
                key={col.id}
                href={`/collections/${col.slug}`}
                className="card-elevated flex flex-col justify-between rounded-2xl border border-zinc-200 bg-white p-5 transition hover:border-zinc-300"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="rounded-full border border-zinc-200 bg-zinc-50 px-2.5 py-0.5 text-[10px] font-semibold text-zinc-700">
                      {col.scenarioCount} scenarios
                    </span>
                    <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                      Public
                    </span>
                  </div>
                  <div
                    className="my-5 flex h-24 items-center justify-center rounded-xl border border-dashed text-xl font-bold tracking-widest"
                    style={{
                      borderColor: `${col.accentColor}55`,
                      backgroundColor: `${col.accentColor}0d`,
                      color: col.accentColor,
                    }}
                  >
                    {col.coverType.toUpperCase()}
                  </div>
                  <h2 className="text-sm font-bold text-zinc-950">{col.title}</h2>
                  <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-zinc-500">
                    {col.description}
                  </p>
                </div>
                <div className="mt-4 text-xs font-semibold text-[#0070f3]">
                  Open course →
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {visibleScenarios.map((scn) => (
              <div
                key={scn.id}
                className="card-elevated group flex flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white transition hover:border-zinc-300"
              >
                {/* Gray Top Banner + Overlapping Avatar */}
                <div className="relative h-20 bg-zinc-200/75">
                  <button
                    type="button"
                    onClick={() => startLiveSession(scn)}
                    aria-label={`Play ${scn.title}`}
                    className="absolute top-2.5 right-2.5 inline-flex h-7 w-7 items-center justify-center rounded-full bg-white/90 text-zinc-800 opacity-0 shadow-xs transition group-hover:opacity-100 hover:bg-[#0070f3] hover:text-white"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" />
                  </button>
                  <div className="absolute -bottom-9 left-1/2 -translate-x-1/2 rounded-full border-4 border-white bg-white shadow-xs">
                    <AvatarBadge
                      initials={scn.avatarInitials}
                      bg={scn.avatarBg}
                      fg={scn.avatarFg}
                      size="lg"
                    />
                  </div>
                </div>

                {/* Card Copy */}
                <Link
                  href={`/library/${scn.slug}`}
                  className="flex flex-1 flex-col justify-between px-4 pt-12 pb-5 text-center"
                >
                  <div>
                    <h2 className="line-clamp-2 text-xs font-bold leading-snug text-zinc-900 group-hover:text-[#0070f3]">
                      {scn.title}
                    </h2>
                    <p className="mt-2 line-clamp-2 text-[11px] leading-relaxed text-zinc-500">
                      {scn.description}
                    </p>
                  </div>
                  <div className="mt-3 flex items-center justify-center gap-1.5 text-[10px] text-zinc-400">
                    <span>{scn.category}</span>
                    <span>·</span>
                    <span>{scn.durationMinutes ? `${scn.durationMinutes}m` : "Unlimited"}</span>
                  </div>
                </Link>
              </div>
            ))}
          </div>
        )}

        {tab !== "courses" && visibleScenarios.length === 0 && (
          <div className="mt-12 rounded-2xl border border-dashed border-zinc-200 p-10 text-center">
            <p className="text-xs text-zinc-500">
              No scenarios matched your filter. Try clearing the search or create one in{" "}
              <Link href="/studio" className="font-semibold text-[#0070f3] underline">
                Agent Studio
              </Link>
              .
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
