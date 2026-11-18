"""Shared helpers: load ShelfLife class list and map outside label names onto it."""
from pathlib import Path
import re

import yaml

FOOD_YAML = Path(__file__).resolve().parents[1] / "data" / "food.yaml"

# Outside label name (normalized) -> ShelfLife class name.
# Add entries here when a new dataset uses a different name for one of our foods.
ALIASES = {
    "eggs": "egg", "egg food": "egg", "egg carton": "egg",
    "red bell pepper": "bell_pepper", "redbell pepper": "bell_pepper",
    "green bell pepper": "bell_pepper", "yellow bell pepper": "bell_pepper",
    "orange bell pepper": "bell_pepper", "bell peppers": "bell_pepper",
    "green pepper": "bell_pepper", "pepper": "bell_pepper",
    "grape": "grapes", "green grape": "grapes",
    "green apple": "apple", "apples": "apple",
    "bananas": "banana", "oranges": "orange", "lemons": "lemon",
    "tomatoes": "tomato", "potatoes": "potato", "potato bag": "potato",
    "onions": "onion", "carrots": "carrot", "cucumbers": "cucumber",
    "strawberries": "strawberry", "strawberry box": "strawberry",
    "avocados": "avocado",
    "yoghurt": "yogurt", "greek yogurt": "yogurt",
    "sliced cheese": "cheese", "shredded cheese": "cheese", "cream cheese": "cheese",
    "chicken breast": "chicken", "raw chicken": "chicken",
    "steak": "beef", "ground beef": "beef", "ground beef pack": "beef",
    "tube ground beef": "beef", "meat": "beef",
    "salmon": "fish", "fish fillet": "fish",
    "milk carton": "milk", "milk bottle": "milk",
    "loaf": "bread",
    "spinnach": "spinach", "baby spinach": "spinach",
    "pickle": "pickles", "pickle jar": "pickles",
    "bacon pack": "bacon", "sliced ham": "ham",
    "ketchup bottle": "ketchup", "tomato ketchup": "ketchup",
    "mustard bottle": "mustard", "mayo": "mayonnaise",
    # fridge datasets added in round 2 (whatsInYourFridge, Smart Fridge, Northumbria, ...)
    "bellpepper": "bell_pepper", "capsicum": "bell_pepper",
    "chickenbreast": "chicken", "whole chicken": "chicken",
    "grated cheese": "cheese", "goat cheese": "cheese",
    "mayonaise": "mayonnaise", "stawberry": "strawberry",
    "apple green": "apple", "apple red": "apple", "meat red": "beef",
    "pickled food jar": "pickles", "potatoes package": "potato",
    "natural yoghurt": "yogurt", "peppers": "bell_pepper", "red grapes": "grapes",
    # round 3 (Cook AI, Fridgify, FC, Combined Vegetables & Fruits)
    "red onion": "onion", "swiss yoghurt": "yogurt", "swiss butter": "butter",
    "red cabbage": "cabbage", "mushrooms": "mushroom", "sweetcorn": "corn",
    "aubergine": "eggplant", "brinjal": "eggplant", "green bean": "green_beans",
    "salami": "pork", "sausages": "sausage", "limes": "lime",
    "yogurt occluded": "yogurt", "greenapple": "apple", "string bean": "green_beans",
    "small shrimp": "shrimp", "pork belly": "pork", "napa cabbage": "cabbage",
    "chicken thigh": "chicken", "chicken wing": "chicken", "tuna": "fish",
    # round 4: FOOD-INGREDIENTS (Nepali names in dashes) and capstoneyolo fruits_and_vegetables
    "lemon nimbu": "lemon", "lime kagati": "lime", "green brinjal": "eggplant",
    "palak indian spinach": "spinach", "palungo nepali spinach": "spinach",
    "grapes black": "grapes", "grapes green": "grapes",
    "banana pacche": "banana", "banana yelakki": "banana",
    "capsicum green": "bell_pepper", "capsicum red": "bell_pepper", "capsicum yellow": "bell_pepper",
    "onion normal": "onion", "tomato hybrid": "tomato", "tomato naati": "tomato",
}


def normalize(name: str) -> str:
    return re.sub(r"[\s_\-]+", " ", name.strip().lower()).strip()


def load_classes() -> dict[str, int]:
    """Return {class_name: class_id} from food.yaml."""
    names = yaml.safe_load(FOOD_YAML.read_text())["names"]
    if isinstance(names, list):
        names = dict(enumerate(names))
    return {name: int(idx) for idx, name in names.items()}


def to_shelflife(name: str, classes: dict[str, int]) -> str | None:
    """Map an outside label to a ShelfLife class name, or None if it isn't one of ours."""
    n = normalize(name)
    by_norm = {normalize(c): c for c in classes}
    if n in by_norm:
        return by_norm[n]
    target = ALIASES.get(n)
    return target if target in classes else None
