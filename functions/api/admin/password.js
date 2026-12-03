import { isAdminRequest, updatePassword, verifyPassword } from "../../_lib/auth.js";

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });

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
  if (!(await verifyPassword(body?.currentPassword, env))) {
    return json({ error: "当前密码不正确" }, 401);
  }
  const nextPassword = String(body?.newPassword || "");
  if (nextPassword.length < 12) {
    return json({ error: "新密码至少需要 12 个字符" }, 400);
  }
  if (nextPassword.length > 128) {
    return json({ error: "新密码过长" }, 400);
  }
  if (nextPassword === body?.currentPassword) {
    return json({ error: "新密码不能与当前密码相同" }, 400);
  }
  await updatePassword(nextPassword, env);
  return json({ ok: true });
}

