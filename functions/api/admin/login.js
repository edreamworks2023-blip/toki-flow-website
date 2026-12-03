import { createSessionCookie, verifyPassword } from "../../_lib/auth.js";

const json = (body, status = 200, headers = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...headers,
    },
  });

export async function onRequestPost({ request, env }) {
  try {
    let body;
    try {
      body = await request.json();
    } catch {
      return json({ error: "请求格式无效" }, 400);
    }
    if (!(await verifyPassword(body?.password, env))) {
      return json({ error: "密码不正确" }, 401);
    }
    return json(
      { ok: true },
      200,
      { "Set-Cookie": await createSessionCookie(env) },
    );
  } catch (error) {
    console.error("Admin login failed:", error?.stack || error?.message || error);
    return json({ error: "后台登录配置错误", detail: error?.message || "Unknown error" }, 500);
  }
}

