import os
from pathlib import Path
from dotenv import load_dotenv

load_dotenv()

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "")
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-2.5-flash")
SUPABASE_URL = os.getenv("SUPABASE_URL", "")
SUPABASE_KEY = os.getenv("SUPABASE_KEY", "")
SUPABASE_BUCKET = os.getenv("SUPABASE_BUCKET", "grocery-images")
FRONTEND_ORIGIN = os.getenv("FRONTEND_ORIGIN", "http://localhost:5173")

# Food detection for /scan: "yolo" (ShelfLife's trained model) or "gemini" (Gemini Vision)
DETECTOR = os.getenv("DETECTOR", "yolo")
BACKEND_DIR = Path(__file__).resolve().parent
# relative paths are relative to backend/, wherever uvicorn is started from
YOLO_MODEL_PATH = str(BACKEND_DIR / os.getenv("YOLO_MODEL_PATH", "models/best.pt"))
YOLO_CONF = float(os.getenv("YOLO_CONF", "0.35"))   # drop boxes below this confidence
YOLO_IMGSZ = int(os.getenv("YOLO_IMGSZ", "640"))   # must match training image size
