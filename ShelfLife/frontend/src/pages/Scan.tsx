import { useState } from "react";
import { useNavigate } from "react-router-dom";
import ScanReviewTable from "../components/ScanReviewTable";
import { api } from "../services/api";
import type { ScanResult } from "../types";

export default function Scan() {
  const [preview, setPreview] = useState<string | null>(null);
  const [items, setItems] = useState<ScanResult[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();

  const onFile = async (file?: File) => {
    if (!file) return;
    setPreview(URL.createObjectURL(file));
    setError(null);
    setBusy(true);
    try {
      const res = await api.scan(file);
      setItems(res.items);
      if (res.items.length === 0) setError("No food detected. Try a clearer photo.");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const confirm = async () => {
    setBusy(true);
    try {
      await api.confirmScan(
        items.map((it) => ({
          name: it.name,
          category: it.category,
          quantity: it.quantity,
          unit: it.unit,
          storage: it.storage,
          expires_on: it.estimated_expiration,
        })),
      );
      navigate("/");
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <h2 className="text-lg font-semibold">Scan groceries or your fridge</h2>
      <label className="block cursor-pointer rounded-xl border-2 border-dashed bg-white p-8 text-center hover:bg-slate-50">
        <input type="file" accept="image/*" capture="environment" className="hidden"
          onChange={(e) => onFile(e.target.files?.[0])} />
        {preview ? <img src={preview} alt="Upload preview" className="mx-auto max-h-64 rounded-lg" />
          : <span>Tap to take or upload a photo</span>}
      </label>
      {busy && <p>Working...</p>}
      {error && <p className="rounded bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {items.length > 0 && (
        <div className="space-y-3 rounded-xl border bg-white p-4">
          <p className="text-sm text-slate-600">Check what we found. Edit anything that's wrong, then save.</p>
          <ScanReviewTable items={items} onChange={setItems} />
          <button onClick={confirm} disabled={busy}
            className="rounded-lg bg-emerald-600 px-4 py-2 text-white disabled:opacity-50">
            Add {items.length} items to inventory
          </button>
        </div>
      )}
    </div>
  );
}
