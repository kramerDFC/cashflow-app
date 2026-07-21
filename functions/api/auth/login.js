import { verifyPassword, createSession, sessionCookieHeader, json } from "../../utils/auth.js";

export async function onRequestPost({ request, env }) {
  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: "Cuerpo de la solicitud inválido." }, 400);
  }

  const { email, password } = body || {};
  if (!email || !password) {
    return json({ error: "Faltan email o contraseña." }, 400);
  }

  const normalizedEmail = String(email).trim().toLowerCase();

  const user = await env.DB.prepare(
    "SELECT id, name, email, password_hash, salt FROM users WHERE email = ?"
  )
    .bind(normalizedEmail)
    .first();

  if (!user) {
    return json({ error: "Email o contraseña incorrectos." }, 401);
  }

  const valid = await verifyPassword(password, user.salt, user.password_hash);
  if (!valid) {
    return json({ error: "Email o contraseña incorrectos." }, 401);
  }

  const session = await createSession(env, user.id);

  return json(
    { user: { id: user.id, name: user.name, email: user.email } },
    200,
    { "Set-Cookie": sessionCookieHeader(session.id, session.maxAge) }
  );
}
