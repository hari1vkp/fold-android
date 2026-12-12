function planDefaults(d) {
  d.accounts ??= [];
  d.goals ??= [];
  d.caps ??= {};
  d.rules ??= [];
  d.transfers ??= [];
}
function plan() {
  modal(
    "Money tools",
    [
      ["wallet", "Accounts", "Cash, bank and UPI balances", "accounts()"],
      [
        "repeat",
        "Recurring expenses",
        "Subscriptions and reminders",
        "rules()",
      ],
      [
        "users-round",
        "Split a bill",
        "Your share and friends’ IOUs",
        "splitBill()",
      ],
      ["chart-pie", "Category budgets", monthName(), "caps()"],
      [
        "arrow-left-right",
        "Compare spending",
        "Monthly and yearly trends",
        "compare()",
      ],
      ["landmark", "Savings goals", "Targets and contributions", "goals()"],
      ["camera", "Scan receipt", "Read a photo offline", "scanReceipt()"],
    ]
      .map(([glyph, label, description, fn], i) =>
        btn(
          `<span class="symbol" style="--c:${palette[[1, 2, 8, 4, 5, 6, 0][i]]}">${icon(glyph)}</span><span class="grow">${label}<small>${description}</small></span>${icon("chevron-right")}`,
          fn,
          "item",
        ),
      )
      .join(""),
  );
}
function accountSelect(id = "account", value = "", label = "Account") {
  return `<label>${label}<select id="${id}"><option value="">Unassigned</option>${db.accounts.map((a) => `<option value="${a.id}" ${a.id === value ? "selected" : ""}>${esc(a.name)}</option>`).join("")}</select></label>`;
}
function expenseSelect(value = 0) {
  return `<label>Category<select id="expenseCat">${indexed
    .filter(({ id }) => !isIncome(id))
    .sort((a, b) => cats[a.id].localeCompare(cats[b.id]))
    .map(
      ({ id }) =>
        `<option value="${id}" ${id === value ? "selected" : ""}>${esc(cats[id])}</option>`,
    )
    .join("")}</select></label>`;
}
function balance(a) {
  let transfers = db.transfers.reduce(
    (v, t) => v + (t.to === a.id ? t.amount : t.from === a.id ? -t.amount : 0),
    0,
  );
  return (
    a.opening +
    transfers +
    sum(db.rows.filter((r) => r.account === a.id)) +
    db.loans
      .filter((l) => l.splitAccount === a.id)
      .reduce((n, l) => n - remaining(l), 0)
  );
}
function accounts() {
  modal(
    "Accounts",
    `<small>Combined balance</small><h1>${money(db.accounts.reduce((s, a) => s + balance(a), 0))}</h1><p>Manual balances. Use the linked bank for UPI payments if both draw from the same funds.</p>` +
      db.accounts
        .map((a, i) =>
          btn(
            `${icon(["banknote", "landmark", "smartphone"][a.type])}<span class="grow">${esc(a.name)}<small>${["Cash", "Bank", "UPI"][a.type]}</small></span>${money(balance(a))}${icon("chevron-right")}`,
            `accountEdit(${i})`,
            "item",
          ),
        )
        .join("") +
      btn("Add account", "accountEdit()", "primary") +
      (db.accounts.length > 1
        ? btn("Transfer between accounts", "transfer()", "link")
        : "") +
      db.transfers
        .map((t, i) =>
          action(
            "arrow-left-right",
            money(t.amount),
            esc(db.accounts.find((a) => a.id === t.from).name) +
              " → " +
              esc(db.accounts.find((a) => a.id === t.to).name) +
              " · " +
              t.date,
            `confirmPlan('transfers',${i})`,
          ),
        )
        .join(""),
  );
}
function accountEdit(i = -1) {
  let a = db.accounts[i] || { name: "", opening: 0, type: 1 };
  modal(
    i < 0 ? "New account" : "Account details",
    `<label>Name<input id="title" maxlength="48" value="${esc(a.name)}" placeholder="e.g. HDFC"></label><label>Type<select id="kindAccount">${["Cash", "Bank", "UPI"].map((s, n) => `<option ${a.type === n ? "selected" : ""}>${s}</option>`).join("")}</select></label><label>Opening balance (₹)<input id="opening" inputmode="decimal" value="${a.opening / 100}"></label>` +
      btn("Save account", `storeAccount(${i})`, "primary") +
      (i >= 0
        ? btn("Delete account", `confirmPlan('accounts',${i})`, "link bad") +
          db.rows
            .filter((r) => r.account === a.id)
            .map(item)
            .join("")
        : ""),
  );
}
function storeAccount(i) {
  const name = $("#title").value.trim(),
    s = $("#opening").value.trim(),
    opening = paise(s.replace(/^-/, ""));
  if (
    !name ||
    (!opening && !/^0(\.0{1,2})?$/.test(s)) ||
    db.accounts.some(
      (a, j) => i !== j && a.name.toLowerCase() === name.toLowerCase(),
    )
  )
    return toast("Check the account name and balance");
  db.accounts[i < 0 ? db.accounts.length : i] = {
    name,
    type: $("#kindAccount").selectedIndex,
    opening: s.startsWith("-") ? -opening : opening,
    id: db.accounts[i]?.id || key(),
  };
  done();
  accounts();
}
function transfer() {
  modal(
    "Transfer",
    accountSelect("from", "", "From") +
      accountSelect("to", "", "To") +
      '<input class="money" id="value" inputmode="decimal" placeholder="₹0">' +
      btn("Save transfer", "saveTransfer()", "primary"),
  );
}
function saveTransfer() {
  const from = $("#from").value,
    to = $("#to").value,
    amount = paise($("#value").value);
  if (!amount || !from || !to || from === to)
    return toast("Choose two different accounts and an amount");
  db.transfers.unshift({ from, to, amount, date: today() });
  done();
  accounts();
}
function confirmPlan(type, i) {
  const a = db[type][i];
  if (
    type === "accounts" &&
    (db.rows.some((r) => r.account === a.id) ||
      db.rules.some((r) => r.account === a.id) ||
      db.loans.some((l) => l.splitAccount === a.id) ||
      db.transfers.some((t) => [t.from, t.to].includes(a.id)))
  )
    return toast("This account is in use");
  modal(
    "Remove this record?",
    btn(
      "Remove",
      `db.${type}.splice(${i},1);done();${type === "transfers" ? "accounts" : type}()`,
      "primary",
    ) + btn("Cancel", "hide()", "link"),
  );
}
function goals() {
  modal(
    "Savings goals",
    "<p>Track money set aside separately from expenses and account balances.</p>" +
      db.goals
        .map((g, i) =>
          btn(
            `<div class="between"><h3>${esc(g.name)}</h3>${Math.floor((g.saved * 100) / g.target)}%</div><div class="track"><i style="width:${Math.min(100, (g.saved * 100) / g.target)}%"></i></div><small>${money(g.saved)} of ${money(g.target)} · ${g.saved >= g.target ? "Goal reached" : money(g.target - g.saved) + " left"}</small>`,
            `goalEdit(${i})`,
            "box",
          ),
        )
        .join("") +
      btn("New goal", "goalEdit()", "primary"),
  );
}
function goalEdit(i = -1) {
  const g = db.goals[i] || { name: "", saved: 0 };
  modal(
    i < 0 ? "New savings goal" : "Update goal",
    `<label>Goal<input id="title" maxlength="48" value="${esc(g.name)}" placeholder="Emergency fund"></label><label>Target (₹)<input id="target" inputmode="decimal" value="${g.target ? g.target / 100 : ""}"></label><label>Total saved (₹)<input id="saved" inputmode="decimal" value="${g.saved / 100}"></label>` +
      (i >= 0
        ? '<label>New contribution (₹)<input id="extra" inputmode="decimal" placeholder="0"></label>'
        : "") +
      btn("Save goal", `storeGoal(${i})`, "primary") +
      (i >= 0
        ? btn("Remove goal", `confirmPlan('goals',${i})`, "link bad")
        : ""),
  );
}
function storeGoal(i) {
  const name = $("#title").value.trim(),
    target = paise($("#target").value),
    s = $("#saved").value,
    e = $("#extra")?.value || "";
  if (
    !name ||
    !target ||
    (!paise(s) && s !== "0") ||
    (e && !paise(e)) ||
    paise(s) + paise(e) >= 1e11
  )
    return toast("Check name and amounts");
  db.goals[i < 0 ? db.goals.length : i] = {
    name,
    target,
    saved: paise(s) + paise(e),
  };
  done();
  goals();
}
function caps() {
  const limits = db.caps[month] || {};
  modal(
    "Category budgets",
    `<p>${monthName()} · Independent of the overall limit</p>` +
      Object.entries(limits)
        .map(([id, n]) => {
          const used = -sum(rows.filter((r) => r.cat === +id));
          return btn(
            `<div class="between"><b>${esc(cats[id])}</b>${money(used)} / ${money(n)}</div><div class="track"><i style="width:${Math.min(100, (100 * used) / n)}%;background:var(${used > n ? "--red" : "--accent"})"></i></div><small>${money(Math.abs(n - used))} ${used > n ? "over" : "left"}</small>`,
            `capEdit(${id})`,
            "box",
          );
        })
        .join("") +
      btn("Set category limit", "capEdit()", "primary"),
  );
}
function capEdit(id = 0) {
  modal(
    "Category limit",
    expenseSelect(id) +
      '<input id="cap" inputmode="decimal" class="money" placeholder="₹0">' +
      btn("Save limit", "storeCap()", "primary") +
      btn("Remove limit", "storeCap(true)", "link bad"),
  );
  $("#expenseCat").onchange = () =>
    ($("#cap").value =
      (db.caps[month]?.[$("#expenseCat").value] || 0) / 100 || "");
  $("#expenseCat").onchange();
}
function storeCap(remove = false) {
  const id = $("#expenseCat").value,
    n = paise($("#cap").value);
  if (!remove && !n) return toast("Enter a limit");
  db.caps[month] ??= {};
  if (remove) delete db.caps[month][id];
  else db.caps[month][id] = n;
  done();
  caps();
}
function compare(yearly = 0) {
  const [y, m] = month.split("-").map(Number);
  const periods = Array.from({ length: 6 }, (_, i) =>
    yearly ? String(y - i) : iso(new Date(y, m - i - 1, 1)).slice(0, 7),
  );
  const points = periods.map((p) => {
    const entries = db.rows.filter((r) => r.date.startsWith(p + "-"));
    return {
      label: yearly ? p : fmt(p + "-01", { month: "short", year: "numeric" }),
      n: -sum(entries.filter((r) => r.amount < 0)),
      count: entries.length,
    };
  });
  const max = Math.max(1, ...points.map((p) => p.n)),
    delta = points[0].n - points[1].n;
  modal(
    "Compare spending",
    tabs(["Monthly", "Yearly"], yearly, "compare") +
      `<p>${points[0].count && points[1].count ? money(Math.abs(delta)) + " " + (delta > 0 ? "more" : delta < 0 ? "less" : "difference") + " vs " + points[1].label : "No comparison available for these two periods."} Totals include recorded expenses only.</p>` +
      points
        .map(
          ({ label, n, count }) =>
            `<div class="between"><b>${label}</b>${count ? money(n) : "No entries"}</div><div class="track"><i style="width:${(100 * n) / max}%"></i></div>`,
        )
        .join(""),
  );
}
function splitBill() {
  modal(
    "Split a bill",
    '<p>You paid the full bill. Only your share counts as spending. Friends’ shares become IOUs.</p><input id="bill" class="money" placeholder="₹0" inputmode="decimal"><input id="title" maxlength="60" placeholder="What was it for?"><label>Friends, one per line<textarea id="friends" placeholder="Aman&#10;Priya"></textarea></label><small id="shares"></small>' +
      expenseSelect() +
      accountSelect() +
      btn("Save equal split", "storeSplit()", "primary"),
  );
  $("#friends").oninput = $("#bill").oninput = () => {
    if (!$("#bill")) return;
    const n = paise($("#bill").value),
      count = people().length + 1;
    $("#shares").textContent =
      `${count} people · ${money(Math.floor(n / count))} per friend · You ${money(Math.floor(n / count) + (n % count))}`;
  };
}
const people = () =>
  $("#friends")
    .value.split("\n")
    .map((s) => s.trim())
    .filter(Boolean);
function storeSplit() {
  const amount = paise($("#bill").value),
    friends = people(),
    mine = Math.floor(amount / (friends.length + 1)),
    name = $("#title").value.trim(),
    account = $("#account").value;
  if (
    !name ||
    !mine ||
    !friends.length ||
    friends.some((s) => s.length > 60) ||
    new Set(friends.map((s) => s.toLowerCase())).size !== friends.length
  )
    return toast("Check bill and distinct friend names");
  db.rows.unshift({
    id: key(),
    date: today(),
    account,
    name,
    amount: -(mine + (amount % (friends.length + 1))),
    cat: +$("#expenseCat").value,
    note: "Split bill · " + money(amount),
  });
  for (const person of friends)
    db.loans.unshift({
      id: key(),
      person,
      amount: mine,
      owed: true,
      date: today(),
      due: "",
      reason: name,
      payments: [],
      splitAccount: account,
    });
  month = today().slice(0, 7);
  done();
  toast("Saved your share and " + friends.length + " IOUs");
}
function advance(rule) {
  const d = new Date(rule.next + "T12:00");
  if (rule.period === "Weekly") d.setDate(d.getDate() + 7);
  else {
    d.setDate(1);
    d.setMonth(d.getMonth() + (rule.period === "Monthly" ? 1 : 12));
    d.setDate(
      Math.min(
        rule.day,
        new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(),
      ),
    );
  }
  return iso(d);
}
function processRules() {
  let added = 0;
  for (const r of db.rules) {
    if (r.paused) continue;
    while (r.next <= today() && r.next >= r.start && added < 500) {
      db.rows.unshift({
        id: key(),
        amount: -r.amount,
        cat: r.cat,
        name: r.name,
        account: r.account,
        date: r.next,
        note: "Recurring · " + r.period,
      });
      r.next = advance(r);
      added++;
    }
  }
  if (added) save();
  return added;
}
function rules() {
  modal(
    "Recurring expenses",
    "<p>Fold records due expenses when you open the app. No money is moved. Pause a schedule to skip future entries.</p>" +
      db.rules
        .map((r, i) =>
          action(
            "repeat",
            esc(r.name) + " · " + money(r.amount),
            r.period + " · " + (r.paused ? "Paused" : "Next " + r.next),
            `ruleEdit(${i})`,
          ),
        )
        .join("") +
      btn("Add recurring expense", "ruleEdit()", "primary") +
      (window.Phone && db === real
        ? btn(
            Phone.alerts() ? "Disable reminders" : "Enable reminders",
            "Phone.remind()",
            "link",
          )
        : ""),
  );
}
function ruleEdit(i = -1) {
  const r = db.rules[i] || {
    name: "",
    next: today(),
    period: "Monthly",
    cat: 16,
  };
  modal(
    "Recurring expense",
    `<input id="title" placeholder="Subscription or expense" maxlength="60" value="${esc(r.name)}"><input class="money" id="value" inputmode="decimal" placeholder="₹0" value="${r.amount ? r.amount / 100 : ""}"><label>Frequency<select id="period">${["Weekly", "Monthly", "Yearly"].map((s) => `<option ${s === r.period ? "selected" : ""}>${s}</option>`).join("")}</select></label><label>Next charge<input type="date" id="next" value="${r.next}"></label>${expenseSelect(r.cat)}${accountSelect("account", r.account)}<label class="row"><input id="paused" type="checkbox" ${r.paused ? "checked" : ""}>Paused</label>` +
      btn("Save schedule", `storeRule(${i})`, "primary") +
      (i >= 0
        ? btn("Delete schedule", `confirmPlan('rules',${i})`, "bad")
        : ""),
  );
}
function storeRule(i) {
  const next = $("#next").value,
    amount = paise($("#value").value),
    name = $("#title").value.trim(),
    paused = $("#paused").checked;
  if (
    !amount ||
    !name ||
    !next ||
    next.length !== 10 ||
    (!paused && next < today())
  )
    return toast("Enter a name, amount and next date from today");
  const previous = db.rules[i];
  db.rules[i < 0 ? db.rules.length : i] = {
    next,
    start: next,
    day: previous?.next === next ? previous.day : +next.slice(-2),
    name,
    amount,
    paused,
    period: $("#period").value,
    account: $("#account").value,
    cat: +$("#expenseCat").value,
  };
  processRules();
  done();
  rules();
}
function resumeFold() {
  if (db === real && $("#shade").hidden && processRules()) {
    render();
    toast("Recurring expenses recorded");
  }
}

function planCard() {
  const next = db.rules
    .filter((r) => !r.paused)
    .sort((a, b) => a.next.localeCompare(b.next))[0];
  const items = [];
  if (db.accounts.length)
    items.push(
      btn(
        "<small>Accounts</small><b>" +
          money(db.accounts.reduce((v, a) => v + balance(a), 0)) +
          "</b>",
        "accounts()",
      ),
    );
  if (next)
    items.push(
      btn(
        "<small>Next · " +
          fmt(next.next) +
          "</small><b>" +
          esc(next.name) +
          "</b>",
        "rules()",
      ),
    );
  if (db.goals.length)
    items.push(
      btn(
        "<small>Saved</small><b>" +
          money(db.goals.reduce((v, g) => v + g.saved, 0)) +
          "</b>",
        "goals()",
      ),
    );
  return items.length
    ? '<div class="pair planCard">' + items.join("") + "</div>"
    : "";
}
