# ShelfLife backend (FastAPI)

## Run it

```bash
cd ShelfLife/backend
python3 -m venv .venv
.venv/bin/pip install -r requirements-yolo.txt   # or requirements.txt for Gemini-only (no PyTorch)
cp .env.example .env                              # then fill in keys
.venv/bin/uvicorn main:app --reload
```

API docs: http://localhost:8000/docs

## Status

- `POST /scan`: working (food detection + freshness estimates).
- Inventory database: being rebuilt. The old Supabase layer and the `/inventory` and
  `/recipes` routes were removed; the Pydantic shapes in `models.py` (`InventoryItem`, etc.)
  and the Gemini recipe code in `services/recipes.py` are kept for reuse.

## Food detection (`POST /scan`)

`DETECTOR` in `.env` picks how photos are scanned:

| `DETECTOR` | What it uses | Needs |
|---|---|---|
| `yolo` (default) | ShelfLife's own model, 32 food classes | `models/best.pt` (see `models/README.md`) |
| `gemini` | Gemini Vision, any food | `GEMINI_API_KEY` |

Override per request with `/scan?detector=gemini`. Both return the same item format;
YOLO items also include `boxes` (corners as 0–1 fractions of the image) for drawing on the photo.
Without `best.pt`, YOLO scans return HTTP 503 with instructions.

`YOLO_CONF` (default 0.35) is the minimum confidence for a box: raise it if you see
false detections, lower it if items are missed.

## Tests

```bash
.venv/bin/pip install -r requirements-dev.txt
.venv/bin/python -m pytest tests
# also run the real model:
YOLO_TEST_MODEL=models/best.pt .venv/bin/python -m pytest tests
```
