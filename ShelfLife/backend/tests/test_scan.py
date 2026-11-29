from datetime import date, timedelta

from models import Box, DetectedItem
from routes import scan
from services import detector


def fake_detect(items):
    calls = []

    def _detect(data, mime, which):
        calls.append(which)
        return items
    return _detect, calls


def test_scan_returns_items_with_freshness_and_boxes(client, jpeg_bytes, monkeypatch):
    item = DetectedItem(name="chicken", category="meat", quantity=2, confidence=0.9,
                        boxes=[Box(x1=0, y1=0, x2=.5, y2=.5, confidence=.9),
                               Box(x1=.5, y1=.5, x2=1, y2=1, confidence=.7)])
    fake, calls = fake_detect([item])
    monkeypatch.setattr(scan, "detect", fake)

    r = client.post("/scan", files={"file": ("f.jpg", jpeg_bytes, "image/jpeg")})

    assert r.status_code == 200, r.text
    body = r.json()
    assert body["detector"] == "yolo" and calls == ["yolo"]
    [out] = body["items"]
    assert out["name"] == "chicken" and out["quantity"] == 2
    assert out["storage"] == "fridge" and out["shelf_life_days"] == 2
    assert out["estimated_expiration"] == (date.today() + timedelta(days=2)).isoformat()
    assert len(out["boxes"]) == 2 and out["boxes"][0]["x2"] == .5


def test_scan_detector_override(client, jpeg_bytes, monkeypatch):
    fake, calls = fake_detect([])
    monkeypatch.setattr(scan, "detect", fake)
    r = client.post("/scan?detector=gemini", files={"file": ("f.jpg", jpeg_bytes, "image/jpeg")})
    assert r.status_code == 200 and r.json()["detector"] == "gemini" and calls == ["gemini"]


def test_scan_rejects_unknown_detector(client, jpeg_bytes):
    r = client.post("/scan?detector=magic", files={"file": ("f.jpg", jpeg_bytes, "image/jpeg")})
    assert r.status_code == 422


def test_scan_without_model_returns_503(client, jpeg_bytes, monkeypatch, tmp_path):
    monkeypatch.setattr(detector, "YOLO_MODEL_PATH", str(tmp_path / "missing.pt"))
    detector.get_model.cache_clear()
    r = client.post("/scan?detector=yolo", files={"file": ("f.jpg", jpeg_bytes, "image/jpeg")})
    detector.get_model.cache_clear()
    assert r.status_code == 503 and "missing.pt" in r.json()["detail"]


def test_scan_rejects_non_images(client):
    r = client.post("/scan", files={"file": ("f.txt", b"hi", "text/plain")})
    assert r.status_code == 400


def test_foods_lists_what_the_detector_knows(client):
    names = client.get("/scan/foods").json()
    assert "apple" in names and "bell pepper" in names and names == sorted(names)


def test_estimate_for_an_item_the_scan_missed(client):
    r = client.get("/scan/estimate", params={"name": "Cherry Tomatoes", "today": "2026-11-28"}).json()
    assert r["name"] == "Cherry Tomatoes" and r["category"] == "produce" and r["confidence"] == 1
    assert r["estimated_expiration"] > "2026-11-28" and r["shelf_life_days"] > 0
    other = client.get("/scan/estimate", params={"name": "kimchi", "today": "2026-11-28"}).json()
    assert other["category"] == "other" and other["unit"] == "item"
    assert client.get("/scan/estimate", params={"name": "  "}).status_code == 400
