import type { InventoryStats } from "../types";

/** Three headline numbers: what's in the kitchen, what to use soon, what's past its date. */
export default function KitchenSummary({ stats }: { stats: InventoryStats }) {
  const tiles = [
    { label: "In your kitchen", value: stats.in_kitchen, note: "items", tone: "text-slate-900" },
    { label: "Use within 2 days", value: stats.use_soon, note: "or marked use first", tone: "text-orange-700" },
    { label: "Past estimated date", value: stats.past_date, note: "check before eating", tone: "text-slate-900" },
  ];
  return (
    <div className="grid grid-cols-3 gap-3">
      {tiles.map((t) => (
        <div key={t.label} className="rounded-xl border bg-white p-3 sm:p-4">
          <p className="text-xs text-slate-500 sm:text-sm">{t.label}</p>
          <p className={`text-2xl font-bold sm:text-3xl ${t.tone}`}>{t.value}</p>
          <p className="hidden text-xs text-slate-400 sm:block">{t.note}</p>
        </div>
      ))}
    </div>
  );
}
