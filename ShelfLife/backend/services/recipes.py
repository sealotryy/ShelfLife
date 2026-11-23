"""Recipe ideas from TheMealDB that use up what's in the inventory, soonest-to-expire first.

1. Rank the inventory: items marked "use first" (or picked on the Recipes page), then by days left.
2. Ask TheMealDB which meals use each of the top items (filter.php?i=...).
3. Fetch the most promising meals (lookup.php) and score them by which inventory items they use,
   weighting the use-first items. Dietary preferences are checked against the ingredient list.

No AI is involved: the recipes are real ones from TheMealDB, the matching is done here.
"""
import re
from concurrent.futures import ThreadPoolExecutor
from datetime import date

from models import InventoryItem, Recipe, RecipeRequest
from services.usda import mealdb

# Our detector's food names -> TheMealDB ingredient names to search by (filter.php needs exact names)
SEARCH_AS = {
    "apple": ["Apples"], "banana": ["Banana"], "orange": ["Orange"], "lemon": ["Lemon"],
    "lime": ["Lime"], "tomato": ["Tomatoes", "Tomato"], "potato": ["Potatoes"],
    "onion": ["Onion", "Onions"], "carrot": ["Carrots"], "broccoli": ["Broccoli"],
    "bell pepper": ["Red Pepper", "Green Pepper"], "cucumber": ["Cucumber"],
    "lettuce": ["Lettuce"], "avocado": ["Avocado"], "strawberry": ["Strawberries"],
    "spinach": ["Spinach"], "pickles": ["Dill Pickles"], "egg": ["Eggs", "Egg"],
    "milk": ["Milk"], "cheese": ["Cheese", "Cheddar Cheese"], "yogurt": ["Greek Yogurt", "Yogurt"],
    "butter": ["Butter"], "chicken": ["Chicken", "Chicken Breast"], "beef": ["Beef", "Minced Beef"],
    "fish": ["White Fish", "Salmon"], "bacon": ["Bacon"], "ham": ["Ham"], "bread": ["Bread"],
    "tofu": ["Tofu"], "ketchup": ["Tomato Ketchup"], "mustard": ["Mustard", "Dijon Mustard"],
    "mayonnaise": ["Mayonnaise"], "mushroom": ["Mushrooms"], "garlic": ["Garlic"],
    "corn": ["Sweetcorn", "Corn On The Cob"], "cabbage": ["Cabbage"], "sausage": ["Sausages"],
    "shrimp": ["Prawns", "Shrimp"], "ginger": ["Ginger"], "eggplant": ["Aubergine"],
    "green beans": ["Green Beans"], "pork": ["Pork", "Pork Chops"], "grapes": [],
    "cauliflower": [],
}
# Other words a recipe may use for the same food
SYNONYMS = {"shrimp": ["prawn"], "eggplant": ["aubergine"], "fish": ["cod", "salmon", "haddock",
            "white fish", "tuna"], "corn": ["sweetcorn"], "bell pepper": ["pepper"],
            "beef": ["mince", "steak"], "cheese": ["cheddar", "parmesan", "mozzarella", "feta"],
            "ketchup": ["ketchup"], "pickles": ["pickle"], "grapes": ["grape"], "yogurt": ["yoghurt"]}
# Ingredients that contain the food's word but aren't that food
NOT_THE_FOOD = {
    "bell pepper": ["black", "cayenne", "flake", "sichuan", "peppercorn", "white pepper", "chilli"],
    "egg": ["plant", "noodle", "roll", "wash"], "butter": ["peanut", "bean", "squash", "milk"],
    "milk": ["coconut", "chocolate", "almond", "soya", "soy", "buttermilk"],
    "corn": ["flour", "starch", "meal", "tortilla", "corned"], "fish": ["sauce", "stock", "seasoning"],
    "lemon": ["grass"], "lime": ["leaves", "leaf"], "banana": ["leaves", "pepper"],
    "chicken": ["stock", "bouillon", "cube"], "beef": ["stock", "gravy"],
    "tomato": ["ketchup"], "ginger": ["cordial", "gingerbread", "ground"],
    "grapes": ["tomato", "leaves", "fruit", "nut"], "orange": ["blossom"], "garlic": ["powder", "granules"],
    "bread": ["crumb", "flour"], "apple": ["vinegar", "rum", "juice"],
}
STAPLES = {"salt", "pepper", "black pepper", "water", "oil", "olive oil", "vegetable oil",
           "sunflower oil", "sugar", "ice", "cold water", "hot water", "boiling water"}

MEAT = ["meat", "mincemeat", "chicken", "beef", "pork", "lamb", "bacon", "ham", "sausage", "mince", "steak", "turkey",
        "duck", "veal", "goat", "chorizo", "pancetta", "prosciutto", "salami", "kidney", "liver",
        "fish", "salmon", "cod", "tuna", "prawn", "shrimp", "anchov", "haddock", "mackerel", "crab",
        "lobster", "mussel", "clam", "squid", "oyster", "gelatin", "lard", "suet"]
ANIMAL = ["egg", "milk", "cheese", "butter", "cream", "yogurt", "yoghurt", "honey", "mayonnaise",
          "ghee", "creme fraiche", "parmesan", "mozzarella", "cheddar", "feta"]
GLUTEN = ["flour", "bread", "pasta", "spaghetti", "noodle", "couscous", "breadcrumb", "tortilla",
          "pastry", "macaroni", "lasagne", "penne", "fettuccine", "linguine", "barley", "bulgur",
          "pitta", "pita", "naan", "biscuit", "soy sauce", "beer", "wheat"]
DAIRY = ["milk", "cheese", "butter", "cream", "yogurt", "yoghurt", "ghee", "creme fraiche",
         "parmesan", "mozzarella", "cheddar", "feta", "ricotta", "mascarpone"]
PROTEIN = MEAT + ["egg", "tofu", "bean", "lentil", "chickpea", "tempeh", "quinoa", "paneer"]

MAX_SEARCH_ITEMS = 6      # inventory items to look recipes up by
MAX_CANDIDATES = 15       # meals to fetch in full


def _words(text: str) -> str:
    return " " + " ".join(re.findall(r"[a-z]+", text.lower())) + " "


def _has(text: str, word: str) -> bool:
    """Whole word (plural OK) in text, e.g. 'egg' in 'free-range eggs', not in 'eggplant'."""
    return re.search(rf"\b{re.escape(word)}(s|es)?\b", text) is not None


def uses_item(ingredient: str, item_name: str) -> bool:
    """Does this recipe ingredient mean this inventory item?"""
    ing = _words(ingredient)
    name = item_name.lower().strip()
    if any(bad in ing for bad in NOT_THE_FOOD.get(name, [])) or ing.strip() in STAPLES:
        return False   # plain "Pepper" in a recipe is black pepper, not a bell pepper
    singular = re.sub(r"(es|s)$", "", name) if name not in ("grapes", "green beans", "pickles") else name
    words = [name, singular, *SYNONYMS.get(name, [])]
    if name in SEARCH_AS:
        words += [n.lower() for n in SEARCH_AS[name]]
    return any(_has(ing, w) for w in words if w)


def ingredients_of(meal: dict) -> list[tuple[str, str]]:
    out = []
    for i in range(1, 21):
        name = (meal.get(f"strIngredient{i}") or "").strip()
        if name:
            out.append((name, (meal.get(f"strMeasure{i}") or "").strip()))
    return out


def fits_diet(meal: dict, diets: list[str]) -> bool:
    ing = _words(" ".join(n for n, _ in ingredients_of(meal)))
    category = (meal.get("strCategory") or "").lower()
    has = lambda words: any(_has(ing, w) for w in words)
    for diet in diets:
        if diet in ("vegetarian", "vegan") and (category in ("beef", "chicken", "lamb", "pork", "seafood", "goat")
                                               or has(MEAT)):
            return False
        if diet == "vegan" and has([w for w in ANIMAL if w != "butter"]):
            return False
        if diet == "vegan" and re.search(r"(?<!peanut )\bbutter\b", ing):
            return False
        if diet == "gluten-free" and has(GLUTEN):
            return False
        if diet == "dairy-free" and (has([w for w in DAIRY if w != "butter"])
                                     or re.search(r"(?<!peanut )\bbutter\b", ing)):
            return False
        if diet == "high-protein" and not has(PROTEIN):
            return False
    return True


def steps_of(instructions: str) -> list[str]:
    lines = [ln.strip() for ln in re.split(r"[\r\n]+", instructions or "") if ln.strip()]
    lines = [ln for ln in lines if not re.fullmatch(r"(step\s*)?\d+[.:)]?", ln, re.I)]
    lines = [re.sub(r"^(step\s*)?\d+[.:)]\s*", "", ln, flags=re.I) for ln in lines]
    if len(lines) == 1:   # one paragraph: split at inline step numbers ("1. ... 2. ..."), else sentences
        numbered = [x.strip() for x in re.split(r"(?:^|\s+)(?:step\s*)?\d+[.)]\s+", lines[0], flags=re.I)]
        numbered = [x for x in numbered if x]
        lines = numbered if len(numbered) > 1 else \
            [x.strip() for x in re.split(r"(?<=[.!?])\s+(?=[A-Z])", lines[0]) if x.strip()]
    return lines


def rank_inventory(items: list[InventoryItem], priority_ids: set[str], today: date | None = None) -> list[dict]:
    """Items the user picked first, then ones expiring within 2 days, then the rest by days left."""
    ranked = []
    for it in items:
        dl = None if it.expires_on is None else (it.expires_on - (today or date.today())).days
        picked = it.priority or it.id in priority_ids          # chosen by the user
        urgent = dl is not None and dl <= 2
        ranked.append({
            "name": it.name,
            "days_left": dl,
            "use_first": picked or urgent,
            "weight": 5 if picked else 3 if urgent else 1,
        })
    ranked.sort(key=lambda r: (-r["weight"], r["days_left"] if r["days_left"] is not None else 999))
    return ranked


def _why(used: list[dict]) -> str:
    urgent = [u for u in used if u["use_first"]] or used
    parts = []
    for u in urgent[:2]:
        dl = u["days_left"]
        when = ("is past its date" if dl is not None and dl < 0 else "expires today" if dl == 0
                else "expires tomorrow" if dl == 1 else f"has {dl} days left" if dl is not None else "")
        parts.append(f"{u['name']} ({when})" if when else u["name"])
    return "Uses up " + " and ".join(parts) + "." if parts else ""


def find_recipes(items: list[InventoryItem], req: RecipeRequest) -> list[Recipe]:
    client = mealdb()
    ranked = rank_inventory(items, set(req.priority_item_ids), req.today)
    seen, search_items = set(), []
    for r in ranked:
        key = r["name"].lower().strip()
        if key and key not in seen:
            seen.add(key)
            search_items.append(r)
    search_items = search_items[:MAX_SEARCH_ITEMS]

    def meals_with(item):
        names = SEARCH_AS.get(item["name"].lower(), [item["name"].title()])
        found = {}
        for n in names[:2]:
            for m in client.call("filter.php", {"i": n.replace(" ", "_")}).get("meals") or []:
                found[m["idMeal"]] = m
        return item, found

    scores: dict[str, float] = {}
    with ThreadPoolExecutor(8) as pool:
        for item, found in pool.map(meals_with, search_items):
            for meal_id in found:
                scores[meal_id] = scores.get(meal_id, 0) + item["weight"]
        candidates = sorted(scores, key=lambda k: -scores[k])[:MAX_CANDIDATES]
        meals = [(m.get("meals") or [None])[0]
                 for m in pool.map(lambda i: client.call("lookup.php", {"i": i}), candidates)]

    results = []
    for meal in filter(None, meals):
        if not fits_diet(meal, req.dietary_preferences):
            continue
        ingredients = ingredients_of(meal)
        used = [r for r in ranked if any(uses_item(n, r["name"]) for n, _ in ingredients)]
        used = list({u["name"].lower(): u for u in reversed(used)}.values())[::-1]   # one per name
        if not used:
            continue
        missing = [f"{m} {n}".strip() if m else n for n, m in ingredients
                   if n.lower() not in STAPLES and not any(uses_item(n, u["name"]) for u in used)]
        score = sum(u["weight"] for u in used) - 0.05 * len(missing)
        results.append((score, Recipe(
            title=meal["strMeal"],
            uses_from_inventory=[u["name"] for u in used],
            missing_ingredients=missing,
            steps=steps_of(meal.get("strInstructions") or ""),
            why=_why(used),
            image_url=meal.get("strMealThumb"),
            source_url=meal.get("strSource") or meal.get("strYoutube") or None,
            category=meal.get("strCategory"),
            area=meal.get("strArea"),
        )))
    results.sort(key=lambda x: -x[0])
    return [r for _, r in results[:req.count]]
