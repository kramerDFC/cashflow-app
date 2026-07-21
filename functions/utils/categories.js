// Categorías predeterminadas del sistema (no se pueden borrar ni editar).
// Las categorías personalizadas que cree cada usuario viven en la tabla `categories`.

export const BUILTIN_CATEGORIES = {
  gasto: [
    { slug: "efectivo", name: "Efectivo", color: "#5fb3a3" },
    { slug: "servicios", name: "Servicios", color: "#6fa8dc" },
    { slug: "impuestos", name: "Impuestos", color: "#e4785b" },
    { slug: "tarjeta", name: "Tarjeta de crédito", color: "#e8b84b" },
    { slug: "otro", name: "Otro", color: "#8b8fa3" },
  ],
  ingreso: [
    { slug: "sueldo", name: "Sueldo", color: "#4fbe8c" },
    { slug: "freelance", name: "Freelance", color: "#7fd1ae" },
    { slug: "extra", name: "Extra", color: "#a8e6c9" },
    { slug: "otro", name: "Otro", color: "#8fa3ab" },
  ],
};

const CUSTOM_PALETTE = [
  "#9b7ede", "#e0678b", "#5aa9e6", "#c9a227",
  "#3fae7a", "#e08a4b", "#7c9885", "#c76b98",
];

export function slugify(name) {
  return String(name)
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "") // saca acentos
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 40);
}

export function isBuiltIn(type, slug) {
  return (BUILTIN_CATEGORIES[type] || []).some((c) => c.slug === slug);
}

export async function isValidCategory(env, userId, type, slug) {
  if (!slug) return false;
  if (isBuiltIn(type, slug)) return true;
  const row = await env.DB.prepare(
    "SELECT 1 FROM categories WHERE user_id = ? AND type = ? AND slug = ?"
  )
    .bind(userId, type, slug)
    .first();
  return !!row;
}

export async function nextCustomColor(env, userId) {
  const row = await env.DB.prepare("SELECT COUNT(*) as n FROM categories WHERE user_id = ?")
    .bind(userId)
    .first();
  const n = (row && row.n) || 0;
  return CUSTOM_PALETTE[n % CUSTOM_PALETTE.length];
}
