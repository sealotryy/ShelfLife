// Recipes tab: TheMealDB recipes for what needs eating, with real photos.
import { api, explain } from "./api.js";
import { store } from "./store.js";
import { rerender } from "./dom.js";
import { esc, safeUrl, icon, plate, daysUntil, statusOf, statusHue, tone, sameFood, amount, cap, plural } from "./util.js";

// TheMealDB has no meal-time field, so each meal type maps to TheMealDB categories (strCategory).
const MEAL_TYPES = [
  { id: "breakfast", label: "Breakfast", word: "breakfast", cats: ["Breakfast"] },
  { id: "starters", label: "Starters", word: "starter", cats: ["Starter"] },
  { id: "mains", label: "Main dishes", word: "main dish", cats: ["Beef", "Chicken", "Goat", "Lamb", "Pasta", "Pork", "Seafood", "Vegan", "Vegetarian"] },
  { id: "snacks", label: "Snacks", word: "snack", cats: ["Side"] },
  { id: "desserts", label: "Desserts", word: "dessert", cats: ["Dessert"] },
  { id: "other", label: "Other", word: "other", cats: ["Miscellaneous"] },
];
const MAX_MEALS = 12;
const cache = new Map();   // TheMealDB id -> full meal (lookup.php), shared across visits to the tab

const ingredientsOf = (m) => {
  const out = [];
  for (let i = 1; i <= 20; i++) {
    const name = (m["strIngredient" + i] || "").trim();
    if (name) out.push({ name, measure: (m["strMeasure" + i] || "").trim() });
  }
  return out;
};
const stepsOf = (m) => {
  let lines = String(m.strInstructions || "").split(/\r?\n+/).map((l) => l.trim())
    .filter((l) => l && !/^(step\s*)?\d+[.):]?$/i.test(l));
  if (lines.length <= 2) lines = lines.join(" ").split(/(?<=\.)\s+(?=[A-Z])/).map((l) => l.trim()).filter(Boolean);
  return lines.map((l) => l.replace(/^(step\s*)?\d+[.):]\s*/i, ""));
};

async function lookup(id) {
  if (cache.has(id)) return cache.get(id);
  const res = await api.mealLookup(id);
  const meal = res?.meals?.[0] || null;
  if (meal) cache.set(id, meal);
  return meal;
}

export function mount(root) {
  const s = {
    inv: [], chips: [], ing: null, query: "", queryDraft: "", types: [], meals: [], mealId: null, pinned: null,
    loading: true, listLoading: false, error: "", listError: "", savedOpen: false, added: {}, adding: false,
  };
  let token = 0;   // ignore answers from an older search

  const starred = () => store.get("starred", []);
  const isStarred = (id) => starred().some((r) => r.id === id);
  const haveItem = (name) => s.inv.find((it) => sameFood(it.name, name));

  const loadInventory = async () => {
    try {
      s.inv = (await api.inventory()).map((it) => ({ ...it, days: daysUntil(it.expires_on) }));
      const seen = new Set();
      s.chips = s.inv.filter((it) => it.days != null).sort((a, b) => a.days - b.days)
        .filter((it) => { if ([...seen].some((n) => sameFood(n, it.name))) return false; seen.add(it.name); return true; }).slice(0, 10);
      s.ing = s.chips[0] || null;
    } catch (e) { s.error = explain(e); }
    s.loading = false;
    render();
    if (s.ing) loadMeals();
  };

  // TheMealDB filter.php for the picked ingredient (or search.php), then lookup.php for each meal
  const loadMeals = async () => {
    const my = ++token;
    s.listLoading = true; s.listError = ""; s.meals = []; render();
    try {
      let list = [];
      if (s.query) {
        list = (await api.mealSearch(s.query)).meals || [];
        list.forEach((m) => cache.set(m.idMeal, m));
      } else if (s.ing) {
        const n = s.ing.name.trim().toLowerCase();
        // TheMealDB lists some foods only in the plural: strawberry -> strawberries, potato -> potatoes
        const many = n.endsWith("s") ? n : /[^aeiou]y$/.test(n) ? n.slice(0, -1) + "ies" : /[^aeiou]o$/.test(n) ? n + "es" : n + "s";
        const tries = [...new Set([n, n.replace(/s$/, ""), many, n + "s", n.split(" ").pop()])];
        for (const t of tries) { list = (await api.mealFilter(t)).meals || []; if (list.length) break; }
      }
      list = list.slice(0, MAX_MEALS);
      const full = await Promise.all(list.map((m) => lookup(m.idMeal).catch(() => null)));
      if (my !== token) return;
      s.meals = full.filter(Boolean);
      if (!s.meals.some((m) => m.idMeal === s.mealId)) s.mealId = null;
    } catch (e) { if (my === token) s.listError = explain(e); }
    if (my === token) { s.listLoading = false; render(); }
  };

  const fitsType = (m) => !s.types.length || MEAL_TYPES.some((t) => s.types.includes(t.id) && t.cats.includes(m.strCategory));
  const shown = () => s.meals.filter(fitsType);
  const current = () => (s.pinned && cache.get(s.pinned)) || shown().find((m) => m.idMeal === s.mealId) || shown()[0] || null;

  const img = (m, cls, preview) => m.strMealThumb && safeUrl(m.strMealThumb)
    ? `<img class="${cls}" src="${esc(m.strMealThumb + (preview ? "/preview" : ""))}" alt="${preview ? "" : "Photo of " + esc(m.strMeal)}" loading="lazy" data-fallback="${cls}">`
    : plate(cls);

  const view = () => {
    if (s.loading) return `<p class="loading">Loading your kitchen…</p>`;
    const list = shown(), meal = current(), stars = starred();
    const picked = MEAL_TYPES.filter((t) => s.types.includes(t.id)).map((t) => t.word);
    const typeOr = picked.length > 1 ? picked.slice(0, -1).join(", ") + " or " + picked.at(-1) : picked[0] || "";
    const title = `${list.length} ${typeOr ? typeOr + " " : ""}${list.length === 1 ? "recipe" : "recipes"}${s.query ? ` for “${esc(s.query)}”` : s.ing ? ` with ${esc(s.ing.name.toLowerCase())}` : ""}:`;
    const past = !s.query && s.ing && s.ing.days < 0;

    return `
    <div style="display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;gap:16px 32px">
      <div><h1 class="h1">Cook what needs to be eaten</h1><p class="sub">Pick something from your kitchen to see recipes that use it</p></div>
      <form role="search" data-form="search" style="display:flex;gap:8px;flex:0 1 380px;min-width:0">
        <label style="flex:1 1 auto;min-width:0"><span class="sr-only">Search recipes</span><input id="q" class="field" type="search" value="${esc(s.queryDraft)}" placeholder="Search recipes, e.g. pasta" style="min-height:44px"></label>
        <button type="submit" class="btn btn-chalk" style="padding:0 16px;min-height:44px;border-radius:8px;font-size:15px">${icon.search()} Search</button>
      </form>
    </div>
    ${s.error ? `<p class="banner" role="alert">${s.error}</p>` : ""}

    <section aria-labelledby="start-with" style="display:flex;flex-direction:column;gap:12px">
      <h2 id="start-with" class="h2 green">Select items to use</h2>
      ${s.chips.length ? `<div role="group" aria-label="Select items to use" class="chips">${s.chips.map((c) => {
        const on = !s.query && s.ing?.id === c.id, h = statusHue(c.days);
        return `<button type="button" class="chip" data-act="ing" data-id="${esc(c.id)}" aria-pressed="${on}" style="${on ? "" : `border-color:${tone(h, 0.55)}`}">${esc(cap(c.name))} <small style="color:${on ? "oklch(0.27 0.03 60 / 0.75)" : tone(h)}">${statusOf(c.days)}</small></button>`;
      }).join("")}</div>` : `<p class="note">Nothing with a date in your kitchen yet. Scan groceries, or search for a recipe.</p>`}
      ${past ? `<p role="note" class="red" style="margin:0;font-size:14px;font-weight:800">${esc(cap(s.ing.name))} is ${statusOf(s.ing.days).replace(" past", " past its date")}. Check it before cooking.</p>` : ""}
      <div role="group" aria-labelledby="meal-label" class="mealrow">
        <span id="meal-label" style="font-size:15px;font-weight:800;color:var(--chalk-80)">Meal:</span>
        <div style="display:flex;flex-wrap:wrap;gap:8px">${MEAL_TYPES.map((t) => {
          const on = s.types.includes(t.id);
          return `<button type="button" class="mtype" data-act="type" data-id="${t.id}" aria-pressed="${on}">${on ? icon.check(3) : ""}${t.label}</button>`;
        }).join("")}</div>
        <div class="dd">
          <button type="button" class="mtype" data-act="saved" aria-expanded="${s.savedOpen}" style="border-color:oklch(0.86 0.13 90 / 0.5)">${icon.star(true).replace(/width="22" height="22"/, 'width="15" height="15"')} Saved (${stars.length}) ${icon.down(s.savedOpen)}</button>
          ${s.savedOpen ? `<div class="dd-panel" role="menu" aria-label="Saved recipes">${stars.length ? stars.map((r) => `<button type="button" role="menuitem" class="dd-item" data-act="open-saved" data-id="${esc(r.id)}"><b>${esc(r.name)}</b><span class="note" style="font-size:13px">${esc([r.area, r.cat].filter(Boolean).join(", "))}</span></button>`).join("") : `<p class="note" style="padding:8px 10px">Star a recipe to save it here</p>`}</div>` : ""}
        </div>
        ${s.types.length ? `<button type="button" class="linkish" data-act="all-types">Show all meals</button>` : ""}
      </div>
    </section>

    <div class="layout">
      <section aria-labelledby="results" style="display:flex;flex-direction:column;gap:12px;min-width:0">
        <div style="display:flex;flex-wrap:wrap;align-items:baseline;justify-content:space-between;gap:8px 16px">
          <h2 id="results" class="h3">${s.listLoading ? "Finding recipes…" : title}</h2>
          ${s.query ? `<button type="button" class="btn btn-chalk btn-sm" data-act="clear-search">Clear search</button>` : ""}
        </div>
        ${s.listError ? `<p class="banner" role="alert">${s.listError}</p>` : ""}
        ${s.listLoading ? `<p class="loading">Asking TheMealDB…</p>` : list.length ? `<ul class="panel meals">${list.map((m) => {
          const ings = ingredientsOf(m), have = ings.filter((i) => haveItem(i.name)).length, on = meal && m.idMeal === meal.idMeal, star = isStarred(m.idMeal);
          return `<li><button type="button" class="meal" data-act="open" data-id="${esc(m.idMeal)}" aria-current="${!!on}">${img(m, "thumb", true)}
            <span style="min-width:0;display:flex;flex-direction:column;gap:4px"><span style="font-size:17px;font-weight:800;line-height:1.2">${esc(m.strMeal)}</span>
            <span class="note">${esc([m.strArea, m.strCategory].filter(Boolean).join(", "))}</span>
            <span style="font-size:14px;font-weight:700;color:${have === ings.length ? "var(--green)" : "var(--chalk-80)"}">You have ${have} of ${ings.length}</span></span></button>
            <button type="button" class="star" data-act="star" data-id="${esc(m.idMeal)}" aria-pressed="${star}" aria-label="${star ? "Remove " + esc(m.strMeal) + " from saved recipes" : "Save " + esc(m.strMeal)}"><span class="ic"><span class="swap ${star ? "off" : "on"}" style="position:absolute;inset:0">${icon.star(false)}</span><span class="swap ${star ? "on" : "off"}" style="position:absolute;inset:0">${icon.star(true)}</span></span></button></li>`;
        }).join("")}</ul>` : !s.listError && (s.ing || s.query) ? `<div class="empty"><p class="h3" style="margin:0">${s.meals.length ? `No ${esc(typeOr)} recipes here` : "Nothing on TheMealDB yet"}</p><p class="note" style="margin-top:8px;font-size:15px">${s.meals.length ? `None of the ${plural(s.meals.length, "recipe")} fit that meal. Pick another meal or show all meals.` : s.query ? `No recipes match “${esc(s.query)}”. Try one word, like rice or beef.` : `TheMealDB has no recipes listing ${esc(s.ing.name.toLowerCase())}. Try searching instead.`}</p></div>` : ""}
        <p class="note" style="font-size:13px;color:var(--chalk-60)">Recipes from TheMealDB</p>
        ${meal ? stockTable(meal) : ""}
      </section>
      ${meal ? detail(meal) : ""}
    </div>`;
  };

  const stockTable = (m) => {
    const rows = ingredientsOf(m).map((i) => ({ i, it: haveItem(i.name) })).filter((x) => x.it);
    if (!rows.length) return "";
    return `<section aria-labelledby="mine-title" style="margin-top:12px;display:flex;flex-direction:column;gap:8px">
      <h2 id="mine-title" class="h3 green">What's in stock for this recipe:</h2>
      <div class="panel" style="padding:8px 16px">
        <div class="stock head"><span>Item</span><span>You have</span><span>Recipe uses</span></div>
        ${rows.map(({ i, it }) => `<div class="stock"><span style="min-width:0"><b>${esc(cap(it.name))}</b>${it.days != null && it.days <= 2 ? `<span style="display:block;font-size:13px;font-weight:800;color:${tone(statusHue(it.days))}">${statusOf(it.days).replace(" left", "")}</span>` : ""}</span>
          <span><b>${esc(amount(it.quantity, it.unit))}</b><span class="note" style="display:block;font-size:13px">${esc(cap(it.storage))}</span></span><span class="muted">${esc(i.measure)}</span></div>`).join("")}
      </div></section>`;
  };

  const detail = (m) => {
    const ings = ingredientsOf(m).map((i) => ({ ...i, it: haveItem(i.name) }));
    const missing = ings.filter((i) => !i.it);
    const added = s.added[m.idMeal];
    const steps = stepsOf(m);
    return `<article aria-labelledby="meal-title" class="panel" style="min-width:0">
      ${img(m, "hero-img", false)}
      <div style="padding:16px 16px 12px;display:flex;flex-direction:column;gap:24px">
        <div><h2 id="meal-title" class="h1" style="font-size:clamp(34px,4vw,44px);line-height:1">${esc(m.strMeal)}</h2>
          <div style="margin-top:8px;display:flex;flex-wrap:wrap;gap:8px">${[m.strArea, m.strCategory].filter(Boolean).map((t) => `<span class="pill">${esc(t)}</span>`).join("")}</div></div>
        <section aria-labelledby="ing-title">
          <div class="dash-head"><h3 id="ing-title" class="h3 green">Ingredients</h3><span style="font-size:14px;font-weight:700;color:oklch(0.95 0.012 95 / 0.75)">You have ${ings.length - missing.length} of ${ings.length}</span></div>
          <ul class="ings">${ings.map((i) => `<li>${i.it ? `<span class="dot have">${icon.check(3).replace('width="14" height="14"', 'width="12" height="12"')}</span>` : `<span class="dot need" aria-hidden="true"></span>`}
            <span style="min-width:0"><b>${esc(i.name)}</b> <span class="muted">${esc(i.measure)}</span><span class="sr-only">${i.it ? "(in your kitchen)" : "(need to buy)"}</span></span>
            ${i.it && i.it.days != null && i.it.days <= 2 ? `<span style="margin-left:auto;flex-shrink:0;font-size:13px;font-weight:800;color:${tone(statusHue(i.it.days))}">${statusOf(i.it.days).replace(" left", "")}</span>` : ""}</li>`).join("")}</ul>
          <div style="margin-top:16px;display:flex;flex-wrap:wrap;align-items:center;gap:12px 16px">
            ${missing.length ? `<button type="button" class="btn btn-yolk" data-act="add-missing" data-id="${esc(m.idMeal)}"${added || s.adding ? " disabled" : ""}>
              <span class="ic"><span class="swap ${added ? "off" : "on"}" style="position:absolute;inset:0">${icon.cart()}</span><span class="swap ${added ? "on" : "off"}" style="position:absolute;inset:0">${icon.check(2.4).replace('width="14" height="14"', 'width="18" height="18"')}</span></span>
              ${added ? `Added ${missing.length} to Shopping` : `Add ${missing.length} missing to Shopping`}</button>` : `<p class="green" style="margin:0;font-size:15px;font-weight:800">You have everything for this one.</p>`}
          </div>
        </section>
        ${steps.length ? `<section aria-labelledby="method-title"><h3 id="method-title" class="h3 green dash-head" style="display:block">Method</h3>
          <ol class="steps-list">${steps.map((t, n) => `<li><b aria-hidden="true">${n + 1}</b><span style="min-width:0;max-width:62ch">${esc(t)}</span></li>`).join("")}</ol></section>` : ""}
        <div style="display:flex;flex-wrap:wrap;gap:12px">
          ${safeUrl(m.strYoutube) ? `<a class="btn btn-chalk" href="${esc(m.strYoutube)}" target="_blank" rel="noopener">${icon.play()} Watch the video</a>` : ""}
          <a class="btn btn-chalk" href="https://www.themealdb.com/meal.php?c=${esc(m.idMeal)}" target="_blank" rel="noopener">${icon.out()} Open on TheMealDB</a>
        </div>
      </div>
    </article>`;
  };

  const render = () => rerender(root, view());

  const onClick = async (e) => {
    const b = e.target.closest("[data-act]");
    if (!b) { if (s.savedOpen && !e.target.closest(".dd")) { s.savedOpen = false; render(); } return; }
    const act = b.dataset.act, id = b.dataset.id;
    if (act === "ing") { s.ing = s.chips.find((c) => c.id === id); s.query = ""; s.queryDraft = ""; s.pinned = null; s.mealId = null; loadMeals(); }
    else if (act === "type") { s.types = s.types.includes(id) ? s.types.filter((x) => x !== id) : [...s.types, id]; s.pinned = null; render(); }
    else if (act === "all-types") { s.types = []; render(); }
    else if (act === "open") { s.mealId = id; s.pinned = null; render(); }
    else if (act === "saved") { s.savedOpen = !s.savedOpen; render(); }
    else if (act === "open-saved") {
      s.savedOpen = false;
      try { await lookup(id); s.pinned = id; } catch (err) { s.listError = explain(err); }
      render();
    } else if (act === "star") {
      const m = cache.get(id);
      store.update("starred", [], (list) => list.some((r) => r.id === id) ? list.filter((r) => r.id !== id)
        : [...list, { id, name: m?.strMeal || "", area: m?.strArea || "", cat: m?.strCategory || "", thumb: m?.strMealThumb || "" }]);
      render();
    } else if (act === "clear-search") { s.query = ""; s.queryDraft = ""; s.pinned = null; loadMeals(); }
    else if (act === "add-missing") {
      const m = cache.get(id);
      if (!m) return;
      const missing = ingredientsOf(m).filter((i) => !haveItem(i.name));
      s.adding = true; render();
      try { await api.addShopping(missing.map((i) => ({ name: i.name, amount: i.measure, recipe: m.strMeal }))); s.added[id] = true; s.error = ""; }
      catch (err) { s.error = explain(err); }
      s.adding = false; render();
    }
  };
  const onInput = (e) => { if (e.target.id === "q") s.queryDraft = e.target.value; };
  const onSubmit = (e) => {
    if (e.target.dataset.form !== "search") return;
    e.preventDefault();
    s.query = s.queryDraft.trim(); s.pinned = null; s.mealId = null;
    loadMeals();
  };
  // a recipe photo that fails to load becomes the plate drawing
  const onError = (e) => { const t = e.target; if (t.tagName === "IMG" && t.dataset.fallback) t.outerHTML = plate(t.dataset.fallback); };
  const onKey = (e) => { if (e.key === "Escape" && s.savedOpen) { s.savedOpen = false; render(); } };

  root.addEventListener("click", onClick);
  root.addEventListener("input", onInput);
  root.addEventListener("submit", onSubmit);
  root.addEventListener("error", onError, true);
  root.addEventListener("keydown", onKey);
  render(); loadInventory();
  return () => {
    token++;
    root.removeEventListener("click", onClick); root.removeEventListener("input", onInput);
    root.removeEventListener("submit", onSubmit); root.removeEventListener("error", onError, true); root.removeEventListener("keydown", onKey);
  };
}
