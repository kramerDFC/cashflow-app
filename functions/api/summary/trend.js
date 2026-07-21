import { getUserFromRequest, json } from "../../utils/auth.js";

// Devuelve, para el usuario autenticado, el total de ingresos y gastos
// de cada uno de los últimos 6 meses (incluyendo el actual), en orden
// cronológico, para poder graficar la evolución del balance mensual.

function lastMonths(count) {
  const months = [];
  const now = new Date();
  for (let i = count - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    months.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`);
  }
  return months;
}

export async function onRequestGet({ request, env }) {
  const user = await getUserFromRequest(request, env);
  if (!user) return json({ error: "No autenticado." }, 401);

  const months = lastMonths(6);
  const earliest = months[0]; // YYYY-MM más antiguo del rango

  const { results } = await env.DB.prepare(
    `SELECT substr(date, 1, 7) as month, type, COALESCE(SUM(amount), 0) as total
     FROM transactions
     WHERE user_id = ? AND substr(date, 1, 7) >= ?
     GROUP BY month, type`
  )
    .bind(user.id, earliest)
    .all();

  const byMonth = Object.fromEntries(months.map((m) => [m, { ingresos: 0, gastos: 0 }]));
  for (const row of results) {
    if (!byMonth[row.month]) continue;
    if (row.type === "ingreso") byMonth[row.month].ingresos = row.total;
    if (row.type === "gasto") byMonth[row.month].gastos = row.total;
  }

  const tendencia = months.map((m) => ({
    month: m,
    ingresos: byMonth[m].ingresos,
    gastos: byMonth[m].gastos,
    balance: byMonth[m].ingresos - byMonth[m].gastos,
  }));

  return json({ tendencia });
}
