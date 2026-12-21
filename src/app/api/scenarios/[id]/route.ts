import { NextResponse } from "next/server";
import { readStore, updateStore } from "@/lib/store";
import type { Scenario } from "@/lib/types";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const store = await readStore();
  const scenario = store.scenarios.find((s) => s.id === id || s.slug === id);
  if (!scenario) {
    return NextResponse.json({ error: "Scenario not found" }, { status: 404 });
  }
  const sessions = store.sessions.filter((s) => s.scenarioId === scenario.id);
  return NextResponse.json({ scenario, sessions });
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const patch = (await request.json()) as Partial<Scenario>;

  const updated = await updateStore((store) => {
    const idx = store.scenarios.findIndex((s) => s.id === id || s.slug === id);
    if (idx === -1) return null;
    store.scenarios[idx] = { ...store.scenarios[idx], ...patch, id: store.scenarios[idx].id };
    return store.scenarios[idx];
  });

  if (!updated) {
    return NextResponse.json({ error: "Scenario not found" }, { status: 404 });
  }
  return NextResponse.json({ scenario: updated });
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const removed = await updateStore((store) => {
    const before = store.scenarios.length;
    store.scenarios = store.scenarios.filter((s) => s.id !== id && s.slug !== id);
    return store.scenarios.length < before;
  });

  if (!removed) {
    return NextResponse.json({ error: "Scenario not found" }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
