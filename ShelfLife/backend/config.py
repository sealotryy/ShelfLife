import os
from pathlib import Path
from dotenv import load_dotenv

load_dotenv()

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "")
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-2.5-flash")
FRONTEND_ORIGIN = os.getenv("FRONTEND_ORIGIN", "http://localhost:5173")

# Food detection for /scan: "yolo" (ShelfLife's trained model) or "gemini" (Gemini Vision)
DETECTOR = os.getenv("DETECTOR", "yolo")
BACKEND_DIR = Path(__file__).resolve().parent
# relative paths are relative to backend/, wherever uvicorn is started from
YOLO_MODEL_PATH = str(BACKEND_DIR / os.getenv("YOLO_MODEL_PATH", "models/best.pt"))
YOLO_CONF = float(os.getenv("YOLO_CONF", "0.25"))   # drop boxes below this confidence (low: the review screen removes extras)
YOLO_IMGSZ = int(os.getenv("YOLO_IMGSZ", "640"))   # must match training image size (640 for model v8)

# Inventory database (Supabase). Without these the app still runs; /inventory answers 503.
SUPABASE_URL = os.getenv("SUPABASE_URL", "")
SUPABASE_KEY = os.getenv("SUPABASE_KEY", "")
SUPABASE_INVENTORY_TABLE = os.getenv("SUPABASE_INVENTORY_TABLE", "inventory")
SUPABASE_SHOPPING_TABLE = os.getenv("SUPABASE_SHOPPING_TABLE", "shopping_list")

# The recipes + USDA shelf-life code (shelflife-recipes-api/ at the repo root). The backend loads it
# directly, so it doesn't need running as a separate server. Without it, /recipes answers 503 and
# shelf life falls back to the built-in table.
RECIPES_API_DIR = Path(os.getenv("RECIPES_API_DIR", BACKEND_DIR.parent.parent / "shelflife-recipes-api"))
