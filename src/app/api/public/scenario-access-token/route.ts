import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { readStore } from "@/lib/store";

const TOKEN_SECRET = process.env.VOXDESKK_EMBED_SECRET || "voxdeskk-local-embed-secret";

function makeSessionId(): string {
  const tsHex = Math.floor(Date.now() / 1000).toString(16).padStart(8, "0");
  const randHex = crypto.randomBytes(6).toString("hex");
  return `${tsHex}${randHex}`;
}

function signScenarioAccessToken(payload: {
  scenarioId: string;
  sessionId: string;
  singleUse?: boolean;
  exp: number;
}): string {
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = crypto
    .createHmac("sha256", TOKEN_SECRET)
    .update(body)
    .digest("base64url");
  return `${body}.${sig}`;
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as {
    scenarioId?: string;
    singleUse?: boolean;
  };
  const store = await readStore();
  const scenario =
    store.scenarios.find(
      (s) => s.id === body.scenarioId || s.slug === body.scenarioId
    ) ?? store.scenarios[0];

  if (!scenario) {
    return NextResponse.json({ error: "Scenario not found" }, { status: 404 });
  }

  const sessionId = makeSessionId();
  const exp = Math.floor(Date.now() / 1000) + 3600;
  const sat = signScenarioAccessToken({
    scenarioId: scenario.id,
    sessionId,
    singleUse: Boolean(body.singleUse),
    exp,
  });

  return NextResponse.json({
    sessionId,
    sat,
    scenarioId: scenario.id,
    expiresAt: new Date(exp * 1000).toISOString(),
  });
}
