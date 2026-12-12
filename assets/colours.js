// Stable colours across months and ledgers. Never derive defaults from user choices.
const palette = [
  "#e9af87",
  "#97bbdf",
  "#c2a8e5",
  "#9dc7a5",
  "#e1ca88",
  "#e69fae",
  "#80c9c8",
  "#aaaabe",
  "#97c9b2",
  "#dac19c",
  "#9bc7ab",
  "#c78d68",
  "#798fc8",
  "#bd799d",
  "#88af82",
  "#d9998d",
  "#90b3b6",
  "#9981bd",
  "#b8bd78",
  "#7c9cae",
  "#c7a978",
  "#d795bb",
  "#76ad9c",
  "#ba9291",
];
const hexColour = (s) => typeof s === "string" && /^#[0-9a-f]{6}$/i.test(s);
function defaultColour(id) {
  if (id < palette.length) return palette[id];
  // Golden-angle spacing avoids repeating the same sequence for every group.
  const phase = id * 2.3999632297;
  return (
    "#" +
    [0, 2.0944, 4.1888]
      .map((offset) =>
        Math.round(
          164 + 43 * Math.cos(phase + offset) + 12 * Math.sin(id),
        ).toString(16),
      )
      .join("")
  );
}
function applyColours() {
  db.colours ??= {};
  colors.length = 0;
  cats.forEach((_, i) => (colors[i] = db.colours[i] ?? defaultColour(i)));
}
function distance(a, b) {
  return [1, 3, 5].reduce(
    (v, k) =>
      v +
      (parseInt(a.slice(k, k + 2), 16) - parseInt(b.slice(k, k + 2), 16)) ** 2,
    0,
  );
}
function inkFor(c) {
  const brightness = [1, 3, 5].reduce(
    (sum, k, i) =>
      sum + [0.2126, 0.7152, 0.0722][i] * parseInt(c.slice(k, k + 2), 16),
    0,
  );
  return db.light
    ? brightness > 140
      ? "brightness(.61)"
      : "none"
    : brightness < 55
      ? "brightness(0) invert(1)"
      : brightness < 112
        ? "brightness(1.8)"
        : "none";
}
function colourButton(i) {
  return btn(
    `<i style="background:${colors[i]}"></i>`,
    `editColour(${i})`,
    "colourDot",
    "Change colour for " + esc(cats[i]),
  );
}
function editColour(id) {
  const dialog = $("#colourEditor");
  const current = colors[id],
    others = [...new Set(rows.map((r) => r.cat))].filter(
      (i) => i !== id && isIncome(i) === isIncome(id),
    );
  const options = [...new Set([current, defaultColour(id), ...palette])];
  const best = options
    .filter((c) => c !== current)
    .sort((a, b) => {
      const score = (c) =>
        Math.min(...others.map((i) => distance(c, colors[i])));
      return score(b) - score(a);
    })[0];
  dialog.innerHTML = `<div class="between"><h2>Category colour</h2>${round("x", "$('#colourEditor').close()", "Cancel colour change")}</div>
 <div class="colourPreview">${symbol(id)}<div class="grow"><b>${esc(cats[id])}</b><small>All months · Both themes</small></div><i></i></div>
 <div class="swatches">${options.map((c) => `<button aria-label="${c}" data-hex="${c}"><i style="background:${c}">${icon("check")}</i></button>`).join("")}</div>
 <div class="between"><label>Hex colour<input type="text" maxlength="7" spellcheck="false" id="hex" value="${current}"></label>${btn("Suggest colour", "", "link suggest")}</div>
 <small id="warning" aria-live="polite"></small>
 <div class="between colourActions">${btn("Use default", "", "link resetHue")}${btn("Save colour", "", "primary saveHue")}</div>`;
  const input = $("#hex"),
    saveButton = $(".saveHue");
  function preview(c) {
    input.value = c;
    const value = c.toLowerCase();
    const valid = hexColour(value);
    saveButton.disabled = !valid;
    if (!valid) {
      $("#warning").textContent = "Enter a colour like #98B8D3";
      return;
    }
    dialog
      .querySelectorAll("[data-hex]")
      .forEach((el) =>
        el.setAttribute("aria-pressed", el.dataset.hex === value),
      );
    const sample = $(".colourPreview .symbol");
    sample.style.setProperty("--c", value);
    sample.querySelector("svg").style.filter = inkFor(value);
    $(".colourPreview > i").style.background = value;
    const same = others.filter((i) => distance(value, colors[i]) < 900);
    const background = db.light ? "#fcfcfd" : "#151519";
    $("#warning").textContent =
      distance(value, background) < 2600
        ? "Low contrast with the current theme."
        : same.length
          ? "Similar this month: " + same.map((i) => cats[i]).join(", ")
          : "Distinct from other categories this month.";
  }
  dialog
    .querySelectorAll("[data-hex]")
    .forEach((el) => (el.onclick = () => preview(el.dataset.hex)));
  $(".suggest").onclick = () => preview(best);
  $(".resetHue").onclick = () => preview(defaultColour(id));
  input.oninput = () => preview(input.value);
  saveButton.onclick = () => {
    const c = input.value.toLowerCase();
    if (!hexColour(c)) return;
    if (c === defaultColour(id)) delete db.colours[id];
    else db.colours[id] = c;
    dialog.close();
    const selected = $(".ring")?.dataset.selected;
    save();
    render();
    if (selected) selectSlice(+selected);
    if (!$("#picker").hidden) {
      const pos = $("#catList").scrollTop;
      catList();
      $("#catList").scrollTop = pos;
    } else if (!$("#shade").hidden) category(id);
  };
  preview(current);
  dialog.showModal();
}
