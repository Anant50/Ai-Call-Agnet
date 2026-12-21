import { NextResponse } from "next/server";
import { readStore, slugify, updateStore } from "@/lib/store";
import type { Scenario } from "@/lib/types";

const MCP_TOOLS = [
  {
    name: "list_scenarios",
    description: "List available Voxdeskk voice AI scenarios and personas.",
    inputSchema: {
      type: "object",
      properties: {
        category: { type: "string", description: "Optional category filter" },
      },
    },
  },
  {
    name: "create_scenario",
    description: "Create a new Voxdeskk conversational AI scenario from an instruction brief.",
    inputSchema: {
      type: "object",
      required: ["title", "systemPrompt"],
      properties: {
        title: { type: "string" },
        category: { type: "string" },
        personaName: { type: "string" },
        systemPrompt: { type: "string" },
      },
    },
  },
  {
    name: "get_session_analytics",
    description: "Return recent session evaluations and average rubric scores.",
    inputSchema: {
      type: "object",
      properties: {
        limit: { type: "number" },
      },
    },
  },
];

export async function GET() {
  return NextResponse.json({
    name: "voxdeskk-mcp",
    version: "1.0.0",
    protocol: "2025-03-26",
    endpoint: "/api/mcp",
    tools: MCP_TOOLS,
  });
}

export async function POST(request: Request) {
  const payload = (await request.json()) as {
    jsonrpc?: string;
    id?: string | number | null;
    method?: string;
    params?: Record<string, unknown>;
  };

  const id = payload.id ?? null;

  if (payload.method === "initialize") {
    return NextResponse.json({
      jsonrpc: "2.0",
      id,
      result: {
        protocolVersion: "2025-03-26",
        serverInfo: { name: "voxdeskk-mcp", version: "1.0.0" },
        capabilities: { tools: {} },
      },
    });
  }

  if (payload.method === "tools/list") {
    return NextResponse.json({
      jsonrpc: "2.0",
      id,
      result: { tools: MCP_TOOLS },
    });
  }

  if (payload.method === "tools/call") {
    const toolName = String(payload.params?.name ?? "");
    const args = (payload.params?.arguments ?? {}) as Record<string, unknown>;

    if (toolName === "list_scenarios") {
      const store = await readStore();
      const cat = typeof args.category === "string" ? args.category.toLowerCase() : "";
      const list = cat
        ? store.scenarios.filter((s) => s.category.toLowerCase() === cat)
        : store.scenarios;
      return NextResponse.json({
        jsonrpc: "2.0",
        id,
        result: {
          content: [
            {
              type: "text",
              text: JSON.stringify(
                list.map((s) => ({
                  id: s.id,
                  slug: s.slug,
                  title: s.title,
                  category: s.category,
                  personaName: s.personaName,
                  channels: s.channels,
                })),
                null,
                2
              ),
            },
          ],
        },
      });
    }

    if (toolName === "create_scenario") {
      const title = String(args.title ?? "MCP Created Scenario");
      const systemPrompt = String(args.systemPrompt ?? "Act as a helpful AI roleplay teammate.");
      const created = await updateStore((store) => {
        const sid = `scn-${Date.now()}`;
        const personaName = String(args.personaName ?? "Nova");
        const scenario: Scenario = {
          id: sid,
          slug: `${slugify(title)}-${sid.slice(-5)}`,
          title,
          category: "Sales",
          tags: ["MCP"],
          description: `Created via Voxdeskk MCP server.`,
          personaName,
          personaRole: "MCP AI Teammate",
          avatarBg: "#e0f2fe",
          avatarFg: "#0369a1",
          avatarInitials: personaName.slice(0, 2).toUpperCase(),
          overview: systemPrompt,
          instructions: "Practice live with this MCP-configured teammate.",
          goal: "Complete conversation objectives.",
          whatToExpect: ["Responsive persona behavior"],
          proTips: ["Refine rubric inside Voxdeskk Studio"],
          systemPrompt,
          openingLine: `Hi! I'm ${personaName}, ready to start.`,
          voice: "Alloy (Neutral EN-US)",
          durationMinutes: 15,
          channels: ["Web", "ChatGPT / Claude"],
          variables: [],
          rubric: [
            { id: "r1", name: "Goal Execution", description: "Achieves scenario objective", weight: 50 },
            { id: "r2", name: "Communication", description: "Clear and concise delivery", weight: 50 },
          ],
          isPublic: false,
          createdBy: "mcp-client",
          createdAt: new Date().toISOString(),
        };
        store.scenarios.unshift(scenario);
        return scenario;
      });

      return NextResponse.json({
        jsonrpc: "2.0",
        id,
        result: {
          content: [{ type: "text", text: JSON.stringify(created, null, 2) }],
        },
      });
    }

    if (toolName === "get_session_analytics") {
      const store = await readStore();
      const limit = Number(args.limit ?? 5);
      const completed = store.sessions.filter((s) => s.status === "completed");
      const avgScore =
        completed.length > 0
          ? Math.round(
              completed.reduce((acc, s) => acc + (s.overallScore ?? 0), 0) / completed.length
            )
          : 0;
      return NextResponse.json({
        jsonrpc: "2.0",
        id,
        result: {
          content: [
            {
              type: "text",
              text: JSON.stringify(
                {
                  totalSessions: store.sessions.length,
                  completedSessions: completed.length,
                  averageScore: avgScore,
                  recent: completed.slice(0, limit).map((s) => ({
                    id: s.id,
                    scenarioTitle: s.scenarioTitle,
                    overallScore: s.overallScore,
                    durationSec: s.durationSec,
                  })),
                },
                null,
                2
              ),
            },
          ],
        },
      });
    }
  }

  return NextResponse.json(
    { jsonrpc: "2.0", id, error: { code: -32601, message: "Method or tool not found" } },
    { status: 400 }
  );
}
