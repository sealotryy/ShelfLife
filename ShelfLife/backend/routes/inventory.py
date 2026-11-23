"""Inventory API backed by Supabase.

Speaks the website's shape (models.InventoryItem: name, storage, expires_on, status "active"...) and
translates to the Supabase table's columns:

    website        table column
    name           food_name
    quantity       quantity
    storage        storage_type
    expires_on     estimated_freshness_date
    status         status          ("active" is stored as "available")
    category, unit, purchased_on, priority   same names, saved only if the table has those columns

If the table lacks the optional columns, items still save; category and unit are then worked out from
the food name, and "use first" (priority) can't be saved. To add them in Supabase (SQL editor):

    alter table inventory
      add column if not exists category text default 'other',
      add column if not exists unit text default 'item',
      add column if not exists purchased_on date,
      add column if not exists priority boolean default false;

Without SUPABASE_URL / SUPABASE_KEY the rest of the app runs normally and these routes answer 503.
"""
from functools import lru_cache
from typing import Any
from uuid import UUID

from fastapi import APIRouter, HTTPException

import config
from models import InventoryItem, InventoryItemCreate, InventoryItemUpdate
from services.detector import CLASS_INFO

router = APIRouter(prefix="/inventory", tags=["inventory"])

OPTIONAL_COLUMNS = ("category", "unit", "purchased_on", "priority")
_optional_columns_supported = True   # flips to False the first time the table rejects one
_DEFAULTS_BY_NAME = {name: (category, unit) for name, category, unit in CLASS_INFO.values()}


@lru_cache
def get_client():
    if not config.SUPABASE_URL or not config.SUPABASE_KEY:
        raise HTTPException(503, "Inventory database not configured: set SUPABASE_URL and SUPABASE_KEY "
                                 "in backend/.env")
    from supabase import create_client   # imported here so the app starts without the package set up
    return create_client(config.SUPABASE_URL, config.SUPABASE_KEY)


def table():
    return get_client().table(config.SUPABASE_INVENTORY_TABLE)


# ---- translation between the website and the table -------------------------------------------

def to_row(fields: dict[str, Any]) -> dict[str, Any]:
    """Website fields (already JSON-ready) -> table columns."""
    rename = {"name": "food_name", "storage": "storage_type", "expires_on": "estimated_freshness_date"}
    row = {rename.get(k, k): v for k, v in fields.items()}
    if row.get("status") == "active":
        row["status"] = "available"
    return row


def from_row(row: dict[str, Any]) -> InventoryItem:
    """Table row -> the website's InventoryItem."""
    name = row.get("food_name") or ""
    category, unit = _DEFAULTS_BY_NAME.get(name.lower(), ("other", "item"))
    storage = row.get("storage_type")
    status = row.get("status") or "available"
    return InventoryItem(
        id=str(row["id"]),
        name=name,
        category=row.get("category") or category,
        quantity=row["quantity"] if row.get("quantity") is not None else 1,
        unit=row.get("unit") or unit,
        storage=storage if storage in ("fridge", "freezer", "pantry") else "fridge",
        purchased_on=row.get("purchased_on"),
        expires_on=row.get("estimated_freshness_date"),
        priority=bool(row.get("priority")),
        status=status if status in ("consumed", "discarded") else "active",
    )


def _strip_optional(row: dict[str, Any]) -> dict[str, Any]:
    return {k: v for k, v in row.items() if k not in OPTIONAL_COLUMNS}


def _write(build, payload):
    """Run an insert/update; if the table lacks an optional column, retry once without them."""
    global _optional_columns_supported
    from postgrest.exceptions import APIError
    many = isinstance(payload, list)
    rows = payload if many else [payload]
    if not _optional_columns_supported:
        rows = [_strip_optional(r) for r in rows]
        if not all(rows):
            raise HTTPException(400, "This change needs a column the inventory table doesn't have yet "
                                     "(routes/inventory.py has the SQL to add it)")
    try:
        return build(rows if many else rows[0]).execute()
    except APIError as e:
        unknown_column = e.code == "PGRST204"
        if not (unknown_column and any(k in r for r in rows for k in OPTIONAL_COLUMNS)):
            raise HTTPException(502, f"Inventory database error: {e.message}") from e
        _optional_columns_supported = False
        stripped = [_strip_optional(r) for r in rows]
        if not all(stripped):
            raise HTTPException(400, "This change needs a column the inventory table doesn't have yet "
                                     "(routes/inventory.py has the SQL to add it)") from e
        return build(stripped if many else stripped[0]).execute()


def _read(query):
    from postgrest.exceptions import APIError
    try:
        return query.execute()
    except APIError as e:
        raise HTTPException(502, f"Inventory database error: {e.message}") from e


# ---- routes -----------------------------------------------------------------------------------

@router.get("", response_model=list[InventoryItem])
def list_inventory():
    """Items still in the fridge (eaten or thrown-away items are hidden)."""
    items = [from_row(r) for r in _read(table().select("*")).data]
    return [it for it in items if it.status == "active"]


@router.post("", response_model=InventoryItem, status_code=201)
def add_item(item: InventoryItemCreate):
    res = _write(lambda row: table().insert(row), to_row(item.model_dump(mode="json", exclude_none=True)))
    return from_row(res.data[0])


@router.post("/confirm", response_model=list[InventoryItem], status_code=201)
def confirm_scan(items: list[InventoryItemCreate]):
    """Save the reviewed results of a scan in one go."""
    if not items:
        return []
    rows = [to_row(it.model_dump(mode="json", exclude_none=True)) for it in items]
    return [from_row(r) for r in _write(lambda batch: table().insert(batch), rows).data]


@router.patch("/{item_id}", response_model=InventoryItem)
@router.put("/{item_id}", response_model=InventoryItem, include_in_schema=False)
def update_item(item_id: UUID, patch: InventoryItemUpdate):
    fields = patch.model_dump(mode="json", exclude_unset=True, exclude_none=True)
    if not fields:
        raise HTTPException(400, "No fields provided to update")
    res = _write(lambda row: table().update(row).eq("id", str(item_id)), to_row(fields))
    if not res.data:
        raise HTTPException(404, "Inventory item not found")
    return from_row(res.data[0])


@router.delete("/{item_id}")
def delete_item(item_id: UUID):
    res = _read(table().delete().eq("id", str(item_id)))
    if not res.data:
        raise HTTPException(404, "Inventory item not found")
    return {"ok": True}
