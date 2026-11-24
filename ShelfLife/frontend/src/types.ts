export type Storage = "fridge" | "freezer" | "pantry";
export type Status = "active" | "consumed" | "discarded";

export interface ScanResult {
  name: string;
  category: string;
  quantity: number;
  unit: string;
  confidence: number;
  storage: Storage;
  estimated_expiration: string; // YYYY-MM-DD
  shelf_life_days: number;
}

export interface InventoryItemCreate {
  name: string;
  category: string;
  quantity: number;
  unit: string;
  storage: Storage;
  purchased_on?: string;
  expires_on?: string;
  priority?: boolean;
}

export interface InventoryItem extends InventoryItemCreate {
  id: string;
  status: Status;
  priority: boolean;
  image_url?: string | null;
}

export type RecipeSort = "best_match" | "familiar" | "fewest_to_buy" | "quickest" | "uses_most";

export interface RecipeRequest {
  priority_item_ids: string[];
  dietary_preferences: string[];
  sort?: RecipeSort;
  count: number;
  today?: string;
}

export interface Recipe {
  title: string;
  uses_from_inventory: string[];
  missing_ingredients: string[];
  steps: string[];
  why: string;
  image_url?: string | null;
  source_url?: string | null;
  category?: string | null;
  area?: string | null;
  ingredient_count?: number;
  familiar?: boolean;
}
