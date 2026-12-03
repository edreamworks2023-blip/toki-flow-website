import { isAdminRequest } from "../../_lib/auth.js";

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });

export async function onRequestGet({ request, env }) {
  if (!(await isAdminRequest(request, env))) {
    return json({ error: "Unauthorized" }, 401);
  }
  if (!env.DB) return json({ error: "Analytics database is not configured" }, 503);

  const url = new URL(request.url);
  const days = url.searchParams.get("days") === "30" ? 30 : 7;
  const now = Date.now();
  const since = now - days * 86400000;
  const startToday = new Date(now);
  startToday.setHours(0, 0, 0, 0);

  let resetRows = [];
  try {
    const result = await env.DB.prepare(
      "SELECT metric, reset_at, baseline FROM admin_metric_resets",
    ).all();
    resetRows = result.results || [];
  } catch {
    resetRows = [];
  }
  const resets = Object.fromEntries(
    resetRows.map((row) => [row.metric, { resetAt: row.reset_at, baseline: row.baseline }]),
  );
  const viewsSince = Number(resets.views?.resetAt) || 0;
  const visitorsSince = Number(resets.visitors?.resetAt) || 0;
  const downloadsSince = Number(resets.downloads?.resetAt) || 0;
  const githubBaseline = Number(resets.github?.baseline) || 0;
  const viewTodaySince = Math.max(startToday.getTime(), viewsSince);
  const visitorTodaySince = Math.max(startToday.getTime(), visitorsSince);
  const downloadTodaySince = Math.max(startToday.getTime(), downloadsSince);
  const viewPeriodSince = Math.max(since, viewsSince);
  const visitorPeriodSince = Math.max(since, visitorsSince);
  const downloadPeriodSince = Math.max(since, downloadsSince);

  const [
    overallViews,
    overallVisitors,
    overallDownloads,
    todayViews,
    todayVisitors,
    todayDownloads,
    periodViews,
    periodVisitors,
    periodDownloads,
    dailyResult,
    recentResult,
  ] = await Promise.all([
      env.DB.prepare(
        `SELECT COUNT(*) AS value
         FROM analytics_events
         WHERE event_type = 'view' AND created_at >= ?`,
      )
        .bind(viewsSince)
        .first(),
      env.DB.prepare(
        `SELECT COUNT(DISTINCT visitor_hash) AS value
         FROM analytics_events
         WHERE created_at >= ?`,
      )
        .bind(visitorsSince)
        .first(),
      env.DB.prepare(
        `SELECT COUNT(*) AS value
         FROM analytics_events
         WHERE event_type = 'download' AND created_at >= ?`,
      )
        .bind(downloadsSince)
        .first(),
      env.DB.prepare(
        `SELECT COUNT(*) AS value FROM analytics_events
         WHERE event_type = 'view' AND created_at >= ?`,
      )
        .bind(viewTodaySince)
        .first(),
      env.DB.prepare(
        `SELECT COUNT(DISTINCT visitor_hash) AS value FROM analytics_events
         WHERE created_at >= ?`,
      )
        .bind(visitorTodaySince)
        .first(),
      env.DB.prepare(
        `SELECT COUNT(*) AS value FROM analytics_events
         WHERE event_type = 'download' AND created_at >= ?`,
      )
        .bind(downloadTodaySince)
        .first(),
      env.DB.prepare(
        `SELECT COUNT(*) AS value FROM analytics_events
         WHERE event_type = 'view' AND created_at >= ?`,
      )
        .bind(viewPeriodSince)
        .first(),
      env.DB.prepare(
        `SELECT COUNT(DISTINCT visitor_hash) AS value FROM analytics_events
         WHERE created_at >= ?`,
      )
        .bind(visitorPeriodSince)
        .first(),
      env.DB.prepare(
        `SELECT COUNT(*) AS value FROM analytics_events
         WHERE event_type = 'download' AND created_at >= ?`,
      )
        .bind(downloadPeriodSince)
        .first(),
      env.DB.prepare(
        `SELECT
          date(created_at / 1000, 'unixepoch', '+8 hours') AS day,
          SUM(CASE WHEN event_type = 'view' AND created_at >= ? THEN 1 ELSE 0 END) AS views,
          SUM(CASE WHEN event_type = 'download' AND created_at >= ? THEN 1 ELSE 0 END) AS downloads,
          COUNT(DISTINCT CASE WHEN created_at >= ? THEN visitor_hash END) AS visitors
         FROM analytics_events
         WHERE created_at >= ?
         GROUP BY day
         ORDER BY day ASC`,
      )
        .bind(viewsSince, downloadsSince, visitorsSince, since)
        .all(),
      env.DB.prepare(
        `SELECT created_at, path, country, referrer
         FROM analytics_events
         WHERE event_type = 'download' AND created_at >= ?
         ORDER BY created_at DESC
         LIMIT 12`,
      )
        .bind(downloadsSince)
        .all(),
    ]);

  const overall = {
    views: Number(overallViews?.value) || 0,
    visitors: Number(overallVisitors?.value) || 0,
    downloads: Number(overallDownloads?.value) || 0,
  };
  const today = {
    views: Number(todayViews?.value) || 0,
    visitors: Number(todayVisitors?.value) || 0,
    downloads: Number(todayDownloads?.value) || 0,
  };
  const period = {
    views: Number(periodViews?.value) || 0,
    visitors: Number(periodVisitors?.value) || 0,
    downloads: Number(periodDownloads?.value) || 0,
  };

  let githubDownloadCount = null;
  try {
    const repository = env.GITHUB_REPOSITORY || "edreamworks2023-blip/token-monitor-website";
    const response = await fetch(
      `https://api.github.com/repos/${repository}/releases/latest`,
      {
        headers: {
          Accept: "application/vnd.github+json",
          "User-Agent": "Token-Monitor-Admin",
          "X-GitHub-Api-Version": "2022-11-28",
          ...(env.GITHUB_TOKEN
            ? { Authorization: `Bearer ${env.GITHUB_TOKEN}` }
            : {}),
        },
      },
    );
    if (response.ok) {
      const release = await response.json();
      const total = (release.assets || []).reduce(
        (sum, asset) => sum + Number(asset.download_count || 0),
        0,
      );
      githubDownloadCount = Math.max(0, total - githubBaseline);
    }
  } catch {
    githubDownloadCount = null;
  }

  return json({
    generatedAt: now,
    days,
    overall,
    today,
    period,
    daily: (dailyResult.results || []).filter(
      (day) => Number(day.views) || Number(day.downloads) || Number(day.visitors),
    ),
    recentDownloads: recentResult.results || [],
    githubDownloadCount,
  });
}

