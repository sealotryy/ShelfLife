"""Pick which food detector /scan uses: ShelfLife's YOLO model or Gemini Vision."""
from typing import Literal

from config import DETECTOR
from models import DetectedItem

Detector = Literal["yolo", "gemini"]


def detect(image_bytes: bytes, mime_type: str, detector: Detector | None = None) -> list[DetectedItem]:
    which = detector or DETECTOR
    if which == "yolo":
        from services.detector import detect_food_items
    elif which == "gemini":
        from services.vision import detect_food_items
    else:
        raise ValueError(f"Unknown detector {which!r}; use 'yolo' or 'gemini'")
    return detect_food_items(image_bytes, mime_type)
