import { getUserFromRequest, randomId, json } from "../../utils/auth.js";
import { slugify, isBuiltIn, nextCustomColor } from "../../utils/categories.js";

export async function onRequestGet({ request, env }) {
  const user = await getUserFromRequest(request, env);
  if (!user) return json({ error: "No autenticado." }, 401);

  const { results } = await env.DB.prepare(
    "SELECT id, type, slug, name, color FROM categories WHERE user_id = ? ORDER BY created_at ASC"
  )
    .bind(user.id)
    .all();

  return json({ categories: results });
}

export async function onRequestPost({ request, env }) {
  const user = await getUserFromRequest(request, env);
  if (!user) return json({ error: "No autenticado." }, 401);

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: "Cuerpo de la solicitud inválido." }, 400);
  }

  const { type, name } = body || {};
  if (!type || !["gasto", "ingreso"].includes(type)) {
    return json({ error: "El tipo debe ser 'gasto' o 'ingreso'." }, 400);
  }
  const cleanName = String(name || "").trim();
  if (!cleanName || cleanName.length > 40) {
    return json({ error: "El nombre de la categoría debe tener entre 1 y 40 caracteres." }, 400);
  }

  const slug = slugify(cleanName);
  if (!slug) {
    return json({ error: "El nombre de la categoría no es válido." }, 400);
  }
  if (isBuiltIn(type, slug)) {
    return json({ error: "Ya existe una categoría predeterminada con ese nombre." }, 409);
  }

  const existing = await env.DB.prepare(
    "SELECT id FROM categories WHERE user_id = ? AND type = ? AND slug = ?"
  )
    .bind(user.id, type, slug)
    .first();
  if (existing) {
    return json({ error: "Ya tenés una categoría con ese nombre." }, 409);
  }

  const color = await nextCustomColor(env, user.id);
  const id = randomId();

  await env.DB.prepare(
    "INSERT INTO categories (id, user_id, type, slug, name, color) VALUES (?, ?, ?, ?, ?, ?)"
  )
    .bind(id, user.id, type, slug, cleanName, color)
    .run();

  return json({ category: { id, type, slug, name: cleanName, color } }, 201);
}
