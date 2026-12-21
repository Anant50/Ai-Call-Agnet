import { NextResponse } from "next/server";
import { generateCopilotSuggestion } from "@/lib/ai-engine";

export async function POST(request: Request) {
  const body = (await request.json()) as {
    assistantTitle?: string;
    systemPrompt?: string;
    cueText?: string;
  };
  const cueText = body.cueText?.trim();
  if (!cueText) {
    return NextResponse.json({ error: "cueText is required" }, { status: 400 });
  }

  const suggestion = await generateCopilotSuggestion(
    body.assistantTitle || "Meeting Copilot",
    body.systemPrompt || "Provide concise real-time meeting talking points.",
    cueText
  );
  return NextResponse.json({ suggestion });
}
