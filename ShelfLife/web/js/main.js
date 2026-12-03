// Tab router. Each tab module exports mount(root), which may return a cleanup function.
import * as home from "./home.js";
import * as inventory from "./inventory.js";
import * as scan from "./scan.js";
import * as recipes from "./recipes.js";
import * as shopping from "./shopping.js";
import * as alerts from "./alerts.js";

const TABS = { home, inventory, scan, recipes, shopping };
const root = document.getElementById("app");
let cleanup = null;

function route() {
  const name = (location.hash.match(/^#\/(\w+)/) || [])[1];
  const tab = TABS[name] ? name : "home";
  if (!TABS[name]) history.replaceState(null, "", "#/home");
  document.body.dataset.page = tab;   // the home screen has its own sign, so the header is hidden there
  document.querySelectorAll(".tags a").forEach((a) => {
    if (a.dataset.tab === tab) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });
  if (typeof cleanup === "function") cleanup();
  root.innerHTML = "";
  document.title = tab === "home" ? "ShelfLife" : `ShelfLife · ${tab[0].toUpperCase()}${tab.slice(1)}`;
  cleanup = TABS[tab].mount(root);
  window.scrollTo(0, 0);
}

window.addEventListener("hashchange", route);
route();
alerts.start();   // after the router, so the tags it marks are already drawn
