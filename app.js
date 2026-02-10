/***********************
 * 1) SUPABASE SETUP
 ***********************/
const SUPABASE_URL = "https://hccyikmrqtkkgmihhzcl.supabase.co";
const SUPABASE_KEY = "sb_publishable_rtaQZ_KrOOdA2912NwMz2A_1gkfTSvh";

// IMPORTANT: we use "sb" NOT "supabase" to avoid global collision
const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

/***********************
 * 2) DOM
 ***********************/
const loginCard = document.getElementById("loginCard");
const appWrap = document.getElementById("appWrap");
const loginForm = document.getElementById("loginForm");
const logoutBtn = document.getElementById("logoutBtn");

const form = document.getElementById("expenseForm");
const descEl = document.getElementById("desc");
const amountEl = document.getElementById("amount");
const dateEl = document.getElementById("date");

const todayPill = document.getElementById("todayPill");
const todayTotalEl = document.getElementById("todayTotal");
const weekTotalEl = document.getElementById("weekTotal");
const monthTotalEl = document.getElementById("monthTotal");

const listEl = document.getElementById("expenseList");
const emptyStateEl = document.getElementById("emptyState");
const clearAllBtn = document.getElementById("clearAllBtn");

/***********************
 * 3) STATE
 ***********************/
let expenses = [];
let currentUser = null;

/***********************
 * 4) UTILITIES
 ***********************/
function formatMoney(n) {
  return Number(n || 0).toLocaleString(undefined, {
    style: "currency",
    currency: "USD",
  });
}

function todayISO() {
  const d = new Date();
  const tz = d.getTimezoneOffset() * 60000;
  return new Date(d - tz).toISOString().slice(0, 10);
}

function startOfWeekISO(dateISO) {
  const d = new Date(dateISO + "T00:00:00");
  const day = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - day);
  return d.toISOString().slice(0, 10);
}

function startOfMonthISO(dateISO) {
  const d = new Date(dateISO + "T00:00:00");
  d.setDate(1);
  return d.toISOString().slice(0, 10);
}

function showAuthedUI(isAuthed) {
  loginCard.style.display = isAuthed ? "none" : "block";
  appWrap.style.display = isAuthed ? "block" : "none";
}

/***********************
 * 5) DATABASE
 ***********************/
async function loadFromSupabase() {
  if (!currentUser) return;

  const { data, error } = await sb
    .from("expenses")
    .select("*")
    .eq("user_id", currentUser.id)
    .order("created_at", { ascending: false });

  if (error) {
    alert(error.message);
    return;
  }

  expenses = data || [];
  render();
}

async function addExpense({ description, amount, date }) {
  if (!currentUser) return alert("Login first");

  const { error } = await sb.from("expenses").insert([
    {
      user_id: currentUser.id,
      description,
      amount: Number(amount),
      date,
    },
  ]);

  if (!error) loadFromSupabase();
}

async function deleteExpense(id) {
  await sb.from("expenses").delete().eq("id", id);
  loadFromSupabase();
}

async function clearAll() {
  if (!confirm("Clear all expenses?")) return;
  await sb.from("expenses").delete().eq("user_id", currentUser.id);
  loadFromSupabase();
}

/***********************
 * 6) RENDER
 ***********************/
function computeTotals() {
  const t = todayISO();
  const w = startOfWeekISO(t);
  const m = startOfMonthISO(t);

  let today = 0, week = 0, month = 0;

  for (const e of expenses) {
    const amt = Number(e.amount);
    const d = String(e.date).slice(0, 10);
    if (d === t) today += amt;
    if (d >= w && d <= t) week += amt;
    if (d >= m && d <= t) month += amt;
  }

  return { today, week, month };
}

function render() {
  const totals = computeTotals();

  todayTotalEl.textContent = formatMoney(totals.today);
  weekTotalEl.textContent = formatMoney(totals.week);
  monthTotalEl.textContent = formatMoney(totals.month);

  listEl.innerHTML = "";
  emptyStateEl.style.display = expenses.length ? "none" : "block";

  for (const e of expenses) {
    const li = document.createElement("li");
    li.className = "item";

    li.innerHTML = `
      <div>
        <p class="item-title">${e.description}</p>
        <p class="item-meta">${e.date}</p>
      </div>
      <div>
        <div class="item-amount">${formatMoney(e.amount)}</div>
        <button class="icon-btn">Delete</button>
      </div>
    `;

    li.querySelector("button").onclick = () => deleteExpense(e.id);
    listEl.appendChild(li);
  }
}

/***********************
 * 7) AUTH
 ***********************/
async function refreshSession() {
  const { data } = await sb.auth.getSession();
  currentUser = data.session?.user || null;

  showAuthedUI(!!currentUser);

  if (currentUser) loadFromSupabase();
}

loginForm.addEventListener("submit", async e => {
  e.preventDefault();

  const email = document.getElementById("email").value.trim();

  const { error } = await sb.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: window.location.origin },
  });

  if (error) alert(error.message);
  else alert("Check your email!");
});

logoutBtn.addEventListener("click", async () => {
  await sb.auth.signOut();
  currentUser = null;
  expenses = [];
  render();
  showAuthedUI(false);
});

sb.auth.onAuthStateChange(() => refreshSession());

/***********************
 * 8) INIT
 ***********************/
(function init() {
  dateEl.value = todayISO();

  todayPill.textContent = new Date().toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  showAuthedUI(false);
  render();
  refreshSession();
})();

form.addEventListener("submit", async e => {
  e.preventDefault();

  await addExpense({
    description: descEl.value,
    amount: amountEl.value,
    date: dateEl.value,
  });

  descEl.value = "";
  amountEl.value = "";
  dateEl.value = todayISO();
});

clearAllBtn.addEventListener("click", clearAll);
