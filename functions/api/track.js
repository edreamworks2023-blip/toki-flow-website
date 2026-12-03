const encoder = new TextEncoder();

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });

const hashVisitor = async (request, env) => {
  const ip = request.headers.get("CF-Connecting-IP") || "unknown";
  const agent = request.headers.get("User-Agent") || "unknown";
  const salt = env.ANALYTICS_SALT || env.SESSION_SECRET || "token-monitor";
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(salt),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const value = new Uint8Array(
    await crypto.subtle.sign("HMAC", key, encoder.encode(`${ip}|${agent}`)),
  );
  return [...value.slice(0, 12)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
};

export async function onRequestPost({ request, env }) {
  if (!env.DB) return json({ error: "Analytics database is not configured" }, 503);
  const userAgent = request.headers.get("User-Agent") || "";
  if (/bot|crawler|spider|headless|preview/i.test(userAgent)) {
    return new Response(null, { status: 204 });
  }
  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: "Invalid request body" }, 400);
  }
  const eventType = body?.type === "download" ? "download" : "view";
  const path = String(body?.path || "/").slice(0, 160);
  const referrer = String(request.headers.get("Referer") || "").slice(0, 300);
  const country = request.cf?.country || null;
  const visitorHash = await hashVisitor(request, env);
  await env.DB.prepare(
    `INSERT INTO analytics_events
      (created_at, event_type, path, visitor_hash, country, referrer)
     VALUES (?, ?, ?, ?, ?, ?)`,
  )
    .bind(Date.now(), eventType, path, visitorHash, country, referrer)
    .run();
  return new Response(null, {
    status: 204,
    headers: { "Cache-Control": "no-store" },
  });
}

