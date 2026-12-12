function bulk(fromForm = false) {
  const seed = fromForm
    ? {
        name: $("#name").value,
        amount: $("#amt").value,
        date: $("#date").value,
        note: $("#note").value,
        cat: categoryPinned ? draft.cat : null,
      }
    : {};
  const date =
    seed.date || (today().startsWith(month) ? today() : month + "-01");
  modal(
    "Bulk expenses",
    `<div class="between"><label class="grow">Default date<input type="date" id="batchDate" value="${date}" onchange="setBatchDates()"></label>${btn(icon("clipboard-list") + "Paste list", "toggleList()", "link")}</div>
 ${db.accounts.length ? accountSelect("batchAccount", fromForm ? $("#account")?.value : "") : ""}<div hidden id="pastePanel"><small>One expense per line, amount last</small><textarea id="pasteLines" placeholder="Coffee 80&#10;Metro 45&#10;Gym ₹1,200"></textarea>${btn("Add lines", "parseList()", "soft")}</div>
 <div id="batch"></div>${btn(icon("plus") + "Add row", "addBatchRow({},true)", "link")}<div class="batchFooter"><div class="between"><small id="batchCount"></small><h2 id="batchTotal"></h2></div>${btn("Review expenses", "reviewBatch()", "primary")}</div>`,
  );
  addBatchRow(seed);
  addBatchRow();
}
function setBatchDates() {
  document
    .querySelectorAll(".rowDate:not([data-pinned])")
    .forEach((e) => (e.value = $("#batchDate").value));
}
function toggleList() {
  const panel = $("#pastePanel");
  panel.hidden = !panel.hidden;
  if (!panel.hidden) $("#pasteLines").focus();
}
function parseList() {
  const entries = [],
    lines = $("#pasteLines").value.split(/\r?\n/);
  for (const [i, raw] of lines.entries()) {
    const line = raw.trim();
    if (!line) continue;
    const found = line.match(
      /^(.+?)\s+(?:₹|INR|Rs\.?)?\s*(\d[\d,]*(?:\.\d{1,2})?)$/i,
    );
    if (!found || !paise(found[2]) || found[1].length > 100)
      return toast("Check line " + (i + 1) + ". Use “Coffee 80”");
    entries.push({ name: found[1], amount: found[2] });
  }
  if (!entries.length) return toast("Paste expenses first");
  const blanks = [...document.querySelectorAll(".batchRow")].filter(
    (row) =>
      !row.querySelector(".rowName").value &&
      !row.querySelector(".rowAmount").value &&
      !row.dataset.note,
  );
  if ($("#batch").childElementCount - blanks.length + entries.length > 100)
    return toast("Use up to 100 rows or import a CSV");
  blanks.forEach((row) => row.remove());
  entries.forEach((e) => addBatchRow(e));
  $("#pasteLines").value = "";
  toggleList();
}
function addBatchRow(seed = {}, focus = false) {
  if ($("#batch").childElementCount >= 100)
    return toast("Use up to 100 rows or import a CSV");
  const row = document.createElement("div");
  row.className = "batchRow";
  row.dataset.note = seed.note || "";
  row.innerHTML = `<div class="row"><input aria-label="Expense name" class="rowName" placeholder="Expense" maxlength="100" value="${esc(seed.name)}"><input class="rowAmount" aria-label="Rupees" inputmode="decimal" placeholder="₹0" value="${esc(seed.amount)}">${btn(icon("x"), "this.closest('.batchRow').remove();countBatch()", "removeRow", "Remove expense")}</div><div class="pair"><select class="rowCat" aria-label="Category">${indexed
    .filter(({ id }) => !isIncome(id))
    .sort((a, b) => cats[a.id].localeCompare(cats[b.id]))
    .map(({ id }) => `<option value="${id}">${esc(cats[id])}</option>`)
    .join(
      "",
    )}</select><input type="date" class="rowDate" aria-label="Expense date" value="${seed.date || $("#batchDate").value}" onchange="this.dataset.pinned=1"></div>`;
  $("#batch").append(row);
  const name = row.querySelector(".rowName"),
    cat = row.querySelector(".rowCat");
  cat.value = seed.cat ?? guess(name.value, false);
  let pinned = seed.cat != null;
  cat.onchange = () => (pinned = true);
  name.oninput = () => {
    if (!pinned) cat.value = guess(name.value, false);
  };
  row.querySelector(".rowAmount").oninput = countBatch;
  if (focus) name.focus();
  countBatch();
}
function countBatch() {
  const amounts = [...document.querySelectorAll(".rowAmount")]
    .map((e) => paise(e.value))
    .filter(Boolean);
  $("#batchCount").textContent = amounts.length + " entered";
  $("#batchTotal").textContent = money(amounts.reduce((n, v) => n + v, 0));
}
function reviewBatch() {
  if ($("#pasteLines").value.trim()) return toast("Add the pasted lines first");
  const entries = [];
  for (const row of document.querySelectorAll(".batchRow")) {
    const name = row.querySelector(".rowName").value.trim(),
      raw = row.querySelector(".rowAmount").value,
      date = row.querySelector(".rowDate").value,
      cat = +row.querySelector(".rowCat").value;
    if (!name && !raw && !row.dataset.note) continue;
    if (!paise(raw) || !date || date.length !== 10) {
      row.querySelector(!paise(raw) ? ".rowAmount" : ".rowDate").focus();
      return toast("Check the amount and date");
    }
    entries.push({
      amount: -paise(raw),
      name: name || cats[cat],
      cat,
      date,
      note: row.dataset.note,
      account: $("#batchAccount")?.value || "",
    });
  }
  if (!entries.length) return toast("Enter an expense first");
  const form = document.createElement("div");
  form.append(...$("#sheet").childNodes);
  review(entries, 0, false, form);
}
