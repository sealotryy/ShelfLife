from fastapi import APIRouter, HTTPException

from database import inventory as db
from models import InventoryItem, InventoryItemCreate, InventoryItemUpdate
from services.freshness import estimate_expiration

router = APIRouter(prefix="/inventory", tags=["inventory"])


@router.get("", response_model=list[InventoryItem])
def list_inventory(status: str = "active"):
    return db.list_items(status)


@router.post("", response_model=InventoryItem)
def add_item(item: InventoryItemCreate):
    if item.expires_on is None:
        item.expires_on = estimate_expiration(item.name, item.category, item.storage, item.purchased_on)
    return db.upsert_item(item)


@router.post("/confirm", response_model=list[InventoryItem])
def confirm_scan(items: list[InventoryItemCreate]):
    """Save user-confirmed (and possibly edited) scan results."""
    saved = []
    for item in items:
        if item.expires_on is None:
            item.expires_on = estimate_expiration(item.name, item.category, item.storage, item.purchased_on)
        saved.append(db.upsert_item(item))
    return saved


@router.patch("/{item_id}", response_model=InventoryItem)
def update_item(item_id: str, patch: InventoryItemUpdate):
    updated = db.update_item(item_id, patch)
    if not updated:
        raise HTTPException(404, "Item not found")
    return updated


@router.delete("/{item_id}")
def delete_item(item_id: str):
    db.delete_item(item_id)
    return {"ok": True}
