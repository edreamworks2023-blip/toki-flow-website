import { isAdminRequest } from "../../_lib/auth.js";

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });

const githubDownloadCount = async (env) => {
  const repository = env.GITHUB_REPOSITORY || "edreamworks2023-blip/token-monitor-website";
  const response = await fetch(
    `https://api.github.com/repos/${repository}/releases/latest`,
    {
      headers: {
        Accept: "application/vnd.github+json",
        "User-Agent": "Token-Monitor-Admin",
        "X-GitHub-Api-Version": "2022-11-28",
        ...(env.GITHUB_TOKEN ? { Authorization: `Bearer ${env.GITHUB_TOKEN}` } : {}),
      },
    },
  );
  if (!response.ok) return 0;
  const release = await response.json();
  return (release.assets || []).reduce(
    (sum, asset) => sum + Number(asset.download_count || 0),
    0,
  );
};

export async function onRequestPost({ request, env }) {
  if (!(await isAdminRequest(request, env))) {
    return json({ error: "登录状态已失效，请重新登录" }, 401);
  }
  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: "请求格式无效" }, 400);
  }
  const metric = String(body?.metric || "");
  if (!["views", "visitors", "downloads", "github"].includes(metric)) {
    return json({ error: "未知统计项" }, 400);
  }
  const baseline = metric === "github" ? await githubDownloadCount(env) : 0;
  await env.DB.prepare(
    `INSERT INTO admin_metric_resets (metric, reset_at, baseline)
     VALUES (?, ?, ?)
     ON CONFLICT(metric) DO UPDATE SET
       reset_at = excluded.reset_at,
       baseline = excluded.baseline`,
  )
    .bind(metric, Date.now(), baseline)
    .run();
  return json({ ok: true });
}

