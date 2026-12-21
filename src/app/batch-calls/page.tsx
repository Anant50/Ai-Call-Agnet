import { Suspense } from "react";
import { connection } from "next/server";
import { readStore } from "@/lib/store";
import { BatchCallingConsole } from "@/components/BatchCallingConsole";

async function BatchCallsContent() {
  await connection();
  const store = await readStore();
  const trunks = store.sipTrunks ?? [
    {
      id: "ST_vox_default",
      label: "Voxdeskk Primary SIP Trunk",
      sipUri: "sip:voxdeskk.pstn.twilio.com",
      fromNumber: "+1 (650) 555-0140",
      status: "Connected",
    },
  ];

  return (
    <BatchCallingConsole
      scenarios={store.scenarios}
      trunks={trunks}
      initialCampaigns={store.batchCampaigns ?? []}
    />
  );
}

export default function BatchCallsPage() {
  return (
    <Suspense fallback={<div className="p-8 text-xs text-zinc-400">Loading batch calling...</div>}>
      <BatchCallsContent />
    </Suspense>
  );
}
