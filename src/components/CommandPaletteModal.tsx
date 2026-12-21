"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { BookOpen, Compass, Cpu, Headphones, Play, Radio, Search, Sparkles, X } from "lucide-react";
import { useApp } from "./AppContext";
import type { Scenario } from "@/lib/types";

export function CommandPaletteModal() {
  const { commandOpen, setCommandOpen, startLiveSession } = useApp();
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [scenarios, setScenarios] = useState<Scenario[]>([]);

  useEffect(() => {
    if (!commandOpen) return;
    let active = true;
    fetch(`/api/scenarios?q=${encodeURIComponent(query)}`)
      .then((r) => r.json())
      .then((d: { scenarios?: Scenario[] }) => {
        if (active) setScenarios(d.scenarios ?? []);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [commandOpen, query]);

  if (!commandOpen) return null;

  const quickNav = [
    { label: "Home Workspace", href: "/", icon: Compass },
    { label: "Browse Scenario Library", href: "/library", icon: BookOpen },
    { label: "Open Agent Studio", href: "/studio", icon: Sparkles },
    { label: "Meeting Copilot", href: "/copilot", icon: Headphones },
    { label: "Channels & Embeds", href: "/channels", icon: Radio },
    { label: "Connect MCP Server", href: "/mcp", icon: Cpu },
  ];

  const navigate = (href: string) => {
    setCommandOpen(false);
    router.push(href);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 p-4 pt-20 backdrop-blur-[2px]"
      onClick={() => setCommandOpen(false)}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Command palette"
        className="w-full max-w-xl overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 border-b border-zinc-200 px-4 py-3">
          <Search className="h-4 w-4 text-zinc-400" />
          <input
            autoFocus
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search scenarios, pages, or jump to Studio..."
            className="w-full bg-transparent text-xs text-zinc-900 outline-none placeholder:text-zinc-400"
          />
          <button
            type="button"
            onClick={() => setCommandOpen(false)}
            className="rounded p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-96 overflow-y-auto p-3">
          <div className="px-2 pb-1.5 text-[10px] font-bold tracking-wider text-zinc-400 uppercase">
            Quick Navigation
          </div>
          <div className="grid grid-cols-2 gap-1.5 pb-3">
            {quickNav.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.href}
                  type="button"
                  onClick={() => navigate(item.href)}
                  className="flex items-center gap-2 rounded-lg border border-zinc-100 px-3 py-2 text-left text-xs text-zinc-700 hover:border-zinc-300 hover:bg-zinc-50"
                >
                  <Icon className="h-3.5 w-3.5 text-[#0070f3]" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          <div className="px-2 pt-2 pb-1.5 text-[10px] font-bold tracking-wider text-zinc-400 uppercase">
            Scenarios ({scenarios.length})
          </div>
          <div className="space-y-1">
            {scenarios.slice(0, 8).map((scn) => (
              <div
                key={scn.id}
                className="flex items-center justify-between rounded-lg px-3 py-2 hover:bg-zinc-50"
              >
                <button
                  type="button"
                  onClick={() => navigate(`/library/${scn.slug}`)}
                  className="min-w-0 flex-1 text-left"
                >
                  <div className="truncate text-xs font-semibold text-zinc-900">
                    {scn.title}
                  </div>
                  <div className="truncate text-[11px] text-zinc-500">
                    {scn.category} · {scn.personaName}
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCommandOpen(false);
                    startLiveSession(scn);
                  }}
                  className="ml-2 inline-flex items-center gap-1 rounded-md border border-blue-200 px-2.5 py-1 text-[11px] font-medium text-[#0070f3] hover:bg-blue-50"
                >
                  <Play className="h-3 w-3" /> Start
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
