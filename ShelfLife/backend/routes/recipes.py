"""Recipe ideas from TheMealDB for what's in the inventory (see services/recipes.py)."""
from fastapi import APIRouter, HTTPException
from fastapi.concurrency import run_in_threadpool

from models import Recipe, RecipeRequest
from routes.inventory import list_inventory
from services import recipes, usda

router = APIRouter(prefix="/recipes", tags=["recipes"])


@router.post("", response_model=list[Recipe])
async def suggest_recipes(req: RecipeRequest):
    try:
        client = usda.mealdb()
    except ModuleNotFoundError as e:
        raise HTTPException(503, f"Recipes not available: {e}") from e
    items = await run_in_threadpool(list_inventory)
    if not items:
        return []
    try:
        return await run_in_threadpool(recipes.find_recipes, items, req)
    except client.MealDBError as e:
        raise HTTPException(502, "TheMealDB is unreachable; try again shortly.") from e
