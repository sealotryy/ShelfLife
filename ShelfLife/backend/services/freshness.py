"""Shelf-life estimates.

Uses the USDA FoodKeeper data (services/usda.py) when it has a number for the food and storage;
otherwise the rough table below. These are ESTIMATES for organization only, not food-safety
guarantees.
"""
from datetime import date, timedelta

from services.usda import shelf_life_days as usda_shelf_life_days

# keyword -> {storage: days}
SHELF_LIFE: dict[str, dict[str, int]] = {
    "milk": {"fridge": 7, "freezer": 90},
    "yogurt": {"fridge": 14, "freezer": 60},
    "cheese": {"fridge": 21, "freezer": 120},
    "butter": {"fridge": 60, "freezer": 270},
    "eggplant": {"fridge": 5},
    "egg": {"fridge": 28},
    "chicken": {"fridge": 2, "freezer": 270},
    "beef": {"fridge": 3, "freezer": 180},
    "ground": {"fridge": 2, "freezer": 120},
    "pork": {"fridge": 3, "freezer": 180},
    "fish": {"fridge": 2, "freezer": 180},
    "salmon": {"fridge": 2, "freezer": 180},
    "shrimp": {"fridge": 2, "freezer": 180},
    "bacon": {"fridge": 7, "freezer": 30},
    "sausage": {"fridge": 7, "freezer": 60},
    "deli": {"fridge": 5, "freezer": 60},
    "lettuce": {"fridge": 7},
    "spinach": {"fridge": 5},
    "kale": {"fridge": 7},
    "herb": {"fridge": 7},
    "cilantro": {"fridge": 7},
    "berr": {"fridge": 5, "freezer": 240},
    "strawberr": {"fridge": 5, "freezer": 240},
    "banana": {"pantry": 5},
    "apple": {"fridge": 30, "pantry": 7},
    "orange": {"fridge": 21, "pantry": 7},
    "lemon": {"fridge": 21, "pantry": 7},
    "lime": {"fridge": 21, "pantry": 7},
    "ginger": {"fridge": 21, "pantry": 7},
    "cabbage": {"fridge": 14},
    "cauliflower": {"fridge": 7, "freezer": 240},
    "corn": {"fridge": 3, "freezer": 240},
    "green bean": {"fridge": 5, "freezer": 240},
    "avocado": {"fridge": 5, "pantry": 4},
    "tomato": {"pantry": 5, "fridge": 7},
    "carrot": {"fridge": 21},
    "broccoli": {"fridge": 5, "freezer": 300},
    "pepper": {"fridge": 10},
    "cucumber": {"fridge": 7},
    "mushroom": {"fridge": 5},
    "onion": {"pantry": 30, "fridge": 60},
    "garlic": {"pantry": 90},
    "potato": {"pantry": 30},
    "bread": {"pantry": 5, "freezer": 90},
    "tortilla": {"fridge": 30, "pantry": 7},
    "tofu": {"fridge": 5, "freezer": 150},
    "leftover": {"fridge": 4, "freezer": 90},
    "juice": {"fridge": 10},
}

CATEGORY_DEFAULTS: dict[str, dict[str, int]] = {
    "produce": {"fridge": 7, "pantry": 5, "freezer": 240},
    "dairy": {"fridge": 10, "freezer": 90},
    "meat": {"fridge": 3, "freezer": 180},
    "seafood": {"fridge": 2, "freezer": 180},
    "eggs": {"fridge": 28},
    "bakery": {"pantry": 5, "freezer": 90},
    "leftovers": {"fridge": 4, "freezer": 90},
    "frozen": {"freezer": 180},
    "condiment": {"fridge": 90},
    "beverage": {"fridge": 10},
    "pantry": {"pantry": 180},
}
FALLBACK = {"fridge": 7, "freezer": 90, "pantry": 30}
DEFAULT_STORAGE = {"frozen": "freezer", "pantry": "pantry", "bakery": "pantry"}


def default_storage(category: str, name: str = "") -> str:
    """Where an item usually goes. An item whose shelf-life entry has no fridge time
    (garlic, potatoes, bananas) goes to the pantry even if its category says fridge."""
    storage = DEFAULT_STORAGE.get(category, "fridge")
    name = name.lower()
    for keyword, table in SHELF_LIFE.items():
        if keyword in name:
            return storage if storage in table else next(iter(table))
    return storage


def estimate_shelf_life_days(name: str, category: str = "other", storage: str = "fridge") -> int:
    usda = usda_shelf_life_days(name, storage)
    if usda is not None:
        return usda
    name = name.lower()
    for keyword, table in SHELF_LIFE.items():
        if keyword in name and storage in table:
            return table[storage]
    table = CATEGORY_DEFAULTS.get(category, FALLBACK)
    return table.get(storage, FALLBACK[storage])


def estimate_expiration(name: str, category: str = "other", storage: str = "fridge",
                        purchased_on: date | None = None) -> date:
    start = purchased_on or date.today()
    return start + timedelta(days=estimate_shelf_life_days(name, category, storage))


def days_left(expires_on: date | None) -> int | None:
    return None if expires_on is None else (expires_on - date.today()).days
