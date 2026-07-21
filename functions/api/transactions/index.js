import { getUserFromRequest, randomId, json } from "../../utils/auth.js";
import { isValidCategory } from "../../utils/categories.js";

export async function onRequestGet({ request, env }) {
  const user = await getUserFromRequest(request, env);
  if (!user) return json({ error: "No autenticado." }, 401);

  const url = new URL(request.url);
  const month = url.searchParams.get("month"); // formato YYYY-MM
  const type = url.searchParams.get("type"); // gasto | ingreso
  const category = url.searchParams.get("category");

  let query = "SELECT * FROM transactions WHERE user_id = ?";
  const params = [user.id];

  if (month) {
    query += " AND substr(date, 1, 7) = ?";
    params.push(month);
  }
  if (type === "gasto" || type === "ingreso") {
    query += " AND type = ?";
    params.push(type);
  }
  if (category) {
    query += " AND category = ?";
    params.push(category);
  }

  query += " ORDER BY date DESC, created_at DESC";

  const { results } = await env.DB.prepare(query)
    .bind(...params)
    .all();

  return json({ transactions: results });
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

  const { type, category, description, amount, date } = body || {};

  if (!type || !["gasto", "ingreso"].includes(type)) {
    return json({ error: "El tipo debe ser 'gasto' o 'ingreso'." }, 400);
  }
  if (!(await isValidCategory(env, user.id, type, category))) {
    return json({ error: "Categoría inválida para ese tipo de movimiento." }, 400);
  }
  const numericAmount = Number(amount);
  if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
    return json({ error: "El monto debe ser un número mayor a 0." }, 400);
  }
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return json({ error: "La fecha debe tener formato YYYY-MM-DD." }, 400);
  }

  const id = randomId();

  await env.DB.prepare(
    `INSERT INTO transactions (id, user_id, type, category, description, amount, date)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(id, user.id, type, category, (description || "").trim(), numericAmount, date)
    .run();

  const created = await env.DB.prepare("SELECT * FROM transactions WHERE id = ?").bind(id).first();

  return json({ transaction: created }, 201);
}
