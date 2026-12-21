"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  CalendarClock,
  CheckCircle2,
  Clock,
  Code2,
  Copy,
  ListChecks,
  PhoneOutgoing,
  Plus,
  RefreshCw,
  Trash2,
  Upload,
} from "lucide-react";
import { useApp } from "./AppContext";
import type { BatchCampaign, Scenario, SipTrunkConfig } from "@/lib/types";

interface BatchEntryRow {
  id: string;
  phone_number: string;
  user_name: string;
  company: string;
}

interface BatchCallingConsoleProps {
  scenarios: Scenario[];
  trunks: SipTrunkConfig[];
  initialCampaigns: BatchCampaign[];
}

const WEEKDAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;

export function BatchCallingConsole({
  scenarios,
  trunks,
  initialCampaigns,
}: BatchCallingConsoleProps) {
  const { showToast } = useApp();

  const [campaigns, setCampaigns] = useState<BatchCampaign[]>(initialCampaigns);
  const [name, setName] = useState("Enterprise Outbound Qualification Batch");
  const [scenarioId, setScenarioId] = useState(
    scenarios[2]?.id ?? scenarios[0]?.id ?? ""
  );
  const [sipTrunkId, setSipTrunkId] = useState(trunks[0]?.id ?? "ST_vox_default");
  const [entries, setEntries] = useState<BatchEntryRow[]>([
    { id: "e1", phone_number: "+14155551234", user_name: "Jane Doe", company: "Acme Cloud" },
    { id: "e2", phone_number: "+12125555678", user_name: "John Smith", company: "Horizon Logistics" },
    { id: "e3", phone_number: "+16505559012", user_name: "Priya Nair", company: "Vertex Health" },
  ]);

  const [scheduleMode, setScheduleMode] = useState<"now" | "later">("now");
  const [scheduledTs, setScheduledTs] = useState("");

  const [officeHoursEnabled, setOfficeHoursEnabled] = useState(true);
  const [timezone, setTimezone] = useState("America/New_York");
  const [weekdays, setWeekdays] = useState<string[]>([
    "mon",
    "tue",
    "wed",
    "thu",
    "fri",
  ]);
  const [startHour, setStartHour] = useState("09:00");
  const [endHour, setEndHour] = useState("17:00");

  const [retryEnabled, setRetryEnabled] = useState(true);
  const [checkRecentCalls, setCheckRecentCalls] = useState(true);
  const [maxRetries, setMaxRetries] = useState(2);
  const [delaysText, setDelaysText] = useState("15, 60");

  const [showCsvPaste, setShowCsvPaste] = useState(false);
  const [csvText, setCsvText] = useState("");
  const [showApiSnippet, setShowApiSnippet] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const toggleWeekday = (day: string) => {
    setWeekdays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
    );
  };

  const handleImportCsv = () => {
    const lines = csvText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (!lines.length) return;
    const parsed: BatchEntryRow[] = lines.map((line, i) => {
      const [phoneOrName, second, third] = line.split(",").map((p) => p.trim());
      const looksLikePhone = phoneOrName.startsWith("+") || /^\d{7,}$/.test(phoneOrName);
      return {
        id: `csv-${Date.now()}-${i}`,
        phone_number: looksLikePhone ? phoneOrName : second || "+14155550100",
        user_name: looksLikePhone ? second || `Contact ${i + 1}` : phoneOrName,
        company: third || "Account",
      };
    });
    setEntries(parsed);
    setShowCsvPaste(false);
    setCsvText("");
    showToast(`Imported ${parsed.length} contacts`);
  };

  const handleCsvFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const txt = await file.text();
    setCsvText(txt);
    setShowCsvPaste(true);
  };

  const buildPayload = () => ({
    name,
    scenario_id: scenarioId,
    sip_trunk_id: sipTrunkId,
    scheduled_ts:
      scheduleMode === "later" && scheduledTs
        ? new Date(scheduledTs).toISOString()
        : undefined,
    entries: entries
      .filter((e) => e.phone_number.trim())
      .map((e) => ({
        phone_number: e.phone_number.trim(),
        user_name: e.user_name.trim() || undefined,
        dynamic_vars: e.company.trim() ? { company: e.company.trim() } : undefined,
      })),
    call_policy: {
      office_hours: {
        enabled: officeHoursEnabled,
        timezone,
        weekdays,
        start: startHour,
        end: endHour,
      },
      retry: {
        retry_on_failed: retryEnabled,
        check_recent_calls: checkRecentCalls,
        max_retries: maxRetries,
        delays_minutes: delaysText
          .split(",")
          .map((n) => Number(n.trim()))
          .filter((n) => Number.isFinite(n) && n > 0),
      },
    },
  });

  const handleDispatchBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = buildPayload();
    if (payload.entries.length === 0) {
      showToast("Add at least one phone number");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/v1/sip/batch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as {
        success?: boolean;
        message?: string;
        campaign?: BatchCampaign;
        error?: string;
      };
      if (!res.ok || !data.campaign) {
        showToast(data.error || "Batch dispatch failed");
        return;
      }
      setCampaigns((prev) => [data.campaign!, ...prev]);
      showToast(data.message || "Batch campaign created");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="dot-grid-bg min-h-full px-4 py-8 pb-20 md:px-10">
      <div className="mx-auto max-w-7xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5">
              <ListChecks className="h-6 w-6 text-[#0070f3]" />
              <h1 className="text-2xl font-bold text-zinc-950">
                Batch Outbound Calling
              </h1>
            </div>
            <p className="mt-1 text-xs text-zinc-500">
              Dispatch outbound AI voice batches sharing one scenario, SIP trunk, office hours, and retry policy (`POST /api/v1/sip/batch`).
            </p>
          </div>

          <button
            type="button"
            onClick={() => setShowApiSnippet((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3.5 py-2 text-xs font-medium text-zinc-800 hover:bg-zinc-50"
          >
            <Code2 className="h-3.5 w-3.5 text-[#0070f3]" />
            {showApiSnippet ? "Hide API JSON" : "View API Payload"}
          </button>
        </div>

        {showApiSnippet && (
          <div className="mt-4 rounded-2xl border border-zinc-200 bg-zinc-950 p-4 text-[11px] text-emerald-300">
            <div className="mb-2 flex items-center justify-between text-zinc-400">
              <span>POST /api/v1/sip/batch</span>
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard?.writeText(
                    JSON.stringify(buildPayload(), null, 2)
                  );
                  showToast("Batch API JSON copied");
                }}
                className="inline-flex items-center gap-1 rounded bg-zinc-800 px-2 py-1 text-zinc-200"
              >
                <Copy className="h-3 w-3" /> Copy
              </button>
            </div>
            <pre className="max-h-64 overflow-auto">
              {JSON.stringify(buildPayload(), null, 2)}
            </pre>
          </div>
        )}

        <div className="mt-6 grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          {/* Left Batch Builder */}
          <form
            onSubmit={handleDispatchBatch}
            className="space-y-6 rounded-2xl border border-zinc-200 bg-white p-6 shadow-xs lg:col-span-7"
          >
            <div className="grid grid-cols-1 gap-4 text-xs sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="field-label">
                  Batch Campaign Name
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="field-input mt-1.5 w-full rounded-lg border px-3 py-2 outline-none"
                />
              </div>

              <div>
                <label className="field-label">
                  Scenario (`scenario_id`)
                </label>
                <select
                  value={scenarioId}
                  onChange={(e) => setScenarioId(e.target.value)}
                  className="field-input mt-1.5 w-full rounded-lg border px-3 py-2 outline-none"
                >
                  {scenarios.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.title}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="field-label">
                  SIP Trunk (`sip_trunk_id`)
                </label>
                <select
                  value={sipTrunkId}
                  onChange={(e) => setSipTrunkId(e.target.value)}
                  className="field-input mt-1.5 w-full rounded-lg border px-3 py-2 outline-none"
                >
                  {trunks.map((tr) => (
                    <option key={tr.id} value={tr.id}>
                      {tr.label} ({tr.id})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Systematic & Spacious Call Entries Section */}
            <div className="rounded-xl border border-zinc-200 bg-zinc-50/50 p-4 text-xs dark:border-zinc-800 dark:bg-[#0d0f13]">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 pb-3 dark:border-zinc-800">
                <div>
                  <div className="field-label">
                    Call Entries ({entries.length})
                  </div>
                  <p className="mt-0.5 text-[11px] text-zinc-500">
                    Add contacts row-by-row, upload CSV, or paste numbers
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-[11px] font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200">
                    <Upload className="h-3.5 w-3.5" /> CSV File
                    <input
                      type="file"
                      accept=".csv,.txt"
                      onChange={(e) => void handleCsvFile(e)}
                      className="hidden"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowCsvPaste((v) => !v)}
                    className="rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-[11px] font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
                  >
                    Paste CSV
                  </button>
                  {entries.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setEntries([])}
                      className="rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-[11px] font-medium text-zinc-500 hover:text-red-600 dark:border-zinc-700 dark:bg-zinc-900"
                    >
                      Clear
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      setEntries((prev) => [
                        ...prev,
                        {
                          id: `e-${Date.now()}`,
                          phone_number: "+91",
                          user_name: "",
                          company: "",
                        },
                      ])
                    }
                    className="inline-flex items-center gap-1 rounded-lg bg-[#0070f3] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#005cc5]"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add Row
                  </button>
                </div>
              </div>

              {showCsvPaste && (
                <div className="mt-3 rounded-xl border border-zinc-200 bg-white p-3 dark:border-zinc-700 dark:bg-[#141517]">
                  <textarea
                    rows={3}
                    value={csvText}
                    onChange={(e) => setCsvText(e.target.value)}
                    placeholder="+919876543210, Priya Sharma, Smart Savings"
                    className="field-input w-full rounded-lg border p-2.5 text-[11px] outline-none"
                  />
                  <div className="mt-2 flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowCsvPaste(false)}
                      className="rounded px-2.5 py-1 text-[11px] text-zinc-500"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={handleImportCsv}
                      className="rounded-lg bg-[#0070f3] px-3 py-1 text-[11px] font-semibold text-white"
                    >
                      Import Rows
                    </button>
                  </div>
                </div>
              )}

              {entries.length === 0 ? (
                <div className="mt-3 rounded-xl border border-dashed border-zinc-300 py-6 text-center text-[11px] text-zinc-500 dark:border-zinc-700">
                  No call entries yet. Click <strong>Add Row</strong> or import a CSV file.
                </div>
              ) : (
                <div className="mt-3 space-y-2">
                  {/* Column Headers */}
                  <div className="hidden grid-cols-12 gap-3 px-2.5 text-[10px] font-bold tracking-wider text-zinc-400 uppercase sm:grid">
                    <div className="col-span-1 text-center">#</div>
                    <div className="col-span-4">Phone Number</div>
                    <div className="col-span-3">Contact Name</div>
                    <div className="col-span-3">Company / Var</div>
                    <div className="col-span-1 text-center">Del</div>
                  </div>

                  {/* Structured Spaced Rows */}
                  <div className="max-h-[340px] space-y-2.5 overflow-y-auto pr-1">
                    {entries.map((row, idx) => (
                      <div
                        key={row.id}
                        className="grid grid-cols-1 items-center gap-2.5 rounded-xl border border-zinc-200/80 bg-white p-2.5 shadow-2xs dark:border-zinc-800 dark:bg-[#13161b] sm:grid-cols-12 sm:gap-3"
                      >
                        <div className="hidden items-center justify-center sm:col-span-1 sm:flex">
                          <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-zinc-100 font-mono text-[10px] font-bold text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                            {idx + 1}
                          </span>
                        </div>
                        <input
                          type="text"
                          aria-label={`Phone number row ${idx + 1}`}
                          value={row.phone_number}
                          onChange={(e) =>
                            setEntries((prev) =>
                              prev.map((r, i) =>
                                i === idx ? { ...r, phone_number: e.target.value } : r
                              )
                            )
                          }
                          placeholder="+91 98765 43210"
                          className="field-input rounded-lg border px-3 py-2 text-xs outline-none sm:col-span-4"
                        />
                        <input
                          type="text"
                          aria-label={`Contact name row ${idx + 1}`}
                          value={row.user_name}
                          onChange={(e) =>
                            setEntries((prev) =>
                              prev.map((r, i) =>
                                i === idx ? { ...r, user_name: e.target.value } : r
                              )
                            )
                          }
                          placeholder="Contact name"
                          className="field-input rounded-lg border px-3 py-2 text-xs outline-none sm:col-span-3"
                        />
                        <input
                          type="text"
                          aria-label={`Company variable row ${idx + 1}`}
                          value={row.company}
                          onChange={(e) =>
                            setEntries((prev) =>
                              prev.map((r, i) =>
                                i === idx ? { ...r, company: e.target.value } : r
                              )
                            )
                          }
                          placeholder="Company / tag"
                          className="field-input rounded-lg border px-3 py-2 text-xs outline-none sm:col-span-3"
                        />
                        <div className="flex justify-end sm:col-span-1 sm:justify-center">
                          <button
                            type="button"
                            aria-label={`Delete row ${idx + 1}`}
                            onClick={() =>
                              setEntries((prev) => prev.filter((_, i) => i !== idx))
                            }
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 transition hover:bg-red-500/10 hover:text-red-500"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Schedule + Office Hours + Retry Policy */}
            <div className="space-y-4 rounded-xl border border-zinc-200 bg-zinc-50/70 p-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 font-semibold text-zinc-800">
                  <CalendarClock className="h-3.5 w-3.5 text-[#0070f3]" />
                  Dispatch Timing (`scheduled_ts`)
                </span>
                <div className="inline-flex rounded-lg border border-zinc-200 bg-white p-0.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setScheduleMode("now")}
                    className={`rounded-md px-2.5 py-1 ${
                      scheduleMode === "now"
                        ? "bg-zinc-900 font-semibold text-white"
                        : "text-zinc-600"
                    }`}
                  >
                    Start Now
                  </button>
                  <button
                    type="button"
                    onClick={() => setScheduleMode("later")}
                    className={`rounded-md px-2.5 py-1 ${
                      scheduleMode === "later"
                        ? "bg-zinc-900 font-semibold text-white"
                        : "text-zinc-600"
                    }`}
                  >
                    Schedule
                  </button>
                </div>
              </div>

              {scheduleMode === "later" && (
                <input
                  type="datetime-local"
                  value={scheduledTs}
                  onChange={(e) => setScheduledTs(e.target.value)}
                  className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-[11px]"
                />
              )}

              {/* Office Hours */}
              <div className="border-t border-zinc-200 pt-3">
                <label className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 font-semibold text-zinc-800">
                    <Clock className="h-3.5 w-3.5 text-[#0070f3]" />
                    Office Hours Calling Window
                  </span>
                  <input
                    type="checkbox"
                    checked={officeHoursEnabled}
                    onChange={(e) => setOfficeHoursEnabled(e.target.checked)}
                    className="h-4 w-4 accent-[#0070f3]"
                  />
                </label>

                {officeHoursEnabled && (
                  <div className="mt-2.5 space-y-2.5">
                    <div className="grid grid-cols-3 gap-2">
                      <select
                        value={timezone}
                        onChange={(e) => setTimezone(e.target.value)}
                        className="col-span-1 rounded-lg border border-zinc-200 bg-white px-2 py-1 text-[11px]"
                      >
                        <option>America/New_York</option>
                        <option>America/Los_Angeles</option>
                        <option>Europe/London</option>
                        <option>Asia/Kolkata</option>
                      </select>
                      <input
                        type="time"
                        value={startHour}
                        onChange={(e) => setStartHour(e.target.value)}
                        className="rounded-lg border border-zinc-200 bg-white px-2 py-1 text-[11px]"
                      />
                      <input
                        type="time"
                        value={endHour}
                        onChange={(e) => setEndHour(e.target.value)}
                        className="rounded-lg border border-zinc-200 bg-white px-2 py-1 text-[11px]"
                      />
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {WEEKDAYS.map((day) => {
                        const on = weekdays.includes(day);
                        return (
                          <button
                            key={day}
                            type="button"
                            onClick={() => toggleWeekday(day)}
                            className={`rounded px-2 py-0.5 text-[10px] font-semibold uppercase ${
                              on
                                ? "bg-[#0070f3] text-white"
                                : "border border-zinc-200 bg-white text-zinc-500"
                            }`}
                          >
                            {day}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Retry Policy */}
              <div className="border-t border-zinc-200 pt-3">
                <label className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 font-semibold text-zinc-800">
                    <RefreshCw className="h-3.5 w-3.5 text-[#0070f3]" />
                    Retry Policy on Failed / Unqualified
                  </span>
                  <input
                    type="checkbox"
                    checked={retryEnabled}
                    onChange={(e) => setRetryEnabled(e.target.checked)}
                    className="h-4 w-4 accent-[#0070f3]"
                  />
                </label>

                {retryEnabled && (
                  <div className="mt-2.5 grid grid-cols-2 gap-2 text-[11px]">
                    <div>
                      <span className="text-zinc-500">Max Retries (1–5)</span>
                      <input
                        type="number"
                        min={1}
                        max={5}
                        value={maxRetries}
                        onChange={(e) => setMaxRetries(Number(e.target.value))}
                        className="mt-1 w-full rounded-lg border border-zinc-200 bg-white px-2 py-1"
                      />
                    </div>
                    <div>
                      <span className="text-zinc-500">Delays (minutes)</span>
                      <input
                        type="text"
                        value={delaysText}
                        onChange={(e) => setDelaysText(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-zinc-200 bg-white px-2 py-1"
                      />
                    </div>
                    <label className="col-span-2 flex items-center gap-2 pt-1 text-zinc-600">
                      <input
                        type="checkbox"
                        checked={checkRecentCalls}
                        onChange={(e) => setCheckRecentCalls(e.target.checked)}
                        className="accent-[#0070f3]"
                      />
                      Skip retry if newer call already qualified (`check_recent_calls`)
                    </label>
                  </div>
                )}
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#0070f3] py-3 text-xs font-semibold text-white hover:bg-[#005cc5] disabled:opacity-50"
            >
              <PhoneOutgoing className="h-4 w-4" />
              {submitting
                ? "Dispatching AI Calls & Scoring..."
                : `Create & Dispatch Batch (${entries.length} calls)`}
            </button>
          </form>

          {/* Right Batch Campaigns & Call Results */}
          <div className="space-y-4 lg:col-span-5">
            <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-xs">
              <h2 className="text-sm font-bold text-zinc-950">
                Batch Campaigns ({campaigns.length})
              </h2>
              <div className="mt-4 space-y-4">
                {campaigns.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-zinc-200 p-8 text-center text-xs text-zinc-500">
                    No batch campaigns yet. Configure entries, office hours, and retry rules on the left, then dispatch your first batch.
                  </div>
                ) : (
                  campaigns.map((camp) => (
                    <div
                      key={camp.id}
                      className="rounded-xl border border-zinc-200 bg-zinc-50/50 p-4 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="font-bold text-zinc-950">{camp.name}</div>
                          <div className="text-[11px] text-zinc-500">
                            {camp.scenarioTitle} · Trunk: {camp.sipTrunkId ?? "ST_vox_default"}
                          </div>
                        </div>
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                          <CheckCircle2 className="h-3 w-3" />
                          {camp.status} ({camp.contacts.length})
                        </span>
                      </div>

                      <div className="mt-3 space-y-2">
                        {camp.contacts.map((ct) => (
                          <div
                            key={ct.id}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-zinc-200 bg-white px-3 py-2"
                          >
                            <div className="min-w-0">
                              <div className="font-semibold text-zinc-900">
                                {ct.name}{" "}
                                <span className="font-normal text-zinc-500">
                                  ({ct.company})
                                </span>
                              </div>
                              <div className="text-[11px] text-zinc-500">
                                {ct.phone} · {ct.durationSec}s
                              </div>
                            </div>
                            <div className="flex items-center gap-2.5">
                              <span className="rounded bg-zinc-100 px-2 py-0.5 text-[10px] font-medium text-zinc-700">
                                {ct.status}
                              </span>
                              {ct.score !== undefined && (
                                <span className="font-bold text-[#0070f3]">
                                  {ct.score}/100
                                </span>
                              )}
                              {ct.sessionId && (
                                <Link
                                  href={`/sessions/${ct.sessionId}`}
                                  className="text-[11px] font-semibold text-[#0070f3] underline"
                                >
                                  Transcript →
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
        </div>
      </div>
    </div>
  );
}
