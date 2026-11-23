import { useEffect, useState } from "react";
import RecipeCard from "../components/RecipeCard";
import { api } from "../services/api";
import type { InventoryItem, Recipe } from "../types";

const DIETS = ["vegetarian", "vegan", "gluten-free", "dairy-free", "high-protein"];

export default function Recipes() {
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [diets, setDiets] = useState<string[]>([]);
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [busy, setBusy] = useState(false);
  const [searched, setSearched] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.listInventory().then(setInventory).catch((e) => setError(e.message));
  }, []);

  const toggle = (list: string[], set: (v: string[]) => void, v: string) =>
    set(list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

  const generate = async () => {
    setBusy(true);
    setError(null);
    try {
      setRecipes(await api.recipes({
        priority_item_ids: selected,
        dietary_preferences: diets,
        count: 4,
        today: new Date().toLocaleDateString("en-CA"),   // YYYY-MM-DD in the user's time zone
      }));
      setSearched(true);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <section className="space-y-4 rounded-xl border bg-white p-4">
        <div>
          <h2 className="mb-2 font-semibold">Ingredients to use first (optional)</h2>
          <div className="flex flex-wrap gap-2">
            {inventory.map((it) => (
              <button key={it.id} onClick={() => toggle(selected, setSelected, it.id)}
                className={`rounded-full border px-3 py-1 text-sm capitalize ${
                  selected.includes(it.id) ? "border-emerald-600 bg-emerald-50" : ""}`}>
                {it.name}
              </button>
            ))}
          </div>
        </div>
        <div>
          <h2 className="mb-2 font-semibold">Dietary preferences</h2>
          <div className="flex flex-wrap gap-2">
            {DIETS.map((d) => (
              <button key={d} onClick={() => toggle(diets, setDiets, d)}
                className={`rounded-full border px-3 py-1 text-sm ${
                  diets.includes(d) ? "border-emerald-600 bg-emerald-50" : ""}`}>
                {d}
              </button>
            ))}
          </div>
        </div>
        <button onClick={generate} disabled={busy || inventory.length === 0}
          className="rounded-lg bg-emerald-600 px-4 py-2 text-white disabled:opacity-50">
          {busy ? "Finding recipes..." : "Find recipes"}
        </button>
        <p className="text-xs text-slate-500">
          {inventory.length === 0
            ? "Your inventory is empty. Scan your fridge first."
            : "Real recipes from TheMealDB, picked to use what expires soonest."}
        </p>
      </section>
      {error && <p className="rounded bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {searched && !busy && !error && recipes.length === 0 && (
        <p className="rounded bg-slate-50 p-3 text-sm text-slate-600">
          No recipes found for these ingredients{diets.length ? " and preferences" : ""}. Try fewer filters.
        </p>
      )}
      <div className="grid gap-4 md:grid-cols-2">
        {recipes.map((r, i) => <RecipeCard key={i} recipe={r} />)}
      </div>
    </div>
  );
}
