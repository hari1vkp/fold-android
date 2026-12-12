let table = [],
  pending = [],
  page = 0;
function imports() {
  if (db !== real) {
    toast("Exit the sample ledger to import");
    return;
  }
  modal(
    "Import transactions",
    action("camera", "Scan receipt", "Read a photo offline", "scanReceipt()") +
      action(
        "clipboard-list",
        "Bulk expenses",
        "Enter several rows or paste a list",
        "bulk()",
      ) +
      action(
        "cloud",
        "Import from Google Drive",
        "Fold backup, CSV or Excel",
        "drive(true)",
      ) +
      action(
        "receipt-text",
        "CSV or Excel",
        "Choose a .csv or .xlsx file",
        "$('#file').click()",
      ) +
      action(
        "clipboard-list",
        "Paste bank SMS",
        "No inbox access needed",
        "pasteSms()",
      ) +
      "<p>You can also select one alert in Messages and choose Share → Fold. Check the date and amount before saving.</p>",
  );
}
function sharedSms(text) {
  if (db !== real) {
    db = real;
    go(0);
  }
  pasteSms();
  $("#sms").value = text;
}
function pasteSms() {
  modal(
    "Paste bank SMS",
    `<textarea id="sms" placeholder="Paste one bank transaction message"></textarea><label>Transaction date<input type="date" id="smsDate" value="${today()}"></label>` +
      btn(
        "Review transaction",
        "receive([[$('#smsDate').value,$('#sms').value]])",
        "primary",
      ),
  );
}
function guess(name, incoming, category = "") {
  const label = norm(category);
  const exact = indexed.find(
    ({ id, terms }) => isIncome(id) === incoming && terms[0] === label,
  );
  if (exact && ![7, 10].includes(exact.id)) return exact.id;
  return (
    matchCategory(name, incoming) ??
    matchCategory(category, incoming) ??
    (incoming ? 10 : 7)
  );
}
function bank(date, s) {
  if (
    !date ||
    /otp|one.time.password|verification code|failed|declined|unsuccessful|will be|scheduled|due date|request to pay|has requested|not debited|not credited/i.test(
      s,
    )
  )
    return;
  let amount = s.match(/(?:INR|Rs\.?|₹)\s*([\d,]+(?:\.\d{1,2})?)/i);
  let verb = s
    .replace(/credit card|debit card/gi, "card")
    .match(
      /\b(debited|credited|spent|paid|withdrawn|sent|received|transferred|purchase|deducted|debit|credit)\b/i,
    );
  if (!amount || !verb) return;
  let value = paise(amount[1]);
  if (!value) return;
  let incoming =
    /credited|received|credit$/i.test(verb[1]) &&
    !/spent|paid|debited|withdrawn|sent|purchase/i.test(s);
  let party = s.match(
    /\b(?:to|at|from|by)\s+(?!your\b|a\/c|acct|card|bank|INR\b|Rs\b|UPI\b)([a-z][\w .&@-]{1,65}?)(?=\s+(?:on|via|ref|upi|avl|bal|txn|using|for|from|a\/c)\b|[,;\n]|$)/i,
  );
  let name = party
    ? party[1].trim().replace(/\.$/, "")
    : incoming
      ? "Bank credit"
      : "Bank debit";
  return {
    name,
    amount: incoming ? value : -value,
    date: typeof date === "number" ? iso(new Date(date)) : date,
    cat: guess(name, incoming),
    note: "Bank SMS",
  };
}
function receive(messages) {
  let candidates = messages.map(([d, s]) => bank(d, s)).filter(Boolean);
  if (!candidates.length)
    return toast("Check the date and INR transaction message");
  review(candidates, messages.length - candidates.length);
}
async function loadFile(f) {
  if (!f) return;
  if (f.size > 8 * 1024 * 1024) return toast("Choose a file under 8 MB");
  modal("Reading file", '<p id="loading">Opening your spreadsheet…</p>');
  try {
    let data;
    if (/\.xlsx$/i.test(f.name)) data = await readXlsxFile(f);
    else if (/\.csv$/i.test(f.name))
      data = Papa.parse(await f.text(), { skipEmptyLines: "greedy" }).data;
    else throw Error();
    if (!$("#loading")) return;
    if (data.length > 10001)
      return modal(
        "Large spreadsheet",
        "<p>Split the sheet into files of up to 10,000 transactions.</p>",
      );
    let start = data.findIndex(
      (row) => row.some((v) => /date/i.test(v)) && row.length >= 2,
    );
    table = data.slice(Math.max(0, start));
    if (table.length < 2 || table[0].length < 2) throw Error();
    mapping();
  } catch {
    modal(
      "Could not read file",
      "<p>Use a CSV or an unprotected .xlsx with headers and transactions on the first sheet.</p>" +
        btn("Choose another file", "imports()", "primary"),
    );
  }
}
function mapping() {
  let fields = {
    date: /date/i,
    name: /name|description|particular|detail|merchant|narration|payee|title/i,
    amount: /^(amount|value|expense|amt|price|sum|transaction amount)/i,
    debit: /debit|withdraw|money out/i,
    credit: /credit|deposit|money in/i,
    type: /type|dr.cr|cr.dr|direction/i,
    category: /category|group/i,
    note: /notes?|remarks?/i,
  };
  let head = table[0];
  modal(
    "Match columns",
    `<p>${table.length - 1} rows · INR · First sheet</p><div class="pair"><label>Date order<select id="order"><option>Day first</option><option>Month first</option></select></label><label>Amounts<select id="sign"><option>Expenses</option><option>Signed (+ income)</option><option>Income</option></select></label></div><small>Type or debit and credit columns override the amount direction.</small>` +
      Object.entries(fields)
        .map(
          ([k, re]) =>
            `<label>${k[0].toUpperCase() + k.slice(1)}<select id="col_${k}"><option value="-1">Skip</option>${head.map((v, i) => `<option value="${i}" ${head.findIndex((h) => re.test(String(h).trim())) === i ? "selected" : ""}>${esc(v || "Column " + (i + 1))} · ${esc(String(table[1][i] ?? "").slice(0, 30))}</option>`).join("")}</select></label>`,
        )
        .join("") +
      btn("Review entries", "mapRows()", "primary"),
  );
}
function parseDate(v, us) {
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === "number" && v > 20000 && v < 90000)
    return new Date(Math.floor(v - 25569) * 86400000)
      .toISOString()
      .slice(0, 10);
  let match = String(v)
    .trim()
    .match(
      /^(\d{1,4})[ \/.~-]([A-Za-z]{3,9}|\d\d?)[ \/.~-](\d{2,4})(?:$|[ T])/,
    );
  if (!match) return "";
  let [, d, m, y] = match;
  if (d.length === 4) [y, d] = [d, y];
  else if (us && !isNaN(m)) [d, m] = [m, d];
  if (isNaN(m))
    m =
      "jan feb mar apr may jun jul aug sep oct nov dec"
        .split(" ")
        .indexOf(m.slice(0, 3).toLowerCase()) + 1;
  if (y.length === 2) y = "20" + y;
  let date = y + "-" + pad(+m) + "-" + pad(+d);
  return iso(new Date(date + "T12:00")) === date ? date : "";
}
function mapRows() {
  let col = Object.fromEntries(
    [...document.querySelectorAll("[id^=col_]")].map((s) => [
      s.id.slice(4),
      +s.value,
    ]),
  );
  if (col.date < 0 || [col.amount, col.debit, col.credit].every((v) => v < 0))
    return toast("Map a date and an amount column");
  let us = $("#order").selectedIndex,
    mode = $("#sign").selectedIndex;
  let parsed = [];
  for (let row of table.slice(1)) {
    let field = (k) => String(row[col[k]] ?? "").trim();
    let num = (k) =>
      paise(field(k).replace(/INR|Rs\.?|₹|[()+\s-]|CR$|DR$/gi, ""));
    let date = parseDate(row[col.date], us),
      debit = num("debit"),
      credit = num("credit"),
      v = debit || credit || num("amount");
    if (!date || !v || (debit && credit)) continue;
    let direction =
      field("type") || field("amount").match(/(dr|cr)$/i)?.[0] || "";
    let incoming = credit
      ? true
      : debit
        ? false
        : /^(income|cr|deposit|received|refund)/i.test(direction)
          ? true
          : /^(expense|dr|debit|withdraw)/i.test(direction)
            ? false
            : mode === 2 || (mode === 1 && !/[-(]/.test(field("amount")));
    let name = (
      field("name") ||
      field("category") ||
      "Imported transaction"
    ).slice(0, 100);
    let cat = guess(name, incoming, field("category"));
    let note = [
      cats[cat].toLowerCase() !== field("category").toLowerCase()
        ? field("category")
        : "",
      field("note"),
    ]
      .filter(Boolean)
      .join(" · ")
      .slice(0, 300);
    parsed.push({ date, name, cat, note, amount: incoming ? v : -v });
  }
  if (!parsed.length) return toast("No valid rows. Check dates and amounts.");
  review(parsed, table.length - 1 - parsed.length, true);
}
let importAccount = "";
let skipped, fromSheet, batchForm;
function review(items, missed, sheet = false, form = null) {
  importAccount = "";
  batchForm = form;
  let fingerprint = (r) =>
    [r.date, r.amount, r.name.trim().toLowerCase()].join("|");
  let seen = new Set(db.rows.map(fingerprint));
  pending = items.map((r) => {
    let duplicate = seen.has(fingerprint(r));
    seen.add(fingerprint(r));
    return { r, duplicate, checked: !duplicate };
  });
  skipped = missed;
  fromSheet = sheet;
  showPage(0);
}
function showPage(n) {
  page = n;
  let start = page * 40;
  modal(
    batchForm ? "Review expenses" : "Review import",
    `<small>${pending.length} found · ${skipped} skipped · ${pending.filter((t) => t.duplicate).length} possible duplicates</small><div class="between">${btn("Select new", "mark(true)", "link")}${btn("Clear all", "mark(false)", "link")}${fromSheet ? btn("Columns", "mapping()", "link") : ""}</div>${!batchForm && db.accounts.length ? accountSelect("importAccount", importAccount) : ""}<div id="summary"></div>${pending
      .slice(start, start + 40)
      .map(
        ({ r, checked, duplicate }, j) =>
          `<label class="item" style="margin:0"><input type="checkbox" ${checked ? "checked" : ""} onchange="pending[${start + j}].checked=this.checked;summary()"><span class="grow">${esc(r.name)}<small>${r.date} · ${duplicate ? "Duplicate?" : esc(cats[r.cat])}</small></span><b class="${r.amount > 0 ? "pos" : ""}">${money(r.amount)}</b></label>`,
      )
      .join(
        "",
      )}<div class="between">${page ? btn("Previous", "showPage(page-1)", "link") : ""}${start + 40 < pending.length ? btn("Next 40", "showPage(page+1)", "link") : ""}</div>`,
  );
  if ($("#importAccount"))
    $("#importAccount").onchange = (e) => (importAccount = e.target.value);
  if (batchForm) {
    const edit = document.createElement("button");
    edit.textContent = "Edit rows";
    edit.className = "link";
    edit.onclick = () => {
      $("#sheet").replaceChildren(...batchForm.childNodes);
      pending = [];
      batchForm = null;
    };
    $("#sheet h2").parentElement.after(edit);
  }
  summary();
}
function mark(on) {
  pending.forEach((t) => (t.checked = on && !t.duplicate));
  showPage(page);
}
function summary() {
  let a = pending.filter((t) => t.checked).map((t) => t.r);
  $("#summary").innerHTML =
    `<small>Spent ${money(-sum(a.filter((r) => r.amount < 0)))} · Income ${money(sum(a.filter((r) => r.amount > 0)))}</small>` +
    btn(
      (batchForm ? "Save " : "Import ") + a.length + " selected",
      "finishImport()",
      "primary",
    );
}
function finishImport() {
  let a = pending
    .filter((t) => t.checked)
    .map(({ r }) => ({ ...r, account: r.account || importAccount, id: key() }));
  if (!a.length) return toast("Select at least one entry");
  db.rows = a.concat(db.rows);
  month = a
    .map((r) => r.date)
    .sort()
    .pop()
    .slice(0, 7);
  save();
  const verb = batchForm ? "Saved " : "Imported ";
  batchForm = null;
  pending = [];
  table = [];
  go(0);
  toast(verb + a.length + " transactions");
}
