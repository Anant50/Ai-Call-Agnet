"use client";

import React, { useState } from "react";
import Link from "next/link";
import { BookOpen, Code2, Play } from "lucide-react";

const ENDPOINTS = [
  {
    id: "batch-calls",
    method: "POST",
    path: "/api/v1/sip/batch",
    title: "Create Call Batch",
    description:
      "Create a batch of outbound calls sharing one scenario, SIP trunk, office hours, and retry policy.",
    sampleBody: {
      scenario_id: "scn-cold-call-vp",
      sip_trunk_id: "ST_vox_default",
      entries: [
        {
          phone_number: "+14155551234",
          user_name: "Jane Doe",
          dynamic_vars: { company: "Acme" },
        },
      ],
      call_policy: {
        office_hours: {
          timezone: "America/New_York",
          weekdays: ["mon", "tue", "wed", "thu", "fri"],
          start: "09:00",
          end: "17:00",
        },
        retry: {
          retry_on_failed: true,
          check_recent_calls: true,
          max_retries: 2,
          delays_minutes: [15, 60],
        },
      },
    },
  },
  {
    id: "list-batches",
    method: "GET",
    path: "/api/v1/sip/batch",
    title: "List Call Batches",
    description: "Returns all outbound batch campaigns and per-contact call statuses.",
  },
  {
    id: "analytics",
    method: "GET",
    path: "/api/v1/analytics?is_org_wide=true",
    title: "Unified Analytics",
    description:
      "Comprehensive analytics in a single call: scenario stats, org dashboard, rubric averages, and member usage.",
  },
  {
    id: "scenarios",
    method: "GET",
    path: "/api/scenarios",
    title: "List Scenarios",
    description:
      "Returns all public and workspace voice AI scenarios with voice preset, rubric, and channel metadata.",
  },
  {
    id: "sessions",
    method: "GET",
    path: "/api/sessions",
    title: "List Sessions",
    description:
      "Returns recorded practice and call sessions with transcripts and rubric evaluations.",
  },
  {
    id: "mcp",
    method: "GET",
    path: "/api/mcp",
    title: "MCP Server Manifest",
    description: "Returns available JSON-RPC 2.0 MCP tools and protocol capabilities.",
  },
];

export default function ApiReferencePage() {
  const [activeId, setActiveId] = useState(ENDPOINTS[0].id);
  const [responseText, setResponseText] = useState<string>("");
  const [loading, setLoading] = useState(false);

  const current = ENDPOINTS.find((e) => e.id === activeId) ?? ENDPOINTS[0];

  const tryEndpoint = async () => {
    setLoading(true);
    try {
      const res = await fetch(current.path, {
        method: current.method,
        ...(current.sampleBody
          ? {
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(current.sampleBody),
            }
          : {}),
      });
      const data = await res.json();
      setResponseText(JSON.stringify(data, null, 2));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-full bg-white">
      <div className="flex flex-wrap items-center gap-6 border-b border-zinc-200 px-6 py-3 text-xs">
        <Link
          href="/docs"
          className="inline-flex items-center gap-1.5 pb-1 text-zinc-600 hover:text-zinc-950"
        >
          <BookOpen className="h-3.5 w-3.5" /> Documentation
        </Link>
        <Link
          href="/docs/api-reference"
          className="inline-flex items-center gap-1.5 border-b-2 border-[#0070f3] pb-1 font-semibold text-[#0070f3]"
        >
          <Code2 className="h-3.5 w-3.5" /> API Reference
        </Link>
      </div>

      <div className="mx-auto grid max-w-6xl grid-cols-1 gap-8 px-6 py-8 lg:grid-cols-12">
        <aside className="space-y-1 lg:col-span-4">
          {ENDPOINTS.map((ep) => (
            <button
              key={ep.id}
              type="button"
              onClick={() => {
                setActiveId(ep.id);
                setResponseText("");
              }}
              className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs transition ${
                ep.id === current.id
                  ? "bg-blue-50 font-semibold text-[#0070f3]"
                  : "text-zinc-700 hover:bg-zinc-50"
              }`}
            >
              <span
                className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                  ep.method === "POST"
                    ? "bg-blue-100 text-[#0070f3]"
                    : "bg-emerald-100 text-emerald-700"
                }`}
              >
                {ep.method}
              </span>
              <span className="truncate">{ep.title}</span>
            </button>
          ))}
        </aside>

        <div className="lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-2xl font-bold text-zinc-950">{current.title}</h1>
              <div className="mt-1 text-xs text-[#0070f3]">
                {current.method} {current.path}
              </div>
            </div>
            <button
              type="button"
              disabled={loading}
              onClick={() => void tryEndpoint()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0070f3] px-4 py-2 text-xs font-semibold text-white hover:bg-[#005cc5]"
            >
              <Play className="h-3.5 w-3.5 fill-white" />
              {loading ? "Calling..." : "Try Endpoint"}
            </button>
          </div>

          <p className="mt-3 text-xs leading-relaxed text-zinc-600">
            {current.description}
          </p>

          <pre className="mt-5 overflow-x-auto rounded-xl bg-zinc-900 p-4 text-[11px] text-zinc-100">
            {current.sampleBody
              ? `curl -X POST "http://localhost:3000${current.path}" \\\n  -H "Content-Type: application/json" \\\n  -d '${JSON.stringify(current.sampleBody, null, 2)}'`
              : `curl -X ${current.method} "http://localhost:3000${current.path}"`}
          </pre>

          {responseText && (
            <div className="mt-5">
              <div className="mb-1.5 text-[11px] font-bold text-zinc-500 uppercase">
                Live Response
              </div>
              <pre className="max-h-96 overflow-auto rounded-xl bg-zinc-950 p-4 text-[11px] text-emerald-300">
                {responseText}
              </pre>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
