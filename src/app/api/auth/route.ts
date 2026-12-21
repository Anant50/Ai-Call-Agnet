import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { readStore, updateStore } from "@/lib/store";

const COOKIE_NAME = "voxdeskk_user";

export async function GET() {
  const cookieStore = await cookies();
  const email = cookieStore.get(COOKIE_NAME)?.value ?? null;
  const store = await readStore();
  if (!email) {
    return NextResponse.json({ user: null });
  }
  const user = store.users.find((u) => u.email === email) ?? store.users[0] ?? null;
  return NextResponse.json({ user });
}

export async function POST(request: Request) {
  const body = (await request.json()) as {
    email?: string;
    name?: string;
    provider?: string;
    action?: "rotate_key";
  };
  const cookieStore = await cookies();
  const cookieEmail = cookieStore.get(COOKIE_NAME)?.value;
  const email = (body.email || cookieEmail || "demo@voxdeskk.ai").trim().toLowerCase();
  const name = (body.name || email.split("@")[0] || "Builder").trim();

  const user = await updateStore((store) => {
    let existing = store.users.find((u) => u.email === email);
    if (!existing) {
      existing = {
        id: `usr-${Date.now()}`,
        name,
        email,
        minutesRemaining: 999999,
        plan: "Enterprise",
        apiKey: `vx_live_${Math.random().toString(36).slice(2, 16)}`,
        affiliateCode: `VOX-${name.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6)}-UNL`,
        referralsCount: 0,
        earningsUsd: 0,
      };
      store.users.push(existing);
    } else if (body.action === "rotate_key") {
      existing.apiKey = `vx_live_${Math.random().toString(36).slice(2, 16)}`;
    }
    return existing;
  });

  cookieStore.set(COOKIE_NAME, user.email, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });

  return NextResponse.json({ user, provider: body.provider ?? "email" });
}

export async function DELETE() {
  const cookieStore = await cookies();
  cookieStore.delete(COOKIE_NAME);
  return NextResponse.json({ ok: true });
}
