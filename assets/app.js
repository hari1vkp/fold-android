const $ = (s) => document.querySelector(s),
  esc = (s) =>
    String(s ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;");
const icon = (k) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[
    k
  ]
    .map(
      ([tag, a]) =>
        "<" +
        tag +
        " " +
        Object.entries(a)
          .map(([k, v]) => k + '="' + v + '"')
          .join(" ") +
        "/>",
    )
    .join("")}</svg>`;
const cats = [
  "Food",
  "Travel",
  "Shopping",
  "Groceries",
  "Bills",
  "Leisure",
  "Health",
  "Other",
  "Salary",
  "Gifts",
  "Other income",
];
const art = [
  "utensils",
  "car-front",
  "shopping-bag",
  "shopping-cart",
  "receipt-text",
  "popcorn",
  "heart-pulse",
  "ellipsis",
  "briefcase-business",
  "gift",
  "banknote",
];
const colors = [];
const symbol = (i) =>
  `<span class="symbol" style="--c:${colors[i]};--filter:${inkFor(colors[i])}">${icon(art[i])}</span>`;
const btn = (text, fn, cls = "", label = "") =>
  `<button class="${cls}" onclick="${fn}" ${label ? 'aria-label="' + label + '"' : ""}>${text}</button>`;
const round = (i, fn, label) => btn(icon(i), fn, "circle", label);
const pad = (n) => String(n).padStart(2, "0"),
  iso = (d) =>
    d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()),
  today = () => iso(new Date());
const fmt = (date, options = { day: "numeric", month: "short" }) =>
  new Date(date + "T12:00").toLocaleDateString("en-IN", options);
const money = (n) =>
  (n < 0 ? "−" : "") +
  "₹" +
  (Math.abs(n) / 100).toLocaleString("en-IN", {
    minimumFractionDigits: n % 100 ? 2 : 0,
  });
const key = () => Date.now() + "-" + Math.random().toString(36).slice(2);
let db = JSON.parse(
    localStorage.fold || '{"rows":[],"limits":{},"light":false}',
  ),
  real = db,
  month = today().slice(0, 7),
  tab = 0,
  filter = 0,
  query = "",
  rows,
  spent,
  income,
  limit,
  timer;
function save() {
  if (db === real)
    try {
      localStorage.fold = JSON.stringify(db);
    } catch {
      db = real = JSON.parse(
        localStorage.fold || '{"rows":[],"limits":{},"light":false}',
      );
      hide();
      render();
      toast("Storage full. Changes were not saved.");
      throw Error("No storage");
    }
  syncDevice();
}
function toast(s) {
  let el = $("output");
  el.textContent = s;
  el.hidden = false;
  clearTimeout(timer);
  timer = setTimeout(() => (el.hidden = true), 3100);
}
function modal(title, body) {
  $("output").hidden = true;
  $("#shade").hidden = false;
  $("#sheet").innerHTML =
    `<div class="between"><h2>${title}</h2>${round("x", "hide()", "Close")}</div>` +
    body;
  $("#sheet").scrollTop = 0;
}
function hide() {
  $("#picker").hidden = true;
  $("#shade").hidden = true;
  $("#sheet").innerHTML = "";
}
$("#shade").onclick = (e) => {
  if (e.target.id === "shade") hide();
};
function goBack() {
  if ($("#colourEditor").open) {
    $("#colourEditor").close();
    return true;
  }
  if (!$("#picker").hidden) {
    closeCats();
    return true;
  }
  if (!$("#shade").hidden) hide();
  else if (tab) go(0);
  else return false;
  return true;
}
function go(i) {
  tab = i;
  filter = 0;
  query = "";
  hide();
  render();
  scrollTo(0, 0);
}
const monthName = () => fmt(month + "-01", { month: "long", year: "numeric" });
const pick = () => btn(monthName() + icon("chevron-down"), "months()", "tiny");
function months(y = +month.slice(0, 4)) {
  modal(
    "Choose month",
    `<div class="between">${round("chevron-left", "months(" + (y - 1) + ")", "Previous year")}<h2>${y}</h2>${round("chevron-right", "months(" + (y + 1) + ")", "Next year")}</div><div class="grid" style="margin-top:20px">${Array.from(
      { length: 12 },
      (_, i) => {
        let m = y + "-" + pad(i + 1);
        return btn(
          fmt(m + "-01", { month: "short" }),
          `month='${m}';go(tab)`,
          month === m ? "on" : "soft",
        );
      },
    ).join("")}</div>` +
      btn("Current month", "month=today().slice(0,7);go(tab)", "primary"),
  );
}
const sum = (arr) => arr.reduce((n, r) => n + r.amount, 0);
function render() {
  planDefaults(db);
  setupCategories();
  document.body.classList.toggle("light", db.light);
  window.Phone?.theme(db.light);
  rows = db.rows
    .filter((r) => r.date.startsWith(month))
    .sort((a, b) => b.date.localeCompare(a.date));
  spent = -sum(rows.filter((r) => r.amount < 0));
  income = sum(rows.filter((r) => r.amount > 0));
  limit = db.limits[month] || 0;
  let titles = ["Home", "Activity", "Add", "Insights", "IOUs"];
  $("nav").innerHTML = titles
    .map((s, i) =>
      btn(
        icon(
          ["house", "arrow-left-right", "plus", "chart-pie", "users-round"][i],
        ) + (i === 2 ? "" : s),
        i === 2 ? (tab === 4 ? "loanEdit()" : "edit()") : "go(" + i + ")",
        i === 2 ? "add" : i === tab ? "active" : "",
        s,
      ),
    )
    .join("");
  $("main").innerHTML =
    (db !== real
      ? btn("Sample ledger · Exit preview", "db=real;go(0)", "sampleExit")
      : "") +
    `<header><h1>${tab ? titles[tab] : '<svg viewBox="0 0 62 56" fill="currentColor"><path d="M0 56V14L14 0H62L47 15H16V41Z"/><path opacity=".65" d="M16 41L32 25H52L36 41Z"/></svg>Fold'}</h1><div class="row">${tab === 4 ? round("settings-2", "settings()", "Settings") : tab ? pick() : round("layout-grid", "plan()", "Money tools") + round("download", "imports()", "Import expenses") + round("settings-2", "settings()", "Settings")}</div></header>` +
    [home, activity, null, insights, loans][tab]();
  if (tab === 1) list();
}
function home() {
  let net = income - spent;
  return (
    `<div class="hero">${pick()}<div style="font-size:13px;margin:5px 0 3px">Monthly balance</div><div class="amount" style="font-size:min(${Math.min(10, 105 / money(net).length)}vw,46px)">${money(net)}</div><div class="pair">${["Income", "Expenses"].map((v, i) => `<div class="metric"><span>${icon(i ? "arrow-up-right" : "arrow-down-left")}${v}</span><b>${money(i ? spent : income)}</b></div>`).join("")}</div></div>` +
    progress() +
    planCard() +
    spendingStrip() +
    `<div class="between title"><h2>IOUs</h2>${btn("All months" + icon("chevron-right"), "openLoans()", "link")}</div>` +
    loanSummary() +
    `<div class="between title"><h2>Recent transactions</h2>${rows.length ? btn("View all" + icon("chevron-right"), "go(1)", "link") : ""}</div>` +
    (rows.length ? rows.slice(0, 6).map(item).join("") : empty())
  );
}
function progress() {
  return btn(
    `<div class="between"><h3>Monthly budget</h3><span class="row">${limit ? Math.round((100 * spent) / limit) + "% used" : "Set budget"}${icon("chevron-right")}</span></div>${limit ? `<div class="track"><i style="width:${Math.min(100, (100 * spent) / limit)}%;${spent > limit ? "background:var(--red)" : ""}"></i></div><div class="between"><small>${money(spent)} of ${money(limit)}</small><small class="${spent > limit ? "bad" : ""}">${money(Math.abs(limit - spent))} ${spent > limit ? "over" : "left"}</small></div>` : ""}`,
    "setLimit()",
    "box",
  );
}
function empty() {
  return `<div class="empty"><h3>No entries for ${monthName()}</h3><p>Add a transaction with + or bring in your history.</p>${btn(icon("download") + "Import expenses", "imports()", "soft")}${db === real && !db.rows.length ? btn("Explore with sample data", "sample()", "link") : ""}</div>`;
}
function item(r) {
  return btn(
    `${symbol(r.cat)}<span class="grow"><b>${esc(r.name)}</b><small>${esc(cats[r.cat])} · ${r.date === today() ? "Today" : fmt(r.date)}</small></span><b class="${r.amount > 0 ? "pos" : ""}">${r.amount > 0 ? "+" : ""}${money(r.amount)}</b>`,
    `edit('${r.id}')`,
    "item",
  );
}
function tabs(names, active, fn) {
  return (
    '<div class="tabs">' +
    names
      .map((s, i) => btn(s, fn + "(" + i + ")", active === i ? "on" : ""))
      .join("") +
    "</div>"
  );
}
function activity() {
  return `<input placeholder="Search transactions" aria-label="Search" value="${esc(query)}" oninput="query=this.value;list()">${tabs(["All", "Expenses", "Income"], filter, "choose")}<div id="results"></div>`;
}
function choose(i) {
  filter = i;
  render();
}
function list() {
  let result = rows.filter(
    (r) =>
      (!filter || (filter === 1 ? r.amount < 0 : r.amount > 0)) &&
      (r.name + " " + cats[r.cat] + " " + r.note)
        .toLowerCase()
        .includes(query.toLowerCase()),
  );
  $("#results").innerHTML = result.length
    ? result.map(item).join("")
    : rows.length
      ? "<p>No matching transactions</p>"
      : empty();
}
function groups() {
  return cats

    .map((c, i) => ({
      i,
      n: -sum(rows.filter((r) => r.cat === i && r.amount < 0)),
    }))
    .filter((g) => g.n)
    .sort((a, b) => b.n - a.n);
}
function breakdown() {
  return groups()
    .map(({ i, n }) =>
      btn(
        `${symbol(i)}<span class="grow">${esc(cats[i])}<small>${esc(share(n))} of expenses</small></span>${money(n)}${icon("chevron-right")}`,
        `category(${i})`,
        "item",
      ),
    )
    .join("");
}
function category(i) {
  modal(
    esc(cats[i]),
    btn(icon("palette") + "Change colour", `editColour(${i})`, "link") +
      (i === 7 ? otherAction() : "") +
      rows
        .filter((r) => r.cat === i)
        .map(item)
        .join(""),
  );
}
function share(n) {
  return n * 1000 < spent ? "<0.1%" : +((n * 100) / spent).toFixed(1) + "%";
}
function ringCenter(g) {
  if (!g)
    return `<small>Total spent</small><strong>${money(spent)}</strong><small>Tap a slice</small>`;
  return btn(
    `<b>${esc(cats[g.i])}</b><strong>${money(g.n)}</strong><small>${esc(share(g.n))} of spending</small><span class="link">View expenses ${icon("chevron-right")}</span>`,
    `category(${g.i})`,
    "viewExpenses",
  );
}
function spendingRing() {
  let total = 0;
  const point = (value) => {
    const angle = (value / spent) * 2 * Math.PI;
    return [128 + 98 * Math.sin(angle), 128 - 98 * Math.cos(angle)].join(" ");
  };
  const dividers = [];
  const slices = groups()
    .map(({ i, n }) => {
      const start = point(total);
      if (n !== spent && n / spent > 0.005)
        dividers.push(
          `<path transform="rotate(${(total * 360) / spent} 128 128)" d="M128 9V51" stroke="var(--bg)" stroke-width="1.6" pointer-events="none"/>`,
        );
      total += n;
      const arc =
        n === spent
          ? "M128 30 A98 98 0 1 1 128 226 A98 98 0 1 1 128 30"
          : `M${start} A98 98 0 ${n > spent / 2 ? 1 : 0} 1 ${point(total)}`;
      return `<g role="button" tabindex="0" aria-pressed="false" aria-label="${esc(cats[i] + ", " + money(n) + ", " + share(n))}" data-id="${i}" onclick="selectSlice(${i})" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();selectSlice(${i})}"><path class="sliceFocus" d="${arc}" stroke="none" stroke-width="46" pointer-events="none"/><path d="${arc}" stroke="${colors[i]}" class="band"/><path d="${arc}" stroke="transparent" stroke-width="48"/></g>`;
    })
    .join("");
  return `<div class="ring"><svg viewBox="0 0 256 256" role="group" aria-label="Expenses by category">${slices}${dividers.join("")}</svg><div class="ringCenter" aria-live="polite">${ringCenter()}</div></div><div class="ringControls">${round("chevron-left", "stepSlice(-1)", "Previous category")}<div id="sliceLabel">Explore categories</div>${round("chevron-right", "stepSlice(1)", "Next category")}</div>`;
}
function selectSlice(id) {
  const ring = $(".ring");
  const g = groups().find(
    (g) => g.i === id && String(id) !== ring.dataset.selected,
  );
  ring.dataset.selected = g ? String(id) : "";
  ring
    .querySelectorAll("g")
    .forEach((node) =>
      node.setAttribute(
        "aria-pressed",
        node.dataset.id === ring.dataset.selected,
      ),
    );
  $(".ringCenter").innerHTML = ringCenter(g);
  $("#sliceLabel").innerHTML = g
    ? btn("Show total", "selectSlice(null)", "link") + colourButton(g.i)
    : "Explore categories";
}
function stepSlice(delta) {
  const data = groups();
  const index = data.findIndex(
    (g) => String(g.i) === $(".ring").dataset.selected,
  );
  const next =
    index < 0
      ? delta > 0
        ? 0
        : data.length - 1
      : (index + delta + data.length) % data.length;
  selectSlice(data[next].i);
}
function insights() {
  return (
    budget() +
    `<div class="between">${btn("Compare periods", "compare()", "link")}${btn("Category budgets", "caps()", "link")}</div>` +
    (rows.some((r) => r.cat === 7) ? otherAction() : "") +
    (!spent
      ? "<p>Expense categories will appear here when you record spending.</p>" +
        btn("Add expense", "edit()", "primary")
      : `${spendingRing()}<div class="between title"><h2>Spending by category</h2>${btn(icon("palette") + "Colours", "openCats(true)", "link")}</div>${breakdown()}`)
  );
}
function budget() {
  let days = new Date(+month.slice(0, 4), +month.slice(5), 0).getDate(),
    left =
      month === today().slice(0, 7)
        ? days - new Date().getDate() + 1
        : month > today().slice(0, 7)
          ? days
          : 0;
  return (
    progress() +
    (limit && left
      ? `<p>${money(Math.floor(Math.max(0, limit - spent) / left))} available per day for ${left} days.</p>`
      : "")
  );
}
function setLimit() {
  modal(
    "Monthly budget",
    `<p>Spending limit for ${monthName()}</p><input id="limit" class="money" inputmode="decimal" placeholder="₹0" value="${limit ? limit / 100 : ""}">` +
      btn("Save budget", "saveLimit()", "primary") +
      (limit
        ? btn("Remove limit", "delete db.limits[month];done()", "link")
        : ""),
  );
}
function paise(s) {
  let v = s.trim().replaceAll(",", "");
  return /^\d{1,9}(\.\d{1,2})?$/.test(v) ? Math.round(Number(v) * 100) : 0;
}
function saveLimit() {
  let v = paise($("#limit").value);
  if (!v) return toast("Enter a positive amount");
  db.limits[month] = v;
  done();
}
function done() {
  save();
  hide();
  render();
}

let draft;
function edit(id) {
  categoryPinned = false;
  draft = {
    ...(db.rows.find((r) => r.id === id) || {
      date: month === today().slice(0, 7) ? today() : month + "-01",
      cat: 0,
      name: "",
      note: "",
    }),
  };
  modal(
    id ? "Edit transaction" : "Add transaction",
    `<div id="types"></div><input aria-label="Amount in rupees" class="money" id="amt" inputmode="decimal" placeholder="₹0" value="${id ? Math.abs(draft.amount) / 100 : ""}"><input id="name" oninput="suggestEntry()" placeholder="Merchant or description" maxlength="100" value="${esc(draft.name)}"><div id="categories" style="margin-top:12px"></div><label>Date<input type="date" id="date" value="${draft.date}"></label>${db.accounts.length ? accountSelect("account", draft.account) : ""}<input id="note" maxlength="300" placeholder="Note (optional)" value="${esc(draft.note)}">${btn(id ? "Save changes" : "Save transaction", "commit()", "primary")}${id ? btn(icon("trash-2") + "Delete transaction", "removeEntry()", "link bad") : btn("Import from SMS or file", "imports()", "link")}`,
  );
  if (!id) {
    $("#sheet h2").insertAdjacentHTML(
      "afterend",
      btn("Bulk expenses", "bulk(true)", "link bulkLink"),
    );
  }
  selectCat(draft.cat);
  suggestEntry();
}
function setType(i) {
  if ($(".bulkLink")) $(".bulkLink").hidden = !!i;
  if (isIncome(draft.cat) !== !!i) {
    categoryPinned = false;
    selectCat(i ? 8 : 0);
    suggestEntry();
  }
}
function commit() {
  let v = paise($("#amt").value),
    date = $("#date").value;
  if (!v || !date || date.length !== 10)
    return toast("Check the amount and date");
  let next = {
    ...draft,
    amount: v * (isIncome(draft.cat) ? 1 : -1),
    date,
    name: $("#name").value.trim() || cats[draft.cat],
    note: $("#note").value.trim(),
    account: $("#account")?.value || "",
  };
  if (draft.id) db.rows[db.rows.findIndex((r) => r.id === draft.id)] = next;
  else db.rows.unshift({ ...next, id: key() });
  month = date.slice(0, 7);
  filter = 0;
  query = "";
  done();
  toast("Transaction saved");
}
function removeEntry() {
  modal(
    "Delete transaction?",
    `<p>${esc(draft.name)} · ${money(draft.amount)}</p>` +
      btn(
        "Delete",
        "db.rows=db.rows.filter(r=>r.id!==draft.id);done()",
        "primary",
      ) +
      btn("Cancel", "hide()", "link"),
  );
}
function settings() {
  modal(
    "Settings",
    `<h3>Appearance</h3>${tabs(["Dark", "White"], +db.light, "theme")}${action("layout-grid", "Money tools", "Accounts, schedules, splits and goals", "plan()")}${db === real ? deviceActions() : ""}${db === real ? action("cloud", "Google Drive backup", "Save or restore your full ledger", "drive()") : ""}${action("tag", "Categories", "Colours, favourites and custom categories", "openCats(true)")}${action("tag", "Review Other", "Find matches across all months", "reviewOther(true)")}${action("download", "Import transactions", "Bank SMS, CSV or Excel", "imports()")}${action("receipt-text", "Export all transactions", db.rows.length + " entries · CSV", "csvExport()")}${action("users-round", "Export IOUs", "Original amounts and repayments · CSV", "exportLoans()")}<p>Fold stores your INR ledger on this device. Export a copy before uninstalling or clearing app data.</p>${db === real ? btn("Explore with sample data", "sample()", "soft") : btn("Exit preview", "db=real;go(0)", "soft")}`,
  );
}
function action(i, s, info, f) {
  return btn(
    icon(i) +
      `<span class="grow">${s}<small>${info}</small></span>` +
      icon("chevron-right"),
    f,
    "item",
  );
}
function theme(i) {
  db.light = !!i;
  save();
  render();
  settings();
}
function csvExport() {
  if (!db.rows.length) return toast("No transactions to export");
  let csv = Papa.unparse(
    db.rows.map((r) => ({
      Date: r.date,
      Description: r.name,
      Amount: r.amount / 100,
      Type: r.amount < 0 ? "Expense" : "Income",
      Category: cats[r.cat],
      Note: r.note,
      Account: db.accounts.find((a) => a.id === r.account)?.name || "",
    })),
    { escapeFormulae: /^[=+@\t\r]|^-(?!\d)/ },
  );
  downloadCsv(csv);
}
function downloadCsv(csv) {
  if (window.Phone) return Phone.save("\ufeff" + csv);
  let a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([csv]));
  a.download = "Fold.csv";
  a.click();
}
function sample() {
  month = today().slice(0, 7);
  db = {
    light: real.light,
    loans: [
      {
        id: key(),
        owed: false,
        person: "Aman",
        amount: 120000,
        payments: [],
        date: today(),
        due: today(),
      },
      {
        id: key(),
        owed: true,
        person: "Priya",
        amount: 350000,
        payments: [{ amount: 50000, date: today() }],
        date: today(),
        due: "",
      },
    ],
    limits: { [month]: 4000000 },
    rows: [
      ["Swiggy", 0, -485],
      ["Uber", 1, -245],
      ["Gym membership", 11, -1899],
      ["BigBasket", 3, -1380],
      ["Netflix", 16, -649],
      ["Electricity", 4, -2150],
      ["Rent", 12, -17500],
      ["Salary", 8, 78000],
    ].map(([name, cat, n], i) => ({
      name,
      cat,
      amount: n * 100,
      id: key(),
      note: "",
      date:
        month +
        "-" +
        pad(Math.max(1, new Date().getDate() - Math.floor(i / 2))),
    })),
  };
  go(0);
}
planDefaults(db);
processRules();
render();
syncDevice();
