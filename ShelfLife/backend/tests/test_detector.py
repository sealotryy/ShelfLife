import io
import os
from pathlib import Path

import pytest
from PIL import Image

from services import detector
from services.detector import ModelNotAvailable, group_detections
from services.freshness import default_storage

NAMES = {0: "apple", 9: "bell_pepper", 99: "mystery_food"}


def test_groups_boxes_by_class_and_counts_them():
    items = group_detections(
        NAMES,
        class_ids=[0, 9, 0, 0],
        confidences=[0.5, 0.9, 0.8, 0.4],
        boxes_xyxyn=[[0, 0, .1, .1], [.2, .2, .3, .3], [.4, .4, .5, .5], [.6, .6, .7, .7]],
    )
    assert [i.name for i in items] == ["bell pepper", "apple"]  # most confident first
    apple = items[1]
    assert apple.quantity == 3 and apple.category == "produce" and apple.unit == "item"
    assert apple.confidence == 0.8
    assert [b.confidence for b in apple.boxes] == [0.8, 0.5, 0.4]
    assert apple.boxes[0].x1 == .4


def test_unknown_class_falls_back_to_other():
    [item] = group_detections(NAMES, [99], [0.7], [[0, 0, 1, 1]])
    assert (item.name, item.category) == ("mystery food", "other")


def test_no_detections():
    assert group_detections(NAMES, [], [], []) == []


def test_every_food_yaml_class_has_metadata():
    assert len(detector.CLASS_INFO) == 44   # ml/data/food.yaml on ml-food-detector


def test_item_storage_overrides_category():
    # garlic, potatoes and bananas keep in the pantry even though "produce" defaults to the fridge
    for name in ("garlic", "potato", "banana"):
        assert default_storage("produce", name) == "pantry"
    assert default_storage("produce", "lettuce") == "fridge"
    assert default_storage("dairy") == "fridge"


def test_load_image_applies_exif_rotation():
    img = Image.new("RGB", (40, 20))
    exif = img.getexif()
    exif[0x0112] = 6  # "rotate 90° CW" as phones write it
    buf = io.BytesIO()
    img.save(buf, "JPEG", exif=exif)
    assert detector.load_image(buf.getvalue()).size == (20, 40)


def test_missing_model_raises_clear_error(monkeypatch, tmp_path):
    monkeypatch.setattr(detector, "YOLO_MODEL_PATH", str(tmp_path / "nope.pt"))
    detector.get_model.cache_clear()
    with pytest.raises(ModelNotAvailable, match="nope.pt"):
        detector.get_model()
    detector.get_model.cache_clear()


# Runs the real model end to end. Point YOLO_TEST_MODEL at any trained best.pt
# (and optionally YOLO_TEST_IMAGE at a fridge photo) to enable.
@pytest.mark.skipif(not os.getenv("YOLO_TEST_MODEL"), reason="set YOLO_TEST_MODEL to run")
def test_real_model_runs(monkeypatch):
    monkeypatch.setattr(detector, "YOLO_MODEL_PATH", os.environ["YOLO_TEST_MODEL"])
    monkeypatch.setattr(detector, "YOLO_CONF", 0.05)
    detector.get_model.cache_clear()
    img = os.getenv("YOLO_TEST_IMAGE")
    data = Path(img).read_bytes() if img else _blank_jpeg()
    items = detector.detect_food_items(data)
    names = set(detector.get_model().names.values())
    for item in items:
        assert item.quantity == len(item.boxes) >= 1
        assert all(0 <= v <= 1 for b in item.boxes for v in (b.x1, b.y1, b.x2, b.y2))
    assert len(names) == 44
    detector.get_model.cache_clear()


def _blank_jpeg():
    buf = io.BytesIO()
    Image.new("RGB", (320, 240), "gray").save(buf, "JPEG")
    return buf.getvalue()
