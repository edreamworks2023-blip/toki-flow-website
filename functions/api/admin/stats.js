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

  const [overallResult, todayResult, periodResult, dailyResult, recentResult] =
    await Promise.all([
      env.DB.prepare(
        `SELECT
          SUM(CASE WHEN event_type = 'view' THEN 1 ELSE 0 END) AS views,
          SUM(CASE WHEN event_type = 'download' THEN 1 ELSE 0 END) AS downloads,
          COUNT(DISTINCT visitor_hash) AS visitors
        FROM analytics_events`,
      ).first(),
      env.DB.prepare(
        `SELECT
          SUM(CASE WHEN event_type = 'view' THEN 1 ELSE 0 END) AS views,
          SUM(CASE WHEN event_type = 'download' THEN 1 ELSE 0 END) AS downloads,
          COUNT(DISTINCT visitor_hash) AS visitors
        FROM analytics_events
        WHERE created_at >= ?`,
      )
        .bind(startToday.getTime())
        .first(),
      env.DB.prepare(
        `SELECT
          SUM(CASE WHEN event_type = 'view' THEN 1 ELSE 0 END) AS views,
          SUM(CASE WHEN event_type = 'download' THEN 1 ELSE 0 END) AS downloads,
          COUNT(DISTINCT visitor_hash) AS visitors
        FROM analytics_events
        WHERE created_at >= ?`,
      )
        .bind(since)
        .first(),
      env.DB.prepare(
        `SELECT
          date(created_at / 1000, 'unixepoch', '+8 hours') AS day,
          SUM(CASE WHEN event_type = 'view' THEN 1 ELSE 0 END) AS views,
          SUM(CASE WHEN event_type = 'download' THEN 1 ELSE 0 END) AS downloads,
          COUNT(DISTINCT visitor_hash) AS visitors
        FROM analytics_events
        WHERE created_at >= ?
        GROUP BY day
        ORDER BY day ASC`,
      )
        .bind(since)
        .all(),
      env.DB.prepare(
        `SELECT created_at, path, country, referrer
         FROM analytics_events
         WHERE event_type = 'download'
         ORDER BY created_at DESC
         LIMIT 12`,
      ).all(),
    ]);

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
      githubDownloadCount = (release.assets || []).reduce(
        (sum, asset) => sum + Number(asset.download_count || 0),
        0,
      );
    }
  } catch {
    githubDownloadCount = null;
  }

  return json({
    generatedAt: now,
    days,
    overall: overallResult || { views: 0, downloads: 0, visitors: 0 },
    today: todayResult || { views: 0, downloads: 0, visitors: 0 },
    period: periodResult || { views: 0, downloads: 0, visitors: 0 },
    daily: dailyResult.results || [],
    recentDownloads: recentResult.results || [],
    githubDownloadCount,
  });
}

