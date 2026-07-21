import { getUserFromRequest, json } from "../../utils/auth.js";

export async function onRequestGet({ request, env }) {
  const user = await getUserFromRequest(request, env);
  if (!user) return json({ error: "No autenticado." }, 401);

  const url = new URL(request.url);
  const month = url.searchParams.get("month"); // YYYY-MM opcional

  let dateFilter = "";
  const params = [user.id];
  if (month) {
    dateFilter = " AND substr(date, 1, 7) = ?";
    params.push(month);
  }

  const totalsRow = await env.DB.prepare(
    `SELECT
       COALESCE(SUM(CASE WHEN type = 'ingreso' THEN amount ELSE 0 END), 0) as total_ingresos,
       COALESCE(SUM(CASE WHEN type = 'gasto' THEN amount ELSE 0 END), 0) as total_gastos
     FROM transactions WHERE user_id = ?${dateFilter}`
  )
    .bind(...params)
    .first();

  const { results: byCategory } = await env.DB.prepare(
    `SELECT type, category, COALESCE(SUM(amount), 0) as total, COUNT(*) as cantidad
     FROM transactions WHERE user_id = ?${dateFilter}
     GROUP BY type, category
     ORDER BY total DESC`
  )
    .bind(...params)
    .all();

  // Saldo histórico total (sin filtro de mes) para el balance general acumulado
  const historicalRow = await env.DB.prepare(
    `SELECT
       COALESCE(SUM(CASE WHEN type = 'ingreso' THEN amount ELSE 0 END), 0) as total_ingresos,
       COALESCE(SUM(CASE WHEN type = 'gasto' THEN amount ELSE 0 END), 0) as total_gastos
     FROM transactions WHERE user_id = ?`
  )
    .bind(user.id)
    .first();

  return json({
    periodo: month || "todos",
    ingresos: totalsRow.total_ingresos,
    gastos: totalsRow.total_gastos,
    balance_periodo: totalsRow.total_ingresos - totalsRow.total_gastos,
    balance_general: historicalRow.total_ingresos - historicalRow.total_gastos,
    por_categoria: byCategory,
  });
}
