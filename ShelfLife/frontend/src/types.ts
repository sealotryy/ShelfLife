export type Storage = "fridge" | "freezer" | "pantry";
export type Status = "active" | "consumed" | "discarded";

export interface Box {
  x1: number; y1: number; x2: number; y2: number; // 0-1 fractions of the photo
  confidence: number;
}

export interface ScanResult {
  name: string;
  category: string;
  quantity: number;
  unit: string;
  confidence: number;
  storage: Storage;
  estimated_expiration: string; // YYYY-MM-DD
  shelf_life_days: number;
  boxes?: Box[];   // where the model saw it; empty for items added by hand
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
  finished_on?: string | null;
}

export interface DayCount {
  date: string;
  count: number;
  names: string[];
}

export interface InventoryStats {
  today: string;
  in_kitchen: number;
  use_soon: number;
  past_date: number;
  no_date: number;
  expiring_week: DayCount[];
  period_days: number;
  dated: boolean;
  used: number;
  wasted: number;
  used_value: number;
  wasted_value: number;
  waste_rate: number;
  top_wasted: string[];
}

export interface Ingredient {
  name: string;
  amount: string;
}

export interface ShoppingItem {
  id: string;
  name: string;
  amount: string;
  recipe?: string | null;
  checked: boolean;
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
  missing_items?: Ingredient[];
  steps: string[];
  why: string;
  image_url?: string | null;
  source_url?: string | null;
  category?: string | null;
  area?: string | null;
  ingredient_count?: number;
  familiar?: boolean;
}
