"""Shopping list, in a Supabase table next to the inventory.

Add items by hand or from a recipe's "You'll need" list, tick them off in the shop, then
"Move bought items to inventory": checked items that are foods the app knows (tomatoes, eggs...)
become inventory items with an estimated expiry date; the rest (spices, flour...) are just cleared.

The table (Supabase SQL editor):

    create table if not exists public.shopping_list (
      id uuid primary key default gen_random_uuid(),
      name text not null,
      amount text default '',
      recipe text,
      checked boolean default false,
      created_at timestamptz default now()
    );
    grant select, insert, update, delete on table public.shopping_list to service_role;
"""
from datetime import date
from typing import Optional
from uuid import UUID

from fastapi import APIRouter, HTTPException

import config
from models import (InventoryItemCreate, ShoppingItem, ShoppingItemCreate, ShoppingItemUpdate,
                    StockResult)
from routes import inventory
from services.detector import CLASS_INFO
from services.freshness import default_storage, estimate_expiration
from services.recipes import uses_item

router = APIRouter(prefix="/shopping", tags=["shopping"])
KNOWN_FOODS = list(CLASS_INFO.values())   # (name, category, unit)


def table():
    return inventory.table(config.SUPABASE_SHOPPING_TABLE)


def _run(query):
    from postgrest.exceptions import APIError
    try:
        return query.execute()
    except APIError as e:
        if e.code in ("PGRST205", "42P01"):   # no such table
            raise HTTPException(503, "The shopping list table doesn't exist yet "
                                     "(routes/shopping.py has the SQL to create it)") from e
        raise HTTPException(502, f"Shopping list database error: {e.message}") from e


def _item(row: dict) -> ShoppingItem:
    return ShoppingItem(id=str(row["id"]), name=row.get("name") or "", amount=row.get("amount") or "",
                        recipe=row.get("recipe"), checked=bool(row.get("checked")))


def known_food(name: str) -> Optional[tuple[str, str, str]]:
    """The detector food a shopping item is, e.g. 'Cherry Tomatoes' -> tomato; None for 'Cumin'."""
    return next((f for f in KNOWN_FOODS if uses_item(name, f[0])), None)


@router.get("", response_model=list[ShoppingItem])
def list_items():
    rows = _run(table().select("*").order("created_at")).data
    return sorted((_item(r) for r in rows), key=lambda it: it.checked)   # still to buy first


@router.post("", response_model=list[ShoppingItem], status_code=201)
def add_items(items: list[ShoppingItemCreate]):
    """Add items; ones already on the list (not yet bought) are skipped."""
    have = {it.name.lower().strip() for it in list_items() if not it.checked}
    new, seen = [], set()
    for it in items:
        key = it.name.lower().strip()
        if key and key not in have and key not in seen:
            seen.add(key)
            new.append({"name": it.name.strip(), "amount": it.amount.strip(), "recipe": it.recipe})
    return [_item(r) for r in _run(table().insert(new)).data] if new else []


@router.patch("/{item_id}", response_model=ShoppingItem)
def update_item(item_id: UUID, patch: ShoppingItemUpdate):
    fields = patch.model_dump(exclude_none=True)
    if not fields:
        raise HTTPException(400, "No fields provided to update")
    rows = _run(table().update(fields).eq("id", str(item_id))).data
    if not rows:
        raise HTTPException(404, "Shopping list item not found")
    return _item(rows[0])


@router.delete("/{item_id}")
def delete_item(item_id: UUID):
    if not _run(table().delete().eq("id", str(item_id))).data:
        raise HTTPException(404, "Shopping list item not found")
    return {"ok": True}


@router.post("/clear-checked")
def clear_checked():
    return {"cleared": len(_run(table().delete().eq("checked", True)).data)}


@router.post("/stock", response_model=StockResult)
def stock(today: Optional[date] = None):
    """Move checked (bought) items into the inventory, with estimated expiry dates."""
    today = today or date.today()
    bought = [it for it in list_items() if it.checked]
    new_items = []
    for it in bought:
        food = known_food(it.name)
        if food:
            name, category, unit = food
            storage = default_storage(category, name)
            new_items.append(InventoryItemCreate(
                name=name, category=category, unit=unit, storage=storage, purchased_on=today,
                expires_on=estimate_expiration(name, category, storage, today)))
    added = inventory.confirm_scan(new_items) if new_items else []
    for it in bought:
        _run(table().delete().eq("id", it.id))
    return StockResult(added=added, cleared=len(bought))
