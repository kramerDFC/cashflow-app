import { getUserFromRequest, verifyPassword, hashPassword, json } from "../../utils/auth.js";

export async function onRequestPost({ request, env }) {
  const user = await getUserFromRequest(request, env);
  if (!user) return json({ error: "No autenticado." }, 401);

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: "Cuerpo de la solicitud inválido." }, 400);
  }

  const { currentPassword, newPassword } = body || {};

  if (!currentPassword || !newPassword) {
    return json({ error: "Faltan la contraseña actual y la nueva." }, 400);
  }
  if (String(newPassword).length < 6) {
    return json({ error: "La nueva contraseña debe tener al menos 6 caracteres." }, 400);
  }

  const row = await env.DB.prepare(
    "SELECT password_hash, salt FROM users WHERE id = ?"
  )
    .bind(user.id)
    .first();

  if (!row) return json({ error: "Usuario no encontrado." }, 404);

  const valid = await verifyPassword(currentPassword, row.salt, row.password_hash);
  if (!valid) {
    return json({ error: "La contraseña actual es incorrecta." }, 401);
  }

  const { hash, salt } = await hashPassword(newPassword);

  await env.DB.prepare("UPDATE users SET password_hash = ?, salt = ? WHERE id = ?")
    .bind(hash, salt, user.id)
    .run();

  return json({ ok: true });
}
