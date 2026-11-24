import { useState } from "react";
import type { DayCount } from "../types";

const SOON = "#ea580c";   // orange-600: today .. 2 days (validated against teal for colour-blind readers)
const LATER = "#0d9488";  // teal-600

function dayLabel(iso: string, i: number) {
  if (i === 0) return "Today";
  if (i === 1) return "Tmrw";
  return new Date(iso + "T00:00:00").toLocaleDateString(undefined, { weekday: "short" });
}

/** Bars: how many items reach their estimated date on each of the next 7 days. Hover a bar for names. */
export default function ExpiryWeekChart({ week }: { week: DayCount[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...week.map((d) => d.count));
  const total = week.reduce((n, d) => n + d.count, 0);
  const H = 120;

  return (
    <section className="rounded-xl border bg-white p-4">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-semibold">Expiring this week</h2>
        <div className="flex gap-3 text-xs text-slate-600">
          <span className="flex items-center gap-1"><i className="h-2.5 w-2.5 rounded-sm" style={{ background: SOON }} />Within 2 days</span>
          <span className="flex items-center gap-1"><i className="h-2.5 w-2.5 rounded-sm" style={{ background: LATER }} />Later</span>
        </div>
      </div>
      {total === 0 ? (
        <p className="py-6 text-center text-sm text-slate-500">Nothing reaches its date in the next 7 days.</p>
      ) : (
        <div className="relative">
          <div className="flex items-end gap-2 border-b border-slate-200" style={{ height: H + 20 }}>
            {week.map((d, i) => {
              const h = d.count ? Math.max(6, (d.count / max) * H) : 0;
              return (
                <button key={d.date} type="button"
                  className="group relative flex h-full flex-1 flex-col items-center justify-end focus:outline-none"
                  onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}
                  onFocus={() => setHover(i)} onBlur={() => setHover(null)}
                  aria-label={`${dayLabel(d.date, i)}: ${d.count} item${d.count === 1 ? "" : "s"}${d.names.length ? `: ${d.names.join(", ")}` : ""}`}>
                  {d.count > 0 && <span className="mb-1 text-xs font-medium text-slate-700">{d.count}</span>}
                  <span className="w-full max-w-10 rounded-t" style={{
                    height: h, background: i <= 2 ? SOON : LATER, opacity: hover === null || hover === i ? 1 : 0.45,
                  }} />
                </button>
              );
            })}
          </div>
          <div className="mt-1 flex gap-2">
            {week.map((d, i) => (
              <span key={d.date} className={`flex-1 text-center text-xs ${i === 0 ? "font-semibold text-slate-800" : "text-slate-500"}`}>
                {dayLabel(d.date, i)}
              </span>
            ))}
          </div>
          {hover !== null && week[hover].count > 0 && (
            <div className="pointer-events-none absolute top-0 z-10 w-44 rounded-lg border bg-white p-2 text-xs shadow-lg"
              style={{ left: `clamp(0px, calc(${((hover + 0.5) / 7) * 100}% - 5.5rem), calc(100% - 11rem))` }}>
              <p className="font-semibold">
                {new Date(week[hover].date + "T00:00:00").toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" })}
              </p>
              <p className="capitalize text-slate-600">{week[hover].names.join(", ")}</p>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
