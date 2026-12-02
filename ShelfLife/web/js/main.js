// Tab router. Each tab module exports mount(root), which may return a cleanup function.
import * as inventory from "./inventory.js";
import * as scan from "./scan.js";
import * as recipes from "./recipes.js";
import * as shopping from "./shopping.js";

const TABS = { inventory, scan, recipes, shopping };
const root = document.getElementById("app");
let cleanup = null;

function route() {
  const name = (location.hash.match(/^#\/(\w+)/) || [])[1];
  const tab = TABS[name] ? name : "inventory";
  if (!TABS[name]) history.replaceState(null, "", "#/inventory");
  document.querySelectorAll(".tags a").forEach((a) => {
    if (a.dataset.tab === tab) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });
  if (typeof cleanup === "function") cleanup();
  root.innerHTML = "";
  document.title = `ShelfLife · ${tab[0].toUpperCase()}${tab.slice(1)}`;
  cleanup = TABS[tab].mount(root);
  window.scrollTo(0, 0);
}

window.addEventListener("hashchange", route);
route();
