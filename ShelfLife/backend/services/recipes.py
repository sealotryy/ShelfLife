"""Recipe generation with Gemini, prioritizing food that expires soon.

Not exposed as a route yet: it needs the inventory database to read items from.
"""
import json

from google.genai import types

from config import GEMINI_MODEL
from models import InventoryItem, Recipe, RecipeRequest
from services.freshness import days_left
from services.gemini_client import get_client


def rank_inventory(items: list[InventoryItem], priority_ids: set[str]) -> list[dict]:
    """Manually prioritized first, then soonest expiration."""
    ranked = []
    for it in items:
        dl = days_left(it.expires_on)
        ranked.append({
            "name": it.name,
            "quantity": f"{it.quantity:g} {it.unit}",
            "days_left": dl,
            "use_first": it.priority or it.id in priority_ids or (dl is not None and dl <= 2),
        })
    ranked.sort(key=lambda r: (not r["use_first"], r["days_left"] if r["days_left"] is not None else 999))
    return ranked


def generate_recipes(items: list[InventoryItem], req: RecipeRequest) -> list[Recipe]:
    ranked = rank_inventory(items, set(req.priority_item_ids))
    prompt = f"""You are a home-cooking assistant focused on reducing food waste.
Inventory (JSON, sorted by priority; use_first=true items MUST be featured):
{json.dumps(ranked, indent=2)}

Create {req.count} recipes for {req.servings} servings.
Dietary preferences: {", ".join(req.dietary_preferences) or "none"}.
Max cooking time: {f"{req.max_minutes} minutes" if req.max_minutes else "no limit"}.
Rules:
- Use as many inventory items as possible, especially use_first items.
- Assume basic staples (salt, pepper, oil, water) are available.
- List anything else needed in missing_ingredients (keep it short).
- uses_from_inventory must use the exact inventory names.
- 'why' is one sentence on how the recipe reduces waste.
"""
    response = get_client().models.generate_content(
        model=GEMINI_MODEL,
        contents=prompt,
        config=types.GenerateContentConfig(
            response_mime_type="application/json",
            response_schema=list[Recipe],
            temperature=0.7,
        ),
    )
    return response.parsed or []
