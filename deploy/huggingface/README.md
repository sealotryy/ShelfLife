---
title: ShelfLife
emoji: 🥬
colorFrom: green
colorTo: yellow
sdk: docker
app_port: 7860
pinned: false
short_description: Snap your fridge, see what's in it and what expires first
---

# ShelfLife

Upload a photo of your fridge or groceries. ShelfLife's own YOLO food detector (44 foods) finds and
counts each food and estimates when it will expire using USDA FoodKeeper shelf-life data. Review the
list and save it to your inventory.

- **Inventory:** what expires this week, and how much food you used versus threw away.
- **Recipes:** real recipes from TheMealDB, ranked to use what expires soonest.
- **Shopping list:** add a recipe's missing ingredients, tick them off, move them into the inventory.

Source: https://github.com/sealotryy/ShelfLife. Freshness dates are estimates, not food-safety guarantees.

Settings (Space secrets): `SUPABASE_URL` and `SUPABASE_KEY` for the inventory database.
