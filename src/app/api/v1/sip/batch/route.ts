import { NextResponse } from "next/server";
import {
  evaluateSessionTranscript,
  generateAssistantTurn,
  interpolateVariables,
} from "@/lib/ai-engine";
import { readStore, updateStore } from "@/lib/store";
import type {
  BatchCallContact,
  BatchCallPolicy,
  BatchCampaign,
  PhoneCallRecord,
  SessionRecord,
} from "@/lib/types";

interface BatchEntryInput {
  phone_number: string;
  user_name?: string;
  dynamic_vars?: Record<string, string>;
}

interface BatchRequestBody {
  name?: string;
  scenario_id?: string;
  sip_trunk_id?: string;
  scheduled_ts?: string;
  session_credentials?: string;
  entries?: BatchEntryInput[];
  call_policy?: {
    office_hours?: {
      enabled?: boolean;
      timezone?: string;
      weekdays?: string[];
      start?: string;
      end?: string;
    };
    retry?: {
      retry_on_failed?: boolean;
      check_recent_calls?: boolean;
      max_retries?: number;
      delays_minutes?: number[];
    };
  };
}

export async function GET() {
  const store = await readStore();
  return NextResponse.json({
    batches: store.batchCampaigns ?? [],
    total: (store.batchCampaigns ?? []).length,
  });
}

export async function POST(request: Request) {
  const body = (await request.json()) as BatchRequestBody;
  const scenarioId = body.scenario_id?.trim();
  const entries = body.entries ?? [];

  if (!scenarioId) {
    return NextResponse.json(
      { error: "scenario_id is required" },
      { status: 400 }
    );
  }
  if (!Array.isArray(entries) || entries.length === 0) {
    return NextResponse.json(
      { error: "entries array must contain at least one phone_number" },
      { status: 400 }
    );
  }

  const store = await readStore();
  const scenario = store.scenarios.find(
    (s) => s.id === scenarioId || s.slug === scenarioId
  );
  if (!scenario) {
    return NextResponse.json(
      { error: `Scenario not found: ${scenarioId}` },
      { status: 404 }
    );
  }

  const sipTrunkId = body.sip_trunk_id?.trim() || "ST_vox_default";
  const scheduledFuture =
    body.scheduled_ts && new Date(body.scheduled_ts).getTime() > Date.now() + 60_000;

  const normalizedPolicy: BatchCallPolicy = {
    officeHours: body.call_policy?.office_hours
      ? {
          enabled: body.call_policy.office_hours.enabled ?? true,
          timezone: body.call_policy.office_hours.timezone || "America/New_York",
          weekdays: body.call_policy.office_hours.weekdays ?? [
            "mon",
            "tue",
            "wed",
            "thu",
            "fri",
          ],
          start: body.call_policy.office_hours.start || "09:00",
          end: body.call_policy.office_hours.end || "17:00",
        }
      : undefined,
    retry: body.call_policy?.retry
      ? {
          retryOnFailed: body.call_policy.retry.retry_on_failed ?? true,
          checkRecentCalls: body.call_policy.retry.check_recent_calls ?? false,
          maxRetries: Math.max(1, Math.min(5, body.call_policy.retry.max_retries ?? 2)),
          delaysMinutes: body.call_policy.retry.delays_minutes ?? [15, 60],
        }
      : undefined,
  };

  const limitedEntries = entries.slice(0, 250);
  const completedContacts: BatchCallContact[] = [];
  const createdSessions: SessionRecord[] = [];
  const createdCalls: PhoneCallRecord[] = [];

  const processEntry = async (entry: BatchEntryInput, i: number) => {
    const phone = entry.phone_number?.trim();
    if (!phone) return;

    const userName = entry.user_name?.trim() || `Contact ${i + 1}`;
    const company = entry.dynamic_vars?.company || "Target Account";
    const vars: Record<string, string> = {
      user_name: userName,
      company_name: company,
      ...(entry.dynamic_vars ?? {}),
    };

    if (scheduledFuture) {
      completedContacts.push({
        id: `bc-${Date.now()}-${i}`,
        name: userName,
        phone,
        company,
        dynamicVars: vars,
        status: "scheduled",
        durationSec: 0,
        summary: `Scheduled for ${body.scheduled_ts}`,
      });
      return;
    }

    const opening = interpolateVariables(scenario.openingLine, vars);
    const callerLine = `Hi ${scenario.personaName}, this is ${userName} from ${company}. Let's review ${scenario.title}.`;

    const transcript = [
      {
        id: `bt-${Date.now()}-${i}-0`,
        speaker: "assistant" as const,
        text: opening,
        timestamp: "00:00",
      },
      {
        id: `bt-${Date.now()}-${i}-1`,
        speaker: "user" as const,
        text: callerLine,
        timestamp: "00:09",
      },
    ];

    const aiTurn = await generateAssistantTurn(
      scenario,
      transcript,
      callerLine,
      vars
    );
    transcript.push({
      id: `bt-${Date.now()}-${i}-2`,
      speaker: "assistant" as const,
      text: aiTurn.reply,
      timestamp: "00:21",
    });

    const evaluation = await evaluateSessionTranscript(scenario, transcript);
    const sessionId = `ses-batch-${Date.now()}-${i}`;
    const durationSec = 78 + i * 14;

    const ses: SessionRecord = {
      id: sessionId,
      scenarioId: scenario.id,
      scenarioSlug: scenario.slug,
      scenarioTitle: `${scenario.title} · ${userName}`,
      personaName: scenario.personaName,
      status: "completed",
      channel: "Phone number",
      startedAt: new Date().toISOString(),
      endedAt: new Date().toISOString(),
      durationSec,
      variables: vars,
      transcript,
      rubricScores: evaluation.rubricScores,
      overallScore: evaluation.overallScore,
      summary: evaluation.summary,
      strengths: evaluation.strengths,
      improvements: evaluation.improvements,
      userEmail: "demo@voxdeskk.ai",
    };
    createdSessions.push(ses);

    createdCalls.push({
      id: `call-batch-${Date.now()}-${i}`,
      toNumber: phone,
      fromNumber: "+1 (650) 555-0140",
      scenarioId: scenario.id,
      scenarioTitle: scenario.title,
      status: "completed",
      provider: "sip-browser",
      sessionId,
      durationSec,
      createdAt: new Date().toISOString(),
      summary: `Batch call to ${userName} (${company}) scored ${evaluation.overallScore}/100.`,
    });

    completedContacts.push({
      id: `bc-${Date.now()}-${i}`,
      name: userName,
      phone,
      company,
      dynamicVars: vars,
      status: "completed",
      durationSec,
      score: evaluation.overallScore,
      sessionId,
      summary: evaluation.summary,
    });
  };

  for (let i = 0; i < limitedEntries.length; i++) {
    await processEntry(limitedEntries[i], i);
  }

  const batchId = `batch-${Date.now()}`;
  const campaign = await updateStore((s) => {
    const camp: BatchCampaign = {
      id: batchId,
      name: body.name?.trim() || `Batch · ${scenario.title}`,
      scenarioId: scenario.id,
      scenarioTitle: scenario.title,
      sipTrunkId,
      scheduledTs: body.scheduled_ts,
      callPolicy: normalizedPolicy,
      status: scheduledFuture ? "scheduled" : "completed",
      createdAt: new Date().toISOString(),
      contacts: completedContacts,
    };
    s.batchCampaigns = s.batchCampaigns ?? [];
    s.batchCampaigns.unshift(camp);
    if (createdSessions.length) s.sessions.unshift(...createdSessions);
    if (createdCalls.length) s.phoneCalls.unshift(...createdCalls);
    return camp;
  });

  return NextResponse.json(
    {
      success: true,
      batch_id: batchId,
      total_calls: completedContacts.length,
      message: `Batch created with ${completedContacts.length} calls`,
      campaign,
    },
    { status: 201 }
  );
}
