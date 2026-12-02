// Where the app finds its two backends. Change these if yours run somewhere else.
//   api    - the ShelfLife backend (ShelfLife/backend): scan, inventory, shopping
//   mealdb - the recipes API (shelflife-recipes-api): exact TheMealDB pass-through
// You can also override them for one visit with ?api=...&mealdb=... in the address bar.
window.SHELFLIFE_CONFIG = {
  api: "http://localhost:8000",
  mealdb: "http://localhost:8001/mealdb",
};
