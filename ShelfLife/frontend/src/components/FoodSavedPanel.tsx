import type { InventoryStats } from "../types";

const USED = "#0d9488";    // teal-600
const WASTED = "#ea580c";  // orange-600
const money = (n: number) => n.toLocaleString(undefined, { style: "currency", currency: "USD", maximumFractionDigits: 0 });

interface Props {
  stats: InventoryStats;
  period: number;
  onPeriod: (days: number) => void;
}

/** Food eaten vs thrown away over a period, with rough money values. */
export default function FoodSavedPanel({ stats, period, onPeriod }: Props) {
  const total = stats.used + stats.wasted;
  const usedPct = total ? Math.round((stats.used / total) * 100) : 0;

  return (
    <section className="rounded-xl border bg-white p-4">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-semibold">Food saved</h2>
        {stats.dated ? (
          <div className="flex gap-1 text-xs">
            {[7, 30, 90].map((d) => (
              <button key={d} onClick={() => onPeriod(d)}
                className={`rounded-full border px-2 py-0.5 ${period === d ? "border-teal-700 bg-teal-700 text-white" : ""}`}>
                {d} days
              </button>
            ))}
          </div>
        ) : <span className="text-xs text-slate-500">All time</span>}
      </div>

      {total === 0 ? (
        <p className="py-4 text-sm text-slate-500">
          Mark items as <b>Eaten</b> or <b>Thrown away</b> on the cards below and your progress shows up here.
        </p>
      ) : (
        <>
          <p className="text-sm text-slate-600">You used</p>
          <p className="text-3xl font-bold text-slate-900">{money(stats.used_value)}<span className="ml-2 text-base font-normal text-slate-600">of food</span></p>
          <p className="mb-3 text-sm text-slate-600">
            {stats.used} item{stats.used === 1 ? "" : "s"} eaten, {stats.wasted} thrown away ({money(stats.wasted_value)})
          </p>

          <div className="flex h-4 w-full gap-0.5 overflow-hidden rounded" role="img"
            aria-label={`${usedPct}% of finished items were eaten, ${100 - usedPct}% thrown away`}>
            {stats.used > 0 && <div style={{ width: `${usedPct}%`, background: USED }} title={`Eaten: ${stats.used}`} />}
            {stats.wasted > 0 && <div style={{ width: `${100 - usedPct}%`, background: WASTED }} title={`Thrown away: ${stats.wasted}`} />}
          </div>
          <div className="mt-1 flex justify-between text-xs text-slate-600">
            <span className="flex items-center gap-1"><i className="h-2.5 w-2.5 rounded-sm" style={{ background: USED }} />Eaten {usedPct}%</span>
            <span className="flex items-center gap-1">Thrown away {100 - usedPct}%<i className="h-2.5 w-2.5 rounded-sm" style={{ background: WASTED }} /></span>
          </div>

          {stats.top_wasted.length > 0 && (
            <p className="mt-3 text-sm text-slate-600">
              Thrown away most: <span className="capitalize text-slate-800">{stats.top_wasted.join(", ")}</span>
            </p>
          )}
        </>
      )}
      <p className="mt-3 text-xs text-slate-400">Values use rough average US grocery prices.</p>
    </section>
  );
}
