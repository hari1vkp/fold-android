// Android's document picker grants Fold access to the selected document only.
const backupVersion = "fold-encrypted-1";
const encoder = new TextEncoder();
function drive(importOnly = false) {
  if (db !== real) return toast("Exit the sample ledger first");
  modal(
    importOnly ? "Import from Google Drive" : "Google Drive backup",
    "<p>In the Android file picker, open the menu and select Drive. If Drive is missing, install Google Drive and sign in. You can also choose a local folder.</p>" +
      (!importOnly && window.Phone
        ? action(
            "repeat",
            "Scheduled backup",
            "Daily or weekly",
            "scheduleInfo()",
          )
        : "") +
      (importOnly
        ? ""
        : action(
            "cloud",
            "Back up to Google Drive",
            "Password-protected snapshot",
            "createBackup()",
          )) +
      action(
        "download",
        "Choose a file",
        "Fold backup, CSV or Excel",
        "$('#driveFile').click()",
      ) +
      "<p>A Fold backup restores your entire ledger. CSV and Excel files add transactions after review.</p>",
  );
}
const passwordField = (id, label) =>
  `<label>${label}<input id="${id}" type="password" autocomplete="off" maxlength="256"></label>`;
function createBackup() {
  modal(
    "Back up to Google Drive",
    "<p>Save all transactions, budgets, IOUs, repayments, categories, accounts, transfers, recurring expenses, goals, favourites and theme. Device lock and backup schedules stay on this device. Keep your password safe. Fold cannot recover it.</p>" +
      passwordField("secret", "Backup password · 8 or more characters") +
      passwordField("repeatSecret", "Confirm password") +
      btn("Choose save location", "encryptLedger()", "primary"),
  );
}
function encode64(bytes) {
  let result = "";
  for (let i = 0; i < bytes.length; i += 8192)
    result += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(result);
}
function decode64(str) {
  const raw = atob(str),
    bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return bytes;
}
async function backupKey(password, salt, extractable = false) {
  const base = await crypto.subtle.importKey(
    "raw",
    encoder.encode(password),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations: 600000 },
    base,
    { name: "AES-GCM", length: 256 },
    extractable,
    ["encrypt", "decrypt"],
  );
}
async function encryptLedger() {
  const el = $("#secret"),
    password = el.value;
  if (password.length < 8 || !password.trim())
    return toast("Use at least 8 characters");
  if (password !== $("#repeatSecret").value)
    return toast("Passwords don’t match");
  if (!crypto.subtle)
    return toast("Update Android System WebView for encryption");
  const button = $("#sheet .primary");
  button.disabled = true;
  button.textContent = "Encrypting…";
  try {
    const salt = crypto.getRandomValues(new Uint8Array(16)),
      iv = crypto.getRandomValues(new Uint8Array(12));
    const key = await backupKey(password, salt);
    const bytes = encoder.encode(
      JSON.stringify({ created: Date.now(), ledger: real }),
    );
    const data = await crypto.subtle.encrypt(
      { name: "AES-GCM", iv },
      key,
      bytes,
    );
    const body = JSON.stringify({
      format: backupVersion,
      salt: encode64(salt),
      iv: encode64(iv),
      data: encode64(new Uint8Array(data)),
    });
    if (!el.isConnected) return;
    if (body.length > 32 * 1024 * 1024) return toast("Backup exceeds 32 MB");
    if (window.Phone) Phone.backup(body);
    else {
      const link = document.createElement("a");
      link.download = "Fold-" + today() + ".json";
      link.href = URL.createObjectURL(
        new Blob([body], { type: "application/json" }),
      );
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 30000);
    }
    hide();
  } catch {
    toast("Unable to create backup");
  } finally {
    button.disabled = false;
    button.textContent = "Choose save location";
  }
}
function check(ok) {
  if (!ok) throw Error("Invalid Fold backup");
}
function validateLedger(d) {
  const text = (s) => typeof s === "string";
  const amount = (n) => Number.isSafeInteger(n) && n > 0 && n < 100000000000;
  const date = (s) =>
    text(s) && /^\d{4}-\d\d-\d\d$/.test(s) && parseDate(s, false) === s;
  const ids = new Set();
  function item(r) {
    check(
      text(r.id) &&
        /^[0-9]+-[a-z0-9]*$/.test(r.id) &&
        !ids.has(r.id) &&
        date(r.date),
    );
    ids.add(r.id);
  }
  check(
    typeof d.light === "boolean" &&
      [d.rows, d.loans, d.favs, d.custom].every(Array.isArray),
  );
  check(d.limits && Object.getPrototypeOf(d.limits) === Object.prototype);
  for (const [m, n] of Object.entries(d.limits))
    check(date(m + "-01") && amount(n));
  for (const c of d.custom)
    check(
      text(c.name) &&
        c.name.length > 0 &&
        c.name.length <= 32 &&
        typeof c.incoming === "boolean",
    );
  function validCat(i) {
    return (
      Number.isInteger(i) &&
      i >= 0 &&
      (i < 1000 ? typeof cats[i] === "string" : i - 1000 < d.custom.length)
    );
  }
  check(d.favs.every(validCat));
  for (const r of d.rows) {
    item(r);
    check(
      text(r.name) &&
        text(r.note) &&
        amount(Math.abs(r.amount)) &&
        Number.isInteger(r.amount) &&
        validCat(r.cat),
    );
    const incoming =
      r.cat >= 1000 ? d.custom[r.cat - 1000].incoming : isIncome(r.cat);
    check(incoming === r.amount > 0);
  }
  for (const l of d.loans) {
    item(l);
    check(
      text(l.person) &&
        text(l.reason) &&
        typeof l.owed === "boolean" &&
        amount(l.amount) &&
        Array.isArray(l.payments),
    );
    check(l.due === "" || (date(l.due) && l.due >= l.date));
    for (const p of l.payments)
      check(date(p.date) && p.date >= l.date && amount(p.amount));
    check(sum(l.payments) <= l.amount);
  }
  d.colours ??= {};
  check(Object.getPrototypeOf(d.colours) === Object.prototype);
  for (const [id, value] of Object.entries(d.colours))
    check(String(+id) === id && validCat(+id) && hexColour(value));
  validatePlan(d, validCat, date, amount, check);
  return d;
}
async function openDriveFile(file) {
  if (!file || db !== real) return;
  if (/\.(csv|xlsx)$/i.test(file.name)) return loadFile(file);
  if (file.size > 32 * 1024 * 1024) return toast("Choose a backup under 32 MB");
  modal("Opening backup", '<p id="opening">Reading file…</p>');
  const loading = $("#opening");
  try {
    const envelope = JSON.parse(await file.text());
    if (!loading.isConnected) return;
    check(
      envelope.format === backupVersion && typeof envelope.data === "string",
    );
    const salt = decode64(envelope.salt),
      iv = decode64(envelope.iv);
    check(salt.length === 16 && iv.length === 12);
    modal(
      "Unlock backup",
      passwordField("secret", "Backup password") +
        '<button class="primary" id="unlock">Preview backup</button>',
    );
    const unlock = $("#unlock");
    unlock.onclick = async () => {
      if (!crypto.subtle)
        return toast("Update Android System WebView for encryption");
      unlock.disabled = true;
      unlock.textContent = "Checking backup…";
      try {
        const key = await backupKey($("#secret").value, salt);
        const plaintext = await crypto.subtle.decrypt(
          { name: "AES-GCM", iv },
          key,
          decode64(envelope.data),
        );
        if (!unlock.isConnected) return;
        const { ledger, created } = JSON.parse(
          new TextDecoder().decode(plaintext),
        );
        check(
          Number.isSafeInteger(created) &&
            Number.isFinite(new Date(created).getTime()),
        );
        previewRestore(validateLedger(ledger), created);
      } catch {
        if (unlock.isConnected) toast("Check the password and backup file");
        unlock.disabled = false;
        unlock.textContent = "Preview backup";
      }
    };
  } catch {
    if (loading.isConnected)
      modal(
        "Cannot open backup",
        "<p>Choose an encrypted Fold .json backup, CSV or Excel file.</p>" +
          btn("Choose another file", "$('#driveFile').click()", "primary"),
      );
  }
}
function previewRestore(next, created) {
  clearTimeout(timer);
  $("output").hidden = true;
  const metrics = (d) => [
    d.rows.length,
    d.loans.length,
    d.loans.reduce((n, l) => n + l.payments.length, 0),
    Object.keys(d.limits).length,
    d.custom.length,
    d.favs.length,
    d.accounts?.length || 0,
    d.rules?.length || 0,
    d.goals?.length || 0,
  ];
  const now = metrics(real),
    after = metrics(next);
  modal(
    "Restore backup?",
    `<p>Saved ${new Date(created).toLocaleString("en-IN")}</p><table class="restore"><thead><tr><th>Records</th><th>Current</th><th>Backup</th></tr></thead><tbody>${["Transactions", "IOUs", "Repayments", "Budgets", "Custom categories", "Favourites", "Accounts", "Schedules", "Goals"].map((label, i) => `<tr><td>${label}</td><td>${now[i]}</td><td>${after[i]}</td></tr>`).join("")}</tbody></table><p>This replaces all local records and your theme. Changes made since the backup will be lost. Back up your current ledger first if you want to keep it.</p><button class="primary" id="replace">Replace local data</button>` +
      btn("Cancel", "hide()", "link"),
  );
  $("#replace").onclick = () => {
    try {
      localStorage.setItem("fold", JSON.stringify(next));
    } catch {
      return toast("Not enough storage. Nothing changed.");
    }
    db = real = next;
    syncDevice();
    month = today().slice(0, 7);
    loanFilter = 0;
    pending = [];
    table = [];
    reviewSet = [];
    go(0);
    toast("Backup restored");
  };
}
