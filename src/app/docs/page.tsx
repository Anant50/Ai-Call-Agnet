"use client";

import React, { useState } from "react";
import Link from "next/link";
import { BookOpen, Code2, GraduationCap, Sparkles } from "lucide-react";

const DOC_SECTIONS = [
  {
    id: "introduction",
    title: "Introduction",
    subtitle: "Build AI teammates for the conversations that matter most.",
    updated: "Dec 18, 2026",
    body: [
      "Your business runs on tough conversations. Sales calls where objections decide the deal. Screening interviews where the right question reveals the right person. Training sessions where active practice separates good from great.",
      "Voxdeskk lets you build AI agents that handle these conversations—or help your team practice and master them. Write what you need in the Omnibox: 'Build me a sales agent that pitches our product, handles the pricing objection, and books a demo.'",
      "Deploy the exact same agent configuration on the web, SIP phone numbers, Google Meet / Zoom bots, or embedded inside your product.",
    ],
    subheadings: [
      {
        id: "automate",
        heading: "Automate repetitive, high-stakes conversations",
        text: "A sales founder teaches the teammate their pitch, pricing anchors, and objection playbook. Every call is transcribed, scored against a custom rubric, and logged in Sessions.",
      },
      {
        id: "faq",
        heading: "Frequently Asked Questions",
        text: "Use Agent Studio to customize personas, system prompts, dynamic variables, and rubric weights. Connect external AI assistants via /api/mcp or embed scenarios with a single iframe snippet.",
      },
    ],
  },
  {
    id: "first-scenario",
    title: "Create Your First Scenario",
    subtitle: "From natural-language prompt to live voice session in 30 seconds.",
    updated: "Dec 18, 2026",
    body: [
      "Open the Home workspace, toggle between Practise and Build an agent, and describe your target persona and goal.",
      "Voxdeskk generates a structured scenario with persona, opening line, system prompt, and weighted rubric criteria. Click Open Studio to fine-tune any field.",
    ],
    subheadings: [
      {
        id: "prompting",
        heading: "Writing strong scenario prompts",
        text: "Specify three things: who the AI persona is (title, company, mood), what objection or friction they should introduce, and what counts as a successful close.",
      },
    ],
  },
  {
    id: "embed",
    title: "Embed on Your Site",
    subtitle: "Drop live voice teammates directly into your web app or portal.",
    updated: "Dec 18, 2026",
    body: [
      "Navigate to Channels > Website Embed, pick any published scenario, and copy the responsive iframe tag.",
      "The embedded player respects microphone permissions and sends session scorecards directly to your Sessions dashboard.",
    ],
    subheadings: [
      {
        id: "iframe-perms",
        heading: "Permissions & microphone access",
        text: "Include allow='microphone; camera; display-capture' on your iframe element so browser voice capture works smoothly.",
      },
    ],
  },
  {
    id: "mcp",
    title: "MCP & Agent Skills",
    subtitle: "Control Voxdeskk from ChatGPT, Claude, Cursor, Codex, and Antigravity.",
    updated: "Dec 18, 2026",
    body: [
      "Voxdeskk exposes a Streamable HTTP JSON-RPC 2.0 MCP endpoint at /api/mcp.",
      "Supported tools include list_scenarios, create_scenario, and get_session_analytics—allowing coding and research agents to spin up practice loops automatically.",
    ],
    subheadings: [
      {
        id: "inspector",
        heading: "Testing with the Live MCP Inspector",
        text: "Open the MCP tab in the sidebar to inspect available tools and run live JSON-RPC payloads against your workspace.",
      },
    ],
  },
];

export default function DocsPage() {
  const [activeId, setActiveId] = useState("introduction");
  const current = DOC_SECTIONS.find((s) => s.id === activeId) ?? DOC_SECTIONS[0];

  return (
    <div className="min-h-full bg-white">
      {/* Top Sub-nav */}
      <div className="flex flex-wrap items-center gap-6 border-b border-zinc-200 px-6 py-3 text-xs">
        <Link
          href="/docs"
          className="inline-flex items-center gap-1.5 border-b-2 border-[#0070f3] pb-1 font-semibold text-[#0070f3]"
        >
          <BookOpen className="h-3.5 w-3.5" /> Documentation
        </Link>
        <Link
          href="/docs/api-reference"
          className="inline-flex items-center gap-1.5 pb-1 text-zinc-600 hover:text-zinc-950"
        >
          <Code2 className="h-3.5 w-3.5" /> API Reference
        </Link>
        <Link
          href="/collections/sales-call-practice"
          className="inline-flex items-center gap-1.5 pb-1 text-zinc-600 hover:text-zinc-950"
        >
          <GraduationCap className="h-3.5 w-3.5" /> University
        </Link>
        <Link
          href="/mcp"
          className="inline-flex items-center gap-1.5 pb-1 text-zinc-600 hover:text-zinc-950"
        >
          <Sparkles className="h-3.5 w-3.5" /> What&apos;s New
        </Link>
      </div>

      {/* 3-column Layout */}
      <div className="mx-auto grid max-w-6xl grid-cols-1 gap-8 px-6 py-8 lg:grid-cols-12">
        {/* Left Topic Nav */}
        <aside className="space-y-1 lg:col-span-3">
          {DOC_SECTIONS.map((sec) => (
            <button
              key={sec.id}
              type="button"
              onClick={() => setActiveId(sec.id)}
              className={`block w-full rounded-lg px-3 py-2 text-left text-xs transition ${
                sec.id === current.id
                  ? "bg-blue-50 font-semibold text-[#0070f3]"
                  : "text-zinc-700 hover:bg-zinc-50"
              }`}
            >
              {sec.title}
            </button>
          ))}
        </aside>

        {/* Center Article */}
        <article className="lg:col-span-6">
          <h1 className="text-3xl font-bold text-zinc-950">{current.title}</h1>
          <p className="mt-2 text-xs text-zinc-600">{current.subtitle}</p>
          <div className="mt-2 text-[11px] text-zinc-400">
            Last updated: {current.updated}
          </div>

          <div className="mt-6 space-y-4 font-sans text-sm leading-relaxed text-zinc-700">
            {current.body.map((p, idx) => (
              <p key={idx}>{p}</p>
            ))}
          </div>

          <div className="mt-8 space-y-6">
            {current.subheadings.map((sub) => (
              <section key={sub.id} id={sub.id}>
                <h2 className="text-lg font-bold text-zinc-950">{sub.heading}</h2>
                <p className="mt-2 font-sans text-sm leading-relaxed text-zinc-700">
                  {sub.text}
                </p>
              </section>
            ))}
          </div>
        </article>

        {/* Right TOC */}
        <aside className="hidden lg:col-span-3 lg:block">
          <div className="text-[10px] font-bold tracking-wider text-zinc-400 uppercase">
            ON THIS PAGE
          </div>
          <ul className="mt-3 space-y-2 text-xs text-zinc-600">
            {current.subheadings.map((sub) => (
              <li key={sub.id}>
                <a href={`#${sub.id}`} className="hover:text-[#0070f3]">
                  {sub.heading}
                </a>
              </li>
            ))}
          </ul>
        </aside>
      </div>
    </div>
  );
}
