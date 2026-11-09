import type {
  InventoryItem, InventoryItemCreate, Recipe, RecipeRequest, ScanResult,
} from "../types";

const API = import.meta.env.VITE_API_URL ?? "http://localhost:8000";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API}${path}`, init);
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.detail ?? `Request failed: ${res.status}`);
  }
  return res.json();
}

const json = (method: string, body: unknown): RequestInit => ({
  method,
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});

export const api = {
  scan(file: File) {
    const form = new FormData();
    form.append("file", file);
    return request<{ items: ScanResult[]; image_url: string | null }>("/scan", {
      method: "POST",
      body: form,
    });
  },
  listInventory: () => request<InventoryItem[]>("/inventory"),
  addItem: (item: InventoryItemCreate) => request<InventoryItem>("/inventory", json("POST", item)),
  confirmScan: (items: InventoryItemCreate[]) =>
    request<InventoryItem[]>("/inventory/confirm", json("POST", items)),
  updateItem: (id: string, patch: Partial<InventoryItem>) =>
    request<InventoryItem>(`/inventory/${id}`, json("PATCH", patch)),
  deleteItem: (id: string) => request<{ ok: boolean }>(`/inventory/${id}`, { method: "DELETE" }),
  recipes: (req: RecipeRequest) => request<Recipe[]>("/recipes", json("POST", req)),
};
