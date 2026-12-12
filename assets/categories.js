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
  for (const { name, glyph, group } of catalogRows) {
    if (!cats.includes(name))
      registerCategory(cats.length, name, glyph, group === "Income");
  }
  db.custom.forEach(({ name, incoming }, i) =>
    registerCategory(1000 + i, name, "tag", incoming),
  );
  applyColours();
  indexCategories();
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
      cats.indexOf("Clothing"),
      cats.indexOf("Household"),
      cats.indexOf("Transport"),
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
    .slice(0, 8);
  $("#categories").innerHTML =
    `<div class="between"><h3>${!categoryPinned && !draft.id && matchCategory($("#name").value, isIncome(c)) === c ? "Suggested category" : "Category"}</h3>${btn("All categories" + icon("chevron-right"), "openCats()", "link")}</div><div id="hint"></div><div class="grid quick">${list.map((i) => btn(symbol(i) + esc(cats[i]), `chooseCategory(${i})`, c === i ? "on" : "")).join("")}</div>`;
}
function openCats(manage = false) {
  let el = $("#picker");
  el.innerHTML = `<div class="between"><h2>${manage ? "Categories" : "Choose category"}</h2>${round("x", "closeCats()", "Close categories")}</div>${manage ? '<div id="kind"></div>' : ""}<input id="catSearch" maxlength="32" placeholder="Find or create a category" oninput="catList()"><div id="groupFilters"></div><div id="catList"></div>`;
  el.hidden = false;
  catKind(manage ? 0 : +isIncome(draft.cat));
}
function catKind(i) {
  catGroup = "";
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
let catGroup = "";
function filterGroup(index) {
  catGroup = Object.keys(catalog)[index] || "";
  $("#catSearch").value = "";
  catList();
}
function catList() {
  const incoming = !!+$("#picker").dataset.income,
    raw = $("#catSearch").value.trim(),
    q = norm(raw);
  const list = indexed.filter(
    ({ id, group, terms }) =>
      isIncome(id) === incoming &&
      (q ? terms.some((t) => t.includes(q)) : !catGroup || group === catGroup),
  );
  $("#groupFilters").innerHTML =
    incoming || q
      ? ""
      : btn("All", "filterGroup(-1)", !catGroup ? "active" : "") +
        Object.keys(catalog)
          .slice(0, -1)
          .map((s, i) =>
            btn(s, "filterGroup(" + i + ")", s === catGroup ? "active" : ""),
          )
          .join("");
  const buckets = new Map([
    ["Favourites", []],
    ["Custom", []],
    ...Object.keys(catalog).map((k) => [k, []]),
  ]);
  for (const { id, group } of list) {
    const fav = db.favs.includes(id);
    buckets
      .get(fav ? "Favourites" : group)
      .push(
        `<div class="row catRow">${btn(symbol(id) + esc(cats[id]), $("#kind") ? `toggleFav(${id})` : `chooseCategory(${id});closeCats()`, "grow")}${$("#kind") ? colourButton(id) : ""}${btn(icon("star"), `toggleFav(${id})`, fav ? "star selected" : "star", fav ? "Unfavourite" : "Favourite")}</div>`,
      );
  }
  const html = [...buckets]
    .filter(([, items]) => items.length)
    .map(
      ([group, items]) => `<h3 class="catTitle">${group}</h3>${items.join("")}`,
    )
    .join("");
  const create =
    q && !cats.some((c) => norm(c) === q)
      ? btn(icon("plus") + "Create “" + esc(raw) + "”", "newCat()", "primary")
      : "";
  $("#catList").innerHTML =
    html + create || "<p>No matching categories for this type.</p>";
  $("#catList").scrollTop = 0;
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
    chooseCategory(i);
    closeCats();
  }
}
