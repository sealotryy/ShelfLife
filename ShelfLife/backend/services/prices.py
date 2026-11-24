"""Rough US grocery prices (USD, late 2026) for the foods the detector knows, per the unit the app
uses for them (services/detector.CLASS_INFO): an apple, a carton of milk, a bag of spinach...
Only for the dashboard's "food used / thrown away" estimates, not real prices."""

PRICE_PER_UNIT = {
    "apple": 0.80, "banana": 0.30, "orange": 0.90, "lemon": 0.70, "lime": 0.40, "tomato": 0.70,
    "potato": 0.60, "onion": 0.70, "carrot": 0.30, "broccoli": 2.50, "bell pepper": 1.30,
    "cucumber": 0.90, "lettuce": 2.50, "avocado": 1.50, "strawberry": 0.30, "grapes": 4.00,
    "spinach": 3.50, "pickles": 4.00, "egg": 0.40, "milk": 4.00, "cheese": 5.00, "yogurt": 1.20,
    "butter": 5.00, "chicken": 6.00, "beef": 7.50, "fish": 8.00, "bacon": 6.50, "ham": 5.50,
    "bread": 3.50, "tofu": 2.50, "ketchup": 3.50, "mustard": 3.00, "mayonnaise": 4.50,
    "mushroom": 0.40, "garlic": 0.60, "corn": 0.70, "cabbage": 3.00, "cauliflower": 3.50,
    "sausage": 1.50, "shrimp": 9.00, "ginger": 1.00, "eggplant": 2.00, "green beans": 3.00,
    "pork": 6.00,
}
CATEGORY_PRICE = {"produce": 1.00, "dairy": 3.50, "meat": 6.00, "seafood": 8.00, "eggs": 0.40,
                  "bakery": 3.50, "condiment": 3.50, "frozen": 4.00, "beverage": 3.00, "pantry": 3.00}


def item_value(name: str, category: str, quantity: float) -> float:
    price = PRICE_PER_UNIT.get(name.lower().strip(), CATEGORY_PRICE.get(category, 2.00))
    return price * max(quantity or 1, 0)
