import { NextResponse } from "next/server";
import { readStore, updateStore } from "@/lib/store";
import type { PhoneNumberRecord, SipTrunkConfig } from "@/lib/types";

export async function GET() {
  const store = await readStore();
  const numbers: PhoneNumberRecord[] = store.phoneNumbers ?? [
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
  const trunks: SipTrunkConfig[] = store.sipTrunks ?? [
    {
      id: "ST_vox_default",
      label: "Voxdeskk Primary SIP Trunk",
      sipUri: "sip:voxdeskk.pstn.twilio.com",
      fromNumber: "+1 (650) 555-0140",
      status: process.env.TWILIO_ACCOUNT_SID ? "Connected" : "Standby",
    },
  ];
  return NextResponse.json({ numbers, trunks });
}

export async function POST(request: Request) {
  const body = (await request.json()) as {
    kind: "provision_number" | "assign_number" | "save_trunk";
    region?: string;
    scenarioId?: string;
    numberId?: string;
    label?: string;
    sipUri?: string;
    fromNumber?: string;
  };

  const result = await updateStore((store) => {
    store.phoneNumbers = store.phoneNumbers ?? [
      {
        id: "num-1",
        number: "+1 (650) 555-0140",
        region: "US-West (San Francisco)",
        assignedScenarioId: store.scenarios[2]?.id ?? store.scenarios[0].id,
        assignedScenarioTitle: store.scenarios[2]?.title ?? store.scenarios[0].title,
        provider: "Browser SIP",
        status: "Active",
      },
    ];
    store.sipTrunks = store.sipTrunks ?? [];

    if (body.kind === "provision_number") {
      const scenario =
        store.scenarios.find((s) => s.id === body.scenarioId) ?? store.scenarios[0];
      const rand = Math.floor(1000 + Math.random() * 9000);
      const created: PhoneNumberRecord = {
        id: `num-${Date.now()}`,
        number: `+1 (415) 555-${rand}`,
        region: body.region || "US-West",
        assignedScenarioId: scenario.id,
        assignedScenarioTitle: scenario.title,
        provider: "Browser SIP",
        status: "Active",
      };
      store.phoneNumbers.unshift(created);
      return { number: created };
    }

    if (body.kind === "assign_number") {
      const scenario =
        store.scenarios.find((s) => s.id === body.scenarioId) ?? store.scenarios[0];
      const target = store.phoneNumbers.find((n) => n.id === body.numberId);
      if (target) {
        target.assignedScenarioId = scenario.id;
        target.assignedScenarioTitle = scenario.title;
      }
      return { number: target };
    }

    const trunk: SipTrunkConfig = {
      id: `ST_${Date.now()}`,
      label: body.label?.trim() || "Custom SIP Trunk",
      sipUri: body.sipUri?.trim() || "sip:custom.sip.voxdeskk.local",
      fromNumber: body.fromNumber?.trim() || "+1 (650) 555-0140",
      status: "Connected",
    };
    store.sipTrunks.unshift(trunk);
    return { trunk };
  });

  return NextResponse.json(result, { status: 201 });
}

export async function DELETE(request: Request) {
  const { searchParams } = new URL(request.url);
  const kind = searchParams.get("kind");
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "id is required" }, { status: 400 });
  }

  const removed = await updateStore((store) => {
    if (kind === "trunk") {
      const before = (store.sipTrunks ?? []).length;
      store.sipTrunks = (store.sipTrunks ?? []).filter((t) => t.id !== id);
      return (store.sipTrunks ?? []).length < before;
    }
    const before = (store.phoneNumbers ?? []).length;
    store.phoneNumbers = (store.phoneNumbers ?? []).filter((n) => n.id !== id);
    return (store.phoneNumbers ?? []).length < before;
  });

  if (!removed) {
    return NextResponse.json({ error: "Item not found" }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
