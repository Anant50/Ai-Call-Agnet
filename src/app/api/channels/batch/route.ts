import { NextResponse } from "next/server";
import { evaluateSessionTranscript, generateAssistantTurn } from "@/lib/ai-engine";
import { readStore, updateStore } from "@/lib/store";
import type { BatchCallContact, BatchCampaign, SessionRecord } from "@/lib/types";

export async function GET() {
  const store = await readStore();
  return NextResponse.json({ campaigns: store.batchCampaigns ?? [] });
}

export async function POST(request: Request) {
  const body = (await request.json()) as {
    name?: string;
    scenarioId?: string;
    contacts?: Array<{ name?: string; phone: string; company?: string }>;
  };

  if (!body.contacts || body.contacts.length === 0) {
    return NextResponse.json(
      { error: "At least one contact is required" },
      { status: 400 }
    );
  }

  const store = await readStore();
  const scenario =
    store.scenarios.find((s) => s.id === body.scenarioId) ?? store.scenarios[0];

  const contactsToRun = body.contacts.slice(0, 15);
  const completedContacts: BatchCallContact[] = [];
  const createdSessions: SessionRecord[] = [];

  for (let i = 0; i < contactsToRun.length; i++) {
    const c = contactsToRun[i];
    const contactName = c.name?.trim() || `Contact ${i + 1}`;
    const company = c.company?.trim() || "Target Account";
    const userOpener = `Hi ${scenario.personaName}, calling for ${contactName} at ${company} regarding ${scenario.title}.`;

    const transcript = [
      {
        id: `bt-${Date.now()}-${i}-0`,
        speaker: "assistant" as const,
        text: scenario.openingLine,
        timestamp: "00:00",
      },
      {
        id: `bt-${Date.now()}-${i}-1`,
        speaker: "user" as const,
        text: userOpener,
        timestamp: "00:08",
      },
    ];

    const turn = await generateAssistantTurn(scenario, transcript, userOpener, {
      user_name: contactName,
      company_name: company,
    });
    transcript.push({
      id: `bt-${Date.now()}-${i}-2`,
      speaker: "assistant" as const,
      text: turn.reply,
      timestamp: "00:19",
    });

    const evaluation = await evaluateSessionTranscript(scenario, transcript);
    const sessionId = `ses-batch-${Date.now()}-${i}`;
    const ses: SessionRecord = {
      id: sessionId,
      scenarioId: scenario.id,
      scenarioSlug: scenario.slug,
      scenarioTitle: `${scenario.title} · ${contactName}`,
      personaName: scenario.personaName,
      status: "completed",
      channel: "Phone number",
      startedAt: new Date().toISOString(),
      endedAt: new Date().toISOString(),
      durationSec: 84 + i * 11,
      transcript,
      rubricScores: evaluation.rubricScores,
      overallScore: evaluation.overallScore,
      summary: evaluation.summary,
      strengths: evaluation.strengths,
      improvements: evaluation.improvements,
      userEmail: "demo@voxdeskk.ai",
    };
    createdSessions.push(ses);

    completedContacts.push({
      id: `bc-${Date.now()}-${i}`,
      name: contactName,
      phone: c.phone.trim(),
      company,
      status: "completed",
      durationSec: ses.durationSec,
      score: evaluation.overallScore,
      sessionId,
      summary: evaluation.summary,
    });
  }

  const campaign = await updateStore((s) => {
    const camp: BatchCampaign = {
      id: `camp-${Date.now()}`,
      name: body.name?.trim() || `Batch Outbound · ${scenario.title}`,
      scenarioId: scenario.id,
      scenarioTitle: scenario.title,
      status: "completed",
      createdAt: new Date().toISOString(),
      contacts: completedContacts,
    };
    s.batchCampaigns = s.batchCampaigns ?? [];
    s.batchCampaigns.unshift(camp);
    s.sessions.unshift(...createdSessions);
    return camp;
  });

  return NextResponse.json({ campaign }, { status: 201 });
}
