import { useEffect, useState } from "react";
import RecipeCard from "../components/RecipeCard";
import { api } from "../services/api";
import type { InventoryItem, Recipe, RecipeSort } from "../types";

const DIETS = ["vegetarian", "vegan", "gluten-free", "dairy-free", "high-protein"];
// TheMealDB has no ratings, prices or cooking times, so these sort by what it does have.
const SORTS: { value: RecipeSort; label: string; hint: string }[] = [
  { value: "best_match", label: "Best match", hint: "Uses what expires soonest, everyday dishes first" },
  { value: "familiar", label: "Most familiar", hint: "Everyday dishes first" },
  { value: "fewest_to_buy", label: "Fewest to buy", hint: "Fewest extra ingredients to buy" },
  { value: "quickest", label: "Quickest", hint: "Shortest cooking times in the steps" },
  { value: "uses_most", label: "Uses most of my food", hint: "Uses the most items from your fridge" },
];
const PAGE = 6;

export default function Recipes() {
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [diets, setDiets] = useState<string[]>([]);
  const [sort, setSort] = useState<RecipeSort>("best_match");
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [shown, setShown] = useState(PAGE);
  const [busy, setBusy] = useState(false);
  const [searched, setSearched] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.listInventory().then(setInventory).catch((e) => setError(e.message));
  }, []);

  const toggle = (list: string[], set: (v: string[]) => void, v: string) =>
    set(list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

  const generate = async (by: RecipeSort = sort) => {
    setBusy(true);
    setError(null);
    try {
      setRecipes(await api.recipes({
        priority_item_ids: selected,
        dietary_preferences: diets,
        sort: by,
        count: 24,
        today: new Date().toLocaleDateString("en-CA"),   // YYYY-MM-DD in the user's time zone
      }));
      setShown(PAGE);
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
        <button onClick={() => generate()} disabled={busy || inventory.length === 0}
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
      {recipes.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-semibold">Sort by</span>
          {SORTS.map((o) => (
            <button key={o.value} title={o.hint} disabled={busy}
              onClick={() => { setSort(o.value); generate(o.value); }}
              className={`rounded-full border px-3 py-1 text-sm disabled:opacity-50 ${
                sort === o.value ? "border-emerald-600 bg-emerald-600 text-white" : "bg-white"}`}>
              {o.label}
            </button>
          ))}
          <span className="text-xs text-slate-500">{SORTS.find((o) => o.value === sort)?.hint}</span>
        </div>
      )}
      <div className={`grid gap-4 md:grid-cols-2 ${busy ? "opacity-50" : ""}`}>
        {recipes.slice(0, shown).map((r) => <RecipeCard key={r.title} recipe={r} />)}
      </div>
      {shown < recipes.length && (
        <div className="text-center">
          <button onClick={() => setShown(shown + PAGE)}
            className="rounded-lg border bg-white px-4 py-2 text-sm">
            Show more ({recipes.length - shown} more)
          </button>
        </div>
      )}
    </div>
  );
}
