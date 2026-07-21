import { parseCookies, clearSessionCookieHeader, json } from "../../utils/auth.js";

export async function onRequestPost({ request, env }) {
  const cookies = parseCookies(request);
  const token = cookies["session"];
  if (token) {
    await env.DB.prepare("DELETE FROM sessions WHERE id = ?").bind(token).run();
  }
  return json({ ok: true }, 200, { "Set-Cookie": clearSessionCookieHeader() });
}
