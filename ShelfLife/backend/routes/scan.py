from fastapi import APIRouter, File, HTTPException, UploadFile

from database import inventory as db
from models import ScanResult
from services.freshness import default_storage, estimate_expiration, estimate_shelf_life_days
from services.vision import detect_food_items

router = APIRouter(prefix="/scan", tags=["scan"])

ALLOWED = {"image/jpeg", "image/png", "image/webp", "image/heic"}
MAX_BYTES = 10 * 1024 * 1024


@router.post("", response_model=dict)
async def scan_image(file: UploadFile = File(...), save_image: bool = False):
    """Detect food in a photo. Returns items for the user to confirm;
    nothing is added to inventory until POST /inventory/confirm."""
    if file.content_type not in ALLOWED:
        raise HTTPException(400, f"Unsupported image type: {file.content_type}")
    data = await file.read()
    if len(data) > MAX_BYTES:
        raise HTTPException(413, "Image too large (max 10 MB)")

    try:
        detected = detect_food_items(data, file.content_type)
    except Exception as e:  # surface Gemini errors to the frontend
        raise HTTPException(502, f"Vision failed: {e}")

    results = []
    for d in detected:
        storage = default_storage(d.category)
        results.append(ScanResult(
            **d.model_dump(),
            storage=storage,
            shelf_life_days=estimate_shelf_life_days(d.name, d.category, storage),
            estimated_expiration=estimate_expiration(d.name, d.category, storage),
        ))

    image_url = db.upload_image(data, file.content_type) if save_image else None
    return {"items": [r.model_dump(mode="json") for r in results], "image_url": image_url}
