import type { InventoryItem } from "../types";
import FreshnessBadge from "./FreshnessBadge";

interface Props {
  item: InventoryItem;
  onUpdate: (id: string, patch: Partial<InventoryItem>) => void;
}

export default function InventoryItemCard({ item, onUpdate }: Props) {
  return (
    <div className="flex flex-col gap-2 rounded-xl border bg-white p-4 shadow-sm">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="font-semibold capitalize">{item.name}</p>
          <p className="text-sm text-slate-500">
            {item.quantity} {item.unit} · {item.storage}
          </p>
        </div>
        <FreshnessBadge expires={item.expires_on} />
      </div>
      <label className="flex items-center gap-2 text-sm">
        Expires
        <input
          type="date"
          value={item.expires_on ?? ""}
          onChange={(e) => onUpdate(item.id, { expires_on: e.target.value })}
          className="rounded border px-2 py-1"
        />
      </label>
      <div className="flex flex-wrap gap-2 text-sm">
        <button
          onClick={() => onUpdate(item.id, { priority: !item.priority })}
          className={`rounded-lg border px-2 py-1 ${item.priority ? "border-amber-400 bg-amber-50" : ""}`}
        >
          {item.priority ? "Prioritized" : "Use first"}
        </button>
        <button onClick={() => onUpdate(item.id, { status: "consumed" })} className="rounded-lg border px-2 py-1">
          Consumed
        </button>
        <button
          onClick={() => onUpdate(item.id, { status: "discarded" })}
          className="rounded-lg border px-2 py-1 text-red-600"
        >
          Discarded
        </button>
      </div>
    </div>
  );
}
