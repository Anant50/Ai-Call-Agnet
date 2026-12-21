import { NextResponse } from "next/server";
import { generateAgentBlueprint } from "@/lib/ai-engine";
import { slugify, updateStore } from "@/lib/store";
import type { Scenario } from "@/lib/types";

export async function POST(request: Request) {
  const body = (await request.json()) as {
    prompt?: string;
    channel?: string;
    save?: boolean;
  };
  const prompt = body.prompt?.trim();
  if (!prompt) {
    return NextResponse.json({ error: "prompt is required" }, { status: 400 });
  }

  const blueprint = await generateAgentBlueprint(prompt, body.channel);

  if (!body.save) {
    return NextResponse.json({ blueprint });
  }

  const scenario = await updateStore((store) => {
    const id = `scn-${Date.now()}`;
    const initials = blueprint.personaName
      .split(/\s+/)
      .map((p) => p[0])
      .join("")
      .toUpperCase()
      .slice(0, 2) || "AI";

    const created: Scenario = {
      id,
      slug: `${slugify(blueprint.title) || "agent"}-${id.slice(-5)}`,
      title: blueprint.title,
      category: blueprint.category,
      tags: [blueprint.category, "Generated"],
      description: blueprint.description,
      personaName: blueprint.personaName,
      personaRole: blueprint.personaRole,
      avatarBg: "#dbeafe",
      avatarFg: "#1d4ed8",
      avatarInitials: initials,
      overview: blueprint.overview,
      instructions: blueprint.instructions,
      goal: blueprint.goal,
      whatToExpect: [
        "Dynamic conversational responses aligned to your brief",
        "Structured follow-up questions and realistic pushback",
      ],
      proTips: ["Customize the rubric and channels anytime in Studio"],
      systemPrompt: blueprint.systemPrompt,
      openingLine: blueprint.openingLine,
      voice: "Alloy (Neutral EN-US)",
      durationMinutes: 15,
      channels: blueprint.channels,
      variables: ["user_name", "company_name"],
      rubric: blueprint.rubric,
      isPublic: false,
      createdBy: "user",
      createdAt: new Date().toISOString(),
    };

    store.scenarios.unshift(created);
    return created;
  });

  return NextResponse.json({ blueprint, scenario }, { status: 201 });
}
