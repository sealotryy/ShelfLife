"""USDA FoodKeeper shelf life and TheMealDB recipes, from the shelflife-recipes-api folder.

That folder is also a standalone API; here its `app/data.py` and `app/recipes.py` are loaded
straight from their files (config.RECIPES_API_DIR), so ShelfLife runs as one server.
"""
import importlib.util
import sys
from functools import lru_cache

import config

STORAGE_TO_USDA = {"fridge": "refrigerator", "freezer": "freezer", "pantry": "pantry"}


def _load(name: str):
    module = f"shelflife_recipes_api_{name}"
    if module in sys.modules:
        return sys.modules[module]
    path = config.RECIPES_API_DIR / "app" / f"{name}.py"
    spec = importlib.util.spec_from_file_location(module, path)
    if spec is None or not path.exists():
        raise ModuleNotFoundError(f"{path} not found (set RECIPES_API_DIR)")
    mod = importlib.util.module_from_spec(spec)
    sys.modules[module] = mod
    spec.loader.exec_module(mod)
    return mod


@lru_cache
def foodkeeper():
    """The USDA data, or None if the folder or its data file is missing."""
    try:
        data = _load("data")
        return data.FoodKeeper.load(auto_download=False)
    except Exception:
        return None


def mealdb():
    """TheMealDB client module (`call(endpoint, params)`, raises `MealDBError`)."""
    return _load("recipes")


def shelf_life_days(name: str, storage: str) -> int | None:
    """USDA's upper limit in days for a food stored this way, or None if USDA gives no number
    (e.g. milk: "package use-by date", tomatoes in the fridge: no guidance)."""
    fk = foodkeeper()
    if fk is None or not name.strip():
        return None
    hits = fk.search(name, 1)
    if not hits or hits[0][1] < 0.85:   # only confident matches; fuzzy ones fall back to our table
        return None
    location = STORAGE_TO_USDA.get(storage, storage)
    # shortest of "unopened", "from purchase" and "after opening": food in a fridge is often opened
    # (hard cheese: 6 months unopened, 3-4 weeks opened -> 4 weeks)
    days = [x["max_days"] for x in hits[0][0].storage if x["location"] == location
            and x["condition"] in ("unopened", "from_purchase_date", "after_opening") and x["max_days"]]
    return max(1, round(min(days))) if days else None
