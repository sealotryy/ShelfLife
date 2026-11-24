import { useState } from "react";
import { api } from "../services/api";
import type { Recipe } from "../types";

export default function RecipeCard({ recipe }: { recipe: Recipe }) {
  const [added, setAdded] = useState<"idle" | "busy" | "done" | "error">("idle");
  const toBuy = recipe.missing_items ?? recipe.missing_ingredients.map((name) => ({ name, amount: "" }));
  const addToList = async () => {
    setAdded("busy");
    try {
      await api.addToShopping(toBuy.map((i) => ({ ...i, recipe: recipe.title })));
      setAdded("done");
    } catch {
      setAdded("error");
    }
  };
  const tags = [recipe.area, recipe.category].filter(Boolean).join(" · ");
  return (
    <article className="overflow-hidden rounded-xl border bg-white shadow-sm">
      {recipe.image_url && (
        <img src={`${recipe.image_url}/medium`} alt={recipe.title} loading="lazy"
          className="h-44 w-full object-cover" />
      )}
      <div className="p-5">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="text-lg font-semibold">{recipe.title}</h3>
          {tags && <span className="shrink-0 text-sm text-slate-500">{tags}</span>}
        </div>
        {recipe.familiar && (
          <span className="mt-1 inline-block rounded-full bg-amber-50 px-2 py-0.5 text-xs text-amber-800">
            Everyday dish
          </span>
        )}
        {recipe.why && <p className="mt-1 text-sm text-emerald-700">{recipe.why}</p>}
        <p className="mt-3 text-sm"><b>From your fridge:</b> {recipe.uses_from_inventory.join(", ")}</p>
        {recipe.missing_ingredients.length > 0 && (
          <p className="text-sm">
            <b>You'll need ({recipe.missing_ingredients.length}):</b> {recipe.missing_ingredients.join(", ")}
          </p>
        )}
        {toBuy.length > 0 && (
          <button onClick={addToList} disabled={added === "busy" || added === "done"}
            className={`mt-2 rounded-lg border px-3 py-1 text-sm ${added === "done" ? "border-emerald-600 text-emerald-700" : ""}`}>
            {added === "done" ? "Added to shopping list ✓" : added === "error" ? "Couldn't add. Try again"
              : `Add ${toBuy.length} to shopping list`}
          </button>
        )}
        <details className="mt-3 text-sm">
          <summary className="cursor-pointer font-medium text-emerald-700">
            Steps ({recipe.steps.length})
          </summary>
          <ol className="mt-2 list-decimal space-y-1 pl-5">
            {recipe.steps.map((s, i) => <li key={i}>{s}</li>)}
          </ol>
        </details>
        {recipe.source_url && (
          <a href={recipe.source_url} target="_blank" rel="noreferrer"
            className="mt-3 inline-block text-sm text-emerald-700 underline">Original recipe</a>
        )}
      </div>
    </article>
  );
}
