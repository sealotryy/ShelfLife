"""Inventory API backed by Supabase.

Speaks the website's shape (models.InventoryItem: name, storage, expires_on, status "active"...) and
translates to the Supabase table's columns:

    website        table column
    name           food_name
    quantity       quantity
    storage        storage_type
    expires_on     estimated_freshness_date
    status         status          ("active" is stored as "available")
    category, unit, purchased_on, priority, finished_on
                   same names, saved only if the table has those columns

If the table lacks an optional column, items still save without it: category and unit are then
worked out from the food name, "use first" (priority) can't be saved, and without finished_on the
"food saved" stats can't tell which month an item was used. To add them in Supabase (SQL editor):

    alter table inventory
      add column if not exists category text default 'other',
      add column if not exists unit text default 'item',
      add column if not exists purchased_on date,
      add column if not exists priority boolean default false,
      add column if not exists finished_on date;

Without SUPABASE_URL / SUPABASE_KEY the rest of the app runs normally and these routes answer 503.
"""
import re
from datetime import date
from functools import lru_cache
from typing import Any, Optional
from uuid import UUID

from fastapi import APIRouter, HTTPException

import config
from models import InventoryItem, InventoryItemCreate, InventoryItemUpdate, InventoryStats
from services.detector import CLASS_INFO
from services.stats import inventory_stats

router = APIRouter(prefix="/inventory", tags=["inventory"])

OPTIONAL_COLUMNS = ("category", "unit", "purchased_on", "priority", "finished_on")
_missing_columns: set[str] = set()   # optional columns the table turned out not to have
_DEFAULTS_BY_NAME = {name: (category, unit) for name, category, unit in CLASS_INFO.values()}
NEEDS_COLUMN = ("This change needs a column the inventory table doesn't have yet "
                "(routes/inventory.py has the SQL to add it)")


@lru_cache
def get_client():
    if not config.SUPABASE_URL or not config.SUPABASE_KEY:
        raise HTTPException(503, "Inventory database not configured: set SUPABASE_URL and SUPABASE_KEY "
                                 "in backend/.env")
    from supabase import create_client   # imported here so the app starts without the package set up
    return create_client(config.SUPABASE_URL, config.SUPABASE_KEY)


def table(name: Optional[str] = None):
    return get_client().table(name or config.SUPABASE_INVENTORY_TABLE)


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
        finished_on=row.get("finished_on"),
    )


def _missing_column(e) -> Optional[str]:
    """The optional column a PostgREST 'unknown column' error (PGRST204) is about, if any."""
    if e.code != "PGRST204":
        return None
    m = re.search(r"'(\w+)' column", e.message or "")
    return m.group(1) if m and m.group(1) in OPTIONAL_COLUMNS else None


def _write(build, payload):
    """Run an insert/update. If the table lacks an optional column, remember that and retry
    without it (one column at a time, so the columns it does have keep being saved)."""
    from postgrest.exceptions import APIError
    many = isinstance(payload, list)
    rows = payload if many else [payload]
    while True:
        rows = [{k: v for k, v in r.items() if k not in _missing_columns} for r in rows]
        if not all(rows):
            raise HTTPException(400, NEEDS_COLUMN)
        try:
            return build(rows if many else rows[0]).execute()
        except APIError as e:
            column = _missing_column(e)
            if column is None or column in _missing_columns:
                raise HTTPException(502, f"Inventory database error: {e.message}") from e
            _missing_columns.add(column)


def _read(query):
    from postgrest.exceptions import APIError
    try:
        return query.execute()
    except APIError as e:
        raise HTTPException(502, f"Inventory database error: {e.message}") from e


def all_items() -> list[InventoryItem]:
    """Every row, including eaten and thrown-away items."""
    return [from_row(r) for r in _read(table().select("*")).data]


# ---- routes -----------------------------------------------------------------------------------

@router.get("", response_model=list[InventoryItem])
def list_inventory():
    """Items still in the fridge (eaten or thrown-away items are hidden)."""
    return [it for it in all_items() if it.status == "active"]


@router.get("/stats", response_model=InventoryStats)
def stats(today: Optional[date] = None, days: int = 30):
    """What's in the kitchen now, and food used vs thrown away over the last `days` days.
    `today` is the user's date (the server may be in another time zone)."""
    return inventory_stats(all_items(), today or date.today(), days,
                           dated="finished_on" not in _missing_columns)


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
    if fields.get("status") in ("consumed", "discarded"):
        fields.setdefault("finished_on", date.today().isoformat())   # the website sends its own date
    elif fields.get("status") == "active":
        fields["finished_on"] = None                                  # put back: not finished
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
