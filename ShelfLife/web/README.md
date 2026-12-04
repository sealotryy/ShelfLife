# ShelfLife web (plain HTML/CSS/JS)

The "2D" chalkboard design as a working website, with no build step: just HTML, CSS and JavaScript
modules. It talks to the same backend as the React app in `../frontend`.

| Tab | What it does | Backend it uses |
|---|---|---|
| Home | The sign with the name and the four pages; the logo in the header comes back here | none |
| Inventory | Eat first carousel (you choose how many days ahead), mark eaten, edit expiry dates, delete items, everything in the kitchen colour-coded by days left, expiry reminders | `GET /inventory`, `PATCH /inventory/{id}`, `DELETE /inventory/{id}` |
| Scan | Photo, then Check (fix anything, tick "Corrected" on unsure items, add what was missed), then Save | `POST /scan`, `GET /scan/estimate`, `POST /inventory/confirm` |
| Recipes | Recipes for what needs eating, with real TheMealDB photos, meal filter, saved (starred) recipes, add missing ingredients to Shopping | TheMealDB via the recipes API: `/mealdb/filter.php`, `/mealdb/lookup.php`, `/mealdb/search.php` |
| Shopping | Tick things off, choose per item whether it goes into Inventory, saved recipes on/off, labels, Buy again | `GET/POST/PATCH/DELETE /shopping`, `GET /scan/estimate`, `POST /inventory/confirm` |

## Run it

You need three terminals.

1. **The ShelfLife backend** (scan, inventory, shopping), from `ShelfLife/backend`:
   ```bash
   uvicorn main:app --reload --port 8000
   ```
2. **The recipes API** (TheMealDB pass-through), from `shelflife-recipes-api`:
   ```bash
   uvicorn app.main:app --reload --port 8001
   ```
3. **This website**, from `ShelfLife/web`:
   ```bash
   python3 -m http.server 5173
   ```
   Then open **http://localhost:5173**.

Port 5173 matters: the backend only accepts the website from `FRONTEND_ORIGIN`, which defaults to
`http://localhost:5173`. If you serve the site somewhere else, set `FRONTEND_ORIGIN` in `backend/.env`.

The backend addresses live in `config.js`. To try other addresses for one visit, add them to the URL:
`http://localhost:5173/?api=https://my-backend.onrender.com&mealdb=https://my-recipes.onrender.com/mealdb`.

## What's saved where

Most data is in the backend's Supabase tables. A few things the backend doesn't have columns for yet
are kept in the browser (`localStorage`), so they're per device:

- starred recipes, and which saved recipes are switched on in Shopping
- your own labels on shopping items ("For Sunday brunch")
- each shopping item's Inventory / Not a food item choice
- "Don't show this message again" on the Shopping popup
- the Buy again list and the "Show the next N days" number
- whether reminders are on, how many days ahead they warn, and which have been sent

## Expiry reminders

The Inventory tag shows how many foods are past their date, due today, or due within the chosen
number of days (default 2). With reminders switched on, the browser also shows one summary
notification when food first enters each of those three stages.

- Checks run when the site opens, when you change tabs or come back to it, and every 30 minutes.
- **These notifications stop when the site is closed.** The daily email covers that: see "Expiry email" in `../backend/README.md`.
- Notifications need `localhost` or HTTPS. iPhone Safari tabs don't offer them; the tag count still works.

## Files

```
index.html     header, tabs and the page shell
styles.css     the chalkboard design (OKLCH colours)
config.js      backend addresses
js/main.js     switches tabs (#/home, #/inventory, #/scan, #/recipes, #/shopping)
js/api.js      every backend call
js/alerts.js   expiry reminders (tag count, notifications); alert-rules.js decides what's due
sw.js          opens Inventory when a reminder is tapped
js/store.js    the browser-saved extras listed above
js/util.js     dates, "1/2 dozen" / "1 dozen & 6 ct" counts, icons
js/home.js, js/inventory.js, js/scan.js, js/recipes.js, js/shopping.js   one file per tab
```
