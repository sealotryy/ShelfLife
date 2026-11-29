import { useEffect, useState } from "react";
import { api } from "../services/api";
import type { ScanResult } from "../types";

interface Props {
  onAdd: (item: ScanResult) => void;
}

let knownFoods: Promise<string[]> | null = null;   // fetched once, for the suggestions list

/** "Add something we missed": type a food, get its storage and estimated expiry like a scanned item. */
export default function AddMissedItem({ onAdd }: Props) {
  const [name, setName] = useState("");
  const [foods, setFoods] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    knownFoods ??= api.knownFoods().catch(() => []);
    knownFoods.then(setFoods);
  }, []);

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    setError(null);
    try {
      onAdd(await api.estimate(name.trim()));
      setName("");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={add} className="space-y-1">
      <label htmlFor="missed" className="text-sm font-medium">Something we missed?</label>
      <div className="flex gap-2">
        <input id="missed" list="known-foods" value={name} onChange={(e) => setName(e.target.value)}
          placeholder="e.g. milk" autoComplete="off" enterKeyHint="done"
          className="min-w-0 flex-1 rounded-lg border px-3 py-2 text-sm" />
        <datalist id="known-foods">
          {foods.map((f) => <option key={f} value={f} />)}
        </datalist>
        <button type="submit" disabled={busy || !name.trim()}
          className="rounded-lg border border-emerald-600 px-4 py-2 text-sm font-medium text-emerald-700 disabled:opacity-50">
          {busy ? "Adding..." : "＋ Add"}
        </button>
      </div>
      {error && <p className="text-xs text-red-700">{error}</p>}
    </form>
  );
}
