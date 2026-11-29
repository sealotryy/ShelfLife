import { useState } from "react";
import { useNavigate } from "react-router-dom";
import AddMissedItem from "../components/AddMissedItem";
import ScanPhoto from "../components/ScanPhoto";
import ScanReviewTable from "../components/ScanReviewTable";
import { api } from "../services/api";
import { useSwipeLock } from "../swipe";
import type { ScanResult } from "../types";

const MAX_SIDE = 1600;   // the detector works at 640px; phone photos are ~4000px and 3-5 MB

/** Shrink a phone photo to at most MAX_SIDE pixels as a JPEG so it uploads quickly.
 *  Returns the original file if the browser can't decode it (e.g. HEIC on some browsers). */
async function shrink(file: File): Promise<File> {
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    if (scale === 1 && file.size < 1_500_000) return file;
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, "image/jpeg", 0.88));
    return blob ? new File([blob], "photo.jpg", { type: "image/jpeg" }) : file;
  } catch {
    return file;
  }
}

export default function Scan() {
  const [preview, setPreview] = useState<string | null>(null);
  const [items, setItems] = useState<ScanResult[]>([]);
  const [scanned, setScanned] = useState(false);   // a scan finished: show the review, even if empty
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();
  useSwipeLock(busy || items.length > 0);   // don't lose a scan to a stray swipe

  const onFile = async (file?: File) => {
    if (!file) return;
    setPreview(URL.createObjectURL(file));
    setItems([]);
    setScanned(false);
    setError(null);
    setBusy(true);
    try {
      const res = await api.scan(await shrink(file));
      setItems(res.items);
      setScanned(true);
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

  const pick = (e: React.ChangeEvent<HTMLInputElement>) => {
    onFile(e.target.files?.[0]);
    e.target.value = "";   // so choosing the same photo again still triggers a scan
  };

  return (
    <div className="space-y-4">
      <h2 className="text-lg font-semibold">Scan groceries or your fridge</h2>
      {preview && <ScanPhoto src={preview} items={items} />}
      <div className="grid grid-cols-2 gap-3">
        {/* capture opens the camera straight away on phones; the second button opens the photo library */}
        <label className={`flex cursor-pointer flex-col items-center gap-1 rounded-xl bg-emerald-600 p-4 text-center
          font-medium text-white hover:bg-emerald-700 ${busy ? "pointer-events-none opacity-50" : ""}`}>
          <input type="file" accept="image/*" capture="environment" className="hidden" onChange={pick} />
          <span aria-hidden className="text-2xl">📷</span>
          {preview ? "Take another" : "Take a photo"}
        </label>
        <label className={`flex cursor-pointer flex-col items-center gap-1 rounded-xl border-2 border-dashed bg-white p-4
          text-center font-medium hover:bg-slate-50 ${busy ? "pointer-events-none opacity-50" : ""}`}>
          <input type="file" accept="image/*" className="hidden" onChange={pick} />
          <span aria-hidden className="text-2xl">🖼️</span>
          Choose a photo
        </label>
      </div>
      {busy && (
        <p className="flex items-center gap-2 text-sm text-slate-600" role="status">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-emerald-600 border-t-transparent" />
          {scanned ? "Saving..." : "Finding food in your photo... the first scan can take about 20 seconds."}
        </p>
      )}
      {error && <p className="rounded bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {scanned && (
        <div className="space-y-3 rounded-xl border bg-white p-3 md:p-4">
          <p className="text-sm text-slate-600">
            {items.length
              ? "Check what we found. Edit anything that's wrong, add anything we missed, then save."
              : "We didn't recognise any food in this photo. Add what's in it below, or try a clearer photo."}
          </p>
          <ScanReviewTable items={items} onChange={setItems} />
          <AddMissedItem onAdd={(it) => setItems([...items, it])} />
          <button onClick={confirm} disabled={busy || items.length === 0}
            className="w-full rounded-lg bg-emerald-600 px-4 py-3 font-medium text-white disabled:opacity-50 md:w-auto md:py-2">
            Add {items.length} {items.length === 1 ? "item" : "items"} to inventory
          </button>
        </div>
      )}
    </div>
  );
}
