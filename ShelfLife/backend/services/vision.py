"""Food recognition with Gemini Vision."""
from google.genai import types

from config import GEMINI_MODEL
from models import DetectedItem, GeminiItem
from services.gemini_client import get_client

PROMPT = """You are a grocery and refrigerator inventory assistant.
List every distinct visible FOOD item in this photo.
Rules:
- Use short, generic, singular names (e.g. "milk", "spinach", "chicken breast").
- Merge identical items into one entry and estimate the quantity.
- category is one of: produce, dairy, meat, seafood, eggs, bakery, leftovers, condiment, beverage, frozen, pantry, other.
- unit is one of: item, lb, oz, g, kg, bunch, bag, carton, bottle, can, container.
- confidence is 0-1 for how sure you are about the identification.
- Skip non-food objects. If nothing is food, return an empty list.
"""


def detect_food_items(image_bytes: bytes, mime_type: str) -> list[DetectedItem]:
    client = get_client()
    response = client.models.generate_content(
        model=GEMINI_MODEL,
        contents=[types.Part.from_bytes(data=image_bytes, mime_type=mime_type), PROMPT],
        config=types.GenerateContentConfig(
            response_mime_type="application/json",
            response_schema=list[GeminiItem],
            temperature=0.2,
        ),
    )
    items = response.parsed or []
    # Basic validation/cleanup before showing the user
    cleaned: list[DetectedItem] = []
    for item in items:
        name = item.name.strip().lower()
        if not name:
            continue
        cleaned.append(DetectedItem(**{**item.model_dump(), "name": name,
                                       "quantity": max(item.quantity, 0)}))
    return cleaned
