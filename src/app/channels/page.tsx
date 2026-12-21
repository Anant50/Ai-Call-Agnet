import { Suspense } from "react";
import { connection } from "next/server";
import { readStore } from "@/lib/store";
import { ChannelsConsole } from "@/components/ChannelsConsole";

async function ChannelsContent({
  searchParams,
}: {
  searchParams: Promise<{ scenario?: string; tab?: string }>;
}) {
  await connection();
  const { scenario, tab } = await searchParams;
  const store = await readStore();
  const initialNumbers = store.phoneNumbers ?? [
    {
      id: "num-1",
      number: process.env.TWILIO_FROM_NUMBER || "+1 (650) 555-0140",
      region: "US-West (San Francisco)",
      assignedScenarioId: store.scenarios[2]?.id ?? store.scenarios[0].id,
      assignedScenarioTitle: store.scenarios[2]?.title ?? store.scenarios[0].title,
      provider: process.env.TWILIO_ACCOUNT_SID ? "Twilio PSTN" : "Browser SIP",
      status: "Active",
    },
    {
      id: "num-2",
      number: "+1 (212) 555-0188",
      region: "US-East (New York)",
      assignedScenarioId: store.scenarios[4]?.id ?? store.scenarios[0].id,
      assignedScenarioTitle: store.scenarios[4]?.title ?? store.scenarios[0].title,
      provider: "Browser SIP",
      status: "Active",
    },
  ];
  const initialTrunks = store.sipTrunks ?? [
    {
      id: "ST_vox_default",
      label: "Voxdeskk Primary SIP Trunk",
      sipUri: "sip:voxdeskk.pstn.twilio.com",
      fromNumber: "+1 (650) 555-0140",
      status: process.env.TWILIO_ACCOUNT_SID ? "Connected" : "Standby",
    },
  ];

  const validTab =
    tab === "batch" || tab === "numbers" || tab === "meetings" || tab === "embed"
      ? tab
      : "phone";

  return (
    <ChannelsConsole
      scenarios={store.scenarios}
      initialCalls={store.phoneCalls}
      initialBots={store.meetingBots}
      initialCampaigns={store.batchCampaigns ?? []}
      initialNumbers={initialNumbers}
      initialTrunks={initialTrunks}
      initialScenarioId={scenario}
      initialTab={validTab}
    />
  );
}

export default function ChannelsPage({
  searchParams,
}: {
  searchParams: Promise<{ scenario?: string; tab?: string }>;
}) {
  return (
    <Suspense fallback={<div className="p-8 text-xs text-zinc-400">Loading channels...</div>}>
      <ChannelsContent searchParams={searchParams} />
    </Suspense>
  );
}
