import type { ScanResult, Storage } from "../types";

interface Props {
  items: ScanResult[];
  onChange: (items: ScanResult[]) => void;
}

const STORAGE: Storage[] = ["fridge", "freezer", "pantry"];

export default function ScanReviewTable({ items, onChange }: Props) {
  const update = (i: number, patch: Partial<ScanResult>) =>
    onChange(items.map((it, idx) => (idx === i ? { ...it, ...patch } : it)));
  const remove = (i: number) => onChange(items.filter((_, idx) => idx !== i));

  return (
    <table className="w-full text-sm">
      <thead className="text-left text-slate-500">
        <tr>
          <th className="p-2">Item</th>
          <th className="p-2">Qty</th>
          <th className="p-2">Unit</th>
          <th className="p-2">Storage</th>
          <th className="p-2">Est. expiration</th>
          <th className="p-2" />
        </tr>
      </thead>
      <tbody>
        {items.map((it, i) => (
          <tr key={i} className="border-t">
            <td className="p-2">
              <input value={it.name} onChange={(e) => update(i, { name: e.target.value })}
                className="w-full rounded border px-2 py-1" />
              {it.confidence < 0.6 && <p className="text-xs text-amber-700">Low confidence, please check</p>}
            </td>
            <td className="p-2">
              <input type="number" min={0} step="any" value={it.quantity}
                onChange={(e) => update(i, { quantity: Number(e.target.value) })}
                className="w-20 rounded border px-2 py-1" />
            </td>
            <td className="p-2">
              <input value={it.unit} onChange={(e) => update(i, { unit: e.target.value })}
                className="w-24 rounded border px-2 py-1" />
            </td>
            <td className="p-2">
              <select value={it.storage} onChange={(e) => update(i, { storage: e.target.value as Storage })}
                className="rounded border px-2 py-1">
                {STORAGE.map((s) => <option key={s}>{s}</option>)}
              </select>
            </td>
            <td className="p-2">
              <input type="date" value={it.estimated_expiration}
                onChange={(e) => update(i, { estimated_expiration: e.target.value })}
                className="rounded border px-2 py-1" />
            </td>
            <td className="p-2">
              <button onClick={() => remove(i)} className="text-red-600">Remove</button>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
