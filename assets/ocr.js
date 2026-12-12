function scanReceipt() {
  modal(
    "Scan receipt",
    "<p>Select a clear photo of a printed English receipt. Fold reads it on this device. Check the amount, date and merchant before saving.</p>" +
      btn(
        icon("camera") + "Choose receipt image",
        "$('#photo').click()",
        "primary",
      ),
  );
}
async function readReceipt(file) {
  if (!file) return;
  modal("Reading receipt", '<p id="progress">Scanning offline…</p>');
  const progress = $("#progress");
  let worker, url, image;
  try {
    if (file.size > 25000000) throw Error();
    image = await createImageBitmap(file);
    const scale = Math.min(2, 2000 / Math.max(image.width, image.height));
    const canvas = document.createElement("canvas");
    canvas.width = image.width * scale;
    canvas.height = image.height * scale;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    const { data, width, height } = ctx.getImageData(
      0,
      0,
      canvas.width,
      canvas.height,
    );
    const pixels = new Uint8Array(width * height);
    for (let i = 0; i < pixels.length; i++)
      pixels[i] = (data[4 * i] + 2 * data[4 * i + 1] + data[4 * i + 2]) / 4;
    if (!window.receiptEngine)
      await new Promise((ok, fail) => {
        const s = document.createElement("script");
        s.src = "engine.js";
        s.onload = ok;
        s.onerror = fail;
        document.head.append(s);
      });
    if (!progress.isConnected) return;
    url = URL.createObjectURL(
      new Blob([window.receiptEngine], { type: "text/javascript" }),
    );
    worker = new Worker(url);
    const text = await new Promise((ok, fail) => {
      const timeout = setTimeout(fail, 90000);
      worker.onerror = (e) => {
        clearTimeout(timeout);
        fail(e);
      };
      worker.onmessage = (e) => {
        clearTimeout(timeout);
        if (e.data) ok(e.data);
        else fail();
      };
      worker.postMessage({ pixels, width, height }, [pixels.buffer]);
    });
    if (!progress.isConnected) return;
    const lines = text
      .trim()
      .split(/\n/)
      .map((s) => s.trim())
      .filter(Boolean);
    const candidates = lines.filter(
      (s) =>
        !/sub.?total|change|cash tendered|tax amount/i.test(s) && /\d/.test(s),
    );
    const total =
      candidates
        .reverse()
        .find((s) =>
          /grand total|total payable|amount due|net payable|net amount/i.test(
            s,
          ),
        ) || candidates.find((s) => /\btotal\b/i.test(s));
    const number = total?.match(/\d[\d,]*(?:\.\d{1,2})?/g)?.pop();
    const date = lines
      .map((s) =>
        parseDate(s.match(/\b\d{1,4}[/.%-]\d\d?[/.%-]\d{2,4}\b/)?.[0], false),
      )
      .find(Boolean);
    edit();
    $("#name").value = (lines.find((s) => /[a-z]{3}/i.test(s)) || "").slice(
      0,
      100,
    );
    $("#amt").value = number && paise(number) ? paise(number) / 100 : "";
    if (date) $("#date").value = date;
    suggestEntry();
    $("#name").insertAdjacentHTML(
      "afterend",
      `<details class="receipt"><summary>Check receipt text</summary><p>${esc(text)}</p></details>`,
    );
    toast("Verify the scanned details before saving");
  } catch {
    if (progress.isConnected)
      modal(
        "Could not read receipt",
        "<p>Try a sharper image with good lighting.</p>" +
          btn("Try again", "scanReceipt()", "primary") +
          btn("Enter manually", "edit()", "link"),
      );
  } finally {
    worker?.terminate();
    image?.close();
    if (url) URL.revokeObjectURL(url);
  }
}
