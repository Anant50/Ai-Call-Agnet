"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, Copy, Play, Terminal } from "lucide-react";
import { useApp } from "@/components/AppContext";

interface ClientSpec {
  id: string;
  name: string;
  badge: string;
  color: string;
  headline: string;
  summary: string;
  ctaLabel: string;
  examplePrompt: string;
  configSnippet: string;
}

const CLIENTS: ClientSpec[] = [
  {
    id: "chatgpt",
    name: "ChatGPT",
    badge: "CG",
    color: "#111827",
    headline: "Connect Voxdeskk MCP via ChatGPT",
    summary:
      "Add Voxdeskk as a Remote MCP connector in ChatGPT Developer Mode to create scenarios and review call scores in any conversation.",
    ctaLabel: "Copy ChatGPT Connector URL",
    examplePrompt:
      "I have a call with Sarah Chen from Acme in 30 min. Create a practice scenario so I can rehearse.",
    configSnippet: `{
  "mcp_url": "/api/mcp",
  "transport": "streamable-http"
}`,
  },
  {
    id: "claude",
    name: "Claude",
    badge: "CL",
    color: "#ea580c",
    headline: "Connect Voxdeskk MCP via Claude",
    summary:
      "Add Voxdeskk to Claude Desktop or Claude Code to draft roleplay personas, adjust scoring rubrics, and query analytics.",
    ctaLabel: "Copy Claude MCP Config",
    examplePrompt:
      "List my Voxdeskk sales scenarios and tighten the objection rubric on the CFO call.",
    configSnippet: `{
  "mcpServers": {
    "voxdeskk": {
      "url": "http://localhost:3000/api/mcp"
    }
  }
}`,
  },
  {
    id: "codex",
    name: "Codex",
    badge: "CX",
    color: "#4f46e5",
    headline: "Connect Voxdeskk MCP via Codex",
    summary:
      "Register Voxdeskk in Codex CLI config.toml so coding workflows can automate scenario seeding and session verification.",
    ctaLabel: "Copy Codex TOML Config",
    examplePrompt:
      "Create a Staff Systems Architect interview scenario and fetch the latest session scores.",
    configSnippet: `[mcp_servers.voxdeskk]
url = "http://localhost:3000/api/mcp"`,
  },
  {
    id: "cursor",
    name: "Cursor",
    badge: "CU",
    color: "#0f172a",
    headline: "Connect Voxdeskk MCP via Cursor",
    summary:
      "Configure .cursor/mcp.json to let Cursor agents build and test voice scenarios alongside your product codebase.",
    ctaLabel: "Copy Cursor MCP JSON",
    examplePrompt:
      "Create an onboarding voice assistant scenario matching our new pricing tiers.",
    configSnippet: `{
  "mcpServers": {
    "voxdeskk": {
      "url": "http://localhost:3000/api/mcp"
    }
  }
}`,
  },
  {
    id: "copilot",
    name: "Copilot",
    badge: "CP",
    color: "#0369a1",
    headline: "Connect Voxdeskk MCP via GitHub Copilot",
    summary:
      "Attach Voxdeskk in VS Code mcp.json to orchestrate voice agent scenarios directly from Copilot Chat.",
    ctaLabel: "Copy VS Code MCP Config",
    examplePrompt:
      "Pull our last 5 session analytics and summarize top rubric drop-offs.",
    configSnippet: `{
  "servers": {
    "voxdeskk": {
      "type": "http",
      "url": "http://localhost:3000/api/mcp"
    }
  }
}`,
  },
  {
    id: "gemini",
    name: "Gemini",
    badge: "GM",
    color: "#2563eb",
    headline: "Connect Voxdeskk MCP via Gemini / Antigravity",
    summary:
      "Add Voxdeskk to ~/.gemini/config/mcp_config.json so Antigravity can list scenarios, create teammates, and inspect session reports.",
    ctaLabel: "Copy Antigravity MCP Config",
    examplePrompt:
      "Create a live customer success QBR practice scenario in Voxdeskk.",
    configSnippet: `{
  "mcpServers": {
    "voxdeskk": {
      "url": "http://localhost:3000/api/mcp"
    }
  }
}`,
  },
];

export default function McpPage() {
  const { showToast } = useApp();
  const [selectedId, setSelectedId] = useState("chatgpt");
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [inspectorMethod, setInspectorMethod] = useState<"tools/list" | "list_scenarios" | "get_session_analytics">("tools/list");
  const [inspectorOutput, setInspectorOutput] = useState<string>("");
  const [running, setRunning] = useState(false);

  const selected = CLIENTS.find((c) => c.id === selectedId) ?? CLIENTS[0];

  const getFullUrl = () =>
    typeof window !== "undefined"
      ? `${window.location.origin}/api/mcp`
      : "http://localhost:3000/api/mcp";

  const copyConfig = async (text: string, msg: string) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast(msg);
    } catch {
      showToast(msg);
    }
  };

  const runInspector = async () => {
    setRunning(true);
    try {
      const payload =
        inspectorMethod === "tools/list"
          ? { jsonrpc: "2.0", id: 1, method: "tools/list" }
          : {
              jsonrpc: "2.0",
              id: 2,
              method: "tools/call",
              params: { name: inspectorMethod, arguments: {} },
            };

      const res = await fetch("/api/mcp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      setInspectorOutput(JSON.stringify(json, null, 2));
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="min-h-full bg-white px-4 py-10 pb-20 md:px-10">
      <div className="mx-auto max-w-3xl text-center">
        <h1 className="text-3xl font-bold tracking-tight text-zinc-950">
          Connect Voxdeskk MCP
        </h1>
        <p className="mt-2.5 text-xs text-zinc-500 sm:text-sm">
          Create scenarios, pull reports, and refine agents from your AI tools.
        </p>

        {/* Client Selector Row */}
        <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
          {CLIENTS.map((client) => {
            const active = client.id === selected.id;
            return (
              <button
                key={client.id}
                type="button"
                onClick={() => setSelectedId(client.id)}
                className="flex flex-col items-center gap-2"
              >
                <div
                  className={`flex h-14 w-14 items-center justify-center rounded-2xl border text-xs font-bold transition ${
                    active
                      ? "border-[#0070f3] bg-white ring-2 ring-[#0070f3]/20"
                      : "border-zinc-200 bg-zinc-50 hover:border-zinc-300"
                  }`}
                  style={{ color: client.color }}
                >
                  {client.badge}
                </div>
                <span
                  className={`text-[11px] ${
                    active ? "font-bold text-zinc-950" : "text-zinc-500"
                  }`}
                >
                  {client.name}
                </span>
              </button>
            );
          })}
        </div>

        {/* Setup Card */}
        <div className="mt-8 rounded-2xl border border-zinc-200 bg-white p-6 text-left shadow-xs">
          <div className="flex items-start gap-3">
            <div
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-zinc-200 bg-zinc-50 text-xs font-bold"
              style={{ color: selected.color }}
            >
              {selected.badge}
            </div>
            <div>
              <h2 className="text-sm font-bold text-zinc-950">
                {selected.headline}
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-zinc-600">
                {selected.summary}
              </p>
            </div>
          </div>

          <div className="mt-5">
            <button
              type="button"
              onClick={() =>
                void copyConfig(
                  selected.configSnippet.replace("/api/mcp", getFullUrl()),
                  `${selected.name} MCP config copied`
                )
              }
              className="inline-flex items-center gap-2 rounded-full bg-[#0070f3] px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-[#005cc5]"
            >
              <span>{selected.ctaLabel}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <pre className="mt-4 overflow-x-auto rounded-xl bg-zinc-900 p-4 text-[11px] text-zinc-100">
            {selected.configSnippet}
          </pre>

          <div className="mt-4 rounded-xl bg-zinc-100/80 p-4">
            <div className="text-[11px] text-zinc-500">Ask things like:</div>
            <p className="mt-1 text-xs text-zinc-900">
              {selected.examplePrompt}
            </p>
          </div>
        </div>

        {/* Server URL Bar */}
        <div className="mt-6 flex flex-wrap items-center justify-center gap-2 text-xs">
          <span className="font-semibold text-zinc-700">MCP server URL</span>
          <span className="text-zinc-500">for any other client</span>
          <button
            type="button"
            onClick={() => {
              void copyConfig(getFullUrl(), "MCP server URL copied");
              setCopiedUrl(true);
              setTimeout(() => setCopiedUrl(false), 1800);
            }}
            className="inline-flex items-center gap-2 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs text-zinc-800 hover:bg-zinc-100"
          >
            <span>/api/mcp</span>
            {copiedUrl ? (
              <Check className="h-3.5 w-3.5 text-emerald-600" />
            ) : (
              <Copy className="h-3.5 w-3.5 text-zinc-400" />
            )}
          </button>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-center gap-3 text-xs text-zinc-600">
          <Link href="/docs" className="underline hover:text-zinc-950">
            Full setup guide
          </Link>
          <span>·</span>
          <Link href="/docs/api-reference" className="underline hover:text-zinc-950">
            API Reference
          </Link>
        </div>

        {/* Interactive MCP Inspector */}
        <div className="mt-10 rounded-2xl border border-zinc-200 bg-zinc-50/60 p-6 text-left">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Terminal className="h-4 w-4 text-[#0070f3]" />
              <h3 className="text-sm font-bold text-zinc-950">
                Live MCP Inspector
              </h3>
            </div>
            <div className="flex items-center gap-2">
              <select
                value={inspectorMethod}
                onChange={(e) =>
                  setInspectorMethod(
                    e.target.value as
                      | "tools/list"
                      | "list_scenarios"
                      | "get_session_analytics"
                  )
                }
                className="rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs outline-none"
              >
                <option value="tools/list">tools/list</option>
                <option value="list_scenarios">tools/call (list_scenarios)</option>
                <option value="get_session_analytics">
                  tools/call (get_session_analytics)
                </option>
              </select>
              <button
                type="button"
                disabled={running}
                onClick={() => void runInspector()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-zinc-800"
              >
                <Play className="h-3 w-3 fill-white" />
                {running ? "Running..." : "Invoke MCP"}
              </button>
            </div>
          </div>

          {inspectorOutput && (
            <pre className="mt-4 max-h-72 overflow-auto rounded-xl bg-zinc-900 p-4 text-[11px] text-emerald-300">
              {inspectorOutput}
            </pre>
          )}
        </div>
      </div>
    </div>
  );
}
