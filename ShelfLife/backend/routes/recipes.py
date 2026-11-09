from fastapi import APIRouter, HTTPException

from database import inventory as db
from models import Recipe, RecipeRequest
from services.recipes import generate_recipes

router = APIRouter(prefix="/recipes", tags=["recipes"])


@router.post("", response_model=list[Recipe])
def recipes(req: RecipeRequest):
    items = db.list_items("active")
    if not items:
        raise HTTPException(400, "Inventory is empty. Scan or add some food first.")
    try:
        return generate_recipes(items, req)
    except Exception as e:
        raise HTTPException(502, f"Recipe generation failed: {e}")
