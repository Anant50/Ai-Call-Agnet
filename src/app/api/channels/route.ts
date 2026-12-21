import { NextResponse } from "next/server";
import { readStore, updateStore } from "@/lib/store";
import type { MeetingBotRecord, PhoneCallRecord } from "@/lib/types";

function escapeXml(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export async function GET() {
  const store = await readStore();
  const twilioConfigured = Boolean(
    process.env.TWILIO_ACCOUNT_SID &&
      process.env.TWILIO_AUTH_TOKEN &&
      process.env.TWILIO_FROM_NUMBER
  );

  return NextResponse.json({
    phoneCalls: store.phoneCalls,
    meetingBots: store.meetingBots,
    twilioConfigured,
    phoneNumbers: [
      {
        number: process.env.TWILIO_FROM_NUMBER || "+1 (650) 555-0140",
        region: "US-West",
        assignedScenario: "Cold Call: Sell AI Coaching to a VP",
        status: twilioConfigured ? "Twilio Live" : "Browser SIP Ready",
      },
      {
        number: "+1 (212) 555-0188",
        region: "US-East",
        assignedScenario: "HR Screening Call",
        status: "Browser SIP Ready",
      },
    ],
  });
}

export async function POST(request: Request) {
  const body = (await request.json()) as {
    kind: "phone_call" | "meeting_bot";
    scenarioId?: string;
    toNumber?: string;
    fromNumber?: string;
    twilioSid?: string;
    twilioToken?: string;
    meetingUrl?: string;
    platform?: MeetingBotRecord["platform"];
    botName?: string;
  };

  const store = await readStore();
  const scenario =
    store.scenarios.find((s) => s.id === body.scenarioId) ?? store.scenarios[0];

  if (body.kind === "phone_call") {
    const toNumber = body.toNumber?.trim() || "+1 (415) 555-0199";
    const sid = body.twilioSid?.trim() || process.env.TWILIO_ACCOUNT_SID;
    const token = body.twilioToken?.trim() || process.env.TWILIO_AUTH_TOKEN;
    const fromNumber =
      body.fromNumber?.trim() || process.env.TWILIO_FROM_NUMBER || "+1 (650) 555-0140";

    if (sid && token && fromNumber && toNumber) {
      try {
        const twiml = `<Response><Say voice="alice">${escapeXml(scenario.openingLine)}</Say><Pause length="2"/><Say voice="alice">${escapeXml(scenario.goal)}</Say></Response>`;
        const form = new URLSearchParams({
          To: toNumber,
          From: fromNumber,
          Twiml: twiml,
        });
        const auth = Buffer.from(`${sid}:${token}`).toString("base64");
        const twRes = await fetch(
          `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(sid)}/Calls.json`,
          {
            method: "POST",
            headers: {
              Authorization: `Basic ${auth}`,
              "Content-Type": "application/x-www-form-urlencoded",
            },
            body: form.toString(),
          }
        );

        const twJson = (await twRes.json()) as {
          sid?: string;
          status?: string;
          message?: string;
        };

        if (!twRes.ok) {
          return NextResponse.json(
            { error: twJson.message || "Twilio API rejected the outbound call" },
            { status: 400 }
          );
        }

        const record = await updateStore((s) => {
          const call: PhoneCallRecord = {
            id: `call-${Date.now()}`,
            toNumber,
            fromNumber,
            scenarioId: scenario.id,
            scenarioTitle: scenario.title,
            status: "queued",
            provider: "twilio",
            externalSid: twJson.sid,
            durationSec: 0,
            createdAt: new Date().toISOString(),
            summary: `Live Twilio PSTN call dispatched (SID: ${twJson.sid}).`,
          };
          s.phoneCalls.unshift(call);
          return call;
        });

        return NextResponse.json({ kind: "phone_call", record, scenario }, { status: 201 });
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Twilio network failure";
        return NextResponse.json({ error: msg }, { status: 502 });
      }
    }

    // Browser SIP interactive outbound call
    const record = await updateStore((s) => {
      const call: PhoneCallRecord = {
        id: `call-${Date.now()}`,
        toNumber,
        fromNumber,
        scenarioId: scenario.id,
        scenarioTitle: scenario.title,
        status: "in-progress",
        provider: "sip-browser",
        durationSec: 0,
        createdAt: new Date().toISOString(),
        summary: `Active interactive outbound call to ${toNumber} with ${scenario.personaName}.`,
      };
      s.phoneCalls.unshift(call);
      return call;
    });

    return NextResponse.json({ kind: "phone_call", record, scenario }, { status: 201 });
  }

  // Meeting Bot
  const url = body.meetingUrl?.trim() || "https://meet.google.com/abc-defg-hij";
  const inferredPlatform: MeetingBotRecord["platform"] =
    body.platform ||
    (url.includes("zoom")
      ? "Zoom"
      : url.includes("teams")
        ? "Microsoft Teams"
        : "Google Meet");

  const botRecord = await updateStore((s) => {
    const bot: MeetingBotRecord = {
      id: `bot-${Date.now()}`,
      meetingUrl: url,
      platform: inferredPlatform,
      botName: body.botName?.trim() || `${scenario.personaName} (Voxdeskk Bot)`,
      scenarioId: scenario.id,
      scenarioTitle: scenario.title,
      scheduledAt: new Date().toISOString(),
      status: "joined",
    };
    s.meetingBots.unshift(bot);
    return bot;
  });

  return NextResponse.json({ kind: "meeting_bot", record: botRecord }, { status: 201 });
}

export async function PATCH(request: Request) {
  const body = (await request.json()) as {
    id?: string;
    status?: PhoneCallRecord["status"];
    durationSec?: number;
    sessionId?: string;
    summary?: string;
  };
  if (!body.id) {
    return NextResponse.json({ error: "id is required" }, { status: 400 });
  }

  const updated = await updateStore((s) => {
    const call = s.phoneCalls.find((c) => c.id === body.id);
    if (!call) return null;
    if (body.status) call.status = body.status;
    if (typeof body.durationSec === "number") call.durationSec = body.durationSec;
    if (body.sessionId) call.sessionId = body.sessionId;
    if (body.summary) call.summary = body.summary;
    return call;
  });

  if (!updated) {
    return NextResponse.json({ error: "Call not found" }, { status: 404 });
  }
  return NextResponse.json({ record: updated });
}

export async function DELETE(request: Request) {
  const { searchParams } = new URL(request.url);
  const kind = searchParams.get("kind");
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "id is required" }, { status: 400 });
  }

  const removed = await updateStore((s) => {
    if (kind === "meeting_bot") {
      const before = s.meetingBots.length;
      s.meetingBots = s.meetingBots.filter((b) => b.id !== id);
      return s.meetingBots.length < before;
    }
    const before = s.phoneCalls.length;
    s.phoneCalls = s.phoneCalls.filter((c) => c.id !== id);
    return s.phoneCalls.length < before;
  });

  if (!removed) {
    return NextResponse.json({ error: "Record not found" }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
