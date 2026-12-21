import { NextRequest, NextResponse } from "next/server";
import { readStore, updateStore } from "@/lib/store";
import type { CopilotAssistant } from "@/lib/types";

export async function GET(request: NextRequest) {
  const q = (request.nextUrl.searchParams.get("q") ?? "").trim().toLowerCase();
  const tab = request.nextUrl.searchParams.get("tab") ?? "featured";
  const store = await readStore();

  let assistants = store.assistants;
  if (tab === "mine") {
    assistants = assistants.filter((a) => !a.isFeatured || a.createdBy === "user");
  } else {
    assistants = assistants.filter((a) => a.isFeatured);
  }
  if (q) {
    assistants = assistants.filter(
      (a) =>
        a.title.toLowerCase().includes(q) ||
        a.description.toLowerCase().includes(q) ||
        a.category.toLowerCase().includes(q)
    );
  }
  return NextResponse.json({ assistants });
}

export async function POST(request: Request) {
  const body = (await request.json()) as Partial<CopilotAssistant>;
  if (!body.title) {
    return NextResponse.json({ error: "title is required" }, { status: 400 });
  }

  const created = await updateStore((store) => {
    const title = body.title!.trim();
    const initials = title
      .split(/\s+/)
      .map((p) => p[0])
      .join("")
      .toUpperCase()
      .slice(0, 2) || "CP";

    const assistant: CopilotAssistant = {
      id: `ast-${Date.now()}`,
      title,
      category: body.category || "Custom",
      description: body.description?.trim() || "Custom real-time meeting copilot.",
      systemPrompt: body.systemPrompt?.trim() || "Provide crisp 1-sentence real-time meeting suggestions.",
      triggerRules: body.triggerRules?.length
        ? body.triggerRules
        : ["Surface concise talking points when buyer raises pricing or timeline questions"],
      quickActions: body.quickActions?.length
        ? body.quickActions
        : ["Suggest rebuttal", "Summarize decision", "Capture action item"],
      avatarBg: body.avatarBg || "#dbeafe",
      avatarFg: body.avatarFg || "#1d4ed8",
      avatarInitials: initials,
      isFeatured: false,
      createdBy: "user",
    };

    store.assistants.unshift(assistant);
    return assistant;
  });

  return NextResponse.json({ assistant: created }, { status: 201 });
}
