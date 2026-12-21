import { Suspense } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { readStore } from "@/lib/store";
import { EmbedWidget } from "@/components/EmbedWidget";

async function MinimalEmbedContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await connection();
  const { id } = await params;
  const store = await readStore();
  const scenario =
    store.scenarios.find((s) => s.id === id || s.slug === id) ??
    store.scenarios[0];

  if (!scenario) {
    notFound();
  }

  return <EmbedWidget scenario={scenario} showChrome={false} fullViewport />;
}

export default function MinimalEmbedPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#07090c] font-mono text-xs text-zinc-400">
          Loading preview...
        </div>
      }
    >
      <MinimalEmbedContent params={params} />
    </Suspense>
  );
}
