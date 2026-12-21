import { NextRequest, NextResponse } from "next/server";
import { resolveScenarioFromInstructions } from "@/lib/ai-engine";
import { readStore, slugify, updateStore } from "@/lib/store";
import type { Scenario } from "@/lib/types";

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const q = (searchParams.get("q") ?? "").trim().toLowerCase();
  const category = (searchParams.get("category") ?? "").trim();
  const coach = searchParams.get("coach");
  const featured = searchParams.get("featured");

  const store = await readStore();
  let scenarios = store.scenarios;

  if (category && category !== "All") {
    scenarios = scenarios.filter(
      (s) => s.category.toLowerCase() === category.toLowerCase() || s.tags.some((t) => t.toLowerCase() === category.toLowerCase())
    );
  }
  if (coach === "true") {
    scenarios = scenarios.filter((s) => Boolean(s.isCoach) || s.category === "Coaching");
  }
  if (featured === "true") {
    scenarios = scenarios.filter((s) => Boolean(s.featured));
  }
  if (q) {
    scenarios = scenarios.filter(
      (s) =>
        s.title.toLowerCase().includes(q) ||
        s.description.toLowerCase().includes(q) ||
        s.personaName.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q) ||
        s.tags.some((t) => t.toLowerCase().includes(q))
    );
  }

  return NextResponse.json({ scenarios, total: scenarios.length });
}

export async function POST(request: Request) {
  const body = (await request.json()) as Partial<Scenario>;
  if (!body.title || !body.systemPrompt) {
    return NextResponse.json(
      { error: "title and systemPrompt are required" },
      { status: 400 }
    );
  }

  const created = await updateStore((store) => {
    const id = `scn-${Date.now()}`;
    const baseSlug = slugify(body.title!);
    const slug = `${baseSlug || "scenario"}-${id.slice(-5)}`;
    const resolved = resolveScenarioFromInstructions(body);
    const personaName = resolved.personaName;
    const initials = personaName
      .split(/\s+/)
      .map((p) => p[0])
      .join("")
      .toUpperCase()
      .slice(0, 2) || "AI";

    const scenario: Scenario = {
      id,
      slug,
      title: body.title!.trim(),
      category: body.category ?? "Default",
      tags: body.tags?.length ? body.tags : [body.category ?? "Custom"],
      description: body.description?.trim() || body.overview?.trim() || "Custom voice AI scenario",
      personaName,
      personaRole: resolved.personaRole,
      avatarBg: body.avatarBg || "#dbeafe",
      avatarFg: body.avatarFg || "#1d4ed8",
      avatarInitials: initials,
      overview: body.overview?.trim() || body.description?.trim() || "Custom live voice AI conversation.",
      instructions: body.instructions?.trim() || "Speak or type naturally to complete the scenario goal.",
      goal: body.goal?.trim() || "Achieve a successful conversational outcome.",
      whatToExpect: body.whatToExpect?.length
        ? body.whatToExpect
        : ["Realistic persona responses", "Dynamic follow-up questions"],
      proTips: body.proTips?.length
        ? body.proTips
        : ["Lead with clear framing and quantify outcomes"],
      systemPrompt: body.systemPrompt!.trim(),
      openingLine: resolved.openingLine,
      voice: body.voice || "Aoede",
      aiPipeline: body.aiPipeline || "galaxy",
      spokenLanguage: resolved.spokenLanguage,
      transcriptionLanguage: resolved.transcriptionLanguage,
      noiseCancellation: body.noiseCancellation ?? true,
      userSpeaksFirst: body.userSpeaksFirst ?? false,
      durationMinutes: body.durationMinutes ?? 15,
      channels: body.channels?.length ? body.channels : ["Web"],
      variables: body.variables ?? ["user_name"],
      knowledgeNotes: body.knowledgeNotes,
      stages: body.stages,
      toolsEnabled: body.toolsEnabled,
      strategy: body.strategy,
      agentThread: body.agentThread,
      rubric: body.rubric?.length
        ? body.rubric
        : [
            { id: "r1", name: "Clarity & Framing", description: "Communicates structure cleanly", weight: 30 },
            { id: "r2", name: "Discovery & Listening", description: "Adapts to persona cues", weight: 35 },
            { id: "r3", name: "Outcome Execution", description: "Drives toward clear next step", weight: 35 },
          ],
      isPublic: body.isPublic ?? true,
      isCoach: body.isCoach ?? false,
      featured: body.featured ?? false,
      createdBy: body.createdBy || "user",
      createdAt: new Date().toISOString(),
      remixedFrom: body.remixedFrom,
    };

    store.scenarios.unshift(scenario);
    return scenario;
  });

  return NextResponse.json({ scenario: created }, { status: 201 });
}
