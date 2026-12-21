"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ChevronDown,
  ChevronUp,
  Code2,
  Copy,
  ListChecks,
  Phone,
  PhoneCall,
  Plus,
  Settings2,
  Trash2,
  Video,
  X,
} from "lucide-react";
import { useApp } from "./AppContext";
import { LiveConversationPlayer } from "./LiveConversationPlayer";
import type {
  BatchCampaign,
  MeetingBotRecord,
  PhoneCallRecord,
  PhoneNumberRecord,
  Scenario,
  SessionRecord,
  SipTrunkConfig,
} from "@/lib/types";

interface ChannelsConsoleProps {
  scenarios: Scenario[];
  initialCalls: PhoneCallRecord[];
  initialBots: MeetingBotRecord[];
  initialCampaigns: BatchCampaign[];
  initialNumbers: PhoneNumberRecord[];
  initialTrunks: SipTrunkConfig[];
  initialScenarioId?: string;
  initialTab?: "phone" | "batch" | "numbers" | "meetings" | "embed";
}

function playRingToneOnce() {
  if (typeof window === "undefined") return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    const ctx = new AudioCtx();
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const gain = ctx.createGain();
    osc1.frequency.value = 440;
    osc2.frequency.value = 480;
    gain.gain.value = 0.04;
    osc1.connect(gain);
    osc2.connect(gain);
    gain.connect(ctx.destination);
    osc1.start();
    osc2.start();
    window.setTimeout(() => {
      osc1.stop();
      osc2.stop();
      ctx.close().catch(() => undefined);
    }, 650);
  } catch {
    // Ignore audio context block
  }
}

export function ChannelsConsole({
  scenarios,
  initialCalls,
  initialBots,
  initialCampaigns,
  initialNumbers,
  initialTrunks,
  initialScenarioId,
  initialTab = "phone",
}: ChannelsConsoleProps) {
  const { showToast } = useApp();
  const [tab, setTab] = useState<"phone" | "batch" | "numbers" | "meetings" | "embed">(
    initialTab
  );
  const [calls, setCalls] = useState(initialCalls);
  const [bots, setBots] = useState(initialBots);
  const [campaigns, setCampaigns] = useState(initialCampaigns);
  const [numbers, setNumbers] = useState(initialNumbers);
  const [trunks, setTrunks] = useState(initialTrunks);

  const [selectedScenarioId, setSelectedScenarioId] = useState(
    initialScenarioId || scenarios[0]?.id || ""
  );
  const [toNumber, setToNumber] = useState("+1 (415) 555-0199");
  const [fromNumber, setFromNumber] = useState("+1 (650) 555-0140");
  const [showSipConfig, setShowSipConfig] = useState(false);
  const [twilioSid, setTwilioSid] = useState("");
  const [twilioToken, setTwilioToken] = useState("");
  const [callError, setCallError] = useState<string | null>(null);

  const [batchName, setBatchName] = useState("Q1 Enterprise Qualification Blitz");
  const [batchCsv, setBatchCsv] = useState(
    "Sarah Chen, +14155550101, Acme Cloud\nDavid Kim, +12125550142, Horizon Logistics\nPriya Nair, +16505550188, Vertex Health"
  );

  const [trunkLabel, setTrunkLabel] = useState("Production Twilio SIP");
  const [trunkUri, setTrunkUri] = useState("sip:voxdeskk.pstn.twilio.com");
  const [provisionRegion, setProvisionRegion] = useState("US-West (San Francisco)");

  const [activeCall, setActiveCall] = useState<{
    call: PhoneCallRecord;
    scenario: Scenario;
    ringing: boolean;
  } | null>(null);
  const [activeBotCall, setActiveBotCall] = useState<{
    bot: MeetingBotRecord;
    scenario: Scenario;
  } | null>(null);

  const [meetingUrl, setMeetingUrl] = useState(
    "https://meet.google.com/vox-demo-room"
  );
  const [botName, setBotName] = useState("Voxdeskk Live Teammate");
  const [submitting, setSubmitting] = useState(false);

  const selectedScenario =
    scenarios.find((s) => s.id === selectedScenarioId) ?? scenarios[0];

  const embedCode = `<iframe
  src="http://localhost:3000/embed?scenario=${selectedScenario?.slug ?? ""}"
  width="100%"
  height="540"
  allow="microphone; camera; display-capture"
  style="border: 1px solid #e5e5e5; border-radius: 16px;"
></iframe>`;

  const triggerPhoneCall = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setCallError(null);
    try {
      const res = await fetch("/api/channels", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "phone_call",
          scenarioId: selectedScenarioId,
          toNumber,
          fromNumber,
          twilioSid: twilioSid || undefined,
          twilioToken: twilioToken || undefined,
        }),
      });
      const data = (await res.json()) as {
        record?: PhoneCallRecord;
        scenario?: Scenario;
        error?: string;
      };
      if (!res.ok || !data.record) {
        setCallError(data.error || "Failed to place outbound call");
        return;
      }

      setCalls((prev) => [data.record!, ...prev]);
      if (data.record.provider === "twilio") {
        showToast(`Twilio PSTN call queued to ${data.record.toNumber}`);
      } else if (data.scenario) {
        playRingToneOnce();
        setActiveCall({
          call: data.record,
          scenario: data.scenario,
          ringing: true,
        });
        window.setTimeout(() => {
          setActiveCall((prev) =>
            prev && prev.call.id === data.record!.id
              ? { ...prev, ringing: false }
              : prev
          );
        }, 1100);
        showToast(`Dialing ${data.record.toNumber} via Browser SIP...`);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleCallCompleted = async (session: SessionRecord) => {
    if (!activeCall) return;
    const res = await fetch("/api/channels", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: activeCall.call.id,
        status: "completed",
        durationSec: session.durationSec,
        sessionId: session.id,
        summary: session.summary || `Call completed (${session.overallScore ?? 0}/100).`,
      }),
    });
    if (res.ok) {
      const { record } = (await res.json()) as { record: PhoneCallRecord };
      setCalls((prev) => prev.map((c) => (c.id === record.id ? record : c)));
    }
  };

  const launchBatchCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    const lines = batchCsv
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    const contacts = lines.map((line) => {
      const [name, phone, company] = line.split(",").map((p) => p.trim());
      return {
        name: name || "Lead",
        phone: phone || "+14155550199",
        company: company || "Account",
      };
    });
    if (contacts.length === 0) return;

    setSubmitting(true);
    try {
      const res = await fetch("/api/channels/batch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: batchName,
          scenarioId: selectedScenarioId,
          contacts,
        }),
      });
      if (res.ok) {
        const { campaign } = (await res.json()) as { campaign: BatchCampaign };
        setCampaigns((prev) => [campaign, ...prev]);
        showToast(`Batch campaign completed (${campaign.contacts.length} calls)`);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const provisionNumber = async () => {
    setSubmitting(true);
    try {
      const res = await fetch("/api/channels/numbers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "provision_number",
          region: provisionRegion,
          scenarioId: selectedScenarioId,
        }),
      });
      if (res.ok) {
        const { number } = (await res.json()) as { number: PhoneNumberRecord };
        setNumbers((prev) => [number, ...prev]);
        showToast(`Provisioned ${number.number}`);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const saveTrunk = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/channels/numbers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "save_trunk",
          label: trunkLabel,
          sipUri: trunkUri,
          fromNumber,
        }),
      });
      if (res.ok) {
        const { trunk } = (await res.json()) as { trunk: SipTrunkConfig };
        setTrunks((prev) => [trunk, ...prev]);
        showToast(`Saved SIP trunk: ${trunk.label}`);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const deleteNumberOrTrunk = async (kind: "number" | "trunk", id: string) => {
    const res = await fetch(
      `/api/channels/numbers?kind=${kind}&id=${encodeURIComponent(id)}`,
      { method: "DELETE" }
    );
    if (res.ok) {
      if (kind === "trunk") {
        setTrunks((prev) => prev.filter((t) => t.id !== id));
      } else {
        setNumbers((prev) => prev.filter((n) => n.id !== id));
      }
      showToast(kind === "trunk" ? "SIP trunk removed" : "Number removed");
    }
  };

  const assignNumberScenario = async (numberId: string, scenarioIdToAssign: string) => {
    const res = await fetch("/api/channels/numbers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "assign_number",
        numberId,
        scenarioId: scenarioIdToAssign,
      }),
    });
    if (res.ok) {
      const { number } = (await res.json()) as { number?: PhoneNumberRecord };
      if (number) {
        setNumbers((prev) => prev.map((n) => (n.id === number.id ? number : n)));
        showToast(`Routed ${number.number} to ${number.assignedScenarioTitle}`);
      }
    }
  };

  const deleteMeetingBot = async (id: string) => {
    const res = await fetch(
      `/api/channels?kind=meeting_bot&id=${encodeURIComponent(id)}`,
      { method: "DELETE" }
    );
    if (res.ok) {
      setBots((prev) => prev.filter((b) => b.id !== id));
      if (activeBotCall?.bot.id === id) setActiveBotCall(null);
      showToast("Meeting bot removed");
    }
  };

  const scheduleMeetingBot = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/channels", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "meeting_bot",
          scenarioId: selectedScenarioId,
          meetingUrl,
          botName,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { record: MeetingBotRecord };
        setBots((prev) => [data.record, ...prev]);
        showToast(`Bot dispatched to ${data.record.platform}`);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="dot-grid-bg min-h-full px-4 py-8 pb-20 md:px-10">
      <div className="mx-auto max-w-5xl">
        <h1 className="text-2xl font-bold text-zinc-950">
          Deployment Channels & Calling System
        </h1>
        <p className="mt-1 text-xs text-zinc-500">
          Single & batch outbound calling, SIP trunks, virtual phone numbers, meeting bots, and website iframe embeds.
        </p>

        {/* Channel Selector Tabs */}
        <div className="mt-6 flex flex-wrap gap-1 rounded-xl border border-zinc-200 bg-white p-1">
          {(
            [
              { id: "phone", label: "Outbound Dialer", icon: Phone },
              { id: "batch", label: "Batch Calling", icon: ListChecks },
              { id: "numbers", label: "Numbers & SIP Trunks", icon: Settings2 },
              { id: "meetings", label: "Meeting Bots", icon: Video },
              { id: "embed", label: "Website Embed", icon: Code2 },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs transition ${
                  tab === t.id
                    ? "bg-blue-50 font-bold text-[#0070f3]"
                    : "text-zinc-600 hover:text-zinc-900"
                }`}
              >
                <Icon className="h-3.5 w-3.5" /> {t.label}
              </button>
            );
          })}
        </div>

        {tab === "phone" && (
          <div className="mt-6 space-y-6">
            {activeCall && (
              <div className="rounded-2xl border-2 border-[#0070f3] bg-white p-4 shadow-lg">
                <div className="mb-3 flex items-center justify-between border-b border-zinc-100 pb-3">
                  <div className="flex items-center gap-2.5 text-xs">
                    <span className="inline-flex h-2.5 w-2.5 animate-pulse rounded-full bg-emerald-500" />
                    <span className="font-bold text-zinc-950">
                      {activeCall.ringing
                        ? `Ringing ${activeCall.call.toNumber}...`
                        : `Connected Call: ${activeCall.call.toNumber}`}
                    </span>
                    <span className="rounded bg-zinc-100 px-2 py-0.5 text-[10px] text-zinc-600">
                      From {activeCall.call.fromNumber}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveCall(null)}
                    className="rounded-md p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                {activeCall.ringing ? (
                  <div className="flex h-44 flex-col items-center justify-center gap-2 text-xs text-zinc-600">
                    <PhoneCall className="h-8 w-8 animate-bounce text-[#0070f3]" />
                    <span>Connecting outbound audio stream to {activeCall.scenario.personaName}...</span>
                  </div>
                ) : (
                  <LiveConversationPlayer
                    key={`outbound-${activeCall.call.id}`}
                    scenario={activeCall.scenario}
                    channel="Phone number"
                    embedded
                    onSessionCompleted={(ses) => void handleCallCompleted(ses)}
                  />
                )}
              </div>
            )}

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <form
                onSubmit={triggerPhoneCall}
                className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-xs"
              >
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold text-zinc-950">
                    Outbound Call Dialer
                  </h2>
                  <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                    SIP + Whisper Live
                  </span>
                </div>

                <div className="mt-4 space-y-4 text-xs">
                  <div>
                    <label className="block font-semibold text-zinc-700">
                      Assigned AI Teammate Scenario
                    </label>
                    <select
                      value={selectedScenarioId}
                      onChange={(e) => setSelectedScenarioId(e.target.value)}
                      className="mt-1.5 w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 outline-none focus:border-[#0070f3]"
                    >
                      {scenarios.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.title} ({s.voice})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block font-semibold text-zinc-700">
                      Destination Phone Number (E.164)
                    </label>
                    <input
                      type="text"
                      required
                      value={toNumber}
                      onChange={(e) => setToNumber(e.target.value)}
                      placeholder="+14155550199"
                      className="mt-1.5 w-full rounded-lg border border-zinc-200 px-3 py-2 outline-none focus:border-[#0070f3]"
                    />
                  </div>

                  <div className="grid grid-cols-3 gap-1.5">
                    {["1", "2", "3", "4", "5", "6", "7", "8", "9", "+", "0", "⌫"].map(
                      (key) => (
                        <button
                          key={key}
                          type="button"
                          onClick={() => {
                            if (key === "⌫") {
                              setToNumber((n) => n.slice(0, -1));
                            } else {
                              setToNumber((n) => `${n}${key}`);
                            }
                          }}
                          className="rounded-lg border border-zinc-200 bg-zinc-50 py-1.5 text-xs font-semibold text-zinc-800 hover:bg-zinc-100"
                        >
                          {key}
                        </button>
                      )
                    )}
                  </div>

                  <div className="rounded-xl border border-zinc-200 bg-zinc-50/70 p-3">
                    <button
                      type="button"
                      onClick={() => setShowSipConfig((v) => !v)}
                      className="flex w-full items-center justify-between text-[11px] font-semibold text-zinc-700"
                    >
                      <span className="flex items-center gap-1.5">
                        <Settings2 className="h-3.5 w-3.5" />
                        Real PSTN via Twilio (Optional)
                      </span>
                      {showSipConfig ? (
                        <ChevronUp className="h-3.5 w-3.5" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5" />
                      )}
                    </button>
                    {showSipConfig && (
                      <div className="mt-3 space-y-2.5">
                        <input
                          type="text"
                          value={fromNumber}
                          onChange={(e) => setFromNumber(e.target.value)}
                          placeholder="Twilio From Number (+1...)"
                          className="w-full rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-[11px]"
                        />
                        <input
                          type="text"
                          value={twilioSid}
                          onChange={(e) => setTwilioSid(e.target.value)}
                          placeholder="TWILIO_ACCOUNT_SID (leave blank for Browser SIP)"
                          className="w-full rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-[11px]"
                        />
                        <input
                          type="password"
                          value={twilioToken}
                          onChange={(e) => setTwilioToken(e.target.value)}
                          placeholder="TWILIO_AUTH_TOKEN"
                          className="w-full rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-[11px]"
                        />
                      </div>
                    )}
                  </div>

                  {callError && (
                    <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-2.5 text-[11px] text-red-700">
                      <AlertCircle className="h-4 w-4 shrink-0" />
                      <span>{callError}</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#0070f3] py-2.5 text-xs font-semibold text-white hover:bg-[#005cc5]"
                  >
                    <PhoneCall className="h-3.5 w-3.5" />
                    {submitting
                      ? "Dialing..."
                      : twilioSid
                        ? "Place Real Twilio Call"
                        : "Dial Live Outbound Call"}
                  </button>
                </div>
              </form>

              <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-xs">
                <h2 className="text-sm font-bold text-zinc-950">
                  Outbound Call Logs ({calls.length})
                </h2>
                <div className="mt-4 max-h-[460px] space-y-3 overflow-y-auto">
                  {calls.map((c) => (
                    <div
                      key={c.id}
                      className="rounded-xl border border-zinc-100 bg-zinc-50 p-3.5 text-xs"
                    >
                      <div className="flex items-center justify-between font-bold text-zinc-900">
                        <span>{c.toNumber}</span>
                        <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] text-emerald-700">
                          {c.status}
                        </span>
                      </div>
                      <div className="mt-1 text-[11px] text-zinc-600">
                        {c.scenarioTitle} · {c.durationSec}s
                      </div>
                      <p className="mt-1 text-[11px] text-zinc-500">{c.summary}</p>
                      {c.sessionId && (
                        <Link
                          href={`/sessions/${c.sessionId}`}
                          className="mt-2 inline-block text-[11px] font-semibold text-[#0070f3] underline"
                        >
                          View Call Transcript & Score →
                        </Link>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {tab === "batch" && (
          <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
            <form
              onSubmit={launchBatchCampaign}
              className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-xs"
            >
              <h2 className="text-sm font-bold text-zinc-950">
                Launch Batch Outbound Campaign
              </h2>
              <div className="mt-4 space-y-4 text-xs">
                <div>
                  <label className="block font-semibold text-zinc-700">
                    Campaign Name
                  </label>
                  <input
                    type="text"
                    required
                    value={batchName}
                    onChange={(e) => setBatchName(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-zinc-200 px-3 py-2 outline-none focus:border-[#0070f3]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-zinc-700">
                    Agent Scenario
                  </label>
                  <select
                    value={selectedScenarioId}
                    onChange={(e) => setSelectedScenarioId(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 outline-none focus:border-[#0070f3]"
                  >
                    {scenarios.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.title}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-zinc-700">
                    Contacts CSV (Name, Phone, Company)
                  </label>
                  <textarea
                    rows={5}
                    value={batchCsv}
                    onChange={(e) => setBatchCsv(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-zinc-200 px-3 py-2 outline-none focus:border-[#0070f3]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#0070f3] py-2.5 text-xs font-semibold text-white hover:bg-[#005cc5] disabled:opacity-50"
                >
                  <ListChecks className="h-3.5 w-3.5" />
                  {submitting ? "Running AI Calls & Scoring..." : "Run Batch Outbound Calls"}
                </button>
              </div>
            </form>

            <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-xs">
              <h2 className="text-sm font-bold text-zinc-950">
                Batch Campaigns ({campaigns.length})
              </h2>
              <div className="mt-4 space-y-4">
                {campaigns.length === 0 ? (
                  <p className="text-xs text-zinc-500">
                    No batch campaigns run yet. Paste contacts on the left and click Run Batch Outbound Calls.
                  </p>
                ) : (
                  campaigns.map((camp) => (
                    <div key={camp.id} className="rounded-xl border border-zinc-200 p-4 text-xs">
                      <div className="flex items-center justify-between font-bold text-zinc-900">
                        <span>{camp.name}</span>
                        <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] text-emerald-700">
                          {camp.contacts.length} calls
                        </span>
                      </div>
                      <div className="mt-3 space-y-2">
                        {camp.contacts.map((ct) => (
                          <div
                            key={ct.id}
                            className="flex items-center justify-between rounded-lg bg-zinc-50 px-3 py-2"
                          >
                            <div>
                              <div className="font-semibold text-zinc-900">
                                {ct.name} ({ct.company})
                              </div>
                              <div className="text-[11px] text-zinc-500">{ct.phone}</div>
                            </div>
                            <div className="flex items-center gap-2">
                              {ct.score !== undefined && (
                                <span className="font-bold text-[#0070f3]">
                                  {ct.score}/100
                                </span>
                              )}
                              {ct.sessionId && (
                                <Link
                                  href={`/sessions/${ct.sessionId}`}
                                  className="text-[11px] underline"
                                >
                                  Report
                                </Link>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {tab === "numbers" && (
          <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-xs">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-zinc-950">
                  Virtual Phone Numbers ({numbers.length})
                </h2>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void provisionNumber()}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#0070f3] px-3 py-1.5 text-xs font-semibold text-white"
                >
                  <Plus className="h-3.5 w-3.5" /> Provision Number
                </button>
              </div>
              <div className="mt-3 text-xs">
                <select
                  value={provisionRegion}
                  onChange={(e) => setProvisionRegion(e.target.value)}
                  className="w-full rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 outline-none"
                >
                  <option>US-West (San Francisco)</option>
                  <option>US-East (New York)</option>
                  <option>EU-West (London)</option>
                  <option>AP-South (Mumbai)</option>
                </select>
              </div>
              <div className="mt-4 space-y-2.5">
                {numbers.map((num) => (
                  <div
                    key={num.id}
                    className="rounded-xl border border-zinc-100 bg-zinc-50 p-3.5 text-xs"
                  >
                    <div className="flex items-center justify-between font-bold text-zinc-900">
                      <span>{num.number}</span>
                      <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] text-emerald-700">
                        {num.status}
                      </span>
                    </div>
                    <div className="mt-1 text-[11px] text-zinc-500">
                      {num.region} · {num.provider}
                    </div>
                    <div className="mt-2 flex items-center gap-2">
                      <select
                        aria-label={`Route ${num.number}`}
                        value={num.assignedScenarioId}
                        onChange={(e) => void assignNumberScenario(num.id, e.target.value)}
                        className="flex-1 rounded-lg border border-zinc-200 bg-white px-2 py-1 text-[11px] outline-none"
                      >
                        {scenarios.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.title}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => void deleteNumberOrTrunk("number", num.id)}
                        title="Remove number"
                        className="rounded-lg border border-zinc-200 p-1.5 text-zinc-400 hover:text-red-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <form
              onSubmit={saveTrunk}
              className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-xs"
            >
              <h2 className="text-sm font-bold text-zinc-950">
                SIP Trunks ({trunks.length})
              </h2>
              <div className="mt-4 space-y-3 text-xs">
                <input
                  type="text"
                  value={trunkLabel}
                  onChange={(e) => setTrunkLabel(e.target.value)}
                  placeholder="Trunk Label"
                  className="w-full rounded-lg border border-zinc-200 px-3 py-2 outline-none"
                />
                <input
                  type="text"
                  value={trunkUri}
                  onChange={(e) => setTrunkUri(e.target.value)}
                  placeholder="SIP URI (sip:...)"
                  className="w-full rounded-lg border border-zinc-200 px-3 py-2 outline-none"
                />
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full rounded-lg bg-zinc-900 py-2 text-xs font-semibold text-white"
                >
                  Save SIP Trunk
                </button>
              </div>
              <div className="mt-4 space-y-2">
                {trunks.map((tr) => (
                  <div
                    key={tr.id}
                    className="rounded-xl border border-zinc-100 bg-zinc-50 p-3 text-xs"
                  >
                    <div className="flex items-center justify-between font-bold text-zinc-900">
                      <span>{tr.label}</span>
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] text-emerald-700">{tr.status}</span>
                        <button
                          type="button"
                          onClick={() => void deleteNumberOrTrunk("trunk", tr.id)}
                          title="Delete SIP trunk"
                          className="text-zinc-400 hover:text-red-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                    <div className="mt-1 text-[11px] text-zinc-500">{tr.sipUri}</div>
                  </div>
                ))}
              </div>
            </form>
          </div>
        )}

        {tab === "meetings" && (
          <div className="mt-6 space-y-6">
            {activeBotCall && (
              <div className="rounded-2xl border-2 border-[#0070f3] bg-white p-4 shadow-lg">
                <div className="mb-3 flex items-center justify-between border-b border-zinc-100 pb-3 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex h-2.5 w-2.5 animate-pulse rounded-full bg-emerald-500" />
                    <span className="font-bold text-zinc-950">
                      {activeBotCall.bot.botName} ({activeBotCall.bot.platform})
                    </span>
                    <span className="text-zinc-500">{activeBotCall.bot.meetingUrl}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveBotCall(null)}
                    className="rounded p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <LiveConversationPlayer
                  key={`bot-${activeBotCall.bot.id}`}
                  scenario={activeBotCall.scenario}
                  channel="Online meetings"
                  embedded
                />
              </div>
            )}

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <form
              onSubmit={scheduleMeetingBot}
              className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-xs"
            >
              <h2 className="text-sm font-bold text-zinc-950">
                Send AI Teammate to Live Meeting
              </h2>
              <div className="mt-4 space-y-4 text-xs">
                <div>
                  <label className="block font-semibold text-zinc-700">
                    Meeting URL (Google Meet, Zoom, Teams)
                  </label>
                  <input
                    type="url"
                    required
                    value={meetingUrl}
                    onChange={(e) => setMeetingUrl(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-zinc-200 px-3 py-2 outline-none focus:border-[#0070f3]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-zinc-700">
                    Bot Display Name
                  </label>
                  <input
                    type="text"
                    value={botName}
                    onChange={(e) => setBotName(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-zinc-200 px-3 py-2 outline-none focus:border-[#0070f3]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-zinc-700">
                    Scenario Persona
                  </label>
                  <select
                    value={selectedScenarioId}
                    onChange={(e) => setSelectedScenarioId(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 outline-none focus:border-[#0070f3]"
                  >
                    {scenarios.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.title}
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#0070f3] py-2.5 text-xs font-semibold text-white hover:bg-[#005cc5]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {submitting ? "Dispatching Bot..." : "Join Meeting Now"}
                </button>
              </div>
            </form>

            <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-xs">
              <h2 className="text-sm font-bold text-zinc-950">
                Meeting Bots ({bots.length})
              </h2>
              <div className="mt-4 space-y-3">
                {bots.length === 0 ? (
                  <p className="text-xs text-zinc-500">
                    No meeting bots dispatched yet. Paste a Google Meet, Zoom, or Teams link to join live.
                  </p>
                ) : (
                  bots.map((b) => {
                    const matchedScenario =
                      scenarios.find((s) => s.id === b.scenarioId) ?? scenarios[0];
                    return (
                      <div
                        key={b.id}
                        className="rounded-xl border border-zinc-100 bg-zinc-50 p-3.5 text-xs"
                      >
                        <div className="flex items-center justify-between font-bold text-zinc-900">
                          <span>{b.botName}</span>
                          <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[10px] text-[#0070f3]">
                            {b.platform} · {b.status}
                          </span>
                        </div>
                        <div className="mt-1 truncate text-[11px] text-zinc-500">
                          {b.meetingUrl}
                        </div>
                        <div className="mt-1 text-[11px] text-zinc-600">
                          Scenario: {b.scenarioTitle}
                        </div>
                        <div className="mt-2.5 flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              setActiveBotCall({ bot: b, scenario: matchedScenario })
                            }
                            className="inline-flex items-center gap-1 rounded-lg bg-[#0070f3] px-3 py-1 text-[11px] font-semibold text-white hover:bg-[#005cc5]"
                          >
                            Launch Bot Call
                          </button>
                          <button
                            type="button"
                            onClick={() => void deleteMeetingBot(b.id)}
                            className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-2.5 py-1 text-[11px] text-zinc-500 hover:text-red-600"
                          >
                            <Trash2 className="h-3 w-3" /> Remove
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
          </div>
        )}

        {tab === "embed" && (
          <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-xs">
              <h2 className="text-sm font-bold text-zinc-950">
                Website Iframe Configurator
              </h2>
              <div className="mt-4 text-xs">
                <label className="block font-semibold text-zinc-700">
                  Select Scenario to Embed
                </label>
                <select
                  value={selectedScenarioId}
                  onChange={(e) => setSelectedScenarioId(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 outline-none focus:border-[#0070f3]"
                >
                  {scenarios.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.title}
                    </option>
                  ))}
                </select>
              </div>
              <pre className="mt-4 overflow-x-auto rounded-xl bg-zinc-900 p-4 text-[11px] text-zinc-100">
                {embedCode}
              </pre>
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard?.writeText(embedCode);
                  showToast("Embed HTML copied");
                }}
                className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 px-3.5 py-2 text-xs font-medium text-zinc-800 hover:bg-zinc-50"
              >
                <Copy className="h-3.5 w-3.5" /> Copy Iframe Code
              </button>
            </div>

            <div className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-xs">
              <div className="mb-2 text-[11px] font-bold text-zinc-500 uppercase">
                Live Embed Preview
              </div>
              <iframe
                title="Voxdeskk Embed Preview"
                src={`/embed?scenario=${encodeURIComponent(selectedScenario?.slug ?? "")}`}
                className="h-80 w-full rounded-xl border border-zinc-200"
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
