import { NextResponse } from "next/server";
import { readStore, updateStore } from "@/lib/store";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const store = await readStore();
  const session = store.sessions.find((s) => s.id === id);
  if (!session) {
    return NextResponse.json({ error: "Session not found" }, { status: 404 });
  }
  const scenario = store.scenarios.find((s) => s.id === session.scenarioId) ?? null;
  return NextResponse.json({ session, scenario });
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const removed = await updateStore((store) => {
    const before = store.sessions.length;
    store.sessions = store.sessions.filter((s) => s.id !== id);
    return store.sessions.length < before;
  });
  if (!removed) {
    return NextResponse.json({ error: "Session not found" }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
