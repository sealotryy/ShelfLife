import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../services/api";
import type { ShoppingItem } from "../types";

export default function Shopping() {
  const [items, setItems] = useState<ShoppingItem[]>([]);
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = () =>
    api.shoppingList().then(setItems).catch((e) => setError(e.message)).finally(() => setLoading(false));
  useEffect(() => { load(); }, []);

  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
      await load();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const add = (e: React.FormEvent) => {
    e.preventDefault();
    const n = name.trim();
    if (!n) return;
    setName("");
    setNotice(null);
    run(() => api.addToShopping([{ name: n, amount: "" }]));
  };
  const toggle = (it: ShoppingItem) => {
    setItems((prev) => prev.map((x) => (x.id === it.id ? { ...x, checked: !x.checked } : x)));
    api.updateShopping(it.id, { checked: !it.checked }).catch((e) => { setError(e.message); load(); });
  };
  const stock = () => run(async () => {
    const r = await api.stockBought();
    const other = r.cleared - r.added.length;
    setNotice(r.added.length
      ? `Added ${r.added.map((a) => a.name).join(", ")} to your inventory with estimated dates.` +
        (other ? ` ${other} other item${other === 1 ? "" : "s"} cleared.` : "")
      : `Cleared ${r.cleared} item${r.cleared === 1 ? "" : "s"} (none are foods the app tracks).`);
  });

  const toBuy = items.filter((it) => !it.checked);
  const bought = items.filter((it) => it.checked);

  const row = (it: ShoppingItem) => (
    <li key={it.id} className="flex items-center gap-3 py-2">
      <input type="checkbox" checked={it.checked} onChange={() => toggle(it)}
        className="h-5 w-5 accent-emerald-600" aria-label={`Bought ${it.name}`} />
      <div className="min-w-0 flex-1">
        <p className={it.checked ? "text-slate-400 line-through" : ""}>
          {it.name}{it.amount && <span className="ml-2 text-sm text-slate-500">{it.amount}</span>}
        </p>
        {it.recipe && <p className="truncate text-xs text-slate-400">for {it.recipe}</p>}
      </div>
      <button onClick={() => run(() => api.deleteShopping(it.id))} disabled={busy}
        className="rounded px-2 text-lg leading-none text-slate-400 hover:text-red-600" aria-label={`Remove ${it.name}`}>
        ×
      </button>
    </li>
  );

  return (
    <div className="mx-auto max-w-xl space-y-4">
      <form onSubmit={add} className="flex gap-2">
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Add an item, e.g. rice"
          className="min-w-0 flex-1 rounded-lg border px-3 py-2" />
        <button disabled={busy || !name.trim()} className="rounded-lg bg-emerald-600 px-4 py-2 text-white disabled:opacity-50">
          Add
        </button>
      </form>
      {error && <p className="rounded bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {notice && <p className="rounded bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}
      {loading ? <p>Loading list...</p> : items.length === 0 ? (
        <div className="rounded-xl border border-dashed p-8 text-center text-sm text-slate-600">
          Your shopping list is empty. Add items above, or from a recipe on the{" "}
          <Link to="/recipes" className="text-emerald-700 underline">Recipes</Link> page.
        </div>
      ) : (
        <>
          {toBuy.length > 0 && (
            <section className="rounded-xl border bg-white px-4 py-2">
              <h2 className="pt-2 font-semibold">To buy ({toBuy.length})</h2>
              <ul className="divide-y">{toBuy.map(row)}</ul>
            </section>
          )}
          {bought.length > 0 && (
            <section className="rounded-xl border bg-white px-4 py-2">
              <h2 className="pt-2 font-semibold">Bought ({bought.length})</h2>
              <ul className="divide-y">{bought.map(row)}</ul>
              <div className="flex flex-wrap gap-2 py-3">
                <button onClick={stock} disabled={busy} className="rounded-lg bg-emerald-600 px-3 py-2 text-sm text-white disabled:opacity-50">
                  Move bought items to inventory
                </button>
                <button onClick={() => run(api.clearChecked)} disabled={busy} className="rounded-lg border px-3 py-2 text-sm">
                  Just clear them
                </button>
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
