"""Data access for inventory_items."""
import uuid
from datetime import datetime, timezone

from config import SUPABASE_BUCKET
from database.client import get_supabase
from models import InventoryItem, InventoryItemCreate, InventoryItemUpdate

TABLE = "inventory_items"


def _row(item) -> InventoryItem:
    return InventoryItem(**item)


def list_items(status: str = "active") -> list[InventoryItem]:
    res = (get_supabase().table(TABLE).select("*").eq("status", status)
           .order("expires_on", desc=False).execute())
    return [_row(r) for r in res.data]


def get_items_by_ids(ids: list[str]) -> list[InventoryItem]:
    if not ids:
        return []
    res = get_supabase().table(TABLE).select("*").in_("id", ids).execute()
    return [_row(r) for r in res.data]


def upsert_item(item: InventoryItemCreate, image_url: str | None = None) -> InventoryItem:
    """Insert an item, or merge into an existing active item with the same
    name + storage to avoid duplicates when re-scanning the fridge."""
    sb = get_supabase()
    existing = (sb.table(TABLE).select("*").eq("status", "active")
                .ilike("name", item.name.strip()).eq("storage", item.storage)
                .limit(1).execute().data)
    if existing:
        cur = existing[0]
        new_exp = item.expires_on.isoformat() if item.expires_on else None
        # keep the sooner expiration so older food still gets flagged
        exp = min(filter(None, [cur.get("expires_on"), new_exp]), default=None)
        res = sb.table(TABLE).update({
            "quantity": float(cur["quantity"]) + item.quantity,
            "expires_on": exp,
            "updated_at": datetime.now(timezone.utc).isoformat(),
        }).eq("id", cur["id"]).execute()
        return _row(res.data[0])

    payload = item.model_dump(mode="json", exclude_none=True)
    payload["name"] = item.name.strip().lower()
    if image_url:
        payload["image_url"] = image_url
    res = sb.table(TABLE).insert(payload).execute()
    return _row(res.data[0])


def update_item(item_id: str, patch: InventoryItemUpdate) -> InventoryItem | None:
    data = patch.model_dump(mode="json", exclude_none=True)
    data["updated_at"] = datetime.now(timezone.utc).isoformat()
    res = get_supabase().table(TABLE).update(data).eq("id", item_id).execute()
    return _row(res.data[0]) if res.data else None


def delete_item(item_id: str) -> None:
    get_supabase().table(TABLE).delete().eq("id", item_id).execute()


def upload_image(image_bytes: bytes, mime_type: str) -> str:
    ext = mime_type.split("/")[-1]
    path = f"scans/{uuid.uuid4()}.{ext}"
    bucket = get_supabase().storage.from_(SUPABASE_BUCKET)
    bucket.upload(path, image_bytes, {"content-type": mime_type})
    return bucket.get_public_url(path)
