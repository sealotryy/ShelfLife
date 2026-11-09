import type { Recipe } from "../types";

export default function RecipeCard({ recipe }: { recipe: Recipe }) {
  return (
    <article className="rounded-xl border bg-white p-5 shadow-sm">
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="text-lg font-semibold">{recipe.title}</h3>
        <span className="text-sm text-slate-500">{recipe.minutes} min · {recipe.servings} servings</span>
      </div>
      {recipe.why && <p className="mt-1 text-sm text-emerald-700">{recipe.why}</p>}
      <p className="mt-3 text-sm"><b>From your fridge:</b> {recipe.uses_from_inventory.join(", ")}</p>
      {recipe.missing_ingredients.length > 0 && (
        <p className="text-sm"><b>You'll need:</b> {recipe.missing_ingredients.join(", ")}</p>
      )}
      <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm">
        {recipe.steps.map((s, i) => <li key={i}>{s}</li>)}
      </ol>
    </article>
  );
}
