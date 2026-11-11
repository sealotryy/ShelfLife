import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import InventoryItemCard from "../components/InventoryItemCard";
import { api } from "../services/api";
import { daysLeft } from "../services/freshness";
import type { InventoryItem } from "../types";

export default function Dashboard() {
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    api.listInventory()
      .then(setItems)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  };
  useEffect(load, []);

  const handleUpdate = async (id: string, patch: Partial<InventoryItem>) => {
    try {
      const updated = await api.updateItem(id, patch);
      setItems((prev) =>
        updated.status === "active"
          ? prev.map((it) => (it.id === id ? updated : it))
          : prev.filter((it) => it.id !== id),
      );
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const useSoon = items.filter((it) => {
    const d = daysLeft(it.expires_on);
    return it.priority || (d !== null && d <= 2);
  });
  const rest = items.filter((it) => !useSoon.includes(it));

  if (loading) return <p>Loading inventory...</p>;

  return (
    <div className="space-y-6">
      {error && <p className="rounded bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {items.length === 0 && (
        <div className="rounded-xl border border-dashed p-8 text-center">
          <p className="mb-3">Your inventory is empty.</p>
          <Link to="/scan" className="rounded-lg bg-emerald-600 px-4 py-2 text-white">Scan groceries</Link>
        </div>
      )}
      {useSoon.length > 0 && (
        <section>
          <h2 className="mb-2 font-semibold text-amber-800">Use soon</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {useSoon.map((it) => <InventoryItemCard key={it.id} item={it} onUpdate={handleUpdate} />)}
          </div>
        </section>
      )}
      {rest.length > 0 && (
        <section>
          <h2 className="mb-2 font-semibold">Everything else</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {rest.map((it) => <InventoryItemCard key={it.id} item={it} onUpdate={handleUpdate} />)}
          </div>
        </section>
      )}
    </div>
  );
}
