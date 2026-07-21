import { getUserFromRequest, json } from "../../utils/auth.js";
import { isValidCategory } from "../../utils/categories.js";

export async function onRequestPut({ request, env, params }) {
  const user = await getUserFromRequest(request, env);
  if (!user) return json({ error: "No autenticado." }, 401);

  const { id } = params;

  const existing = await env.DB.prepare("SELECT * FROM transactions WHERE id = ? AND user_id = ?")
    .bind(id, user.id)
    .first();
  if (!existing) return json({ error: "Movimiento no encontrado." }, 404);

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: "Cuerpo de la solicitud inválido." }, 400);
  }

  const type = body.type || existing.type;
  const category = body.category || existing.category;
  const description = body.description !== undefined ? String(body.description).trim() : existing.description;
  const amount = body.amount !== undefined ? Number(body.amount) : existing.amount;
  const date = body.date || existing.date;

  if (!["gasto", "ingreso"].includes(type)) {
    return json({ error: "El tipo debe ser 'gasto' o 'ingreso'." }, 400);
  }
  if (!(await isValidCategory(env, user.id, type, category))) {
    return json({ error: "Categoría inválida para ese tipo de movimiento." }, 400);
  }
  if (!Number.isFinite(amount) || amount <= 0) {
    return json({ error: "El monto debe ser un número mayor a 0." }, 400);
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return json({ error: "La fecha debe tener formato YYYY-MM-DD." }, 400);
  }

  await env.DB.prepare(
    `UPDATE transactions SET type = ?, category = ?, description = ?, amount = ?, date = ?
     WHERE id = ? AND user_id = ?`
  )
    .bind(type, category, description, amount, date, id, user.id)
    .run();

  const updated = await env.DB.prepare("SELECT * FROM transactions WHERE id = ?").bind(id).first();

  return json({ transaction: updated });
}

export async function onRequestDelete({ request, env, params }) {
  const user = await getUserFromRequest(request, env);
  if (!user) return json({ error: "No autenticado." }, 401);

  const { id } = params;

  const existing = await env.DB.prepare("SELECT id FROM transactions WHERE id = ? AND user_id = ?")
    .bind(id, user.id)
    .first();
  if (!existing) return json({ error: "Movimiento no encontrado." }, 404);

  await env.DB.prepare("DELETE FROM transactions WHERE id = ? AND user_id = ?")
    .bind(id, user.id)
    .run();

  return json({ ok: true });
}
