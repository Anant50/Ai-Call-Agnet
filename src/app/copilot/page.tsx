import { Suspense } from "react";
import { connection } from "next/server";
import { readStore } from "@/lib/store";
import { CopilotView } from "@/components/CopilotView";

async function CopilotContent() {
  await connection();
  const store = await readStore();
  return <CopilotView initialAssistants={store.assistants} />;
}

export default function CopilotPage() {
  return (
    <Suspense fallback={<div className="p-8 text-xs text-zinc-400">Loading copilot...</div>}>
      <CopilotContent />
    </Suspense>
  );
}
