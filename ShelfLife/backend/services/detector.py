"""Food recognition with ShelfLife's own YOLO model (trained in ml/ on the ml-food-detector branch).

The model finds one box per visible item. Boxes of the same class are grouped into a
single DetectedItem whose quantity is the box count, so the result has the same shape
as the Gemini detector's and flows through freshness estimation unchanged.
"""
import io
from functools import lru_cache
from pathlib import Path

from PIL import Image, ImageOps

from config import YOLO_CONF, YOLO_IMGSZ, YOLO_MODEL_PATH
from models import Box, DetectedItem

# YOLO class name -> (display name, category, unit). Categories match the ones the
# Gemini prompt uses, so services/freshness.py picks the right shelf-life defaults.
CLASS_INFO: dict[str, tuple[str, str, str]] = {
    "apple": ("apple", "produce", "item"),
    "banana": ("banana", "produce", "item"),
    "orange": ("orange", "produce", "item"),
    "lemon": ("lemon", "produce", "item"),
    "tomato": ("tomato", "produce", "item"),
    "potato": ("potato", "produce", "item"),
    "onion": ("onion", "produce", "item"),
    "carrot": ("carrot", "produce", "item"),
    "broccoli": ("broccoli", "produce", "item"),
    "bell_pepper": ("bell pepper", "produce", "item"),
    "cucumber": ("cucumber", "produce", "item"),
    "lettuce": ("lettuce", "produce", "item"),
    "avocado": ("avocado", "produce", "item"),
    "strawberry": ("strawberry", "produce", "item"),
    "grapes": ("grapes", "produce", "bunch"),
    "spinach": ("spinach", "produce", "bag"),
    "pickles": ("pickles", "condiment", "container"),
    "egg": ("egg", "eggs", "item"),
    "milk": ("milk", "dairy", "carton"),
    "cheese": ("cheese", "dairy", "item"),
    "yogurt": ("yogurt", "dairy", "container"),
    "butter": ("butter", "dairy", "item"),
    "chicken": ("chicken", "meat", "item"),
    "beef": ("beef", "meat", "item"),
    "fish": ("fish", "seafood", "item"),
    "bacon": ("bacon", "meat", "item"),
    "ham": ("ham", "meat", "item"),
    "bread": ("bread", "bakery", "item"),
    "tofu": ("tofu", "other", "container"),
    "ketchup": ("ketchup", "condiment", "bottle"),
    "mustard": ("mustard", "condiment", "bottle"),
    "mayonnaise": ("mayonnaise", "condiment", "bottle"),
    # added in model v3
    "mushroom": ("mushroom", "produce", "item"),
    "garlic": ("garlic", "produce", "bulb"),
    "corn": ("corn", "produce", "ear"),
    "cabbage": ("cabbage", "produce", "head"),
    "cauliflower": ("cauliflower", "produce", "head"),
    "sausage": ("sausage", "meat", "item"),
    "shrimp": ("shrimp", "seafood", "pack"),
    "ginger": ("ginger", "produce", "item"),
    "lime": ("lime", "produce", "item"),
    "eggplant": ("eggplant", "produce", "item"),
    "green_beans": ("green beans", "produce", "bag"),
    "pork": ("pork", "meat", "item"),
}


class ModelNotAvailable(RuntimeError):
    """The YOLO weights file is missing or ultralytics isn't installed."""


@lru_cache
def get_model():
    path = Path(YOLO_MODEL_PATH)
    if not path.is_file():
        raise ModelNotAvailable(
            f"YOLO model not found at {path}. Download best.pt from the training run and "
            "put it there, or set YOLO_MODEL_PATH in backend/.env."
        )
    try:
        from ultralytics import YOLO  # heavy import (torch), only when needed
    except ImportError as e:
        raise ModelNotAvailable("ultralytics is not installed: pip install -r requirements-yolo.txt") from e
    return YOLO(str(path))


def load_image(image_bytes: bytes) -> Image.Image:
    try:  # iPhone photos are HEIC; this plugin is optional
        import pillow_heif
        pillow_heif.register_heif_opener()
    except ImportError:
        pass
    img = Image.open(io.BytesIO(image_bytes))
    # Phone photos store rotation in EXIF; without this the model sees them sideways.
    return ImageOps.exif_transpose(img).convert("RGB")


def group_detections(class_names: dict[int, str], class_ids: list[int], confidences: list[float],
                     boxes_xyxyn: list[list[float]]) -> list[DetectedItem]:
    """Turn raw per-box predictions into one DetectedItem per food, most confident first."""
    groups: dict[str, list[tuple[float, list[float]]]] = {}
    for cls_id, conf, box in zip(class_ids, confidences, boxes_xyxyn):
        groups.setdefault(class_names[int(cls_id)], []).append((float(conf), box))

    items = []
    for cls_name, dets in groups.items():
        name, category, unit = CLASS_INFO.get(cls_name, (cls_name.replace("_", " "), "other", "item"))
        items.append(DetectedItem(
            name=name,
            category=category,
            quantity=len(dets),
            unit=unit,
            confidence=round(max(c for c, _ in dets), 3),
            boxes=[Box(x1=b[0], y1=b[1], x2=b[2], y2=b[3], confidence=round(c, 3))
                   for c, b in sorted(dets, key=lambda d: -d[0])],
        ))
    return sorted(items, key=lambda i: -i.confidence)


def detect_food_items(image_bytes: bytes, mime_type: str | None = None) -> list[DetectedItem]:
    model = get_model()
    img = load_image(image_bytes)
    result = model.predict(img, conf=YOLO_CONF, imgsz=YOLO_IMGSZ, verbose=False)[0]
    b = result.boxes
    return group_detections(result.names, b.cls.tolist(), b.conf.tolist(), b.xyxyn.tolist())
