"use client";

import React, { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  Copy,
  Globe,
  Phone,
  Play,
  Shuffle,
  Sparkles,
  SquarePen,
  Tag,
  Video,
} from "lucide-react";
import { AvatarBadge } from "./AvatarBadge";
import { useApp } from "./AppContext";
import type { Collection, Scenario } from "@/lib/types";

interface HomeWorkspaceProps {
  initialScenarios: Scenario[];
  initialCollections: Array<Collection & { scenarioCount: number }>;
}

const PRACTISE_CHIPS = ["Sales", "Hiring", "Coaching", "Something else"] as const;
const BUILD_CHANNELS = [
  { label: "Phone number", icon: Phone, prompt: "Build an outbound sales agent with a dedicated phone number that qualifies inbound and outbound leads and books demos." },
  { label: "Online meetings", icon: Video, prompt: "Build an AI meeting teammate that joins Google Meet and Zoom calls to interview candidates and score rubrics." },
  { label: "Website", icon: Globe, prompt: "Build an interactive website embed voice assistant that shares product walkthroughs and answers pricing questions." },
  { label: "ChatGPT / Claude", icon: Tag, prompt: "Connect Voxdeskk MCP so ChatGPT and Claude can create custom practice scenarios and inspect call analytics." },
] as const;

export function HomeWorkspace({
  initialScenarios,
  initialCollections,
}: HomeWorkspaceProps) {
  const router = useRouter();
  const { startLiveSession, showToast, setCommandOpen } = useApp();

  const [mode, setMode] = useState<"practise" | "build">("practise");
  const [prompt, setPrompt] = useState("");
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);
  const [selectedScenario, setSelectedScenario] = useState<Scenario>(
    initialScenarios[0]
  );

  const carouselRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        e.key === "/" &&
        document.activeElement?.tagName !== "INPUT" &&
        document.activeElement?.tagName !== "TEXTAREA"
      ) {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const filteredScenarios = activeCategory
    ? activeCategory === "Something else"
      ? initialScenarios.filter(
          (s) => !["Sales", "Hiring", "Coaching"].includes(s.category)
        )
      : initialScenarios.filter(
          (s) =>
            s.category.toLowerCase() === activeCategory.toLowerCase() ||
            s.tags.some((t) => t.toLowerCase() === activeCategory.toLowerCase())
        )
    : initialScenarios.slice(0, 6);

  const handleSubmitOmnibox = async () => {
    const trimmed = prompt.trim();
    if (!trimmed) {
      startLiveSession(selectedScenario);
      return;
    }

    setGenerating(true);
    try {
      const res = await fetch("/api/agents/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: trimmed,
          channel: mode === "build" ? "Phone number" : "Web",
          save: true,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { scenario: Scenario };
        if (mode === "build") {
          showToast("Agent blueprint generated — opening Studio");
          router.push(`/studio?id=${encodeURIComponent(data.scenario.id)}`);
        } else {
          showToast(`Created live scenario: ${data.scenario.title}`);
          startLiveSession(data.scenario);
        }
      }
    } finally {
      setGenerating(false);
    }
  };

  const handleCopyAgentSetup = async () => {
    const mcpUrl = `${window.location.origin}/api/mcp`;
    const text = `Connect Voxdeskk MCP server at ${mcpUrl} to create voice AI scenarios, inspect sessions, and pull rubric analytics.`;
    try {
      await navigator.clipboard.writeText(text);
      showToast("Copied agent MCP setup prompt");
    } catch {
      showToast(`MCP URL: ${mcpUrl}`);
    }
  };

  const scrollCarousel = (dir: "prev" | "next") => {
    if (!carouselRef.current) return;
    const offset = dir === "next" ? 420 : -420;
    carouselRef.current.scrollBy({ left: offset, behavior: "smooth" });
  };

  // Interleave scenarios and collections like the reference carousel
  const carouselItems: Array<
    | { kind: "scenario"; item: Scenario }
    | { kind: "collection"; item: Collection & { scenarioCount: number } }
  > = [];
  const scns = filteredScenarios.length > 0 ? filteredScenarios : initialScenarios.slice(0, 6);
  scns.forEach((scn, idx) => {
    carouselItems.push({ kind: "scenario", item: scn });
    if (idx === 2 && initialCollections[0]) {
      carouselItems.push({ kind: "collection", item: initialCollections[0] });
    }
    if (idx === 4 && initialCollections[1]) {
      carouselItems.push({ kind: "collection", item: initialCollections[1] });
    }
  });
  if (scns.length <= 2 && initialCollections[0]) {
    carouselItems.push({ kind: "collection", item: initialCollections[0] });
  }

  return (
    <div className="dot-grid-bg relative min-h-full px-4 pt-8 pb-10 md:px-10 md:pt-12">
      <div className="mx-auto max-w-5xl">
        {/* Segmented Mode Toggle */}
        <div className="flex justify-center">
          <div className="inline-flex rounded-xl border border-zinc-200 bg-white/90 p-1 shadow-xs">
            <button
              type="button"
              onClick={() => setMode("practise")}
              className={`rounded-lg px-4 py-1.5 text-xs transition ${
                mode === "practise"
                  ? "border border-zinc-200 bg-white font-bold text-zinc-900 shadow-xs"
                  : "text-zinc-500 hover:text-zinc-800"
              }`}
            >
              Practise
            </button>
            <button
              type="button"
              onClick={() => setMode("build")}
              className={`rounded-lg px-4 py-1.5 text-xs transition ${
                mode === "build"
                  ? "border border-zinc-200 bg-white font-bold text-zinc-900 shadow-xs"
                  : "text-zinc-500 hover:text-zinc-800"
              }`}
            >
              Build an agent
            </button>
          </div>
        </div>

        {/* Hero Heading */}
        <h1 className="mt-5 text-center text-2xl font-bold tracking-tight text-zinc-950 sm:text-3xl">
          Build{" "}
          <span className="relative inline-flex items-center px-1 font-serif text-3xl font-semibold italic text-[#0070f3] sm:text-4xl">
            <Sparkles className="mr-0.5 -mt-3 h-3.5 w-3.5 text-[#38bdf8]" />
            Live
            <Sparkles className="ml-0.5 -mt-3 h-3.5 w-3.5 text-[#38bdf8]" />
          </span>{" "}
          AI Teammates
        </h1>

        {/* Omnibox Card */}
        <div className="mx-auto mt-6 max-w-2xl rounded-2xl border border-zinc-200 bg-white p-4 shadow-md transition focus-within:border-[#0070f3]/60 focus-within:ring-2 focus-within:ring-[#0070f3]/15">
          <textarea
            ref={inputRef}
            aria-label="Omnibox"
            rows={3}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void handleSubmitOmnibox();
              }
            }}
            placeholder={
              mode === "practise"
                ? "Build a product demo assistant that shares my screen and pitches to prospects..."
                : "Build an agent that calls new leads, asks three qualifying questions and books a demo..."
            }
            className="w-full resize-none bg-transparent text-xs leading-relaxed text-zinc-900 outline-none placeholder:text-zinc-500 sm:text-[13px]"
          />

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-zinc-100 pt-3">
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href={
                  prompt.trim()
                    ? `/studio?prompt=${encodeURIComponent(prompt.trim())}`
                    : "/studio"
                }
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-[11px] font-medium text-zinc-800 transition hover:bg-zinc-100"
              >
                <SquarePen className="h-3.5 w-3.5 text-zinc-600" />
                Open Studio
              </Link>

              <button
                type="button"
                onClick={() => void handleCopyAgentSetup()}
                className="inline-flex items-center gap-2 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-[11px] font-medium text-zinc-700 transition hover:bg-zinc-50"
              >
                <span className="inline-flex -space-x-1">
                  <span className="inline-flex h-4 w-4 items-center justify-center rounded-full border border-zinc-200 bg-orange-50 text-[8px] font-bold text-orange-600">
                    C
                  </span>
                  <span className="inline-flex h-4 w-4 items-center justify-center rounded-full border border-zinc-200 bg-zinc-900 text-[8px] font-bold text-white">
                    G
                  </span>
                  <span className="inline-flex h-4 w-4 items-center justify-center rounded-full border border-zinc-200 bg-blue-50 text-[8px] font-bold text-[#0070f3]">
                    M
                  </span>
                </span>
                <span>Set up with your agent</span>
                <Copy className="h-3 w-3 text-zinc-400" />
              </button>
            </div>

            <div className="flex items-center gap-2 text-[11px] text-zinc-400">
              <button
                type="button"
                onClick={() => setCommandOpen(true)}
                className="hidden items-center gap-1 sm:inline-flex"
              >
                <span>press</span>
                <kbd className="rounded border border-zinc-200 bg-zinc-50 px-1.5 py-0.5 text-[10px] text-zinc-600">
                  /
                </kbd>
                <span>or</span>
                <kbd className="rounded border border-zinc-200 bg-zinc-50 px-1.5 py-0.5 text-[10px] text-zinc-600">
                  Ctrl K
                </kbd>
              </button>
              <button
                type="button"
                disabled={generating}
                onClick={() => void handleSubmitOmnibox()}
                aria-label="Generate or launch agent"
                className={`inline-flex h-7 w-7 items-center justify-center rounded-lg transition ${
                  prompt.trim()
                    ? "bg-[#0070f3] text-white hover:bg-[#005cc5]"
                    : "bg-zinc-100 text-zinc-400 hover:bg-zinc-200 hover:text-zinc-700"
                }`}
              >
                <ArrowUp className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Category / Channel Chips */}
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          {mode === "practise"
            ? PRACTISE_CHIPS.map((chip) => {
                const selected = activeCategory === chip;
                return (
                  <button
                    key={chip}
                    type="button"
                    onClick={() =>
                      setActiveCategory((prev) => (prev === chip ? null : chip))
                    }
                    className={`rounded-full border px-4 py-1.5 text-xs font-medium transition ${
                      selected
                        ? "border-[#0070f3] bg-blue-50 text-[#0070f3]"
                        : "border-zinc-200 bg-white text-zinc-700 hover:border-zinc-300 hover:bg-zinc-50"
                    }`}
                  >
                    {chip}
                  </button>
                );
              })
            : BUILD_CHANNELS.map((ch) => {
                const Icon = ch.icon;
                return (
                  <button
                    key={ch.label}
                    type="button"
                    onClick={() => {
                      setPrompt(ch.prompt);
                      inputRef.current?.focus();
                    }}
                    className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 bg-white px-4 py-1.5 text-xs font-medium text-zinc-800 transition hover:border-zinc-300 hover:bg-zinc-50"
                  >
                    <Icon className="h-3.5 w-3.5 text-zinc-600" />
                    <span>{ch.label}</span>
                  </button>
                );
              })}
        </div>

        {/* Carousel Section */}
        <div className="mt-7">
          <div className="mb-2 flex items-center justify-between px-1">
            <span className="text-[11px] text-zinc-500">
              {activeCategory ? `Filtered: ${activeCategory}` : "Featured templates & courses"}
            </span>
            <Link
              href="/library"
              className="inline-flex items-center gap-1 text-xs font-medium text-zinc-600 hover:text-zinc-950"
            >
              Browse all in Library <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="relative rounded-2xl border border-zinc-200/80 bg-zinc-100/85 p-4">
            <button
              type="button"
              onClick={() => scrollCarousel("prev")}
              aria-label="Previous slide"
              className="absolute top-1/2 left-2 z-10 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full border border-zinc-200 bg-white text-zinc-700 shadow-sm hover:bg-zinc-50"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>

            <div
              ref={carouselRef}
              className="flex gap-3.5 overflow-x-auto scroll-smooth px-4 py-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              {carouselItems.map((entry) => {
                if (entry.kind === "scenario") {
                  const scn = entry.item;
                  const isSelected = selectedScenario?.id === scn.id;
                  return (
                    <div
                      key={scn.id}
                      onClick={() => setSelectedScenario(scn)}
                      className={`card-elevated group flex w-56 shrink-0 cursor-pointer flex-col justify-between rounded-xl border bg-white p-4 transition ${
                        isSelected
                          ? "border-[#0070f3] ring-2 ring-[#0070f3]/15"
                          : "border-zinc-200"
                      }`}
                    >
                      <div>
                        <div className="relative flex justify-center">
                          <AvatarBadge
                            initials={scn.avatarInitials}
                            bg={scn.avatarBg}
                            fg={scn.avatarFg}
                            size="lg"
                          />
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              startLiveSession(scn);
                            }}
                            aria-label={`Play ${scn.title}`}
                            className="absolute inset-0 m-auto flex h-9 w-9 items-center justify-center rounded-full bg-zinc-900/75 text-white opacity-0 transition group-hover:opacity-100"
                          >
                            <Play className="h-4 w-4 fill-white" />
                          </button>
                        </div>

                        <Link
                          href={`/library/${scn.slug}`}
                          onClick={(e) => e.stopPropagation()}
                          className="mt-3 block truncate text-center text-xs font-bold text-zinc-900 hover:text-[#0070f3]"
                        >
                          {scn.title}
                        </Link>
                        <p className="mt-1.5 line-clamp-2 text-center text-[11px] leading-relaxed text-zinc-500">
                          {scn.description}
                        </p>
                      </div>

                      <Link
                        href={`/studio?remix=${encodeURIComponent(scn.slug)}`}
                        onClick={(e) => e.stopPropagation()}
                        className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-blue-300 py-1.5 text-xs font-medium text-[#0070f3] transition hover:bg-blue-50"
                      >
                        <Shuffle className="h-3.5 w-3.5" />
                        Remix
                      </Link>
                    </div>
                  );
                }

                const col = entry.item;
                return (
                  <Link
                    key={col.id}
                    href={`/collections/${col.slug}`}
                    className="card-elevated flex w-80 shrink-0 flex-col justify-between rounded-xl border border-zinc-200 bg-white p-4 transition hover:border-zinc-300"
                  >
                    <div className="flex items-center justify-end gap-2">
                      <span className="rounded-full border border-zinc-200 bg-zinc-50 px-2.5 py-0.5 text-[10px] font-semibold text-zinc-700">
                        {col.scenarioCount} scenarios
                      </span>
                      <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                        Public
                      </span>
                    </div>

                    <div className="my-4 flex items-center justify-center">
                      <div
                        className="flex h-20 w-36 items-center justify-center rounded-xl border border-dashed text-lg font-bold tracking-wider"
                        style={{
                          borderColor: `${col.accentColor}55`,
                          backgroundColor: `${col.accentColor}0d`,
                          color: col.accentColor,
                        }}
                      >
                        {col.coverType.toUpperCase()}
                      </div>
                    </div>

                    <div>
                      <h3 className="truncate text-xs font-bold text-zinc-900">
                        {col.title}
                      </h3>
                      <p className="mt-1 line-clamp-1 text-[11px] text-zinc-500">
                        {col.description}
                      </p>
                    </div>
                  </Link>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => scrollCarousel("next")}
              aria-label="Next slide"
              className="absolute top-1/2 right-2 z-10 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full border border-zinc-200 bg-white text-zinc-700 shadow-sm hover:bg-zinc-50"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
