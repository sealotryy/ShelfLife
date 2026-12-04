// Calls to the two backends. See config.js for the addresses.
import { todayIso } from "./util.js";

const params = new URLSearchParams(location.search);
const cfg = window.SHELFLIFE_CONFIG || {};
export const API = (params.get("api") || cfg.api || "http://localhost:8000").replace(/\/$/, "");
export const MEALDB = (params.get("mealdb") || cfg.mealdb || "http://localhost:8001/mealdb").replace(/\/$/, "");

export class ApiError extends Error {
  constructor(message, { offline = false, status = 0, base = "" } = {}) {
    super(message);
    this.offline = offline; this.status = status; this.base = base;
  }
}

async function call(base, path, init) {
  let res;
  try {
    res = await fetch(base + path, init);
  } catch {
    throw new ApiError(`Can't reach ${base}`, { offline: true, base });
  }
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new ApiError(typeof body.detail === "string" ? body.detail : `Request failed (${res.status})`, { status: res.status, base });
  }
  return res.json();
}
const json = (method, body) => ({ method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
const q = encodeURIComponent;

export const api = {
  // scan
  scan(file) { const f = new FormData(); f.append("file", file); return call(API, "/scan", { method: "POST", body: f }); },
  estimate: (name) => call(API, `/scan/estimate?name=${q(name)}&today=${todayIso()}`),
  // inventory
  inventory: () => call(API, "/inventory"),
  confirm: (items) => call(API, "/inventory/confirm", json("POST", items)),
  updateItem: (id, patch) => call(API, `/inventory/${id}`, json("PATCH", patch)),
  deleteItem: (id) => call(API, `/inventory/${id}`, { method: "DELETE" }),
  // shopping
  shopping: () => call(API, "/shopping"),
  addShopping: (items) => call(API, "/shopping", json("POST", items)),
  updateShopping: (id, patch) => call(API, `/shopping/${id}`, json("PATCH", patch)),
  deleteShopping: (id) => call(API, `/shopping/${id}`, { method: "DELETE" }),
  // TheMealDB, exactly as https://www.themealdb.com/api/json/v1/1/..., through the recipes API
  mealFilter: (ingredient) => call(MEALDB, `/filter.php?i=${q(ingredient.trim().toLowerCase().replace(/\s+/g, "_"))}`),
  mealLookup: (id) => call(MEALDB, `/lookup.php?i=${q(id)}`),
  mealSearch: (s) => call(MEALDB, `/search.php?s=${q(s)}`),
};

/** A friendly message for an error, with how to fix it when a server isn't running. */
export function explain(err) {
  if (err instanceof ApiError && err.offline) {
    const recipes = err.base === MEALDB;
    return recipes
      ? `Can't reach the recipes API at <code>${MEALDB}</code>. Start it from <code>shelflife-recipes-api</code> with <code>uvicorn app.main:app --port 8001</code>.`
      : `Can't reach the ShelfLife backend at <code>${API}</code>. Start it from <code>ShelfLife/backend</code> with <code>uvicorn main:app --port 8000</code>.`;
  }
  return String(err?.message || err).replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]));
}
