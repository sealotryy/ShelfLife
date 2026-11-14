from typing import Optional

from fastapi import APIRouter, File, HTTPException, UploadFile
from fastapi.concurrency import run_in_threadpool

from config import DETECTOR
from models import ScanResult
from services.detection import Detector, detect
from services.detector import ModelNotAvailable
from services.freshness import default_storage, estimate_expiration, estimate_shelf_life_days

router = APIRouter(prefix="/scan", tags=["scan"])

ALLOWED = {"image/jpeg", "image/png", "image/webp", "image/heic"}
MAX_BYTES = 10 * 1024 * 1024


@router.post("", response_model=dict)
async def scan_image(file: UploadFile = File(...),
                     detector: Optional[Detector] = None):
    """Detect food in a photo. Returns items for the user to confirm;
    nothing is saved (saving to inventory comes with the database).

    `detector` overrides the DETECTOR setting for this request ("yolo" or "gemini").
    YOLO results include `boxes` (0-1 image coordinates) for drawing on the photo."""
    if file.content_type not in ALLOWED:
        raise HTTPException(400, f"Unsupported image type: {file.content_type}")
    data = await file.read()
    if len(data) > MAX_BYTES:
        raise HTTPException(413, "Image too large (max 10 MB)")

    used = detector or DETECTOR
    try:
        # detection is CPU/network-bound; keep it off the event loop
        detected = await run_in_threadpool(detect, data, file.content_type, used)
    except ModelNotAvailable as e:
        raise HTTPException(503, str(e))
    except Exception as e:  # surface detector errors to the frontend
        raise HTTPException(502, f"Vision failed ({used}): {e}")

    results = []
    for d in detected:
        storage = default_storage(d.category, d.name)
        results.append(ScanResult(
            **d.model_dump(),
            storage=storage,
            shelf_life_days=estimate_shelf_life_days(d.name, d.category, storage),
            estimated_expiration=estimate_expiration(d.name, d.category, storage),
        ))

    return {"items": [r.model_dump(mode="json") for r in results], "detector": used}
