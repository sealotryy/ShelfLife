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

- `POST /scan`: food detection, with a shelf-life estimate for each item.
- `/inventory`: saved items, in Supabase (`SUPABASE_URL` / `SUPABASE_KEY`; see `routes/inventory.py`).
- `POST /recipes`: recipe ideas for what's in the inventory, soonest-to-expire first.

## Shelf life and recipes

Both come from `shelflife-recipes-api/` at the repo root, loaded directly (no second server):

- **Shelf life:** USDA FoodKeeper data, the shortest of USDA's "unopened" and "after opening"
  times for that storage. Where USDA gives no number (milk: "package use-by date"), the table
  in `services/freshness.py` is used.
- **Recipes:** real recipes from TheMealDB (free, no key). `services/recipes.py` looks recipes up
  by the items expiring soonest (and any the user picks), then ranks them by how many inventory
  items they use. Dietary preferences are checked against each recipe's ingredients.

`RECIPES_API_DIR` points somewhere else if that folder moves.

## Food detection (`POST /scan`)

`DETECTOR` in `.env` picks how photos are scanned:

| `DETECTOR` | What it uses | Needs |
|---|---|---|
| `yolo` (default) | ShelfLife's own model, 44 food classes | `models/best.pt` (see `models/README.md`) |
| `gemini` | Gemini Vision, any food | `GEMINI_API_KEY` |

Override per request with `/scan?detector=gemini`. Both return the same item format;
YOLO items also include `boxes` (corners as 0–1 fractions of the image) for drawing on the photo.
Without `best.pt`, YOLO scans return HTTP 503 with instructions.

`YOLO_CONF` (default 0.25) is the minimum confidence for a box: raise it if you see
false detections, lower it if items are missed.

## Expiry email

`.github/workflows/expiry-email.yml` runs `send_expiry_email.py` once a day on GitHub, so it works with
the website closed and no computer on. It emails when food is due within 2 days or passed its date
yesterday, and sends nothing otherwise. An item is in each day's email until it's marked eaten.

Set it up once, in the repository's Settings -> Secrets and variables -> Actions:

| Secret | Value |
|---|---|
| `SUPABASE_URL`, `SUPABASE_KEY` | the same as in `backend/.env` |
| `SMTP_USER` | the Gmail address that sends the email |
| `SMTP_PASSWORD` | a Gmail [app password](https://myaccount.google.com/apppasswords) (needs 2-Step Verification) |
| `ALERT_EMAIL_TO` | optional: who gets it (default: `SMTP_USER`) |

Optional *variables*: `ALERT_LEAD_DAYS` (default 2) and `ALERT_TIMEZONE` (default `America/Los_Angeles`).
This is separate from the days chosen in the website's Reminders box, which is kept in the browser.

Scheduled runs need the workflow on the default branch. To test it, use Actions -> Expiry email ->
Run workflow, or `python send_expiry_email.py --dry-run` to print the email. GitHub turns schedules off
in public repositories after 60 days without activity; re-enable it on the same page.

## Tests

```bash
.venv/bin/pip install -r requirements-dev.txt
.venv/bin/python -m pytest tests
# also run the real model:
YOLO_TEST_MODEL=models/best.pt .venv/bin/python -m pytest tests
```
