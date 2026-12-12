function deviceActions() {
  return window.Phone
    ? action(
        "shield-check",
        "App lock",
        Phone.locked()
          ? "On · Android screen lock"
          : "Off · Use biometrics or device PIN",
        "lockInfo()",
      ) +
        action(
          "cloud",
          "Scheduled backup",
          Phone.cadence() ? Phone.lastSaved() : "Off · Daily or weekly",
          "scheduleInfo()",
        ) +
        action(
          "smartphone",
          "Quick expense widget",
          "Add Fold to your home screen",
          "widgetInfo()",
        )
    : "";
}
function widgetInfo() {
  modal(
    "Quick expense widget",
    "<p>Long-press an empty area of your Android home screen. Choose Widgets, find Fold and drag Quick expense into place. Tap it to start an expense. App lock still applies.</p>",
  );
}
function lockInfo() {
  modal(
    "App lock",
    "<p>Require your Android screen lock when returning to Fold. Android 11 and newer can also use strong biometrics, including supported fingerprints. Screenshots are blocked while enabled.</p>" +
      btn(
        Phone.locked() ? "Turn off app lock" : "Turn on app lock",
        "Phone.lock(!Phone.locked())",
        "primary",
      ),
  );
}
function syncDevice(now = false) {
  if (!window.Phone || db !== real) return;
  const next = real.rules
    .filter((r) => !r.paused)
    .map((r) => new Date(r.next + "T09:00").getTime());
  Phone.due(next.length ? Math.min(...next) : 0);
  if (Phone.cadence())
    Phone.stage(JSON.stringify({ created: Date.now(), ledger: real }), now);
}
function scheduleInfo() {
  const n = Phone.cadence();
  modal(
    "Scheduled backup",
    n
      ? `<h3>${n === 1 ? "Daily" : "Weekly"}</h3><p>${esc(Phone.lastSaved())}</p><p>Updates replace the same encrypted file when your ledger changes. Keep a separate manual backup too.</p>${btn("Back up now", "syncDevice(true);hide()", "primary")}${btn("Disable schedule", "Phone.unschedule();hide()", "bad")}`
      : '<p>Choose a dedicated file in Drive or on your device. Fold saves now and updates that file after changes. Android may delay background work. The backup key is protected by Android Keystore.</p><select aria-label="Frequency" id="cadence"><option value="1">Daily</option><option value="7">Weekly</option></select>' +
          passwordField("secret", "Backup password · 8 or more characters") +
          passwordField("repeatSecret", "Confirm password") +
          "<small>Keep the password for restoring on another device.</small>" +
          btn("Choose backup file", "scheduleBackup()", "primary"),
  );
}
async function scheduleBackup() {
  const password = $("#secret").value,
    button = $("#sheet .primary"),
    days = +$("#cadence").value;
  if (
    password.length < 8 ||
    !password.trim() ||
    password !== $("#repeatSecret").value
  )
    return toast("Use matching passwords of 8 or more characters");
  button.disabled = true;
  try {
    const salt = crypto.getRandomValues(new Uint8Array(16)),
      key = await backupKey(password, salt, true);
    const raw = await crypto.subtle.exportKey("raw", key);
    if (!button.isConnected) return;
    Phone.chooseSchedule(encode64(new Uint8Array(raw)), encode64(salt), days);
    hide();
  } catch {
    toast("Could not create backup key");
  } finally {
    button.disabled = false;
  }
}
function validatePlan(d, validCat, date, amount, check) {
  planDefaults(d);
  const safe = (s) => typeof s === "string" && s.length <= 100;
  const validId = (s) => typeof s === "string" && /^[0-9]+-[a-z0-9]*$/.test(s);
  const account = (s) => !s || d.accounts.some((a) => a.id === s);
  check([d.accounts, d.transfers, d.goals, d.rules].every(Array.isArray));
  for (const a of d.accounts)
    check(
      validId(a.id) &&
        safe(a.name) &&
        [0, 1, 2].includes(a.type) &&
        Number.isSafeInteger(a.opening),
    );
  for (const r of d.rows) check(account(r.account));
  for (const l of d.loans) check(account(l.splitAccount));
  for (const t of d.transfers)
    check(
      date(t.date) &&
        amount(t.amount) &&
        t.from &&
        t.to &&
        account(t.from) &&
        account(t.to),
    );
  for (const g of d.goals)
    check(
      safe(g.name) && amount(g.target) && (g.saved === 0 || amount(g.saved)),
    );
  const expense = (i) =>
    validCat(i) && !(i >= 1000 ? d.custom[i - 1000].incoming : isIncome(i));
  for (const r of d.rules)
    check(
      safe(r.name) &&
        amount(r.amount) &&
        expense(r.cat) &&
        account(r.account) &&
        date(r.next) &&
        date(r.start) &&
        r.next >= r.start &&
        Number.isInteger(r.day) &&
        r.day >= 1 &&
        r.day <= 31 &&
        ["Weekly", "Monthly", "Yearly"].includes(r.period) &&
        typeof r.paused === "boolean",
    );
  check(d.caps && Object.getPrototypeOf(d.caps) === Object.prototype);
  for (const [m, limits] of Object.entries(d.caps)) {
    check(limits && Object.getPrototypeOf(limits) === Object.prototype);
    check(date(m + "-01"));
    for (const [id, n] of Object.entries(limits))
      check(String(+id) === id && expense(+id) && amount(n));
  }
}
