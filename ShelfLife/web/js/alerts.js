// Expiry reminders: a count on the Inventory tag, and (if switched on) a browser notification.
// They are checked while ShelfLife is open in a tab; nothing is sent once it's closed.
import { api } from "./api.js";
import { store } from "./store.js";
import { dueItems, keyOf, message } from "./alert-rules.js";

const EVERY = 30 * 60 * 1000;
export const LEAD_CHOICES = [1, 2, 3, 5, 7];

export const settings = () => ({ on: false, lead: 2, ...store.get("reminders", {}) });
const change = (patch) => store.set("reminders", { ...settings(), ...patch });

/** "unsupported", or the browser's answer: "default" (not asked), "granted" or "denied". */
export const permission = () => ("Notification" in window && window.isSecureContext ? Notification.permission : "unsupported");
export const isOn = () => settings().on && permission() === "granted";

let count = 0;

/** Put the number of foods needing attention on every Inventory tag. */
function paint() {
  document.querySelectorAll('.tags a[href="#/inventory"] .tag').forEach((tag) => {
    tag.querySelector(".badge")?.remove();
    if (!count) return;
    tag.insertAdjacentHTML("beforeend", `<span class="badge"><span aria-hidden="true">${count > 99 ? "99+" : count}</span><span class="sr-only">, ${count} to check</span></span>`);
  });
}

const openInventory = () => { window.focus(); location.hash = "#/inventory"; };

async function show({ title, body }) {
  const options = { body, tag: "shelflife-expiry", renotify: true };
  // Phones only allow notifications through a service worker; the plain constructor is the fallback
  try {
    await navigator.serviceWorker.register("sw.js");
    await (await navigator.serviceWorker.ready).showNotification(title, options);
    return true;
  } catch { /* no service worker here */ }
  try {
    new Notification(title, options).onclick = openInventory;
    return true;
  } catch { return false; }
}

async function checkOnce() {
  let items;
  try { items = await api.inventory(); } catch { return; }   // backend off: try again next time
  const due = dueItems(items, settings().lead);
  count = due.length;
  paint();
  if (!isOn()) return;
  const sent = new Set(store.get("remindersSent", []));
  const fresh = due.filter((it) => !sent.has(keyOf(it)));
  const shown = fresh.length > 0 && await show(message(fresh));
  // remember only what is still due, so the list doesn't grow forever
  store.set("remindersSent", due.filter((it) => sent.has(keyOf(it)) || shown).map(keyOf));
}

let running = null, again = false;
/** Re-read the inventory. Calls made during a check run one more check after it. */
export function refresh() {
  if (running) { again = true; return running; }
  running = (async () => { do { again = false; await checkOnce(); } while (again); })().finally(() => { running = null; });
  return running;
}

/** Ask the browser for permission (must come from a click), then switch reminders on. */
export async function turnOn() {
  const answer = await Notification.requestPermission();
  if (answer !== "granted") return false;
  change({ on: true });
  store.set("remindersSent", []);   // say what's due right now
  await refresh();
  return true;
}
export const turnOff = () => change({ on: false });
export const setLead = (lead) => { change({ lead }); return refresh(); };

/** Call once, after the router: keeps the tag count and reminders up to date. */
export function start() {
  window.addEventListener("hashchange", () => { paint(); refresh(); });
  document.addEventListener("visibilitychange", () => { if (!document.hidden) refresh(); });
  navigator.serviceWorker?.addEventListener("message", (e) => { if (e.data === "open-inventory") openInventory(); });
  setInterval(refresh, EVERY);
  refresh();
}
