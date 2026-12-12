// Each line has a display name, an icon and optional search terms.
// Never reorder new IDs once published. Earlier IDs are registered first.
const catalog = {
  "Food & drinks": `Food|utensils|meals
Groceries|shopping-cart|grocery,kirana,bigbasket,dmart,blinkit,zepto,instamart
Dining out|soup|restaurant,dine out
Snacks|cookie|chips,biscuits
Coffee|coffee|cafe,starbucks
Tea|coffee|chai,tea stall
Breakfast|egg|idli,dosa
Lunch|utensils
Dinner|soup
Food delivery|bike|swiggy,zomato
Tiffin|utensils|mess,canteen,lunch box
Fruits & vegetables|apple|vegetables,fruit,veggies
Milk & dairy|milk|milk,curd,dairy,paneer
Meat & fish|fish|chicken,mutton,fish
Bakery|croissant|bread,cake
Desserts|ice-cream-cone|ice cream,sweets
Water|droplets|water can,drinking water
Drinks|cup-soda|juice,soft drinks`,
  "Home & bills": `Household|house|home essentials,household supplies
Rent|house|house rent
Bills|receipt-text|bill
Utilities|lightbulb
Home repairs|hammer|plumber,electrician,plumbing
Electricity|zap|electric bill,power bill,eb bill,tneb
Water bill|droplet|water tax
Cooking gas|flame|lpg,gas cylinder,indane
Housekeeping|brush|maid,cleaning,domestic help
Laundry|washing-machine|dry cleaning,ironing
Furniture|sofa|ikea
Appliances|refrigerator|fridge,ac repair
Home decor|lamp|decor
Maintenance|wrench|society charges,apartment maintenance
PG & hostel|building|hostel,pg rent
Moving|truck|packers,movers
Mobile|smartphone|recharge,airtel,jio,prepaid,postpaid
Internet|wifi|broadband,wifi,fibernet
TV & cable|tv|dth,tata play,cable tv`,
  "Transport & vehicles": `Transport|bus|commute,transportation
Public transport|tram-front|transit
Fuel|fuel|petrol,diesel,hpcl,bpcl,indian oil
Parking|square-parking
Auto rickshaw|car-front|auto,autorickshaw
Taxi & cabs|car|cab,taxi,uber,ola,rapido
Bus|bus|redbus,bus pass
Metro|tram-front|metro card
Train|train-front|irctc,railway
Tolls|ticket|fastag,toll
Vehicle service|wrench|bike service,car service,mechanic
Car wash|droplets
Vehicle insurance|shield-check|bike insurance,car insurance
EV charging|battery-charging|charging station
Vehicle rental|key-round|car rental,bike rental
Traffic fines|traffic-cone|challan`,
  "Fitness & health": `Gym|dumbbell|fitness,cult fit,cultfit,gym membership
Sports|bike|cricket,badminton,football
Health|heart-pulse|medical,healthcare
Pharmacy|pill|medicine,medicines,netmeds,pharmeasy,1mg
Supplements|pill|whey,creatine,protein powder
Personal training|dumbbell|trainer
Yoga|flower-2|pilates
Doctor|stethoscope|clinic,consultation
Hospital|hospital|hospitalisation
Lab tests|test-tube|blood test,diagnostics,scan
Dental|smile|dentist
Eye care|glasses|lenskart,spectacles
Therapy|heart|counselling,mental health
Physiotherapy|activity|physio
Health insurance|shield-plus|mediclaim`,
  "Shopping & care": `Clothing|shirt|clothes,apparel,myntra,ajio,shirt,jeans
Shopping|shopping-bag|amazon,flipkart,meesho
Personal care|scissors|toiletries
Electronics|laptop|gadgets
Footwear|footprints|shoes,sandals,sneakers
Haircut|scissors|barber,salon
Skincare|spray-can|skin care
Cosmetics|sparkles|makeup,nykaa
Accessories|watch|watch,bags
Jewellery|gem|jewelry
Tailoring|scissors|tailor,alterations
Phone repair|smartphone|screen repair
Courier|package|postage,shipping,delhivery`,
  "Entertainment & digital": `Leisure|popcorn|entertainment
Subscriptions|repeat|subscription
Hobbies|palette
Events|ticket|concert
Movies|clapperboard|cinema,pvr,bookmyshow
Streaming|tv|netflix,hotstar,prime video,youtube premium
Music|music|spotify,apple music
Gaming|gamepad-2|steam,playstation
Apps & software|app-window|software,play store,chatgpt,claude
Cloud storage|cloud|icloud,google one
Photography|camera
Outings|ferris-wheel|picnic,theme park`,
  "Travel & stays": `Travel|plane|trip
Holidays|plane|vacation
Hotels|bed|hotel,airbnb
Flights|plane|airfare,indigo,air india
Visa & passport|book-open|visa fee,passport
Sightseeing|map|tour,entry ticket
Travel insurance|shield-check`,
  "Family & giving": `Family|baby|parents
Pets|paw-print|pet food,vet
Gifting|gift|gift,gifts
Donations|heart|charity
Childcare|baby|daycare
Family support|users-round|money home
Festivals|sparkles|diwali,pongal
Wedding|heart|marriage
Birthdays|cake|birthday
Religious expenses|landmark|temple,pooja,puja`,
  "Work & education": `Work|briefcase-business|office
Education|graduation-cap
Books|book-open|book
School fees|school|school fee
College fees|graduation-cap|tuition
Courses|monitor|udemy,coursera,coaching
Exam fees|notebook-pen|exam fee
Stationery|pencil|printing,photocopy
Coworking|building|coworking space
Office supplies|paperclip|office equipment
Business costs|store|business expenses`,
  "Money & other": `Insurance|shield-check|lic
EMI|landmark|loan instalment
Taxes|receipt-text|income tax,gst
Bank fees|landmark|bank charges,annual fee
ATM fees|banknote|atm charge
Credit card fees|credit-card|late fee
Loan interest|percent|interest paid
Professional fees|briefcase-business|legal fee,ca fee
Other|ellipsis|miscellaneous,misc`,
  Income: `Salary|briefcase-business|payroll
Gifts|gift|gift
Freelance|laptop|freelancing
Interest|landmark|interest credit
Bonus|award
Refund|undo-2|refunds
Business|store
Dividends|chart-pie|dividend
Cashback|banknote|cash back
Reimbursement|receipt-text|reimbursed
Rental income|house|rent received
Pocket money|wallet|allowance
Stipend|graduation-cap|internship
Pension|landmark
Commission|percent
Sale proceeds|store|resale
Other income|banknote`,
};
const norm = (s) =>
  String(s || "")
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, " ")
    .trim();
const catalogRows = Object.entries(catalog).flatMap(([group, lines]) =>
  lines.split("\n").map((line) => {
    const [name, glyph, aliases = ""] = line.split("|");
    return { group, name, glyph, aliases: aliases.split(",").filter(Boolean) };
  }),
);
let indexed, learned;
function indexCategories() {
  const byName = new Map(catalogRows.map((c) => [c.name, c]));
  indexed = cats.flatMap((name, id) => {
    const meta = id >= 1000 ? null : byName.get(name);
    return [
      {
        id,
        group: meta?.group || "Custom",
        terms: [name, ...(meta?.aliases || [])].map(norm),
      },
    ];
  });
  learned = new Map();
  for (const r of db.rows) {
    const name = norm(r.name);
    if (
      !name ||
      [7, 10].includes(r.cat) ||
      ["other", "bank debit", "bank credit", "imported transaction"].includes(
        name,
      )
    )
      continue;
    const k = (r.amount > 0) + "/" + name;
    if (!learned.has(k)) learned.set(k, r.cat);
    else if (learned.get(k) !== r.cat) learned.set(k, null);
  }
}
function matchCategory(text, incoming) {
  const q = norm(text);
  if (
    !q ||
    [
      "other",
      "others",
      "misc",
      "miscellaneous",
      "other income",
      "bank debit",
      "bank credit",
      "imported transaction",
    ].includes(q)
  )
    return null;
  const previous = learned.get(incoming + "/" + q);
  if (previous != null) return previous;
  let best = null,
    score = 0;
  for (const { id, terms } of indexed) {
    if (isIncome(id) !== incoming || id === 7 || id === 10) continue;
    for (const t of terms) {
      if (!t) continue;
      const rank =
        q === t
          ? 1000 + (id >= 1000 ? 1 : 0)
          : (" " + q + " ").includes(" " + t + " ")
            ? t.length
            : 0;
      if (rank > score) {
        best = id;
        score = rank;
      }
    }
  }
  return best;
}

let categoryPinned = false;
function chooseCategory(id) {
  categoryPinned = true;
  selectCat(id);
}
function suggestEntry() {
  const incoming = isIncome(draft.cat),
    match = matchCategory($("#name").value, incoming);
  if (!draft.id && !categoryPinned) selectCat(match ?? (incoming ? 8 : 0));
  else if ($("#hint"))
    $("#hint").innerHTML =
      match != null && match !== draft.cat
        ? btn(
            "Use " + esc(cats[match]),
            "chooseCategory(" + match + ")",
            "link",
          )
        : "";
}
function matchingOther(all) {
  return (all ? db.rows : rows)
    .filter((r) => r.cat === 7)
    .map((r) => ({
      r,
      id: matchCategory(r.name, false) ?? matchCategory(r.note, false),
    }))
    .filter((t) => t.id != null);
}
let reviewSet = [];
function reviewOther(all = false) {
  reviewSet = matchingOther(all);
  modal(
    "Review Other",
    tabs([monthName(), "All months"], +all, "reviewOther") +
      "<p>Choose which expenses to move. Amounts and dates stay the same.</p>" +
      (reviewSet.length
        ? `<div class="between">${btn("Select all", "checkMatches(true)", "link")}${btn("Clear", "checkMatches(false)", "link")}</div>` +
          reviewSet
            .map(
              ({ r, id }, j) =>
                `<label class="item checkRow"><input class="move" type="checkbox" checked value="${j}" onchange="moveCount()"><span class="grow"><b>${esc(r.name)}</b><small>${fmt(r.date, { day: "numeric", month: "short", year: "numeric" })} → ${esc(cats[id])}</small></span>${money(-r.amount)}</label>`,
            )
            .join("") +
          btn("Move selected", "applyMatches()", "primary applyMoves")
        : "<p>No matches here. Open a transaction in Other to set its category manually.</p>"),
  );
  moveCount();
}
function checkMatches(on) {
  document.querySelectorAll(".move").forEach((el) => (el.checked = on));
  moveCount();
}
function moveCount() {
  const n = document.querySelectorAll(".move:checked").length;
  if ($(".applyMoves")) {
    $(".applyMoves").textContent = "Move " + n + " selected";
    $(".applyMoves").disabled = !n;
  }
}
function applyMatches() {
  let n = 0;
  for (const el of document.querySelectorAll(".move:checked")) {
    const { r, id } = reviewSet[+el.value];
    if (r.cat === 7) {
      r.cat = id;
      n++;
    }
  }
  reviewSet = [];
  done();
  toast("Updated " + n + " expenses");
}
function otherAction() {
  return btn(icon("tag") + "Review Other", "reviewOther()", "link");
}
