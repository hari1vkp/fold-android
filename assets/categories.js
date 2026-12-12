// Existing category IDs 0–10 are part of the on-device data format.
const extras = [
  ["Gym", "dumbbell"],
  ["Rent", "house"],
  ["Fuel", "fuel"],
  ["Coffee", "coffee"],
  ["Public transport", "tram-front"],
  ["Subscriptions", "repeat"],
  ["Education", "graduation-cap"],
  ["Dining out", "soup"],
  ["Personal care", "scissors"],
  ["Mobile", "smartphone"],
  ["Internet", "wifi"],
  ["Utilities", "lightbulb"],
  ["Pets", "paw-print"],
  ["Family", "baby"],
  ["Clothing", "shirt"],
  ["Electronics", "laptop"],
  ["Insurance", "shield-check"],
  ["EMI", "landmark"],
  ["Donations", "heart"],
  ["Gifting", "gift"],
  ["Sports", "bike"],
  ["Holidays", "plane"],
  ["Hotels", "bed"],
  ["Home repairs", "hammer"],
  ["Parking", "square-parking"],
  ["Pharmacy", "pill"],
  ["Books", "book-open"],
  ["Events", "ticket"],
  ["Work", "briefcase-business"],
  ["Taxes", "receipt-text"],
  ["Snacks", "cookie"],
  ["Hobbies", "palette"],
  ["Freelance", "laptop", true],
  ["Interest", "landmark", true],
  ["Bonus", "award", true],
  ["Refund", "undo-2", true],
  ["Business", "store", true],
  ["Dividends", "chart-pie", true],
];
const incomeIds = new Set([8, 9, 10]);
function registerCategory(id, label, glyph, incoming) {
  cats[id] = label;
  art[id] = glyph;
  colors[id] = colors[id % 11];
  if (incoming) incomeIds.add(id);
}
function setupCategories() {
  db.custom ??= [];
  db.favs ??= [];
  db.loans ??= [];
  cats.length = 11;
  incomeIds.clear();
  [8, 9, 10].forEach((i) => incomeIds.add(i));
  extras.forEach(([label, glyph, incoming], i) =>
    registerCategory(11 + i, label, glyph, incoming),
  );
  db.custom.forEach(({ name, incoming }, i) =>
    registerCategory(1000 + i, name, "tag", incoming),
  );
}
const isIncome = (i) => incomeIds.has(i);
function selectCat(c) {
  draft.cat = c;
  $("#types").innerHTML = tabs(["Expense", "Income"], +isIncome(c), "setType");
  let list = [
    ...new Set([
      c,
      ...db.favs,
      ...db.rows.map((r) => r.cat),
      0,
      11,
      1,
      2,
      3,
      4,
      5,
      6,
      8,
      9,
      10,
    ]),
  ]
    .filter((i) => isIncome(i) === isIncome(c))
    .slice(0, 4);
  $("#categories").innerHTML =
    `<div class="between"><h3>Category</h3>${btn("All categories" + icon("chevron-right"), "openCats()", "link")}</div><div class="grid quick">${list.map((i) => btn(symbol(i) + esc(cats[i]), `selectCat(${i})`, c === i ? "on" : "")).join("")}</div>`;
}
function openCats(manage = false) {
  let el = $("#picker");
  el.innerHTML = `<div class="between"><h2>${manage ? "Categories" : "Choose category"}</h2>${round("x", "closeCats()", "Close categories")}</div>${manage ? '<div id="kind"></div>' : ""}<input id="catSearch" maxlength="32" placeholder="Find or create a category" oninput="catList()"><div id="catList"></div>`;
  el.hidden = false;
  catKind(manage ? 0 : +isIncome(draft.cat));
}
function catKind(i) {
  $("#picker").dataset.income = i;
  if ($("#kind"))
    $("#kind").innerHTML = tabs(["Expenses", "Income"], i, "catKind");
  catList();
}
function closeCats() {
  $("#picker").hidden = true;
  $("#picker").innerHTML = "";
  if ($("#categories")) selectCat(draft.cat);
}
function catList() {
  let incoming = +$("#picker").dataset.income,
    q = $("#catSearch").value.trim().toLowerCase();
  let ids = cats
    .map((_, i) => i)
    .filter(
      (i) => +isIncome(i) === incoming && cats[i].toLowerCase().includes(q),
    );
  let html =
    q && !cats.some((c) => c.toLowerCase() === q)
      ? btn(
          icon("plus") + "Create “" + esc($("#catSearch").value.trim()) + "”",
          "newCat()",
          "primary",
        )
      : "";
  for (let fav of [true, false]) {
    let subset = ids.filter((i) => db.favs.includes(i) === fav);
    if (!subset.length) continue;
    html +=
      `<small class="catTitle">${fav ? "Favourites" : "All categories"}</small>` +
      subset
        .map(
          (i) =>
            `<div class="row catRow">${btn(symbol(i) + esc(cats[i]), $("#kind") ? `toggleFav(${i})` : `selectCat(${i});closeCats()`, "grow")}${btn(icon("star"), `toggleFav(${i})`, fav ? "star selected" : "star", fav ? "Unfavourite" : "Favourite")}</div>`,
        )
        .join("");
  }
  $("#catList").innerHTML =
    html || "<p>That name is in use for the other transaction type.</p>";
}
function toggleFav(i) {
  db.favs = db.favs.includes(i)
    ? db.favs.filter((j) => i !== j)
    : [i, ...db.favs];
  save();
  catList();
}
function newCat() {
  let name = $("#catSearch").value.trim();
  if (!name || cats.some((c) => c.toLowerCase() === name.toLowerCase())) return;
  let i = 1000 + db.custom.length;
  db.custom.push({ name, incoming: !!+$("#picker").dataset.income });
  setupCategories();
  save();
  if ($("#kind")) catList();
  else {
    selectCat(i);
    closeCats();
  }
}
