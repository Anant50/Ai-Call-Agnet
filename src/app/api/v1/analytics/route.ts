import { NextRequest, NextResponse } from "next/server";
import { readStore } from "@/lib/store";

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const startDate = searchParams.get("start_date");
  const endDate = searchParams.get("end_date");
  const scenarioFilter = searchParams.get("scenario_id");
  const channelFilter = searchParams.get("channel");

  const store = await readStore();
  // Exclude legacy seeded demo items & empty unstarted previews so analytics shows true usage only
  let sessions = store.sessions.filter(
    (s) =>
      !s.id.startsWith("ses-demo-") &&
      (s.status === "completed" ||
        s.durationSec > 0 ||
        s.transcript.some((t) => t.speaker === "user"))
  );
  let phoneCalls = (store.phoneCalls ?? []).filter((c) => c.id !== "call-101");
  let batchCampaigns = store.batchCampaigns ?? [];
  const meetingBots = (store.meetingBots ?? []).filter((b) => b.id !== "bot-201");

  if (startDate) {
    const startMs = new Date(startDate).getTime();
    if (!Number.isNaN(startMs)) {
      sessions = sessions.filter((s) => new Date(s.startedAt).getTime() >= startMs);
      phoneCalls = phoneCalls.filter((c) => new Date(c.createdAt).getTime() >= startMs);
      batchCampaigns = batchCampaigns.filter(
        (b) => new Date(b.createdAt).getTime() >= startMs
      );
    }
  }
  if (endDate) {
    const endMs = new Date(endDate).getTime() + 86_400_000;
    if (!Number.isNaN(endMs)) {
      sessions = sessions.filter((s) => new Date(s.startedAt).getTime() <= endMs);
      phoneCalls = phoneCalls.filter((c) => new Date(c.createdAt).getTime() <= endMs);
      batchCampaigns = batchCampaigns.filter(
        (b) => new Date(b.createdAt).getTime() <= endMs
      );
    }
  }
  if (scenarioFilter && scenarioFilter !== "all") {
    sessions = sessions.filter((s) => s.scenarioId === scenarioFilter);
    phoneCalls = phoneCalls.filter((c) => c.scenarioId === scenarioFilter);
    batchCampaigns = batchCampaigns.filter((b) => b.scenarioId === scenarioFilter);
  }
  if (channelFilter && channelFilter !== "all") {
    sessions = sessions.filter((s) => s.channel === channelFilter);
    if (channelFilter !== "Phone number") {
      phoneCalls = [];
      batchCampaigns = [];
    }
  }

  const completed = sessions.filter((s) => s.status === "completed");
  const activeCount = sessions.filter((s) => s.status !== "completed").length;
  const totalSeconds = sessions.reduce((sum, s) => sum + s.durationSec, 0);
  const scoredCompleted = completed.filter((s) => s.overallScore !== undefined);
  const avgScore =
    scoredCompleted.length > 0
      ? Math.round(
          scoredCompleted.reduce((sum, s) => sum + (s.overallScore ?? 0), 0) /
            scoredCompleted.length
        )
      : 0;
  const passCount = scoredCompleted.filter((s) => (s.overallScore ?? 0) >= 75).length;
  const passRate =
    scoredCompleted.length > 0
      ? Math.round((passCount / scoredCompleted.length) * 100)
      : 0;
  const totalBatchCalls = batchCampaigns.reduce(
    (sum, b) => sum + (b.contacts?.length ?? 0),
    0
  );

  // Per-scenario stats
  const scenarioStats = store.scenarios.map((scn) => {
    const scSessions = sessions.filter((s) => s.scenarioId === scn.id);
    const scCompleted = scSessions.filter((s) => s.status === "completed");
    const scSeconds = scSessions.reduce((acc, s) => acc + s.durationSec, 0);
    const scAvg =
      scCompleted.length > 0
        ? Math.round(
            scCompleted.reduce((acc, s) => acc + (s.overallScore ?? 0), 0) /
              scCompleted.length
          )
        : null;
    return {
      id: scn.id,
      slug: scn.slug,
      name: scn.title,
      category: scn.category,
      voice: scn.voice,
      session_count: scSessions.length,
      total_duration_seconds: scSeconds,
      average_score: scAvg,
      is_public: scn.isPublic,
    };
  });

  // Time series grouped by ISO date
  const byDate = new Map<
    string,
    { date: string; session_count: number; total_minutes: number; scores: number[] }
  >();
  for (const ses of sessions) {
    const d = ses.startedAt.slice(0, 10);
    const curr = byDate.get(d) ?? {
      date: d,
      session_count: 0,
      total_minutes: 0,
      scores: [],
    };
    curr.session_count += 1;
    curr.total_minutes += ses.durationSec / 60;
    if (ses.overallScore !== undefined) curr.scores.push(ses.overallScore);
    byDate.set(d, curr);
  }
  const timeSeries = Array.from(byDate.values())
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((row) => ({
      date: row.date,
      session_count: row.session_count,
      total_minutes: Math.round(row.total_minutes * 10) / 10,
      average_score:
        row.scores.length > 0
          ? Math.round(row.scores.reduce((a, b) => a + b, 0) / row.scores.length)
          : 0,
    }));

  // Channel breakdown
  const channelCounts = new Map<string, number>();
  for (const s of sessions) {
    channelCounts.set(s.channel, (channelCounts.get(s.channel) ?? 0) + 1);
  }
  const channelBreakdown = Array.from(channelCounts.entries()).map(
    ([channel, count]) => ({ channel, count })
  );

  // Rubric criterion averages
  const criterionMap = new Map<string, { name: string; totalPct: number; count: number }>();
  for (const ses of completed) {
    for (const r of ses.rubricScores) {
      const pct = r.maxScore > 0 ? (r.score / r.maxScore) * 100 : 0;
      const prev = criterionMap.get(r.criterionName) ?? {
        name: r.criterionName,
        totalPct: 0,
        count: 0,
      };
      prev.totalPct += pct;
      prev.count += 1;
      criterionMap.set(r.criterionName, prev);
    }
  }
  const rubricAverages = Array.from(criterionMap.values())
    .map((c) => ({
      criterion: c.name,
      average_pct: Math.round(c.totalPct / c.count),
      evaluations: c.count,
    }))
    .sort((a, b) => b.average_pct - a.average_pct);

  // Member usage
  const memberMap = new Map<string, { email: string; session_count: number; total_seconds: number; scores: number[] }>();
  for (const s of sessions) {
    const email = s.userEmail || "demo@voxdeskk.ai";
    const m = memberMap.get(email) ?? { email, session_count: 0, total_seconds: 0, scores: [] };
    m.session_count += 1;
    m.total_seconds += s.durationSec;
    if (s.overallScore !== undefined) m.scores.push(s.overallScore);
    memberMap.set(email, m);
  }
  const usageByMember = Array.from(memberMap.values()).map((m) => ({
    email: m.email,
    session_count: m.session_count,
    total_minutes: Math.round((m.total_seconds / 60) * 10) / 10,
    average_score:
      m.scores.length > 0
        ? Math.round(m.scores.reduce((a, b) => a + b, 0) / m.scores.length)
        : 0,
  }));

  return NextResponse.json({
    scenarios: scenarioStats,
    org_dashboard: {
      summary: {
        total_sessions: sessions.length,
        active_sessions: activeCount,
        completed_sessions: completed.length,
        total_minutes: Math.round((totalSeconds / 60) * 10) / 10,
        average_score: avgScore,
        pass_rate: passRate,
        outbound_calls: phoneCalls.length,
        batch_campaigns: batchCampaigns.length,
        batch_calls_total: totalBatchCalls,
        meeting_bots: meetingBots.length,
        wallet_balance: 999999,
      },
      usage_by_member: usageByMember,
      time_series: timeSeries,
    },
    channel_breakdown: channelBreakdown,
    rubric_averages: rubricAverages,
    // Backward-compatible flat fields
    scenariosCount: store.scenarios.length,
    sessionsCount: sessions.length,
    completedCount: completed.length,
    averageScore: avgScore,
    totalMinutesPracticed: Math.round((totalSeconds / 60) * 10) / 10,
  });
}
