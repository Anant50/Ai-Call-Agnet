import { Suspense } from "react";
import { connection } from "next/server";
import { readStore } from "@/lib/store";
import { EmbedWidget } from "@/components/EmbedWidget";

async function EmbedContent({
  searchParams,
}: {
  searchParams: Promise<{ scenario?: string }>;
}) {
  await connection();
  const { scenario: slug } = await searchParams;
  const store = await readStore();
  const scenario =
    store.scenarios.find((s) => s.slug === slug || s.id === slug) ??
    store.scenarios[0];

  return <EmbedWidget scenario={scenario} />;
}

export default function EmbedPage({
  searchParams,
}: {
  searchParams: Promise<{ scenario?: string }>;
}) {
  return (
    <Suspense fallback={<div className="p-8 text-xs text-zinc-400">Loading embed...</div>}>
      <EmbedContent searchParams={searchParams} />
    </Suspense>
  );
}
