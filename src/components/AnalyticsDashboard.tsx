"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  BarChart3,
  Clock,
  Download,
  PhoneCall,
  RefreshCw,
  TrendingUp,
} from "lucide-react";

interface AnalyticsPayload {
  scenarios: Array<{
    id: string;
    slug: string;
    name: string;
    category: string;
    voice: string;
    session_count: number;
    total_duration_seconds: number;
    average_score: number | null;
    is_public: boolean;
  }>;
  org_dashboard: {
    summary: {
      total_sessions: number;
      active_sessions?: number;
      completed_sessions: number;
      total_minutes: number;
      average_score: number;
      pass_rate: number;
      outbound_calls: number;
      batch_campaigns: number;
      batch_calls_total?: number;
      meeting_bots?: number;
      wallet_balance: number;
    };
    usage_by_member: Array<{
      email: string;
      session_count: number;
      total_minutes: number;
      average_score: number;
    }>;
    time_series: Array<{
      date: string;
      session_count: number;
      total_minutes: number;
      average_score: number;
    }>;
  };
  channel_breakdown: Array<{ channel: string; count: number }>;
  rubric_averages: Array<{
    criterion: string;
    average_pct: number;
    evaluations: number;
  }>;
}

export function AnalyticsDashboard() {
  const [data, setData] = useState<AnalyticsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [scenarioId, setScenarioId] = useState("all");
  const [channel, setChannel] = useState("all");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const buildQuery = useCallback(() => {
    const params = new URLSearchParams({ is_org_wide: "true" });
    if (scenarioId !== "all") params.set("scenario_id", scenarioId);
    if (channel !== "all") params.set("channel", channel);
    if (startDate) params.set("start_date", startDate);
    if (endDate) params.set("end_date", endDate);
    return `/api/v1/analytics?${params.toString()}`;
  }, [scenarioId, channel, startDate, endDate]);

  const loadAnalytics = async () => {
    setLoading(true);
    try {
      const res = await fetch(buildQuery(), { cache: "no-store" });
      if (res.ok) {
        const json = (await res.json()) as AnalyticsPayload;
        setData(json);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    fetch(buildQuery(), { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((json: AnalyticsPayload | null) => {
        if (active && json) setData(json);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [buildQuery]);

  const exportCsv = () => {
    if (!data) return;
    const rows = [
      ["Scenario", "Category", "Voice", "Sessions", "TotalSeconds", "AvgScore"],
      ...data.scenarios.map((s) => [
        `"${s.name.replace(/"/g, '""')}"`,
        s.category,
        s.voice,
        String(s.session_count),
        String(s.total_duration_seconds),
        s.average_score !== null ? String(s.average_score) : "",
      ]),
    ];
    const csv = rows.map((r) => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "voxdeskk-analytics.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const summary = data?.org_dashboard.summary;
  const maxTrendCount = Math.max(
    1,
    ...(data?.org_dashboard.time_series.map((t) => t.session_count) ?? [1])
  );
  const maxChannelCount = Math.max(
    1,
    ...(data?.channel_breakdown.map((c) => c.count) ?? [1])
  );

  return (
    <div className="dot-grid-bg min-h-full px-4 py-8 pb-20 md:px-10">
      <div className="mx-auto max-w-6xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5">
              <BarChart3 className="h-6 w-6 text-[#0070f3]" />
              <h1 className="text-2xl font-bold text-zinc-950">
                Unified Voice & Call Analytics
              </h1>
            </div>
            <p className="mt-1 text-xs text-zinc-500">
              Live call volume, rubric performance, channel attribution, and member usage (`GET /api/v1/analytics`).
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void loadAnalytics()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3.5 py-2 text-xs font-medium text-zinc-800 hover:bg-zinc-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
              Refresh
            </button>
            <button
              type="button"
              onClick={exportCsv}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0070f3] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#005cc5]"
            >
              <Download className="h-3.5 w-3.5" /> Export CSV
            </button>
          </div>
        </div>

        {/* Filters */}
        <div className="mt-5 grid grid-cols-1 gap-3 rounded-2xl border border-zinc-200 bg-white p-4 text-xs sm:grid-cols-4">
          <div>
            <label className="block text-[11px] font-semibold text-zinc-500">
              Scenario
            </label>
            <select
              value={scenarioId}
              onChange={(e) => setScenarioId(e.target.value)}
              className="mt-1 w-full rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 outline-none"
            >
              <option value="all">All Scenarios</option>
              {data?.scenarios.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-zinc-500">
              Channel
            </label>
            <select
              value={channel}
              onChange={(e) => setChannel(e.target.value)}
              className="mt-1 w-full rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 outline-none"
            >
              <option value="all">All Channels</option>
              <option value="Web">Web</option>
              <option value="Phone number">Phone number</option>
              <option value="Online meetings">Online meetings</option>
              <option value="Website">Website</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-zinc-500">
              Start Date
            </label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="mt-1 w-full rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 outline-none"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-zinc-500">
              End Date
            </label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="mt-1 w-full rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 outline-none"
            />
          </div>
        </div>

        {/* KPI Cards */}
        <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-6">
          {[
            {
              label: "Total Sessions",
              value: summary?.total_sessions ?? 0,
              icon: Activity,
              color: "text-zinc-950",
            },
            {
              label: "Completed",
              value: summary?.completed_sessions ?? 0,
              icon: BarChart3,
              color: "text-emerald-600",
            },
            {
              label: "Avg Score",
              value:
                (summary?.completed_sessions ?? 0) > 0
                  ? `${summary?.average_score ?? 0}/100`
                  : "—",
              icon: TrendingUp,
              color: "text-[#0070f3]",
            },
            {
              label: "Pass Rate (>=75)",
              value:
                (summary?.completed_sessions ?? 0) > 0
                  ? `${summary?.pass_rate ?? 0}%`
                  : "—",
              icon: TrendingUp,
              color: "text-purple-600",
            },
            {
              label: "Voice Minutes",
              value: summary?.total_minutes ?? 0,
              icon: Clock,
              color: "text-zinc-950",
            },
            {
              label: "Outbound / Batch",
              value: `${summary?.outbound_calls ?? 0} / ${summary?.batch_calls_total ?? summary?.batch_campaigns ?? 0}`,
              icon: PhoneCall,
              color: "text-amber-600",
            },
          ].map((kpi) => {
            const Icon = kpi.icon;
            return (
              <div
                key={kpi.label}
                className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-xs"
              >
                <div className="flex items-center justify-between text-[11px] text-zinc-500">
                  <span>{kpi.label}</span>
                  <Icon className="h-3.5 w-3.5 text-zinc-400" />
                </div>
                <div className={`mt-2 text-xl font-bold ${kpi.color}`}>
                  {kpi.value}
                </div>
              </div>
            );
          })}
        </div>

        {/* Charts Row */}
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* Time Series */}
          <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-xs lg:col-span-2">
            <h2 className="text-sm font-bold text-zinc-950">
              Daily Sessions & Average Score
            </h2>
            <div className="mt-5 flex h-44 items-end gap-3 border-b border-zinc-100 pb-3">
              {data?.org_dashboard.time_series.length ? (
                data.org_dashboard.time_series.map((pt) => (
                  <div key={pt.date} className="flex flex-1 flex-col items-center gap-1.5">
                    <span className="text-[10px] font-bold text-[#0070f3]">
                      {pt.average_score ? `${pt.average_score}pt` : ""}
                    </span>
                    <div
                      className="w-full max-w-[44px] rounded-t-lg bg-[#0070f3]/85 transition-all"
                      style={{
                        height: `${Math.max(16, Math.round((pt.session_count / maxTrendCount) * 115))}px`,
                      }}
                      title={`${pt.date}: ${pt.session_count} sessions, ${pt.total_minutes}m`}
                    />
                    <span className="text-[10px] text-zinc-500">{pt.date.slice(5)}</span>
                  </div>
                ))
              ) : (
                <div className="flex h-full w-full items-center justify-center text-xs text-zinc-500">
                  No sessions in selected range
                </div>
              )}
            </div>
          </div>

          {/* Channel Breakdown */}
          <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-xs">
            <h2 className="text-sm font-bold text-zinc-950">Channel Distribution</h2>
            <div className="mt-4 space-y-3 text-xs">
              {data?.channel_breakdown.length ? (
                data.channel_breakdown.map((ch) => (
                  <div key={ch.channel}>
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-zinc-800">{ch.channel}</span>
                      <span className="font-bold text-[#0070f3]">{ch.count}</span>
                    </div>
                    <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-zinc-100">
                      <div
                        className="h-full rounded-full bg-[#0070f3]"
                        style={{
                          width: `${Math.round((ch.count / maxChannelCount) * 100)}%`,
                        }}
                      />
                    </div>
                  </div>
                ))
              ) : (
                <p className="text-xs text-zinc-500">
                  No recorded calls or sessions in this filter yet.
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Rubric & Scenario Breakdown */}
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-xs">
            <h2 className="text-sm font-bold text-zinc-950">
              Rubric Criterion Performance
            </h2>
            <div className="mt-4 space-y-3 text-xs">
              {data?.rubric_averages.length ? (
                data.rubric_averages.map((r) => (
                  <div key={r.criterion}>
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-zinc-800">{r.criterion}</span>
                      <span className="font-bold text-emerald-600">
                        {r.average_pct}%
                      </span>
                    </div>
                    <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-zinc-100">
                      <div
                        className="h-full rounded-full bg-emerald-500"
                        style={{ width: `${r.average_pct}%` }}
                      />
                    </div>
                  </div>
                ))
              ) : (
                <p className="text-xs text-zinc-500">
                  Complete evaluated calls to view criterion averages.
                </p>
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-xs">
            <h2 className="text-sm font-bold text-zinc-950">Member Usage</h2>
            <div className="mt-4 space-y-2.5 text-xs">
              {data?.org_dashboard.usage_by_member.length ? (
                data.org_dashboard.usage_by_member.map((m) => (
                  <div
                    key={m.email}
                    className="flex items-center justify-between rounded-xl border border-zinc-100 bg-zinc-50 px-3.5 py-2.5"
                  >
                    <div>
                      <div className="font-bold text-zinc-900">{m.email}</div>
                      <div className="text-[11px] text-zinc-500">
                        {m.session_count} sessions · {m.total_minutes} mins
                      </div>
                    </div>
                    <span className="rounded-full bg-blue-50 px-3 py-1 font-bold text-[#0070f3]">
                      {m.average_score > 0 ? `${m.average_score}/100` : "—"}
                    </span>
                  </div>
                ))
              ) : (
                <p className="text-xs text-zinc-500">
                  Start a voice call or batch run to see live member activity.
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Scenario Table */}
        <div className="mt-6 overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-xs">
          <div className="border-b border-zinc-100 px-5 py-4">
            <h2 className="text-sm font-bold text-zinc-950">
              Scenario Performance Breakdown
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-zinc-100 bg-zinc-50 text-[11px] text-zinc-500">
                <tr>
                  <th className="px-5 py-3">Scenario</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Voice</th>
                  <th className="px-4 py-3">Sessions</th>
                  <th className="px-4 py-3">Duration</th>
                  <th className="px-4 py-3">Avg Score</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {data?.scenarios.map((scn) => (
                  <tr key={scn.id} className="hover:bg-zinc-50">
                    <td className="px-5 py-3 font-semibold text-zinc-900">
                      <Link href={`/library/${scn.slug}`} className="hover:text-[#0070f3]">
                        {scn.name}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-zinc-600">{scn.category}</td>
                    <td className="px-4 py-3 text-zinc-600">{scn.voice}</td>
                    <td className="px-4 py-3 font-bold text-zinc-900">
                      {scn.session_count}
                    </td>
                    <td className="px-4 py-3 text-zinc-600">
                      {Math.round(scn.total_duration_seconds / 60)}m{" "}
                      {scn.total_duration_seconds % 60}s
                    </td>
                    <td className="px-4 py-3 font-bold text-[#0070f3]">
                      {scn.average_score !== null ? `${scn.average_score}/100` : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
