// Small helpers shared by every tab.

/** Escape text before it goes into HTML. Everything from the backend, TheMealDB or the user goes through this. */
export const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/** Only allow https links from outside data. */
export const safeUrl = (u) => (typeof u === "string" && /^https:\/\//i.test(u) ? u : "");

/** Today as YYYY-MM-DD in the user's time zone. */
export const todayIso = () => new Date().toLocaleDateString("en-CA");

const atNoon = (iso) => new Date(iso + "T12:00:00");
/** Whole days from today to an ISO date (negative = past). */
export const daysUntil = (iso) => (iso ? Math.round((atNoon(iso) - atNoon(todayIso())) / 86400000) : null);
export const addDays = (n) => { const d = atNoon(todayIso()); d.setDate(d.getDate() + n); return d.toLocaleDateString("en-CA"); };
/** "Dec 6", or "Jan 1, 2027" when it's not this year. */
export const shortDate = (iso) => {
  if (!iso) return "No date";
  const d = atNoon(iso);
  const opts = { month: "short", day: "numeric" };
  if (d.getFullYear() !== new Date().getFullYear()) opts.year = "numeric";
  return d.toLocaleDateString("en-US", opts);
};
export const longToday = () => new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });

/** Plain counts: exactly 6 = 1/2 dozen; under 12 = n ct; 12+ = dozens & remainder. */
export const ct = (n) => {
  n = Math.round(Number(n) || 0);
  if (n === 6) return "1/2 dozen";
  if (n < 12) return n + " ct";
  return Math.floor(n / 12) + " dozen" + (n % 12 ? " & " + (n % 12) + " ct" : "");
};
const COUNT_UNITS = new Set(["item", "items", "ct", "count", "piece", "pieces", "each", ""]);
export const isCount = (unit) => COUNT_UNITS.has(String(unit || "").toLowerCase());
/** "4 ct", "1/2 dozen", "2 lb". */
export const amount = (qty, unit) => {
  const q = Number(qty);
  if (isCount(unit)) return ct(q || 1);
  const shown = Number.isInteger(q) ? q : Math.round(q * 100) / 100;
  return `${shown} ${unit}`;
};
/** The dozen hint under a count field ("= 1 dozen & 6 ct"), or "". */
export const dozenHint = (qty, unit) => {
  const n = Math.round(Number(qty) || 0);
  return isCount(unit) && (n === 6 || n >= 12) ? "= " + ct(n) : "";
};
export const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
export const plural = (n, one, many = one + "s") => `${n} ${n === 1 ? one : many}`;

/** Status words for a number of days left. */
export const statusOf = (d) => (d == null ? "No date" : d < 0 ? `${-d} ${d === -1 ? "day" : "days"} past` : d === 0 ? "Today" : `${d} ${d === 1 ? "day" : "days"} left`);
/** Status colour hue: red past, yellow today, green days left. */
export const statusHue = (d) => (d == null ? 145 : d < 0 ? 25 : d === 0 ? 90 : 145);
export const tone = (h, a) => `oklch(0.8 0.13 ${h}${a == null ? "" : " / " + a})`;
/** Days-left gradient for the fridge list: red at 1 day or less, green at 7+. */
export const gradientHue = (d) => Math.round(25 + Math.max(0, Math.min(1, ((d ?? 7) - 1) / 6)) * 120);

/** Food names match loosely: "Chicken Breast" ~ "chicken breasts", "tomato" ~ "Cherry Tomatoes". */
const norm = (s) => String(s || "").toLowerCase().replace(/[^a-z ]/g, " ").replace(/\s+/g, " ").trim()
  .split(" ").map((w) => w.replace(/(ies)$/, "y").replace(/(oes)$/, "o").replace(/([^s])s$/, "$1")).join(" ");
export const sameFood = (a, b) => {
  const x = norm(a), y = norm(b);
  if (!x || !y) return false;
  if (x === y) return true;
  const wx = ` ${x} `, wy = ` ${y} `;
  return wx.includes(wy) || wy.includes(wx);
};

/** Parse "2 lb" / "1/2 cup" / "3" into { qty, unit }. */
export const parseAmount = (s) => {
  const dz = String(s || "").match(/^(?:(\d+)\/(\d+)|(\d+))\s*dozen(?:\s*&\s*(\d+)\s*ct)?/i);
  if (dz) return { qty: Math.round((dz[3] ? Number(dz[3]) : Number(dz[1]) / Number(dz[2])) * 12 + Number(dz[4] || 0)), unit: "item" };
  const m = String(s || "").trim().match(/^(\d+(?:\.\d+)?)(?:\s*\/\s*(\d+))?\s*(.*)$/);
  if (!m) return { qty: 1, unit: "item" };
  const qty = m[2] ? Number(m[1]) / Number(m[2]) : Number(m[1]);
  const unit = (m[3] || "").trim();
  return { qty: qty || 1, unit: unit === "" || unit === "ct" ? "item" : unit };
};

// Icons (stroke weights roughly match the text beside them)
export const icon = {
  check: (w = 2.6) => `<svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>`,
  x: (s = 18) => `<svg aria-hidden="true" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>`,
  plus: (s = 16) => `<svg aria-hidden="true" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>`,
  camera: (s = 18, w = 2.4) => `<svg aria-hidden="true" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1zM12 16.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z"/></svg>`,
  image: () => `<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM3 16l5-5 4 4 3-3 6 6M15.5 9.5h.01"/></svg>`,
  trash: () => `<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/></svg>`,
  fridge: (w = 2.4) => `<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"><path d="M7 3h10a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM5 10h14M9 6v2M9 13v3"/></svg>`,
  cart: () => `<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 4h2.5l2.2 10.5a1.5 1.5 0 0 0 1.5 1.2h8.3a1.5 1.5 0 0 0 1.5-1.1L21 8H6.3M10 20h.01M17 20h.01"/></svg>`,
  pen: () => `<svg aria-hidden="true" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4"/></svg>`,
  cal: () => `<svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM4 10h16M8 3v4M16 3v4"/></svg>`,
  circle: () => `<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z"/></svg>`,
  circleCheck: () => `<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="oklch(0.8 0.13 145)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM8 12.5l2.8 2.8L16.5 9.5"/></svg>`,
  star: (fill) => `<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="${fill ? "oklch(0.86 0.13 90)" : "none"}" stroke="${fill ? "oklch(0.86 0.13 90)" : "oklch(0.95 0.012 95)"}" stroke-width="2" stroke-linejoin="round"><path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.8l-5.2 2.8 1-5.8-4.3-4.1 5.9-.8z"/></svg>`,
  search: () => `<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13zM15.5 15.5L20 20"/></svg>`,
  chevron: (dir) => `<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="${dir === "left" ? "M15 6l-6 6 6 6" : "M9 6l6 6-6 6"}"/></svg>`,
  down: (rot) => `<svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" style="transform: rotate(${rot ? 180 : 0}deg)"><path d="M6 9l6 6 6-6"/></svg>`,
  undo: () => `<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></svg>`,
  play: () => `<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v11a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 17.5zM10 9l5 3-5 3z"/></svg>`,
  out: () => `<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 4h6v6M20 4l-9 9M18 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4"/></svg>`,
};

/** A plate drawing, used when a recipe photo is missing or fails to load. */
export const plate = (cls = "thumb") => `<svg class="${cls}" aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice"><rect width="100" height="100" fill="oklch(0.5 0.07 55)"/><circle cx="50" cy="50" r="40" fill="oklch(0.95 0.015 90)"/><circle cx="50" cy="50" r="31" fill="oklch(0.91 0.02 90)"/><ellipse cx="42" cy="46" rx="17" ry="13" fill="oklch(0.62 0.14 50)"/><ellipse cx="60" cy="56" rx="14" ry="11" fill="oklch(0.7 0.14 30)"/><circle cx="58" cy="38" r="7" fill="oklch(0.56 0.14 140)"/></svg>`;

/** Unit choices for item forms. */
export const UNITS = ["ct", "lb", "oz", "bag", "carton", "container", "pack", "bunch", "loaf", "jar", "bottle", "block"];
export const unitOptions = (selected) => {
  const sel = isCount(selected) ? "ct" : selected;
  const list = UNITS.includes(sel) || !sel ? UNITS : [...UNITS, sel];
  return list.map((u) => `<option value="${esc(u)}"${u === sel ? " selected" : ""}>${esc(u)}</option>`).join("");
};
export const STORAGES = ["fridge", "freezer", "pantry"];
export const storageOptions = (selected) => STORAGES.map((s) => `<option value="${s}"${s === selected ? " selected" : ""}>${cap(s)}</option>`).join("");
/** The unit to send to the backend ("ct" is stored as "item", like the scanner does). */
export const apiUnit = (u) => (u === "ct" ? "item" : u);
