// Inventory tab: what to eat first, and everything in the kitchen.
import { api, explain } from "./api.js";
import { store } from "./store.js";
import { rerender } from "./dom.js";
import * as alerts from "./alerts.js";
import { esc, daysUntil, addDays, shortDate, longToday, amount, statusHue, tone, gradientHue, icon, todayIso, plural } from "./util.js";

export function mount(root) {
  const s = {
    items: [], loading: true, error: "", busy: {},
    maxDays: store.get("daysAhead", 4), editingDays: false,
    editingExp: null, expDraft: "", atStart: true, atEnd: false,
  };

  const load = async () => {
    try { s.items = (await api.inventory()).map((it) => ({ ...it, eaten: false })); s.error = ""; }
    catch (e) { s.error = explain(e); }
    s.loading = false; render();
  };

  const view = () => {
    if (s.loading) return `<p class="loading">Loading your kitchen…</p>`;
    const all = s.items.map((it) => ({ ...it, days: daysUntil(it.expires_on) }));
    const left = all.filter((it) => !it.eaten);
    const soon = left.filter((it) => it.days != null && it.days <= s.maxDays).length;
    const past = left.filter((it) => it.days != null && it.days < 0).length;
    const cards = all.filter((it) => it.days != null && it.days <= s.maxDays).sort((a, b) => a.days - b.days);
    const rows = left.slice().sort((a, b) => (a.days ?? 1e9) - (b.days ?? 1e9));
    const span = s.maxDays === 0 ? `<span class="yolk">today</span>` : s.maxDays === 1 ? `in the next <span class="yolk">day</span>` : `in the next <span class="yolk">${s.maxDays}</span> days`;

    return `
    ${s.error ? `<p class="banner" role="alert">${s.error}</p>` : ""}
    <div class="hero">
      <div class="hero-l">
        <div class="count" aria-hidden="true"><span>${soon}</span>
          <svg width="100%" viewBox="0 0 100 22" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round"><path d="M8 9c14-4 30-5 46-4s28 2 38 1"/><path d="M14 17c16-5 34-6 50-4 10 1 18 2 26 0"/></svg>
        </div>
        <div style="min-width:0">
          <p class="date-line">${esc(longToday())}</p>
          <h1 class="h1"><span class="sr-only">${soon} </span>${soon === 1 ? "thing" : "things"} to eat ${span}!</h1>
          <p class="sub">${plural(left.length, "item")} in your kitchen, ${past ? `with ${past} past ${past === 1 ? "its" : "their"} date to check before eating` : "with nothing past its date"}</p>
        </div>
      </div>
      <a class="btn btn-yolk" href="#/scan">${icon.camera()} Scan groceries</a>
    </div>

    ${reminders()}

    <section aria-labelledby="eat-first" style="display:flex;flex-direction:column;gap:16px">
      <div class="sec-head">
        <div>
          <h2 id="eat-first" class="h2 yolk">Eat first</h2>
          <p class="note">Soonest date first, so scroll or use the arrows for more</p>
        </div>
        <div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px">
          <form class="days-form${s.editingDays ? " editing" : ""}" data-form="days">
            <label style="display:inline-flex;align-items:center;gap:8px">Show the next
              <input id="days-in" type="number" min="0" max="30" inputmode="numeric" value="${s.maxDays}" aria-label="Days ahead"> days</label>
            <span style="color:var(--chalk-60)">(till <b style="color:${s.editingDays ? "var(--yolk)" : "var(--chalk)"}">${esc(shortDate(addDays(s.maxDays)))}</b>)</span>
            ${s.editingDays ? `<button type="submit" class="btn btn-yolk btn-sm" style="box-shadow:none">Done</button>` : ""}
          </form>
          <span style="display:flex;gap:8px">
            <button type="button" class="arrow" data-act="prev" aria-label="Previous items"${s.atStart ? " disabled" : ""}>${icon.chevron("left")}</button>
            <button type="button" class="arrow" data-act="next" aria-label="Next items"${s.atEnd ? " disabled" : ""}>${icon.chevron("right")}</button>
          </span>
        </div>
      </div>
      ${cards.length ? `<div class="shelf" tabindex="0" aria-label="Eat first items, scrolls sideways">${cards.map(card).join("")}</div>`
        : `<div class="empty"><p class="h3" style="margin:0">Nothing due ${s.maxDays === 0 ? "today" : `in the next ${plural(s.maxDays, "day")}`}</p><p class="note" style="margin-top:8px">${s.items.length ? "Show more days, or check the list below" : "Scan your groceries to fill your kitchen"}</p></div>`}
    </section>

    <section aria-labelledby="fridge" style="display:flex;flex-direction:column;gap:16px;margin-top:12px">
      <div class="sec-head">
        <h2 id="fridge" class="h2 green">In the fridge</h2>
        <div class="legend" role="img" aria-label="Days left colour key: red means 1 day or less, green means 7 or more days"><span>1 day or less</span><i></i><span>7+ days</span></div>
      </div>
      ${rows.length ? `<div class="panel">
        <div class="trow head"><span>Item</span><span>Days left</span><span>Estimated expiry</span><span><span class="sr-only">Delete</span></span></div>
        ${rows.map(row).join("")}
      </div>` : `<div class="empty"><p class="h3" style="margin:0">Your kitchen is empty</p><p class="note" style="margin-top:8px">Scan a grocery haul or your open fridge to get started</p></div>`}
    </section>`;
  };

  const reminders = () => {
    const state = alerts.permission(), on = alerts.isOn(), { lead } = alerts.settings();
    const words = on ? "Reminders are on. You'll get one before food reaches its date, while ShelfLife is open in a tab."
      : state === "denied" ? "Notifications are blocked for this site. Allow them in your browser's site settings to get reminders."
      : state === "unsupported" ? "This browser can't show notifications here. The number on the Inventory tag still shows what's due."
      : "Get a notification before food reaches its date, while ShelfLife is open in a tab.";
    const button = on ? `<button type="button" id="remind-btn" class="btn btn-chalk btn-sm" data-act="remind-off">Turn off</button>`
      : state === "default" || state === "granted" ? `<button type="button" id="remind-btn" class="btn btn-yolk btn-sm" data-act="remind-on">Turn on reminders</button>` : "";
    return `<section class="remind" aria-labelledby="remind-title">
      <div class="remind-words">
        <h2 id="remind-title" class="h3 yolk">Reminders</h2>
        <p class="note" role="status">${words}</p>
      </div>
      <label class="remind-lead">Flag food
        <select id="remind-lead" class="field">${alerts.LEAD_CHOICES.map((n) => `<option value="${n}"${n === lead ? " selected" : ""}>${plural(n, "day")}</option>`).join("")}</select>
        before its date</label>
      ${button}
    </section>`;
  };

  const expEditor = (key, it) => {
    if (s.editingExp !== key) return null;
    return `<form class="expform" data-form="exp" data-id="${esc(it.id)}">
      <input id="exp-${esc(key)}" type="date" value="${esc(s.expDraft || it.expires_on || todayIso())}" aria-label="Estimated expiry for ${esc(it.name)}" data-field="expDraft">
      <button type="submit" class="btn btn-yolk btn-sm" style="box-shadow:none;min-height:34px">Save</button>
    </form>`;
  };

  const card = (it) => {
    const h = statusHue(it.days);
    const big = it.days < 0 ? -it.days : it.days === 0 ? "Today" : it.days;
    const unit = it.days < 0 ? (it.days === -1 ? "day past" : "days past") : it.days === 0 ? "use it up" : it.days === 1 ? "day left" : "days left";
    const key = "card:" + it.id;
    return `<article class="card${it.eaten ? " done" : ""}">
      <div class="band" style="background:${tone(h, 0.16)};border-color:${tone(h, 0.8)};color:${tone(h)}"><b>${big}</b><span>${unit}</span></div>
      <div class="card-body">
        <h3>${esc(it.name)}</h3>
        <p class="note" style="color:oklch(0.95 0.012 95 / 0.75)">${esc(amount(it.quantity, it.unit))}, ${esc(it.storage)}</p>
        ${expEditor(key, it) || `<button type="button" class="expbtn" data-act="edit-exp" data-key="${esc(key)}" data-id="${esc(it.id)}" title="Change the estimated expiry" style="margin-top:4px">${icon.cal()} Estimated expiry: <b>${esc(shortDate(it.expires_on))}</b> ${icon.pen()}</button>`}
      </div>
      <button type="button" class="btn btn-chalk mark" data-act="eaten" data-id="${esc(it.id)}" aria-pressed="${it.eaten}"${s.busy[it.id] ? " disabled" : ""}>
        <span class="ic"><span class="swap ${it.eaten ? "off" : "on"}">${icon.circle()}</span><span class="swap ${it.eaten ? "on" : "off"}" style="position:absolute;inset:0">${icon.circleCheck()}</span></span>
        ${it.eaten ? "Eaten" : "Mark eaten"}
      </button>
    </article>`;
  };

  const row = (it) => {
    const key = "row:" + it.id;
    const days = it.days == null ? "No date" : it.days < 0 ? `${-it.days} ${it.days === -1 ? "day" : "days"} past` : it.days === 0 ? "Today" : `${it.days} ${it.days === 1 ? "day" : "days"}`;
    return `<div class="trow">
      <span style="min-width:0"><b>${esc(it.name)}</b> <span class="muted" style="display:inline-block">${esc(amount(it.quantity, it.unit))}</span></span>
      <span style="font-weight:700;color:${it.days == null ? "var(--chalk-60)" : tone(gradientHue(it.days))}">${days}</span>
      <span style="min-width:0">${expEditor(key, it) || `<button type="button" class="expbtn" data-act="edit-exp" data-key="${esc(key)}" data-id="${esc(it.id)}" title="Change the estimated expiry" style="font-size:inherit">${esc(shortDate(it.expires_on))} ${icon.pen()}</button>`}</span>
      <button type="button" class="btn-x" data-act="delete" data-id="${esc(it.id)}" aria-label="Delete ${esc(it.name)}" title="Delete from your kitchen"${s.busy[it.id] ? " disabled" : ""}>${icon.trash()}</button>
    </div>`;
  };

  // carousel arrows and the fade on whichever edge hides a card
  const syncShelf = () => {
    const el = root.querySelector(".shelf");
    if (!el) return;
    s.atStart = el.scrollLeft < 4;
    s.atEnd = el.scrollLeft + el.clientWidth >= el.scrollWidth - 4;
    const g = `linear-gradient(90deg, ${s.atStart ? "black 0%" : "transparent 0%, black 10%"}, ${s.atEnd ? "black 100%" : "black 88%, transparent 100%"})`;
    el.style.maskImage = g; el.style.webkitMaskImage = g;
    const [p, n] = root.querySelectorAll(".arrow");
    if (p) p.disabled = s.atStart;
    if (n) n.disabled = s.atEnd;
  };

  const render = () => {
    const keep = root.querySelector(".shelf")?.scrollLeft || 0;
    rerender(root, view());
    const el = root.querySelector(".shelf");
    if (el) { el.scrollLeft = keep; el.addEventListener("scroll", syncShelf, { passive: true }); }
    syncShelf();
  };

  const onClick = async (e) => {
    const b = e.target.closest("[data-act]");
    if (!b) return;
    const act = b.dataset.act;
    if (act === "prev" || act === "next") {
      const el = root.querySelector(".shelf");
      const w = (el?.firstElementChild?.getBoundingClientRect().width || 272) + 16;
      el?.scrollBy({ left: act === "next" ? w : -w, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    } else if (act === "edit-exp") {
      const it = s.items.find((x) => x.id === b.dataset.id);
      s.editingExp = b.dataset.key; s.expDraft = it?.expires_on || todayIso(); render();
      root.querySelector(`#exp-${CSS.escape(b.dataset.key)}`)?.focus();
    } else if (act === "eaten") {
      const it = s.items.find((x) => x.id === b.dataset.id);
      if (!it) return;
      s.busy[it.id] = true; render();
      try {
        const nowEaten = !it.eaten;
        await api.updateItem(it.id, nowEaten ? { status: "consumed", finished_on: todayIso() } : { status: "active" });
        it.eaten = nowEaten;
        store.update("buyAgain", [], (list) => nowEaten
          ? [...list.filter((x) => x.name.toLowerCase() !== it.name.toLowerCase()), { name: it.name, qty: it.quantity, unit: it.unit }]
          : list.filter((x) => x.name.toLowerCase() !== it.name.toLowerCase()));
        s.error = "";
      } catch (err) { s.error = explain(err); }
      delete s.busy[it.id]; render();
      alerts.refresh();
    } else if (act === "delete") {
      const it = s.items.find((x) => x.id === b.dataset.id);
      if (!it || !confirm(`Delete ${it.name} from your kitchen? This can't be undone.`)) return;
      s.busy[it.id] = true; render();
      try {
        await api.deleteItem(it.id);
        s.items = s.items.filter((x) => x.id !== it.id); s.error = "";
      } catch (err) { s.error = explain(err); }
      delete s.busy[it.id]; render();
      alerts.refresh();
    } else if (act === "remind-on") {
      await alerts.turnOn(); render();
    } else if (act === "remind-off") {
      alerts.turnOff(); render();
    }
  };

  const onInput = (e) => {
    if (e.target.id === "days-in") {
      if (e.target.value === "") return;   // mid-edit: leave the box empty until a number is typed
      s.editingDays = true;
      const n = Math.max(0, Math.min(30, Math.round(Number(e.target.value) || 0)));
      s.maxDays = n; store.set("daysAhead", n);
      render();
    } else if (e.target.id === "remind-lead") { alerts.setLead(Number(e.target.value)); render(); }
    else if (e.target.dataset.field === "expDraft") s.expDraft = e.target.value;
  };
  const onFocus = (e) => { if (e.target.id === "days-in" && !s.editingDays) { s.editingDays = true; render(); } };

  const onSubmit = async (e) => {
    const f = e.target.closest("form[data-form]");
    if (!f) return;
    e.preventDefault();
    if (f.dataset.form === "days") { s.editingDays = false; document.activeElement?.blur(); render(); return; }
    if (f.dataset.form === "exp") {
      const it = s.items.find((x) => x.id === f.dataset.id);
      if (!it || !s.expDraft) return;
      try {
        await api.updateItem(it.id, { expires_on: s.expDraft });
        it.expires_on = s.expDraft; s.error = "";
      } catch (err) { s.error = explain(err); }
      s.editingExp = null; render();
      alerts.refresh();
    }
  };
  const onKey = (e) => { if (e.key === "Escape" && (s.editingExp || s.editingDays)) { s.editingExp = null; s.editingDays = false; render(); } };

  root.addEventListener("click", onClick);
  root.addEventListener("input", onInput);
  root.addEventListener("focusin", onFocus);
  root.addEventListener("submit", onSubmit);
  root.addEventListener("keydown", onKey);
  render(); load();
  return () => {
    root.removeEventListener("click", onClick); root.removeEventListener("input", onInput);
    root.removeEventListener("focusin", onFocus); root.removeEventListener("submit", onSubmit); root.removeEventListener("keydown", onKey);
  };
}
