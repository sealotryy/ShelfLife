export function daysLeft(expires?: string | null): number | null {
  if (!expires) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const exp = new Date(expires + "T00:00:00");
  return Math.round((exp.getTime() - today.getTime()) / 86_400_000);
}

export function freshnessLabel(days: number | null) {
  if (days === null) return { text: "No date", className: "bg-slate-100 text-slate-600" };
  if (days < 0) return { text: `Past estimate (${-days}d)`, className: "bg-red-100 text-red-700" };
  if (days <= 2) return { text: `Use soon: ${days}d`, className: "bg-amber-100 text-amber-800" };
  return { text: `${days}d left`, className: "bg-emerald-100 text-emerald-700" };
}
