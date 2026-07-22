// ============================================================
// Flujo de Caja — lógica de la aplicación (vanilla JS, sin build step)
// ============================================================

const BUILTIN_CATEGORIES = {
  gasto: [
    { value: "efectivo", label: "Efectivo", color: "#5fb3a3" },
    { value: "servicios", label: "Servicios", color: "#6fa8dc" },
    { value: "impuestos", label: "Impuestos", color: "#e4785b" },
    { value: "tarjeta", label: "Tarjeta de crédito", color: "#e8b84b" },
    { value: "otro", label: "Otro", color: "#8b8fa3" },
  ],
  ingreso: [
    { value: "sueldo", label: "Sueldo", color: "#4fbe8c" },
    { value: "freelance", label: "Freelance", color: "#7fd1ae" },
    { value: "extra", label: "Extra", color: "#a8e6c9" },
    { value: "otro", label: "Otro", color: "#8fa3ab" },
  ],
};

function allCategories(type) {
  return [...(BUILTIN_CATEGORIES[type] || []), ...(state.customCategories[type] || [])];
}

function categoryInfo(type, value) {
  const list = allCategories(type);
  return list.find((c) => c.value === value) || { label: value, color: "#8b8fa3" };
}

const state = {
  user: null,
  month: currentMonth(),
  transactions: [],
  editingId: null,
  chart: null,
  trendChart: null,
  customCategories: { gasto: [], ingreso: [] },
  catModalType: "gasto",
};

function currentMonth() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

function fmtMoney(n) {
  const num = Number(n) || 0;
  return num.toLocaleString("es-AR", { style: "currency", currency: "ARS", minimumFractionDigits: 2 });
}

function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function showToast(message, kind = "") {
  const el = document.getElementById("toast");
  el.textContent = message;
  el.className = "toast" + (kind ? " " + kind : "");
  el.classList.remove("hidden");
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => el.classList.add("hidden"), 3200);
}

async function api(path, options = {}) {
  const res = await fetch(path, {
    ...options,
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
    credentials: "include",
  });
  let data = null;
  try { data = await res.json(); } catch { /* sin cuerpo */ }
  if (!res.ok) {
    throw new Error((data && data.error) || "Ocurrió un error inesperado.");
  }
  return data;
}

// ---------------------------------------------------------------
// Autenticación
// ---------------------------------------------------------------

async function checkSession() {
  try {
    const data = await api("/api/auth/me");
    if (data.user) {
      state.user = data.user;
      enterApp();
    } else {
      showAuthScreen();
    }
  } catch {
    showAuthScreen();
  }
}

function showAuthScreen() {
  document.getElementById("auth-screen").classList.remove("hidden");
  document.getElementById("app-screen").classList.add("hidden");
}

async function enterApp() {
  document.getElementById("auth-screen").classList.add("hidden");
  document.getElementById("app-screen").classList.remove("hidden");
  document.getElementById("user-name").textContent = state.user.name;
  document.getElementById("month-filter").value = state.month;
  document.getElementById("transaction-form").date.value = todayISO();
  startClock();
  await loadCategories();
  populateCategorySelects();
  refreshAll();
}

function startClock() {
  const el = document.getElementById("clock-ba");
  const update = () => {
    const now = new Date();
    const formatted = now.toLocaleString("es-AR", {
      timeZone: "America/Argentina/Buenos_Aires",
      weekday: "short",
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    });
    el.textContent = formatted;
  };
  update();
  clearInterval(startClock._t);
  startClock._t = setInterval(update, 1000);
}

document.querySelectorAll(".auth-tab").forEach((tab) => {
  tab.addEventListener("click", () => {
    document.querySelectorAll(".auth-tab").forEach((t) => t.classList.remove("active"));
    tab.classList.add("active");
    const target = tab.dataset.tab;
    document.getElementById("login-form").classList.toggle("hidden", target !== "login");
    document.getElementById("register-form").classList.toggle("hidden", target !== "register");
  });
});

document.getElementById("login-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const errEl = document.getElementById("login-error");
  errEl.textContent = "";
  const form = e.target;
  try {
    const data = await api("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email: form.email.value, password: form.password.value }),
    });
    state.user = data.user;
    enterApp();
  } catch (err) {
    errEl.textContent = err.message;
  }
});

document.getElementById("register-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const errEl = document.getElementById("register-error");
  errEl.textContent = "";
  const form = e.target;
  try {
    const data = await api("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({
        name: form.name.value,
        email: form.email.value,
        password: form.password.value,
      }),
    });
    state.user = data.user;
    enterApp();
  } catch (err) {
    errEl.textContent = err.message;
  }
});

document.getElementById("logout-btn").addEventListener("click", async () => {
  try { await api("/api/auth/logout", { method: "POST" }); } catch { /* noop */ }
  state.user = null;
  location.reload();
});

// ---------------------------------------------------------------
// Cambio de contraseña
// ---------------------------------------------------------------

function openPasswordModal() {
  document.getElementById("password-form").reset();
  document.getElementById("password-error").textContent = "";
  document.getElementById("password-modal").classList.remove("hidden");
}

function closePasswordModal() {
  document.getElementById("password-modal").classList.add("hidden");
}

document.getElementById("change-password-btn").addEventListener("click", openPasswordModal);
document.getElementById("password-cancel").addEventListener("click", closePasswordModal);
document.getElementById("password-modal").addEventListener("click", (e) => {
  if (e.target.id === "password-modal") closePasswordModal();
});

document.getElementById("password-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const errEl = document.getElementById("password-error");
  errEl.textContent = "";
  const form = e.target;

  if (form.newPassword.value !== form.confirmPassword.value) {
    errEl.textContent = "La nueva contraseña y su confirmación no coinciden.";
    return;
  }

  try {
    await api("/api/auth/change-password", {
      method: "POST",
      body: JSON.stringify({
        currentPassword: form.currentPassword.value,
        newPassword: form.newPassword.value,
      }),
    });
    closePasswordModal();
    showToast("Contraseña actualizada.", "success");
  } catch (err) {
    errEl.textContent = err.message;
  }
});

// ---------------------------------------------------------------
// Categorías personalizadas
// ---------------------------------------------------------------

async function loadCategories() {
  try {
    const data = await api("/api/categories");
    const grouped = { gasto: [], ingreso: [] };
    for (const c of data.categories) {
      grouped[c.type].push({ value: c.slug, label: c.name, color: c.color, id: c.id, custom: true });
    }
    state.customCategories = grouped;
  } catch (err) {
    showToast(err.message, "error");
  }
}

function openCategoryModal() {
  document.getElementById("category-form").reset();
  document.getElementById("category-error").textContent = "";
  renderCategoryModalList();
  document.getElementById("category-modal").classList.remove("hidden");
}

function closeCategoryModal() {
  document.getElementById("category-modal").classList.add("hidden");
}

function renderCategoryModalList() {
  document.querySelectorAll("#cat-modal-toggle .type-btn").forEach((b) =>
    b.classList.toggle("active", b.dataset.type === state.catModalType)
  );

  const container = document.getElementById("category-modal-list");
  const list = allCategories(state.catModalType);

  container.innerHTML = list
    .map((c) => `
      <div class="category-modal-row">
        <span class="category-modal-dot" style="background:${c.color}"></span>
        <span class="category-modal-name">${escapeHtml(c.label)}</span>
        ${c.custom
          ? `<button type="button" class="category-modal-delete" data-id="${c.id}" title="Eliminar">✕</button>`
          : `<span class="category-modal-tag">Predeterminada</span>`}
      </div>`)
    .join("");

  container.querySelectorAll(".category-modal-delete").forEach((btn) => {
    btn.addEventListener("click", () => deleteCategory(btn.dataset.id));
  });
}

document.getElementById("manage-categories-btn").addEventListener("click", () => {
  state.catModalType = document.getElementById("tx-type").value;
  openCategoryModal();
});
document.getElementById("category-close").addEventListener("click", closeCategoryModal);
document.getElementById("category-modal").addEventListener("click", (e) => {
  if (e.target.id === "category-modal") closeCategoryModal();
});

document.querySelectorAll("#cat-modal-toggle .type-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    state.catModalType = btn.dataset.type;
    document.getElementById("category-error").textContent = "";
    renderCategoryModalList();
  });
});

document.getElementById("category-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const errEl = document.getElementById("category-error");
  errEl.textContent = "";
  const form = e.target;

  try {
    await api("/api/categories", {
      method: "POST",
      body: JSON.stringify({ type: state.catModalType, name: form.name.value }),
    });
    form.reset();
    await loadCategories();
    populateCategorySelects();
    renderCategoryModalList();
    showToast("Categoría agregada.", "success");
  } catch (err) {
    errEl.textContent = err.message;
  }
});

async function deleteCategory(id) {
  if (!confirm("¿Eliminar esta categoría? Los movimientos ya cargados con ella no se van a borrar.")) return;
  try {
    await api(`/api/categories/${id}`, { method: "DELETE" });
    await loadCategories();
    populateCategorySelects();
    renderCategoryModalList();
    showToast("Categoría eliminada.", "success");
  } catch (err) {
    showToast(err.message, "error");
  }
}

// ---------------------------------------------------------------
// Formulario de movimientos
// ---------------------------------------------------------------

function populateCategorySelects() {
  const catSelect = document.getElementById("tx-category");
  const filterCat = document.getElementById("filter-category");
  const type = document.getElementById("tx-type").value;
  const currentValue = catSelect.value;

  catSelect.innerHTML = allCategories(type)
    .map((c) => `<option value="${c.value}">${c.label}</option>`)
    .join("");
  if (allCategories(type).some((c) => c.value === currentValue)) {
    catSelect.value = currentValue;
  }

  const allCats = [...allCategories("gasto"), ...allCategories("ingreso")];
  const seen = new Set();
  filterCat.innerHTML =
    `<option value="">Todas las categorías</option>` +
    allCats
      .filter((c) => (seen.has(c.value) ? false : seen.add(c.value)))
      .map((c) => `<option value="${c.value}">${c.label}</option>`)
      .join("");
}

document.querySelectorAll("#tx-type-toggle .type-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll("#tx-type-toggle .type-btn").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    document.getElementById("tx-type").value = btn.dataset.type;
    populateCategorySelects();
  });
});

document.getElementById("tx-cancel-edit").addEventListener("click", () => resetTxForm());

function resetTxForm() {
  state.editingId = null;
  const form = document.getElementById("transaction-form");
  form.reset();
  form.date.value = todayISO();
  document.querySelectorAll("#tx-type-toggle .type-btn").forEach((b) => b.classList.toggle("active", b.dataset.type === "gasto"));
  document.getElementById("tx-type").value = "gasto";
  populateCategorySelects();
  document.getElementById("tx-submit").textContent = "Agregar movimiento";
  document.getElementById("tx-cancel-edit").classList.add("hidden");
  document.getElementById("tx-error").textContent = "";
}

document.getElementById("transaction-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const errEl = document.getElementById("tx-error");
  errEl.textContent = "";
  const form = e.target;

  const payload = {
    type: form.type.value,
    category: form.category.value,
    description: form.description.value,
    amount: form.amount.value,
    date: form.date.value,
  };

  try {
    if (state.editingId) {
      await api(`/api/transactions/${state.editingId}`, {
        method: "PUT",
        body: JSON.stringify(payload),
      });
      showToast("Movimiento actualizado.", "success");
    } else {
      await api("/api/transactions", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      showToast("Movimiento agregado.", "success");
    }
    resetTxForm();
    await refreshAll();
  } catch (err) {
    errEl.textContent = err.message;
  }
});

function startEdit(tx) {
  state.editingId = tx.id;
  const form = document.getElementById("transaction-form");
  document.querySelectorAll("#tx-type-toggle .type-btn").forEach((b) => b.classList.toggle("active", b.dataset.type === tx.type));
  document.getElementById("tx-type").value = tx.type;
  populateCategorySelects();
  form.category.value = tx.category;
  form.description.value = tx.description || "";
  form.amount.value = tx.amount;
  form.date.value = tx.date;
  document.getElementById("tx-submit").textContent = "Guardar cambios";
  document.getElementById("tx-cancel-edit").classList.remove("hidden");
  form.scrollIntoView({ behavior: "smooth", block: "center" });
}

async function deleteTx(id) {
  if (!confirm("¿Eliminar este movimiento? Esta acción no se puede deshacer.")) return;
  try {
    await api(`/api/transactions/${id}`, { method: "DELETE" });
    showToast("Movimiento eliminado.", "success");
    await refreshAll();
  } catch (err) {
    showToast(err.message, "error");
  }
}

// ---------------------------------------------------------------
// Carga y render de datos
// ---------------------------------------------------------------

document.getElementById("month-filter").addEventListener("change", (e) => {
  state.month = e.target.value;
  refreshAll();
});
document.getElementById("filter-type").addEventListener("change", renderTransactions);
document.getElementById("filter-category").addEventListener("change", renderTransactions);

async function refreshAll() {
  await Promise.all([loadSummary(), loadTransactions(), loadTrend()]);
}

async function loadSummary() {
  try {
    const data = await api(`/api/summary?month=${state.month}`);
    document.getElementById("balance-periodo").textContent = fmtMoney(data.balance_periodo);
    document.getElementById("total-ingresos").textContent = fmtMoney(data.ingresos);
    document.getElementById("total-gastos").textContent = fmtMoney(data.gastos);
    document.getElementById("balance-general").textContent = fmtMoney(data.balance_general);

    const balEl = document.getElementById("balance-periodo");
    balEl.style.color = data.balance_periodo < 0 ? "var(--rust)" : "var(--text)";

    renderChart(data.por_categoria.filter((c) => c.type === "gasto"));
  } catch (err) {
    showToast(err.message, "error");
  }
}

async function loadTransactions() {
  try {
    const data = await api(`/api/transactions?month=${state.month}`);
    state.transactions = data.transactions;
    renderTransactions();
  } catch (err) {
    showToast(err.message, "error");
  }
}

function renderTransactions() {
  const typeFilter = document.getElementById("filter-type").value;
  const catFilter = document.getElementById("filter-category").value;
  const list = document.getElementById("tx-list");
  const empty = document.getElementById("list-empty");

  const filtered = state.transactions.filter((tx) => {
    if (typeFilter && tx.type !== typeFilter) return false;
    if (catFilter && tx.category !== catFilter) return false;
    return true;
  });

  if (filtered.length === 0) {
    list.innerHTML = "";
    empty.classList.remove("hidden");
    return;
  }
  empty.classList.add("hidden");

  list.innerHTML = filtered
    .map((tx) => {
      const info = categoryInfo(tx.type, tx.category);
      const sign = tx.type === "gasto" ? "−" : "+";
      const dateLabel = new Date(tx.date + "T00:00:00").toLocaleDateString("es-AR", {
        day: "2-digit", month: "short",
      });
      return `
        <div class="tx-row">
          <div class="tx-stripe" style="background:${info.color}"></div>
          <div class="tx-info">
            <div class="tx-desc">${escapeHtml(tx.description) || info.label}</div>
            <div class="tx-meta">
              <span class="tx-cat-badge" style="background:${info.color}22;color:${info.color}">${info.label}</span>
              <span>${dateLabel}</span>
            </div>
          </div>
          <div class="tx-amount ${tx.type}">${sign} ${fmtMoney(tx.amount)}</div>
          <div class="tx-actions">
            <button class="tx-action-btn" data-action="edit" data-id="${tx.id}" title="Editar">✎</button>
            <button class="tx-action-btn" data-action="delete" data-id="${tx.id}" title="Eliminar">✕</button>
          </div>
        </div>`;
    })
    .join("");

  list.querySelectorAll('[data-action="edit"]').forEach((btn) => {
    btn.addEventListener("click", () => {
      const tx = state.transactions.find((t) => t.id === btn.dataset.id);
      if (tx) startEdit(tx);
    });
  });
  list.querySelectorAll('[data-action="delete"]').forEach((btn) => {
    btn.addEventListener("click", () => deleteTx(btn.dataset.id));
  });
}

function escapeHtml(str) {
  if (!str) return "";
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

async function loadTrend() {
  try {
    const data = await api("/api/summary/trend");
    renderTrendChart(data.tendencia);
  } catch (err) {
    showToast(err.message, "error");
  }
}

function renderTrendChart(tendencia) {
  const canvas = document.getElementById("trend-chart");
  const emptyNote = document.getElementById("trend-empty");

  const hasData = tendencia.some((m) => m.ingresos > 0 || m.gastos > 0);
  if (!hasData) {
    canvas.classList.add("hidden");
    emptyNote.classList.remove("hidden");
    if (state.trendChart) { state.trendChart.destroy(); state.trendChart = null; }
    return;
  }
  canvas.classList.remove("hidden");
  emptyNote.classList.add("hidden");

  const labels = tendencia.map((m) => {
    const [y, mo] = m.month.split("-");
    return new Date(Number(y), Number(mo) - 1, 1).toLocaleDateString("es-AR", {
      month: "short", year: "2-digit",
    });
  });

  if (state.trendChart) state.trendChart.destroy();

  state.trendChart = new Chart(canvas.getContext("2d"), {
    type: "bar",
    data: {
      labels,
      datasets: [
        {
          label: "Ingresos",
          data: tendencia.map((m) => m.ingresos),
          backgroundColor: "#4fbe8c",
          borderRadius: 4,
          maxBarThickness: 22,
        },
        {
          label: "Gastos",
          data: tendencia.map((m) => m.gastos),
          backgroundColor: "#e4785b",
          borderRadius: 4,
          maxBarThickness: 22,
        },
      ],
    },
    options: {
      responsive: true,
      plugins: {
        legend: {
          position: "bottom",
          labels: { color: "#8fa3ab", font: { family: "Inter", size: 11 }, padding: 14 },
        },
        tooltip: {
          callbacks: { label: (ctx) => `${ctx.dataset.label}: ${fmtMoney(ctx.raw)}` },
        },
      },
      scales: {
        x: {
          ticks: { color: "#8fa3ab", font: { family: "Inter", size: 11 } },
          grid: { display: false },
        },
        y: {
          ticks: { color: "#8fa3ab", font: { family: "JetBrains Mono", size: 10 } },
          grid: { color: "#2c394055" },
        },
      },
    },
  });
}

function renderCategoryRanking(gastosPorCategoria) {
  const container = document.getElementById("category-ranking");
  if (!gastosPorCategoria || gastosPorCategoria.length === 0) {
    container.innerHTML = "";
    return;
  }
  const sorted = [...gastosPorCategoria].sort((a, b) => b.total - a.total);
  const max = sorted[0].total || 1;

  container.innerHTML = sorted
    .map((c) => {
      const info = categoryInfo("gasto", c.category);
      const pct = Math.max(4, Math.round((c.total / max) * 100));
      return `
        <div class="rank-row">
          <div class="rank-row-top">
            <span class="rank-label">${info.label}</span>
            <span class="rank-amount">${fmtMoney(c.total)}</span>
          </div>
          <div class="rank-bar-bg">
            <div class="rank-bar-fill" style="width:${pct}%;background:${info.color}"></div>
          </div>
        </div>`;
    })
    .join("");
}

function renderChart(gastosPorCategoria) {
  const canvas = document.getElementById("category-chart");
  const emptyNote = document.getElementById("chart-empty");

  if (!gastosPorCategoria || gastosPorCategoria.length === 0) {
    canvas.classList.add("hidden");
    emptyNote.classList.remove("hidden");
    if (state.chart) { state.chart.destroy(); state.chart = null; }
    renderCategoryRanking([]);
    return;
  }
  canvas.classList.remove("hidden");
  emptyNote.classList.add("hidden");
  renderCategoryRanking(gastosPorCategoria);

  const labels = gastosPorCategoria.map((c) => categoryInfo("gasto", c.category).label);
  const colors = gastosPorCategoria.map((c) => categoryInfo("gasto", c.category).color);
  const values = gastosPorCategoria.map((c) => c.total);

  if (state.chart) state.chart.destroy();

  const total = values.reduce((a, b) => a + b, 0) || 1;

  // Plugin propio y liviano para dibujar el monto y el porcentaje
  // AFUERA de cada porción, unidos por una peque\u00f1a línea guía.
  const sliceLabelsPlugin = {
    id: "sliceLabels",
    afterDatasetsDraw(chart) {
      const { ctx, chartArea } = chart;
      const meta = chart.getDatasetMeta(0);
      const cx = (chartArea.left + chartArea.right) / 2;
      const cy = (chartArea.top + chartArea.bottom) / 2;

      ctx.save();
      meta.data.forEach((arc, i) => {
        const value = values[i];
        if (!value) return;
        const pct = Math.round((value / total) * 100);
        if (pct < 3) return; // evita amontonar texto en porciones casi invisibles

        const angle = (arc.startAngle + arc.endAngle) / 2;
        const outerR = arc.outerRadius;
        const cos = Math.cos(angle);
        const sin = Math.sin(angle);

        // Punto sobre el borde de la porción, punto medio del "codo"
        // de la línea guía, y punto final donde va el texto.
        const edgeX = cx + cos * outerR;
        const edgeY = cy + sin * outerR;
        const elbowX = cx + cos * (outerR + 18);
        const elbowY = cy + sin * (outerR + 18);
        const onRight = cos >= 0;
        const labelX = elbowX + (onRight ? 16 : -16);
        const labelY = elbowY;

        ctx.strokeStyle = "#5c6e75";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(edgeX, edgeY);
        ctx.lineTo(elbowX, elbowY);
        ctx.lineTo(labelX, labelY);
        ctx.stroke();

        ctx.textAlign = onRight ? "left" : "right";
        ctx.textBaseline = "middle";
        ctx.fillStyle = "#e8edef";
        ctx.font = "600 11px 'JetBrains Mono', monospace";
        ctx.fillText(fmtMoney(value), labelX, labelY - 7);
        ctx.fillStyle = "#8fa3ab";
        ctx.font = "500 10px 'Inter', sans-serif";
        ctx.fillText(`${pct}%`, labelX, labelY + 7);
      });
      ctx.restore();
    },
  };

  state.chart = new Chart(canvas.getContext("2d"), {
    type: "pie",
    data: {
      labels,
      datasets: [{ data: values, backgroundColor: colors, borderColor: "#1a2227", borderWidth: 3 }],
    },
    plugins: [sliceLabelsPlugin],
    options: {
      responsive: true,
      layout: {
        padding: { top: 34, bottom: 34, left: 58, right: 58 },
      },
      radius: "72%",
      plugins: {
        legend: {
          position: "bottom",
          labels: { color: "#8fa3ab", font: { family: "Inter", size: 11 }, padding: 14 },
        },
        tooltip: {
          callbacks: { label: (ctx) => `${ctx.label}: ${fmtMoney(ctx.raw)}` },
        },
      },
    },
  });
}

// ---------------------------------------------------------------
// Init
// ---------------------------------------------------------------
checkSession();
