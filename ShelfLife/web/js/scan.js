// Scan tab: Photo -> Check -> Save.
import { api, explain } from "./api.js";
import { rerender } from "./dom.js";
import { esc, icon, unitOptions, storageOptions, dozenHint, isCount, apiUnit, amount, shortDate, cap, todayIso, plural } from "./util.js";

const UNSURE = 0.6;   // below this confidence the user has to check the item

export function mount(root) {
  let nextKey = 1;
  const blankDraft = () => ({ name: "", qty: "1", unit: "ct", storage: "fridge", exp: "" });
  const s = { stage: "photo", photo: "", items: [], draft: blankDraft(), saved: [], error: "", busy: false, undo: null };

  const fromScan = (r) => ({
    key: nextKey++, name: r.name ? cap(r.name) : "", qty: String(r.quantity ?? 1), unit: isCount(r.unit) ? "ct" : r.unit,
    storage: r.storage || "fridge", exp: r.estimated_expiration || "", conf: r.confidence ?? 1, category: r.category || "other",
    boxes: r.boxes || [], corrected: false, manual: false,
  });
  const unsure = (it) => !it.manual && it.conf < UNSURE;
  const pending = () => s.items.filter((it) => unsure(it) && !it.corrected).length;
  const ordered = () => [...s.items].sort((a, b) => rank(a) - rank(b) || a.key - b.key);
  const rank = (it) => (it.manual ? 1 : unsure(it) ? 2 : 0);

  const stepper = () => {
    const at = { photo: 1, scanning: 1, check: 2, discarded: 2, saved: 3 }[s.stage];
    const li = (n, label) => {
      const cls = n < at ? "done" : n === at ? "now" : "";
      return `<li class="${cls}"${n === at ? ' aria-current="step"' : ""}><i>${n < at ? icon.check() : n}</i>${label}</li>`;
    };
    return `<ol class="steps" aria-label="Progress">${li(1, "Photo")}${li(2, "Check")}${li(3, "Save")}</ol>`;
  };

  const photoBlock = () => {
    const boxes = s.stage === "check" ? s.items.filter((it) => !it.manual).flatMap((it) => it.boxes.map((b) => ({ b, it }))) : [];
    const frame = s.photo
      ? `<div class="photo-frame"><span class="photo-fit"><img src="${s.photo}" alt="Your photo">${boxes.map(({ b, it }) => `<div class="box${unsure(it) ? " unsure" : ""}" aria-hidden="true" style="left:${b.x1 * 100}%;top:${b.y1 * 100}%;width:${(b.x2 - b.x1) * 100}%;height:${(b.y2 - b.y1) * 100}%"><span>${esc(it.name)}${unsure(it) ? "?" : ""} ${Math.round(it.conf * 100)}%</span></div>`).join("")}</span>
         ${s.stage === "scanning" ? `<div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;background:oklch(0.2 0.02 165 / 0.6)"><p class="h3 yolk">Finding your food…</p></div>` : ""}</div>`
      : `<button type="button" class="dropzone" data-act="take"><span class="bubble">${icon.camera(40, 2)}</span><span class="h2" style="font-size:clamp(28px,3.4vw,36px)">Add a photo of your groceries</span><span class="note" style="font-size:15px">A grocery haul or your open fridge both work.</span></button>`;
    return `<section aria-label="Your photo" class="photo-row">
      <figure class="photo">${frame}${s.stage === "check" && boxes.length ? `<figcaption class="note" style="padding:10px 8px 4px">Green boxes: we're sure. Yellow dashed box: please check it.</figcaption>` : ""}</figure>
      <div class="side">
        <button type="button" class="btn btn-yolk" data-act="take"${s.busy ? " disabled" : ""}>${icon.camera()} ${s.photo ? "Take another photo" : "Take a photo"}</button>
        <button type="button" class="btn btn-chalk" data-act="choose"${s.busy ? " disabled" : ""}>${icon.image()} Choose from photos</button>
        <div class="tips"><p class="h3 yolk" style="font-size:24px;margin:0">Tips for a good scan</p><ul><li>Good light, labels facing the camera</li><li>Spread things out so they don't overlap</li><li>The first scan can take about 20 seconds</li></ul></div>
      </div>
    </section>`;
  };

  const row = (it) => {
    const un = unsure(it), warn = un && !it.corrected ? " warn" : "";
    const hint = dozenHint(it.qty, it.unit);
    const id = (f) => `f-${it.key}-${f}`;
    return `<div class="scanrow">
      ${un ? `<div class="warnline" id="w-${it.key}">${!it.corrected ? `<span class="yolk">Not sure about this item, please check</span>` : ""}
        <label style="color:${it.corrected ? "var(--green)" : "var(--chalk)"}"><input type="checkbox" data-key="${it.key}" data-f="corrected"${it.corrected ? " checked" : ""}> Corrected</label></div>` : ""}
      <label class="c-name">${un ? "" : `<span class="lbl">Item</span>`}<input id="${id("name")}" class="field${warn}" value="${esc(it.name)}" data-key="${it.key}" data-f="name" aria-label="Item name">
        ${it.manual ? `<span class="hint" style="color:oklch(0.95 0.012 95 / 0.65)">Added by you</span>` : ""}</label>
      <label class="c-qty"><span class="lbl">Qty</span><input id="${id("qty")}" class="field${warn}" type="number" min="0" step="any" inputmode="decimal" value="${esc(it.qty)}" data-key="${it.key}" data-f="qty" aria-label="Quantity">${hint ? `<span class="hint">${hint}</span>` : ""}</label>
      <label class="c-unit"><span class="lbl">Unit</span><select class="field${warn}" data-key="${it.key}" data-f="unit" aria-label="Unit">${unitOptions(it.unit)}</select></label>
      <label class="c-store"><span class="lbl">Storage</span><select class="field${warn}" data-key="${it.key}" data-f="storage" aria-label="Storage">${storageOptions(it.storage)}</select></label>
      <label class="c-exp"><span class="lbl">Estimated expiry</span><input id="${id("exp")}" class="field${warn}" type="date" value="${esc(it.exp)}" data-key="${it.key}" data-f="exp" aria-label="Estimated expiry"></label>
      <button type="button" class="btn-x c-x" style="height:40px;width:40px" data-act="remove" data-key="${it.key}" aria-label="Remove ${esc(it.name)}">${icon.trash()}</button>
    </div>`;
  };

  const checkBlock = () => {
    const n = s.items.length, p = pending(), d = s.draft;
    const draftOk = d.name.trim() && Number(d.qty) > 0 && d.exp;
    return `<section aria-labelledby="found" style="display:flex;flex-direction:column;gap:16px">
      <div><h2 id="found" class="h2 green">We found ${n}${p ? ` <span class="yolk" title="${plural(p, "item")} to check">(?)</span>` : ""} ${n === 1 ? "item" : "items"}</h2>
        <p class="note">Fix anything that's wrong, remove what isn't food, then save.</p></div>
      <div class="panel">
        <div class="hdr"><span style="flex:1 1 200px">Item</span><span style="flex:0 0 80px">Qty</span><span style="flex:0 0 124px">Unit</span><span style="flex:0 0 120px">Storage</span><span style="flex:0 0 164px">Estimated expiry</span><span style="flex:0 0 40px"></span></div>
        ${n ? ordered().map(row).join("") : `<p class="loading">Nothing found in this photo. Add items below, or take another photo.</p>`}
        <form class="missed" data-form="missed">
          <p style="margin:0 0 12px;font-size:15px;font-weight:800">Something we missed? <span style="font-weight:500;color:var(--chalk-70)">Fill in every field, then add it.</span></p>
          <div class="scanrow">
            <label class="c-name"><span class="flbl">Item</span><input id="d-name" class="field" value="${esc(d.name)}" data-d="name" placeholder="e.g. milk" autocomplete="off" required></label>
            <label class="c-qty"><span class="flbl">Qty</span><input id="d-qty" class="field" type="number" min="0" step="any" value="${esc(d.qty)}" data-d="qty" required></label>
            <label class="c-unit"><span class="flbl">Unit</span><select class="field" data-d="unit">${unitOptions(d.unit)}</select></label>
            <label class="c-store"><span class="flbl">Storage</span><select class="field" data-d="storage">${storageOptions(d.storage)}</select></label>
            <label class="c-exp"><span class="flbl">Estimated expiry</span><input id="d-exp" class="field" type="date" value="${esc(d.exp)}" data-d="exp" required></label>
            <button type="submit" class="btn btn-chalk btn-sm" style="min-height:40px"${draftOk ? "" : " disabled"}>${icon.plus()} Add</button>
          </div>
        </form>
      </div>
      <div style="display:flex;flex-wrap:wrap;align-items:center;gap:16px">
        <button type="button" class="btn btn-yolk" data-act="save"${p || !n || s.busy ? " disabled" : ""}>${icon.fridge()} ${s.busy ? "Adding…" : `Add ${plural(n, "item")} to inventory`}</button>
        <button type="button" class="btn btn-chalk" data-act="cancel">${icon.x()} Cancel</button>
        ${p ? `<p class="yolk" style="margin:0;font-size:14px;font-weight:800">Tick Corrected or delete the ${p === 1 ? "item" : p + " items"} marked “Not sure” before adding.</p>`
          : `<p class="note">You can still change dates later on the Inventory tab.</p>`}
      </div>
    </section>`;
  };

  const savedBlock = () => `<section role="status" class="confirm-card" aria-labelledby="added-title">
    <div style="display:flex;align-items:center;gap:16px"><span class="tick-big">${icon.check(2.6).replace('width="14" height="14"', 'width="28" height="28"')}</span>
      <div><h2 id="added-title" class="h2 green" style="font-size:clamp(32px,4vw,44px);line-height:1">Added ${plural(s.saved.length, "item")} to inventory</h2>
      <p class="note" style="margin-top:6px;font-size:15px">You can change dates any time on the Inventory tab.</p></div></div>
    <ul style="list-style:none;margin:0;padding:0;border-top:2px dashed oklch(0.95 0.012 95 / 0.2)">
      ${s.saved.map((it) => `<li class="addrow"><span class="a-name"><b>${esc(it.name)}</b> <span class="muted">${esc(amount(it.quantity, it.unit))}</span></span><span class="muted">${esc(cap(it.storage))}</span><span class="muted">Estimated expiry: <b style="color:var(--chalk)">${esc(shortDate(it.expires_on))}</b></span></li>`).join("")}
    </ul>
    <div style="display:flex;flex-wrap:wrap;gap:12px"><a class="btn btn-yolk" href="#/inventory">${icon.fridge()} Go to Inventory</a><button type="button" class="btn btn-chalk" data-act="more">${icon.camera(18, 2.2)} Scan more</button></div>
  </section>`;

  const view = () => `
    <div style="display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;gap:16px 32px">
      <div><h1 class="h1">Scan your groceries</h1><p class="sub">Photograph a grocery haul or your open fridge, then check what we found before it's saved</p></div>
      ${stepper()}
    </div>
    ${s.error ? `<p class="banner" role="alert">${s.error}</p>` : ""}
    ${s.stage === "saved" ? savedBlock() : photoBlock()}
    ${s.stage === "check" ? checkBlock() : ""}
    ${s.stage === "discarded" ? `<section role="status" class="confirm-card" style="flex-direction:row;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:16px;padding:20px 24px">
      <div><p class="h3" style="margin:0">Scan discarded</p><p class="note">Nothing was saved. Take another photo whenever you're ready.</p></div>
      <button type="button" class="btn btn-chalk" data-act="undo">${icon.undo()} Undo</button></section>` : ""}
    <input type="file" accept="image/*" capture="environment" id="pick-camera" hidden>
    <input type="file" accept="image/*" id="pick-file" hidden>`;

  const render = () => rerender(root, view());

  const runScan = async (file) => {
    if (!file) return;
    if (s.photo) URL.revokeObjectURL(s.photo);
    s.photo = URL.createObjectURL(file); s.stage = "scanning"; s.busy = true; s.error = ""; render();
    try {
      const res = await api.scan(file);
      s.items = (res.items || []).map(fromScan);
      s.draft = blankDraft(); s.stage = "check";
    } catch (e) { s.error = explain(e); s.stage = "photo"; }
    s.busy = false; render();
  };

  const onClick = async (e) => {
    const b = e.target.closest("[data-act]");
    if (!b) return;
    const act = b.dataset.act;
    if (act === "take") root.querySelector("#pick-camera").click();
    else if (act === "choose") root.querySelector("#pick-file").click();
    else if (act === "remove") { s.items = s.items.filter((it) => it.key !== Number(b.dataset.key)); render(); }
    else if (act === "cancel") { s.undo = { items: s.items, draft: s.draft }; s.stage = "discarded"; render(); }
    else if (act === "undo") { Object.assign(s, s.undo, { stage: "check", undo: null }); render(); }
    else if (act === "more") {
      if (s.photo) URL.revokeObjectURL(s.photo);
      Object.assign(s, { stage: "photo", photo: "", items: [], saved: [], draft: blankDraft(), error: "" }); render(); window.scrollTo(0, 0);
    } else if (act === "save") {
      if (pending() || !s.items.length) return;
      s.busy = true; render();
      try {
        const payload = s.items.filter((it) => it.name.trim()).map((it) => ({
          name: it.name.trim(), category: it.category, quantity: Number(it.qty) || 1, unit: apiUnit(it.unit),
          storage: it.storage, purchased_on: todayIso(), ...(it.exp ? { expires_on: it.exp } : {}),
        }));
        s.saved = await api.confirm(payload); s.stage = "saved"; s.error = "";
      } catch (err) { s.error = explain(err); }
      s.busy = false; render(); window.scrollTo(0, 0);
    }
  };

  const onInput = (e) => {
    const t = e.target;
    if (t.dataset.key && t.dataset.f) {
      const it = s.items.find((x) => x.key === Number(t.dataset.key));
      if (!it) return;
      it[t.dataset.f] = t.type === "checkbox" ? t.checked : t.value;
      if (t.dataset.f !== "name") render();   // renaming changes nothing else on screen
    } else if (t.dataset.d) {
      s.draft[t.dataset.d] = t.value;
      const btn = root.querySelector('form[data-form="missed"] button[type=submit]');
      const d = s.draft;
      if (btn) btn.disabled = !(d.name.trim() && Number(d.qty) > 0 && d.exp);
    }
  };

  // suggest storage and expiry for a typed food (the user can still change them)
  const onChange = async (e) => {
    const t = e.target;
    if (t.id === "pick-camera" || t.id === "pick-file") { runScan(t.files?.[0]); t.value = ""; return; }
    if (t.dataset.d === "name" && t.value.trim() && !s.draft.exp) {
      try {
        const est = await api.estimate(t.value.trim());
        if (s.draft.name.trim() === t.value.trim()) {
          s.draft.exp = s.draft.exp || est.estimated_expiration;
          s.draft.storage = est.storage || s.draft.storage;
          if (isCount(est.unit) === false && est.unit) s.draft.unit = est.unit;
          render();
        }
      } catch { /* leave the fields for the user */ }
    }
  };

  const onSubmit = (e) => {
    if (e.target.dataset.form !== "missed") return;
    e.preventDefault();
    const d = s.draft;
    if (!(d.name.trim() && Number(d.qty) > 0 && d.exp)) return;
    s.items.push({ key: nextKey++, name: cap(d.name.trim()), qty: d.qty, unit: d.unit, storage: d.storage, exp: d.exp, conf: 1, category: "other", boxes: [], corrected: false, manual: true });
    s.draft = blankDraft(); render();
    root.querySelector("#d-name")?.focus();
  };

  root.addEventListener("click", onClick);
  root.addEventListener("input", onInput);
  root.addEventListener("change", onChange);
  root.addEventListener("submit", onSubmit);
  render();
  return () => {
    if (s.photo) URL.revokeObjectURL(s.photo);
    root.removeEventListener("click", onClick); root.removeEventListener("input", onInput);
    root.removeEventListener("change", onChange); root.removeEventListener("submit", onSubmit);
  };
}
