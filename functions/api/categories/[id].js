import { getUserFromRequest, json } from "../../utils/auth.js";

export async function onRequestDelete({ request, env, params }) {
  const user = await getUserFromRequest(request, env);
  if (!user) return json({ error: "No autenticado." }, 401);

  const { id } = params;

  const existing = await env.DB.prepare("SELECT id FROM categories WHERE id = ? AND user_id = ?")
    .bind(id, user.id)
    .first();
  if (!existing) return json({ error: "Categoría no encontrada." }, 404);

  await env.DB.prepare("DELETE FROM categories WHERE id = ? AND user_id = ?")
    .bind(id, user.id)
    .run();

  return json({ ok: true });
}
