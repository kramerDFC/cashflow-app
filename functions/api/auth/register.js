import {
  hashPassword,
  randomId,
  createSession,
  sessionCookieHeader,
  json,
  isValidEmail,
} from "../../utils/auth.js";

export async function onRequestPost({ request, env }) {
  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: "Cuerpo de la solicitud inválido." }, 400);
  }

  const { name, email, password } = body || {};

  if (!name || !email || !password) {
    return json({ error: "Faltan campos: nombre, email y contraseña son obligatorios." }, 400);
  }
  if (!isValidEmail(email)) {
    return json({ error: "El email no es válido." }, 400);
  }
  if (String(password).length < 6) {
    return json({ error: "La contraseña debe tener al menos 6 caracteres." }, 400);
  }

  const normalizedEmail = String(email).trim().toLowerCase();

  const existing = await env.DB.prepare("SELECT id FROM users WHERE email = ?")
    .bind(normalizedEmail)
    .first();
  if (existing) {
    return json({ error: "Ya existe una cuenta con ese email." }, 409);
  }

  const { hash, salt } = await hashPassword(password);
  const userId = randomId();

  await env.DB.prepare(
    "INSERT INTO users (id, email, name, password_hash, salt) VALUES (?, ?, ?, ?, ?)"
  )
    .bind(userId, normalizedEmail, String(name).trim(), hash, salt)
    .run();

  const session = await createSession(env, userId);

  return json(
    { user: { id: userId, name: name.trim(), email: normalizedEmail } },
    201,
    { "Set-Cookie": sessionCookieHeader(session.id, session.maxAge) }
  );
}
