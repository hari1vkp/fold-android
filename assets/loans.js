let loanFilter = 0,
  loanDraft;
const remaining = (l) => l.amount - sum(l.payments);
const outstanding = (owed) =>
  db.loans.filter((l) => l.owed === owed && remaining(l) > 0);
const totalDue = (owed) =>
  outstanding(owed).reduce((n, l) => n + remaining(l), 0);
const direction = (owed) => (owed ? "They owe me" : "I owe");
function dueLabel(l) {
  if (!remaining(l)) return "Settled";
  if (!l.due) return "No due date";
  if (l.due === today()) return "Due today";
  return (
    (l.due < today() ? "Overdue · " : "Due ") +
    fmt(l.due, { day: "numeric", month: "short", year: "numeric" })
  );
}
function loanStatus(owed) {
  const open = outstanding(owed);
  const overdue = open.filter((l) => l.due && l.due < today()).length;
  const due = open.filter((l) => l.due === today()).length;
  return overdue
    ? overdue + " overdue"
    : due
      ? due + " due today"
      : open.length + " open";
}
function loanSummary() {
  return (
    '<div class="pair loans">' +
    [false, true]
      .map((owed) =>
        btn(
          `<span class="tiny">${icon(owed ? "arrow-down-left" : "arrow-up-right")}${direction(owed)}</span><strong>${money(totalDue(owed))}</strong><small>${loanStatus(owed)}</small>`,
          `openLoans(${owed ? 2 : 1})`,
          owed ? "pos" : "bad",
        ),
      )
      .join("") +
    "</div>"
  );
}
function openLoans(i = 0) {
  loanFilter = i;
  go(4);
}
function loans() {
  const active = db.loans.filter((l) => remaining(l) > 0);
  const overdue = active.filter((l) => l.due && l.due < today()).length;
  let data = db.loans.filter((l) =>
    loanFilter === 3
      ? !remaining(l)
      : remaining(l) > 0 && (!loanFilter || l.owed === (loanFilter === 2)),
  );
  data.sort((a, b) => (a.due || "9999").localeCompare(b.due || "9999"));
  return (
    loanSummary() +
    `<small>All months · Excluded from income and spending</small>${btn(icon("plus") + "New IOU", "loanEdit()", "primary")}<div class="between title"><h2>Balances</h2>${overdue ? '<small class="bad">' + overdue + " overdue</small>" : ""}</div>` +
    tabs(["Open", "I owe", "They owe", "Settled"], loanFilter, "openLoans") +
    (data
      .map((l) =>
        btn(
          `<span class="circle">${esc(l.person[0].toUpperCase())}</span><span class="grow"><b>${esc(l.person)}</b><small class="${remaining(l) && l.due && l.due < today() ? "bad" : ""}">${dueLabel(l)}</small></span><span class="right"><b class="${l.owed ? "pos" : "bad"}">${money(remaining(l) || l.amount)}</b><small>${direction(l.owed)}</small></span>`,
          `detail('${l.id}')`,
          "item",
        ),
      )
      .join("") ||
      '<p class="empty">No ' +
        ["open IOUs", "money owed by you", "money owed to you", "settled IOUs"][
          loanFilter
        ] +
        ".</p>")
  );
}
function loanEdit(id) {
  loanDraft = {
    ...(db.loans.find((l) => l.id === id) || {
      owed: loanFilter === 2,
      date: today(),
      payments: [],
    }),
  };
  let l = loanDraft;
  modal(
    id ? "Edit IOU" : "New IOU",
    `<div id="directions"></div><input class="money" id="principal" inputmode="decimal" placeholder="₹0" aria-label="Original amount" value="${l.amount ? l.amount / 100 : ""}"><label>Person<input id="person" placeholder="Name" maxlength="60" value="${esc(l.person)}"></label><label>What for?<input id="reason" placeholder="Optional note" maxlength="160" value="${esc(l.reason)}"></label><label>Start date<input type="date" id="start" value="${l.date}" max="${today()}"></label><label>Due date (optional)<input type="date" id="due" value="${l.due || ""}"></label>${btn(id ? "Save changes" : "Save IOU", "saveLoan()", "primary")}`,
  );
  changeDirection(+l.owed);
  if (l.splitAccount)
    $("#directions").innerHTML =
      "<p>They owe me · Repayments return to the original account.</p>";
}
function changeDirection(i) {
  loanDraft.owed = !!i;
  $("#directions").innerHTML = tabs(
    ["I owe", "They owe me"],
    i,
    "changeDirection",
  );
}
function saveLoan() {
  let l = loanDraft,
    amount = paise($("#principal").value),
    date = $("#start").value,
    due = $("#due").value,
    person = $("#person").value.trim();
  if (!amount || !person) return toast("Enter a name and amount");
  if (
    !date ||
    date > today() ||
    date.length !== 10 ||
    (due && (due < date || due.length !== 10))
  )
    return toast("Check the start and due dates");
  if (sum(l.payments) > amount || l.payments.some((p) => p.date < date))
    return toast("Check existing repayments first");
  let next = {
    ...l,
    id: l.id || key(),
    amount,
    date,
    due,
    person,
    reason: $("#reason").value.trim(),
  };
  db.loans = [next, ...db.loans.filter((r) => r.id !== next.id)];
  loanFilter = remaining(next) ? 0 : 3;
  done();
  toast("IOU saved");
}
function detail(id) {
  const l = db.loans.find((r) => r.id === id),
    rem = remaining(l);
  modal(
    esc(l.person),
    `<small>${direction(l.owed)} · ${dueLabel(l)}</small><h1>${money(rem)} left</h1><p>${esc(l.reason)}</p><div class="between"><span>Original amount</span><b>${money(l.amount)}</b></div><div class="track"><i style="width:${(100 * sum(l.payments)) / l.amount}%"></i></div><small>${money(sum(l.payments))} repaid · Started ${fmt(l.date, { day: "numeric", month: "short", year: "numeric" })}</small>${rem ? btn("Record repayment", `repay('${id}')`, "primary") : ""}${l.payments.length ? '<h3 class="title">Repayments</h3>' : ""}${l.payments.map((p, i) => `<div class="between"><span>${fmt(p.date, { day: "numeric", month: "short", year: "numeric" })}</span><b>${money(p.amount)}</b>${btn("Undo", `confirmRemoval('${id}',${i})`, "link")}</div>`).join("")}<div class="between title">${btn("Edit IOU", `loanEdit('${id}')`, "link")}${btn("Delete IOU", `confirmRemoval('${id}')`, "bad")}</div>`,
  );
}
function repay(id) {
  let l = db.loans.find((r) => r.id === id);
  modal(
    "Record repayment",
    `<p>${esc(l.person)} · ${money(remaining(l))} remaining</p><input id="paid" inputmode="decimal" class="money" aria-label="Repayment amount" placeholder="₹0">${btn("Pay full balance", `$('#paid').value=${remaining(l) / 100}`, "link")}<label>Date<input type="date" id="paidDate" value="${today()}" min="${l.date}" max="${today()}"></label>${btn("Save repayment", `savePayment('${id}')`, "primary")}`,
  );
}
function savePayment(id) {
  let l = db.loans.find((r) => r.id === id),
    amount = paise($("#paid").value),
    date = $("#paidDate").value;
  if (!amount || amount > remaining(l))
    return toast("Check the repayment amount");
  if (!date || date < l.date || date > today() || date.length !== 10)
    return toast("Check the repayment date");
  l.payments.unshift({ amount, date });
  loanFilter = remaining(l) ? 0 : 3;
  done();
  detail(id);
}
function confirmRemoval(id, i = -1) {
  modal(
    i < 0 ? "Delete IOU and repayments?" : "Undo repayment?",
    btn("Confirm", `removeLoan('${id}',${i})`, "primary") +
      btn("Cancel", `detail('${id}')`, "link"),
  );
}
function removeLoan(id, i) {
  if (i < 0) db.loans = db.loans.filter((l) => l.id !== id);
  else db.loans.find((l) => l.id === id).payments.splice(i, 1);
  loanFilter = 0;
  done();
  if (i >= 0) detail(id);
}
function spendingStrip() {
  let data = groups(),
    top = data.slice(0, 3);
  return !spent
    ? ""
    : `<div class="between title"><h2>Spending mix</h2>${btn("Insights" + icon("chevron-right"), "go(3)", "link")}</div><div class="track mix">${data.map(({ i, n }) => `<button aria-label="${esc(cats[i])}" onclick="category(${i})" style="flex:${n};background:${colors[i]};min-height:0;border-radius:6px"></button>`).join("")}</div><div class="pair legends">${top.map(({ i, n }) => btn(`<span class="grow"><i style="background:${colors[i]}"></i>${esc(cats[i])}</span><b>${money(n)}</b>`, `category(${i})`)).join("")}</div>`;
}

function exportLoans() {
  if (!db.loans.length) return toast("No IOUs to export");
  const records = db.loans.flatMap((l) =>
    [null, ...l.payments].map((p) => ({
      ID: l.id,
      Person: l.person,
      Direction: direction(l.owed),
      Event: p ? "Repayment" : "Original",
      Date: p ? p.date : l.date,
      Amount: (p || l).amount / 100,
      Due: l.due,
      Note: l.reason,
    })),
  );
  downloadCsv(Papa.unparse(records, { escapeFormulae: true }));
}
