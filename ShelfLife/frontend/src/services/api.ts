import type {
  Ingredient, InventoryItem, InventoryItemCreate, InventoryStats, Recipe, RecipeRequest, ScanResult,
  ShoppingItem,
} from "../types";

/** Today as YYYY-MM-DD in the user's time zone (the server may be in another one). */
export const localToday = () => new Date().toLocaleDateString("en-CA");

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
  knownFoods: () => request<string[]>("/scan/foods"),
  estimate: (name: string) =>
    request<ScanResult>(`/scan/estimate?name=${encodeURIComponent(name)}&today=${localToday()}`),
  listInventory: () => request<InventoryItem[]>("/inventory"),
  addItem: (item: InventoryItemCreate) => request<InventoryItem>("/inventory", json("POST", item)),
  confirmScan: (items: InventoryItemCreate[]) =>
    request<InventoryItem[]>("/inventory/confirm", json("POST", items)),
  updateItem: (id: string, patch: Partial<InventoryItem>) =>
    request<InventoryItem>(`/inventory/${id}`, json("PATCH", patch)),
  deleteItem: (id: string) => request<{ ok: boolean }>(`/inventory/${id}`, { method: "DELETE" }),
  stats: (days = 30) => request<InventoryStats>(`/inventory/stats?today=${localToday()}&days=${days}`),
  recipes: (req: RecipeRequest) => request<Recipe[]>("/recipes", json("POST", req)),

  shoppingList: () => request<ShoppingItem[]>("/shopping"),
  addToShopping: (items: (Ingredient & { recipe?: string })[]) =>
    request<ShoppingItem[]>("/shopping", json("POST", items)),
  updateShopping: (id: string, patch: Partial<ShoppingItem>) =>
    request<ShoppingItem>(`/shopping/${id}`, json("PATCH", patch)),
  deleteShopping: (id: string) => request<{ ok: boolean }>(`/shopping/${id}`, { method: "DELETE" }),
  clearChecked: () => request<{ cleared: number }>("/shopping/clear-checked", { method: "POST" }),
  stockBought: () =>
    request<{ added: InventoryItem[]; cleared: number }>(`/shopping/stock?today=${localToday()}`, { method: "POST" }),
};
