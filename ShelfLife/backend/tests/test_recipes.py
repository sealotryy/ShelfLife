"""Recipes from a fake TheMealDB (no network), and USDA shelf life from the real data file."""
from datetime import date, timedelta

import pytest

from models import InventoryItem, RecipeRequest
from routes import recipes as recipes_route
from services import recipes, usda
from services.freshness import estimate_shelf_life_days


def meal(meal_id, title, category, ingredients, instructions="Chop.\r\nCook.\r\nServe."):
    m = {"idMeal": meal_id, "strMeal": title, "strCategory": category, "strArea": "British",
         "strInstructions": instructions, "strMealThumb": f"https://img/{meal_id}.jpg", "strSource": None,
         "strYoutube": f"https://youtube/{meal_id}"}
    for i, (name, measure) in enumerate(ingredients, 1):
        m[f"strIngredient{i}"], m[f"strMeasure{i}"] = name, measure
    return m


MEALS = {
    "1": meal("1", "Spinach Omelette", "Vegetarian", [("Eggs", "3"), ("Spinach", "1 handful"), ("Salt", "pinch"),
                                                    ("Pepper", "pinch"), ("Feta Cheese", "50g")]),
    "2": meal("2", "Chicken Stir Fry", "Chicken", [("Chicken Breast", "2"), ("Red Pepper", "1"), ("Soy Sauce", "2 tbsp"),
                                                  ("Egg Noodles", "200g")]),
    "3": meal("3", "Ratatouille", "Vegetarian", [("Aubergine", "1"), ("Red Pepper", "1"), ("Tomatoes", "4")],
              "1. Chop everything. 2. Simmer for an hour. Serve warm."),
}
BY_INGREDIENT = {"Spinach": ["1"], "Eggs": ["1"], "Chicken": ["2"], "Chicken Breast": ["2"],
                 "Red Pepper": ["2", "3"], "Aubergine": ["3"]}


class FakeMealDB:
    class MealDBError(RuntimeError):
        pass

    def __init__(self):
        self.calls = []

    def call(self, endpoint, params=None):
        self.calls.append((endpoint, params))
        if endpoint == "filter.php":
            return {"meals": [{"idMeal": i} for i in BY_INGREDIENT.get(params["i"].replace("_", " "), [])] or None}
        if endpoint == "lookup.php":
            return {"meals": [MEALS[params["i"]]]}
        raise AssertionError(endpoint)


def item(name, days, priority=False, id=None):
    return InventoryItem(id=id or name, name=name, category="produce", quantity=1, unit="item",
                         storage="fridge", expires_on=date.today() + timedelta(days=days), priority=priority)


@pytest.fixture
def fake(monkeypatch):
    f = FakeMealDB()
    monkeypatch.setattr(recipes, "mealdb", lambda: f)
    monkeypatch.setattr(usda, "mealdb", lambda: f)
    return f


def test_soonest_to_expire_first(fake):
    inv = [item("chicken", 6), item("bell pepper", 5), item("spinach", 1), item("egg", 20)]
    out = recipes.find_recipes(inv, RecipeRequest(count=3))
    assert [r.title for r in out][0] == "Spinach Omelette"          # spinach expires tomorrow
    omelette = out[0]
    assert omelette.uses_from_inventory == ["spinach", "egg"]
    assert omelette.why == "Uses up spinach (expires tomorrow)."
    assert omelette.missing_ingredients == ["50g Feta Cheese"]        # salt and pepper are staples
    assert omelette.steps == ["Chop.", "Cook.", "Serve."] and omelette.image_url == "https://img/1.jpg"
    stir_fry = next(r for r in out if r.title == "Chicken Stir Fry")
    assert stir_fry.uses_from_inventory == ["bell pepper", "chicken"]  # "Egg Noodles" isn't egg


def test_picked_item_wins_and_diets(fake):
    inv = [item("spinach", 1), item("egg", 20), item("eggplant", 9, id="e1"), item("chicken", 3)]
    out = recipes.find_recipes(inv, RecipeRequest(priority_item_ids=["e1"], count=1))
    assert out[0].title == "Ratatouille" and out[0].uses_from_inventory == ["eggplant"]
    assert out[0].steps == ["Chop everything.", "Simmer for an hour. Serve warm."]
    titles = lambda diets: {r.title for r in recipes.find_recipes(inv, RecipeRequest(dietary_preferences=diets))}
    assert "Chicken Stir Fry" not in titles(["vegetarian"])
    assert titles(["vegan"]) == {"Ratatouille"}                       # omelette has eggs and feta
    assert "Chicken Stir Fry" not in titles(["gluten-free"])          # noodles, soy sauce


@pytest.mark.parametrize("ingredient,name,expected", [
    ("Red Pepper", "bell pepper", True), ("Black Pepper", "bell pepper", False), ("Pepper", "bell pepper", False),
    ("Free-range Eggs, Beaten", "egg", True), ("Egg Plants", "egg", False), ("Peanut Butter", "butter", False),
    ("King Prawns", "shrimp", True), ("Fish Sauce", "fish", False), ("Cherry Tomatoes", "tomato", True),
])
def test_ingredient_matching(ingredient, name, expected):
    assert recipes.uses_item(ingredient, name) is expected


def test_route_uses_inventory(client, fake, monkeypatch):
    monkeypatch.setattr(recipes_route, "list_inventory", lambda: [item("spinach", 1), item("egg", 9)])
    r = client.post("/recipes", json={"count": 2})
    assert r.status_code == 200 and r.json()[0]["title"] == "Spinach Omelette"
    monkeypatch.setattr(recipes_route, "list_inventory", lambda: [])
    assert client.post("/recipes", json={}).json() == []


@pytest.mark.skipif(usda.foodkeeper() is None, reason="shelflife-recipes-api data not found")
@pytest.mark.parametrize("name,storage,days", [
    ("egg", "fridge", 35), ("apple", "fridge", 42), ("chicken", "fridge", 2), ("cheese", "fridge", 28),
    ("corn", "fridge", 2), ("bread", "pantry", 18),
    ("milk", "fridge", 7), ("tomato", "fridge", 7),   # USDA has no number: built-in table
])
def test_usda_shelf_life(name, storage, days):
    assert estimate_shelf_life_days(name, "other", storage) == days


def test_days_left_uses_the_users_date(fake):
    inv = [item("spinach", 1), item("egg", 20)]
    tomorrow = date.today() + timedelta(days=1)     # e.g. the server is already past midnight UTC
    [r] = recipes.find_recipes(inv, RecipeRequest(count=1, today=tomorrow))
    assert r.why == "Uses up spinach (expires today)."


@pytest.mark.parametrize("ingredients,ok", [
    ([("Mincemeat", "500g"), ("Eggs", "2")], False), ([("Lamb Mince", "500g")], False),
    ([("Eggs", "2"), ("Tomatoes", "3")], True),
])
def test_vegetarian_filter(ingredients, ok):
    assert recipes.fits_diet(meal("9", "x", "Miscellaneous", ingredients), ["vegetarian"]) is ok


def test_familiarity_and_minutes():
    everyday = meal("20", "Spaghetti Bolognese", "Beef", [("Spaghetti", "1")] * 6)
    everyday["strArea"] = "Italian"
    unusual = meal("21", "Mbuzi Choma", "Goat", [("Goat Meat", "1")] * 14)
    unusual["strArea"] = "Kenyan"
    assert recipes.familiarity(everyday) >= 4 > recipes.familiarity(unusual)
    slow = meal("22", "x", "Beef", [("Beef", "1")], "Brown for 10 minutes. Simmer for 1-2 hours.")
    assert recipes.estimated_minutes(slow) == 10 + 60 + 2


def test_sorts(fake):
    inv = [item("spinach", 1), item("egg", 20), item("eggplant", 9), item("bell pepper", 9), item("chicken", 9),
           item("tomato", 9)]
    order = lambda sort: [r.title for r in recipes.find_recipes(inv, RecipeRequest(sort=sort))]
    assert order("fewest_to_buy")[0] == "Ratatouille"          # nothing to buy
    assert order("uses_most")[0] == "Spinach Omelette"         # spinach (urgent) + egg
    assert set(order("familiar")) == set(order("quickest")) == {"Spinach Omelette", "Chicken Stir Fry", "Ratatouille"}
    assert len(recipes.find_recipes(inv, RecipeRequest())) == 3   # default count 12: all that match
