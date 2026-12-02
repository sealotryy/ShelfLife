// Shopping tab: tick things off in the shop, then send the food into Inventory.
import { api, explain } from "./api.js";
import { store } from "./store.js";
import { rerender } from "./dom.js";
import { esc, icon, amount, cap, plural, sameFood, parseAmount, apiUnit, isCount, shortDate, todayIso, unitOptions } from "./util.js";

// Store sections, in walking order, picked from the item's name
const SECTIONS = [
  ["Produce", /apple|banana|orange|lemon|lime|tomato|potato|onion|garlic|ginger|carrot|broccoli|pepper|cucumber|lettuce|avocado|berr|grape|spinach|cilantro|parsley|basil|herb|mushroom|celery|cabbage|kale|zucchini|squash|pear|peach|plum|melon|mango|pineapple|corn|pea\b|peas|bean sprout|leek|shallot|chilli|chili|scallion|spring onion|fruit|veg/i],
  ["Meat & fish", /chicken|beef|pork|lamb|goat|bacon|ham|sausage|turkey|mince|steak|fish|salmon|tuna|cod|prawn|shrimp|seafood/i],
  ["Dairy & eggs", /milk|cheese|cheddar|parmesan|mozzarella|ricotta|feta|yogurt|yoghurt|butter|cream|egg/i],
  ["Bakery", /bread|loaf|bun|roll|bagel|tortilla|pitta|pita|croissant|sourdough|meringue|cake|pastry/i],
  ["Spices & pantry", /salt|pepper|spice|masala|cumin|paprika|cinnamon|nutmeg|oregano|thyme|flour|sugar|rice|pasta|fettuccine|spaghetti|noodle|oil|vinegar|sauce|stock|soy|honey|oat|cereal|bean|lentil|nut|peanut|tin|can|jar|baking/i],
];
const sectionOf = (name) => (SECTIONS.find(([, re]) => re.test(name)) || ["Other"])[0];
const ORDER = [...SECTIONS.map(([n]) => n), "Other"];

export function mount(root) {
  const s = {
    list: [], inv: [], loading: true, error: "", busy: false, confirm: false, done: null,
    draft: { name: "", qty: "1", unit: "ct", label: "" }, dontShow: false, recipeBusy: {},
  };
  const labels = () => store.get("labels", {});
  const choice = () => store.get("invChoice", {});

  const load = async () => {
    try {
      [s.list, s.inv] = await Promise.all([api.shopping(), api.inventory().catch(() => [])]);
      s.error = "";
    } catch (e) { s.error = explain(e); }
    s.loading = false; render();
  };

  const why = (it) => {
    const own = labels()[it.id];
    if (it.recipe) return { text: "For " + it.recipe, ink: "oklch(0.86 0.13 90 / 0.9)" };
    if (own) return { text: own, ink: "var(--cream)" };
    return { text: "Added by you", ink: "oklch(0.95 0.012 95 / 0.6)" };
  };

  // the three-way Inventory button: not set yet, "yes", "nofood"
  const invBtn = (it) => {
    const c = choice()[it.id];
    const got = it.checked;
    const line = !got ? "oklch(0.95 0.012 95 / 0.2)" : c === "yes" ? "oklch(0.8 0.13 145 / 0.8)" : c === "nofood" ? "oklch(0.86 0.13 90 / 0.7)" : "oklch(0.95 0.012 95 / 0.45)";
    const ink = !got || !c ? "var(--chalk)" : c === "yes" ? "var(--green)" : "var(--yolk)";
    const bg = got && c === "yes" ? "oklch(0.8 0.13 145 / 0.18)" : "transparent";
    const label = !got ? `Tick ${it.name} off first` : c === "yes" ? `Adding ${it.name} to Inventory` : c === "nofood" ? `${it.name} is not a food item, so it won't go into Inventory` : `Add ${it.name} to Inventory`;
    const st = (on) => `swap ${on ? "on" : "off"}`;
    return `<button type="button" class="inv" data-act="inv" data-id="${esc(it.id)}" aria-pressed="${got && c === "yes"}" aria-label="${esc(label)}" title="${esc(label)}"${got ? "" : " disabled"} style="border-color:${line};background:${bg};color:${ink};cursor:${got ? "pointer" : "not-allowed"};opacity:${got ? 1 : 0.35}">
      <span class="ic"><span class="${st(!got || !c)}" style="position:absolute;inset:0">${icon.plus(16)}</span><span class="${st(got && c === "yes")}" style="position:absolute;inset:0">${icon.check(2.4).replace('width="14" height="14"', 'width="16" height="16"')}</span><span class="${st(got && c === "nofood")}" style="position:absolute;inset:0">${icon.x(16)}</span></span>
      <span class="inv-text">${got && c === "nofood" ? "Not a food item" : "Inventory"}</span></button>`;
  };

  const view = () => {
    if (s.loading) return `<p class="loading">Loading your list…</p>`;
    const items = s.list, ticked = items.filter((i) => i.checked), ch = choice();
    const yes = ticked.filter((i) => ch[i.id] === "yes"), unset = ticked.filter((i) => !ch[i.id]);
    const toBuy = items.length - ticked.length;
    const groups = ORDER.map((name) => ({ name, items: items.filter((i) => sectionOf(i.name) === name) })).filter((g) => g.items.length);

    return `
    <div><h1 class="h1">Shopping list</h1><p class="sub">Tick things off as they go in the cart, then add them straight to your inventory</p></div>
    ${s.error ? `<p class="banner" role="alert">${s.error}</p>` : ""}
    ${s.done ? doneBlock() : `
    <div class="shop-layout">
      <section aria-labelledby="list-title" style="min-width:0;display:flex;flex-direction:column;gap:16px">
        <div style="display:flex;flex-wrap:wrap;align-items:baseline;justify-content:space-between;gap:4px 16px">
          <h2 id="list-title" class="h2 green">${plural(toBuy, "item")} to buy</h2>
          <span style="font-size:14px;font-weight:700;color:oklch(0.95 0.012 95 / 0.75)">${ticked.length}/${items.length} done</span>
        </div>
        ${items.length ? `<div class="panel"><ul style="list-style:none;margin:0;padding:0">${groups.map((g) => `<li role="presentation"><h3 class="sec">${g.name}</h3></li>${g.items.map((it) => {
          const w = why(it);
          return `<li class="item"><label><input type="checkbox" data-act="tick" data-id="${esc(it.id)}"${it.checked ? " checked" : ""}>
            <span style="min-width:0;display:flex;flex-direction:column;gap:2px"><span class="${it.checked ? "got" : ""}" style="font-size:17px;line-height:1.25"><b>${esc(cap(it.name))}</b>${it.amount ? ` <span class="muted">${esc(it.amount)}</span>` : ""}</span>
            <span style="font-size:13px;font-weight:700;color:${w.ink};${it.checked ? "opacity:0.6" : ""}">${esc(w.text)}</span></span></label>
            ${invBtn(it)}
            <button type="button" class="btn-x" data-act="del" data-id="${esc(it.id)}" aria-label="Remove ${esc(it.name)} from the list" title="Remove from the list">${icon.trash()}</button></li>`;
        }).join("")}`).join("")}</ul></div>
        <div style="display:flex;flex-wrap:wrap;align-items:center;gap:12px 16px">
          <button type="button" class="btn btn-yolk" data-act="finish"${ticked.length && !s.busy ? "" : " disabled"}>${icon.fridge()} ${s.busy ? "Adding…" : yes.length || !ticked.length ? `Add ${plural(yes.length, "item")} to Inventory` : `Clear ${plural(ticked.length, "ticked item")}`}</button>
          <p style="margin:0;font-size:14px;${unset.length ? "font-weight:800;color:var(--red)" : "color:var(--chalk-70)"}">${!ticked.length ? "Tick what you bought first" : unset.length ? `${plural(unset.length, "ticked item")} not set to Inventory yet` : "Ticked items leave this list"}</p>
        </div>` : `<div class="empty"><p class="h3" style="margin:0">Nothing to buy</p><p class="note" style="margin-top:8px;font-size:15px">Add an item, or add a recipe's missing ingredients from the Recipes tab</p></div>`}
      </section>
      ${side()}
    </div>`}
    ${s.confirm ? confirmModal(yes, unset) : ""}`;
  };

  const side = () => {
    const d = s.draft, ok = d.name.trim() && Number(d.qty) > 0;
    const stars = store.get("starred", []), on = store.get("recipeOn", {});
    const again = store.get("buyAgain", []).filter((a) => !s.list.some((i) => !i.checked && sameFood(i.name, a.name)));
    return `<aside class="shop-side" aria-label="Add to your list">
      <form class="sidecard" data-form="add" aria-labelledby="add-title">
        <h2 id="add-title" class="h3 green">Add an item</h2>
        <div class="addgrid">
          <label style="min-width:0"><span class="flbl">Item</span><input id="a-name" class="field" value="${esc(d.name)}" data-d="name" placeholder="e.g. bananas" autocomplete="off" required></label>
          <label style="min-width:0"><span class="flbl">Qty</span><input id="a-qty" class="field" type="number" min="1" step="any" inputmode="decimal" value="${esc(d.qty)}" data-d="qty" required></label>
          <label style="min-width:0"><span class="flbl">Unit</span><select class="field" data-d="unit">${unitOptions(d.unit)}</select></label>
        </div>
        <label style="min-width:0"><span class="flbl">Label <span style="font-weight:500">(optional)</span></span><input id="a-label" class="field" value="${esc(d.label)}" data-d="label" placeholder="e.g. For Sunday brunch" autocomplete="off" maxlength="40"></label>
        <button type="submit" class="btn btn-chalk btn-sm" style="align-self:flex-start;min-height:40px"${ok ? "" : " disabled"}>${icon.plus()} Add to list</button>
      </form>
      <section class="sidecard" aria-labelledby="fav-title" style="gap:8px">
        <div><h2 id="fav-title" class="h3 yolk" style="display:flex;align-items:center;gap:8px">${icon.star(true).replace('width="22" height="22"', 'width="20" height="20"')} Saved recipes</h2>
          <p class="note" style="margin-top:2px">Turn one on to add what you're missing for it</p></div>
        ${stars.length ? `<ul style="list-style:none;margin:0;padding:0">${stars.map((r) => {
          const isOn = !!on[r.id];
          const listed = s.list.filter((i) => i.recipe === r.name).length;
          const note = s.recipeBusy[r.id] ? "Working…" : isOn ? (listed ? "On your list" : "All bought") : "Off";
          return `<li class="favrow"><span style="flex:1 1 auto;min-width:0;display:flex;flex-direction:column;gap:2px"><span style="font-size:16px;font-weight:700">${esc(r.name)}</span>
            <span style="font-size:13px;font-weight:700;color:${isOn ? "var(--green)" : "oklch(0.95 0.012 95 / 0.65)"}">${note}</span></span>
            <button type="button" class="switch" role="switch" aria-checked="${isOn}" aria-label="Add what you need for ${esc(r.name)}" data-act="recipe" data-id="${esc(r.id)}"${s.recipeBusy[r.id] ? " disabled" : ""}>
              <span class="track" style="background:${isOn ? "var(--green)" : "oklch(0.95 0.012 95 / 0.12)"};border-color:${isOn ? "var(--green)" : "oklch(0.95 0.012 95 / 0.25)"}"><span class="knob" style="background:${isOn ? "var(--ink)" : "var(--chalk)"};transform:translateX(${isOn ? 20 : 0}px)"></span></span></button></li>`;
        }).join("")}</ul>` : `<p class="note" style="font-size:14px">Star recipes on the Recipes tab to see them here</p>`}
      </section>
      <section class="sidecard dashed" aria-labelledby="again-title">
        <div><h2 id="again-title" class="h3 yolk">Buy again</h2><p class="note" style="margin-top:2px">Things you marked eaten on the Inventory tab</p></div>
        ${again.length ? `<div style="display:flex;flex-wrap:wrap;gap:8px">${again.map((a) => `<button type="button" class="btn btn-chalk again" data-act="again" data-name="${esc(a.name)}">${icon.plus(14)} ${esc(cap(a.name))} <span style="font-weight:500;color:var(--chalk-70)">${esc(amount(a.qty, a.unit))}</span></button>`).join("")}</div>`
          : `<p class="note" style="font-size:14px">Nothing to buy again yet</p>`}
      </section>
    </aside>`;
  };

  const confirmModal = (yes, unset) => `<div class="modal-back"><div class="modal" role="dialog" aria-modal="true" aria-labelledby="confirm-title">
    <h2 id="confirm-title" class="h1" style="font-size:34px;line-height:1">${yes.length ? `Add ${plural(yes.length, "item")} to Inventory?` : "Nothing goes into Inventory"}</h2>
    ${yes.length ? `<div><p class="green" style="margin:0 0 4px;font-size:14px;font-weight:800">Adding to Inventory</p><ul class="plainlist">${yes.map((i) => `<li><span class="green">${icon.check(3)}</span><span><b>${esc(cap(i.name))}</b> <span class="muted">${esc(i.amount)}</span></span></li>`).join("")}</ul></div>` : ""}
    <div class="warnbox"><p class="yolk" style="margin:0;font-size:14px;font-weight:800">Not adding ${plural(unset.length, "food item")}</p>
      <div class="inner"><p style="margin:0;font-size:13px;color:var(--chalk-80)">You ticked these but didn't tap Inventory, so they'll leave your list without being tracked</p>
        <label style="margin-top:4px;display:flex;align-items:center;gap:8px;min-height:28px;font-size:12px;font-weight:700;color:oklch(0.95 0.012 95 / 0.75);cursor:pointer"><input type="checkbox" id="dont-show"${s.dontShow ? " checked" : ""} style="width:15px;height:15px;margin:0;accent-color:var(--yolk)"> Don't show this message again</label></div>
      <ul style="list-style:none;margin:0;padding:0">${unset.map((i) => `<li style="display:flex;align-items:baseline;gap:10px;padding:6px 0;font-size:16px"><span class="yolk">${icon.x(14)}</span><span><b>${esc(cap(i.name))}</b> <span class="muted">${esc(i.amount)}</span></span></li>`).join("")}</ul></div>
    <div style="display:flex;flex-wrap:wrap;gap:12px"><button type="button" class="btn btn-yolk" data-act="continue">${icon.check(2.4).replace('width="14" height="14"', 'width="18" height="18"')} Continue</button>
      <button type="button" class="btn btn-chalk" data-act="keep">${icon.cart()} Keep shopping</button></div>
  </div></div>`;

  const doneBlock = () => {
    const toBuy = s.list.filter((i) => !i.checked).length;
    return `<section role="status" class="confirm-card" aria-labelledby="added-title">
    <div style="display:flex;align-items:center;gap:16px"><span class="tick-big">${icon.check(2.6).replace('width="14" height="14"', 'width="28" height="28"')}</span>
      <div><h2 id="added-title" class="h2 green" style="font-size:clamp(32px,4vw,44px);line-height:1">${s.done.length ? `Added ${plural(s.done.length, "item")} to inventory` : "Ticked items cleared"}</h2>
      <p class="note" style="margin-top:6px;font-size:15px">${s.done.length ? "Expiry dates are estimated from USDA FoodKeeper, and you can change them on the Inventory tab" : "Nothing was added to Inventory"}</p></div></div>
    ${s.done.length ? `<ul style="list-style:none;margin:0;padding:0;border-top:2px dashed oklch(0.95 0.012 95 / 0.2)">${s.done.map((it) => `<li class="addrow"><span class="a-name"><b>${esc(cap(it.name))}</b> <span class="muted">${esc(amount(it.quantity, it.unit))}</span></span><span class="muted">${esc(cap(it.storage))}</span><span class="muted">Estimated expiry: <b style="color:var(--chalk)">${esc(shortDate(it.expires_on))}</b></span></li>`).join("")}</ul>` : ""}
    <div style="display:flex;flex-wrap:wrap;gap:12px"><a class="btn btn-yolk" href="#/inventory">${icon.fridge()} Go to Inventory</a>
      <button type="button" class="btn btn-chalk" data-act="back">${icon.cart()} ${toBuy ? `Keep shopping (${toBuy} left)` : "Back to list"}</button></div>
  </section>`;
  };

  const render = () => rerender(root, view());

  // ticked items leave the list; the ones set to Inventory get an estimated expiry and are saved
  const finish = async () => {
    const ch = choice(), ticked = s.list.filter((i) => i.checked), yes = ticked.filter((i) => ch[i.id] === "yes");
    s.busy = true; s.confirm = false; render();
    try {
      const items = await Promise.all(yes.map(async (i) => {
        const est = await api.estimate(i.name).catch(() => null);
        const { qty, unit } = parseAmount(i.amount);
        return { name: cap(i.name), category: est?.category || "other", quantity: qty, unit: apiUnit(isCount(unit) ? (est?.unit || "item") : unit),
          storage: est?.storage || "fridge", purchased_on: todayIso(), ...(est?.estimated_expiration ? { expires_on: est.estimated_expiration } : {}) };
      }));
      const added = items.length ? await api.confirm(items) : [];
      await Promise.all(ticked.map((i) => api.deleteShopping(i.id).catch(() => null)));
      store.update("invChoice", {}, (c) => { ticked.forEach((i) => delete c[i.id]); return c; });
      store.update("labels", {}, (l) => { ticked.forEach((i) => delete l[i.id]); return l; });
      s.list = s.list.filter((i) => !i.checked);
      s.done = added; s.error = "";
    } catch (e) { s.error = explain(e); }
    s.busy = false; render(); window.scrollTo(0, 0);
  };

  const toggleRecipe = async (id) => {
    const r = store.get("starred", []).find((x) => x.id === id);
    if (!r) return;
    const turningOn = !store.get("recipeOn", {})[id];
    s.recipeBusy[id] = true; render();
    try {
      if (turningOn) {
        const meal = (await api.mealLookup(id))?.meals?.[0];
        const inv = s.inv.length ? s.inv : await api.inventory().catch(() => []);
        const need = [];
        for (let n = 1; n <= 20; n++) {
          const name = (meal?.["strIngredient" + n] || "").trim();
          if (name && !inv.some((it) => sameFood(it.name, name))) need.push({ name, amount: (meal["strMeasure" + n] || "").trim(), recipe: r.name });
        }
        if (need.length) await api.addShopping(need);
      } else {
        await Promise.all(s.list.filter((i) => i.recipe === r.name && !i.checked).map((i) => api.deleteShopping(i.id)));
      }
      store.update("recipeOn", {}, (o) => ({ ...o, [id]: turningOn }));
      s.list = await api.shopping(); s.error = "";
    } catch (e) { s.error = explain(e); }
    delete s.recipeBusy[id]; render();
  };

  const onClick = async (e) => {
    const b = e.target.closest("[data-act]");
    if (!b) return;
    const act = b.dataset.act, id = b.dataset.id;
    const it = id ? s.list.find((x) => x.id === id) : null;
    if (act === "tick" && it) {
      const checked = b.checked;
      it.checked = checked; render();
      try { await api.updateShopping(id, { checked }); } catch (err) { it.checked = !checked; s.error = explain(err); render(); }
    } else if (act === "inv" && it?.checked) {
      // each tap: Inventory, then Not a food item, then back to not set
      store.update("invChoice", {}, (c) => { const v = c[id]; if (!v) c[id] = "yes"; else if (v === "yes") c[id] = "nofood"; else delete c[id]; return c; });
      render();
    } else if (act === "del" && it) {
      s.list = s.list.filter((x) => x.id !== id); render();
      try { await api.deleteShopping(id); } catch (err) { s.error = explain(err); s.list = await api.shopping().catch(() => s.list); render(); }
    } else if (act === "finish") {
      const ch = choice(), unset = s.list.filter((i) => i.checked && !ch[i.id]);
      if (unset.length && !store.get("hideConfirm", false)) { s.dontShow = false; s.confirm = true; render(); root.querySelector('[data-act="continue"]')?.focus(); }
      else finish();
    } else if (act === "continue") { if (s.dontShow) store.set("hideConfirm", true); finish(); }
    else if (act === "keep") { if (s.dontShow) store.set("hideConfirm", true); s.confirm = false; render(); }
    else if (act === "back") { s.done = null; render(); }
    else if (act === "recipe") toggleRecipe(id);
    else if (act === "again") {
      const a = store.get("buyAgain", []).find((x) => x.name === b.dataset.name);
      if (!a) return;
      try {
        await api.addShopping([{ name: cap(a.name), amount: amount(a.qty, a.unit) }]);
        store.update("buyAgain", [], (l) => l.filter((x) => x.name !== a.name));
        s.list = await api.shopping(); s.error = "";
      } catch (err) { s.error = explain(err); }
      render();
    }
  };

  const onInput = (e) => {
    const t = e.target;
    if (t.id === "dont-show") { s.dontShow = t.checked; return; }
    if (t.dataset.d) {
      s.draft[t.dataset.d] = t.value;
      const btn = root.querySelector('form[data-form="add"] button[type=submit]');
      if (btn) btn.disabled = !(s.draft.name.trim() && Number(s.draft.qty) > 0);
    }
  };

  const onSubmit = async (e) => {
    if (e.target.dataset.form !== "add") return;
    e.preventDefault();
    const d = s.draft;
    if (!(d.name.trim() && Number(d.qty) > 0)) return;
    try {
      const made = await api.addShopping([{ name: cap(d.name.trim()), amount: amount(Number(d.qty), d.unit) }]);
      if (made[0] && d.label.trim()) store.update("labels", {}, (l) => ({ ...l, [made[0].id]: d.label.trim() }));
      if (!made.length) s.error = `${cap(d.name.trim())} is already on your list`;
      else s.error = "";
      s.list = await api.shopping();
      s.draft = { name: "", qty: "1", unit: "ct", label: "" };
    } catch (err) { s.error = explain(err); }
    render(); root.querySelector("#a-name")?.focus();
  };
  const onKey = (e) => { if (e.key === "Escape" && s.confirm) { s.confirm = false; render(); } };

  root.addEventListener("click", onClick);
  root.addEventListener("input", onInput);
  root.addEventListener("submit", onSubmit);
  document.addEventListener("keydown", onKey);
  render(); load();
  return () => {
    root.removeEventListener("click", onClick); root.removeEventListener("input", onInput);
    root.removeEventListener("submit", onSubmit); document.removeEventListener("keydown", onKey);
  };
}
