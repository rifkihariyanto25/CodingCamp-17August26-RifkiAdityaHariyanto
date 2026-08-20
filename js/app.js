// ================================
//  SPENDLY — Expense & Budget App
//  Vanilla JS | LocalStorage
// ================================

// --- STATE ---
let transactions = JSON.parse(localStorage.getItem("spendly_tx") || "[]");
let budgetLimit = parseFloat(localStorage.getItem("spendly_budget") || "0");
let chart = null;

// --- CATEGORY COLORS ---
const CAT_COLORS = {
  Food: "#FF7B7B",
  Transport: "#7B9EFF",
  Fun: "#FFD07B",
};

// --- DOM REFS ---
const totalBalanceEl = document.getElementById("totalBalance");
const transactionList = document.getElementById("transactionList");
const addBtn = document.getElementById("addBtn");
const formError = document.getElementById("formError");
const themeToggle = document.getElementById("themeToggle");
const themeIcon = document.querySelector(".theme-icon");
const budgetInput = document.getElementById("budgetLimit");
const budgetBarWrap = document.getElementById("budgetBarWrap");
const budgetBar = document.getElementById("budgetBar");
const budgetStatus = document.getElementById("budgetStatus");
const sortSelect = document.getElementById("sortSelect");
const chartEmpty = document.getElementById("chartEmpty");

// ================================
//  INIT
// ================================
function init() {
  const savedTheme = localStorage.getItem("spendly_theme") || "dark";
  applyTheme(savedTheme);

  if (budgetLimit > 0) budgetInput.value = budgetLimit;

  render();
  bindEvents();
}

// ================================
//  RENDER — main orchestrator
// ================================
function render() {
  renderBalance();
  renderBudgetBar();
  renderList();
  renderChart();
}

// ================================
//  BALANCE
// ================================
function getTotal() {
  return transactions.reduce((sum, t) => sum + t.amount, 0);
}

function renderBalance() {
  const total = getTotal();
  totalBalanceEl.textContent = formatRp(total);
  totalBalanceEl.classList.toggle(
    "over-budget",
    budgetLimit > 0 && total > budgetLimit,
  );
}

// ================================
//  BUDGET BAR  (optional: highlight)
// ================================
function renderBudgetBar() {
  const total = getTotal();

  if (budgetLimit <= 0) {
    budgetBarWrap.style.display = "none";
    budgetStatus.textContent = "";
    budgetStatus.className = "budget-status";
    return;
  }

  budgetBarWrap.style.display = "block";

  const pct = Math.min((total / budgetLimit) * 100, 100);
  const over = total > budgetLimit;

  budgetBar.style.width = pct + "%";
  budgetBar.classList.toggle("over", over);

  if (over) {
    const excess = total - budgetLimit;
    budgetStatus.textContent = `Over budget by ${formatRp(excess)}!`;
    budgetStatus.className = "budget-status over";
  } else {
    const remaining = budgetLimit - total;
    budgetStatus.textContent = `${formatRp(remaining)} remaining — ${Math.round(pct)}% used`;
    budgetStatus.className = "budget-status safe";
  }
}

// ================================
//  TRANSACTION LIST  (optional: sort)
// ================================
function getSorted() {
  const arr = [...transactions];
  switch (sortSelect.value) {
    case "oldest":
      return arr;
    case "newest":
      return arr.reverse();
    case "highest":
      return arr.sort((a, b) => b.amount - a.amount);
    case "lowest":
      return arr.sort((a, b) => a.amount - b.amount);
    case "category":
      return arr.sort((a, b) => a.category.localeCompare(b.category));
    default:
      return arr.reverse();
  }
}

function isHighSpend(amount) {
  // Flag items that are individually >= 25% of budget (when budget is set)
  if (budgetLimit <= 0) return false;
  return amount >= budgetLimit * 0.25;
}

function renderList() {
  const total = getTotal();
  const over = budgetLimit > 0 && total > budgetLimit;

  if (transactions.length === 0) {
    transactionList.innerHTML =
      '<p class="list-empty">No transactions yet. Add one above!</p>';
    return;
  }

  const sorted = getSorted();

  transactionList.innerHTML = sorted
    .map((t) => {
      const highlight = over && isHighSpend(t.amount);
      return `
      <div class="transaction-item${highlight ? " overspend" : ""}" data-id="${t.id}">
        <div class="cat-dot ${t.category}"></div>
        <div class="item-info">
          <div class="item-name">${escHtml(t.name)}</div>
          <div class="item-cat">${t.category}</div>
        </div>
        ${highlight ? '<span class="overspend-badge">! High</span>' : ""}
        <span class="item-amount">${formatRp(t.amount)}</span>
        <button class="btn-delete" data-id="${t.id}" aria-label="Delete">✕</button>
      </div>
    `;
    })
    .join("");

  // Attach delete listeners
  transactionList.querySelectorAll(".btn-delete").forEach((btn) => {
    btn.addEventListener("click", () => deleteTransaction(btn.dataset.id));
  });
}

// ================================
//  PIE CHART
// ================================
function getChartLegendColor() {
  return getComputedStyle(document.documentElement)
    .getPropertyValue("--text-secondary")
    .trim();
}

function renderChart() {
  const ctx = document.getElementById("pieChart").getContext("2d");
  const cats = ["Food", "Transport", "Fun"];
  const totals = cats.map((c) =>
    transactions
      .filter((t) => t.category === c)
      .reduce((s, t) => s + t.amount, 0),
  );

  const hasData = totals.some((v) => v > 0);
  chartEmpty.style.display = hasData ? "none" : "block";
  document.getElementById("pieChart").style.display = hasData
    ? "block"
    : "none";

  if (!hasData) {
    if (chart) {
      chart.destroy();
      chart = null;
    }
    return;
  }

  const data = {
    labels: cats,
    datasets: [
      {
        data: totals,
        backgroundColor: [
          CAT_COLORS.Food,
          CAT_COLORS.Transport,
          CAT_COLORS.Fun,
        ],
        borderWidth: 0,
        hoverOffset: 10,
      },
    ],
  };

  const options = {
    responsive: true,
    cutout: "62%",
    plugins: {
      legend: {
        position: "bottom",
        labels: {
          color: getChartLegendColor(),
          font: { family: "Inter", size: 12 },
          padding: 18,
          usePointStyle: true,
          pointStyleWidth: 8,
        },
      },
      tooltip: {
        callbacks: {
          label: (ctx) => ` ${formatRp(ctx.parsed)}`,
        },
      },
    },
  };

  if (chart) {
    chart.data = data;
    chart.options = options;
    chart.update();
  } else {
    chart = new Chart(ctx, { type: "doughnut", data, options });
  }
}

// ================================
//  ADD TRANSACTION
// ================================
function addTransaction() {
  const name = document.getElementById("itemName").value.trim();
  const amount = parseFloat(document.getElementById("itemAmount").value);
  const category = document.getElementById("itemCategory").value;

  // Validation
  if (!name) {
    showError("Please enter an item name.");
    return;
  }
  if (!amount || amount <= 0) {
    showError("Please enter a valid amount greater than 0.");
    return;
  }

  clearError();

  transactions.push({
    id: Date.now().toString(),
    name,
    amount,
    category,
    timestamp: Date.now(),
  });

  save();
  render();

  // Reset form fields
  document.getElementById("itemName").value = "";
  document.getElementById("itemAmount").value = "";
  document.getElementById("itemName").focus();
}

// ================================
//  DELETE TRANSACTION
// ================================
function deleteTransaction(id) {
  transactions = transactions.filter((t) => t.id !== id);
  save();
  render();
}

// ================================
//  DARK / LIGHT MODE  (optional)
// ================================
function applyTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
  themeIcon.textContent = theme === "dark" ? "🌙" : "☀️";
  localStorage.setItem("spendly_theme", theme);
}

function toggleTheme() {
  const current = document.documentElement.getAttribute("data-theme");
  applyTheme(current === "dark" ? "light" : "dark");

  // Update chart legend color after theme switch
  if (chart) {
    chart.options.plugins.legend.labels.color = getChartLegendColor();
    chart.update();
  }
}

// ================================
//  EVENTS
// ================================
function bindEvents() {
  addBtn.addEventListener("click", addTransaction);

  // Allow Enter key on inputs to submit
  ["itemName", "itemAmount", "itemCategory"].forEach((id) => {
    document.getElementById(id).addEventListener("keydown", (e) => {
      if (e.key === "Enter") addTransaction();
    });
  });

  themeToggle.addEventListener("click", toggleTheme);

  sortSelect.addEventListener("change", renderList);

  budgetInput.addEventListener("input", () => {
    budgetLimit = parseFloat(budgetInput.value) || 0;
    localStorage.setItem("spendly_budget", budgetLimit);
    renderBalance();
    renderBudgetBar();
    renderList(); // re-highlight items
  });
}

// ================================
//  UTILS
// ================================
function save() {
  localStorage.setItem("spendly_tx", JSON.stringify(transactions));
}

function formatRp(amount) {
  return "Rp\u00A0" + Math.round(amount).toLocaleString("id-ID");
}

function escHtml(str) {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function showError(msg) {
  formError.textContent = msg;
}
function clearError() {
  formError.textContent = "";
}

// ================================
//  START
// ================================
init();
