import type { ScanResult, Storage } from "../types";

interface Props {
  items: ScanResult[];
  onChange: (items: ScanResult[]) => void;
}

const STORAGE: Storage[] = ["fridge", "freezer", "pantry"];
// One grid for every screen size: on phones each item is a small card (fields two per row, each
// with its own label); from md up the same fields line up as table columns.
const COLUMNS = "md:grid-cols-[minmax(0,2fr)_5rem_6rem_7rem_10rem_4.5rem]";
const field = "w-full rounded border px-2 py-1.5 md:py-1";
const label = "text-xs text-slate-500 md:hidden";

export default function ScanReviewTable({ items, onChange }: Props) {
  const update = (i: number, patch: Partial<ScanResult>) =>
    onChange(items.map((it, idx) => (idx === i ? { ...it, ...patch } : it)));
  const remove = (i: number) => onChange(items.filter((_, idx) => idx !== i));

  return (
    <div className="text-sm">
      <div className={`hidden gap-2 px-2 pb-1 text-left text-slate-500 md:grid ${COLUMNS}`}>
        <span>Item</span><span>Qty</span><span>Unit</span><span>Storage</span><span>Est. expiration</span><span />
      </div>
      <ul className="space-y-3 md:space-y-0">
        {items.map((it, i) => (
          <li key={i}
            className={`grid grid-cols-2 gap-2 rounded-lg border p-3 md:items-start md:rounded-none md:border-0 md:border-t md:p-2 ${COLUMNS}`}>
            <label className="col-span-2 md:col-span-1">
              <span className={label}>Item</span>
              <input value={it.name} onChange={(e) => update(i, { name: e.target.value })} className={field} />
              {it.confidence < 0.6 && <span className="text-xs text-amber-700">Low confidence, please check</span>}
            </label>
            <label>
              <span className={label}>Qty</span>
              <input type="number" inputMode="decimal" min={0} step="any" value={it.quantity}
                onChange={(e) => update(i, { quantity: Number(e.target.value) })} className={field} />
            </label>
            <label>
              <span className={label}>Unit</span>
              <input value={it.unit} onChange={(e) => update(i, { unit: e.target.value })} className={field} />
            </label>
            <label>
              <span className={label}>Storage</span>
              <select value={it.storage} onChange={(e) => update(i, { storage: e.target.value as Storage })}
                className={`${field} bg-white`}>
                {STORAGE.map((s) => <option key={s}>{s}</option>)}
              </select>
            </label>
            <label>
              <span className={label}>Expires</span>
              <input type="date" value={it.estimated_expiration}
                onChange={(e) => update(i, { estimated_expiration: e.target.value })} className={field} />
            </label>
            <button onClick={() => remove(i)}
              className="col-span-2 rounded border border-red-200 py-1.5 text-red-600 md:col-span-1 md:border-0 md:py-1">
              Remove
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
