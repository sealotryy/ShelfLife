"""Shopping list against fake Supabase tables (no network)."""
from datetime import date

import pytest
from postgrest.exceptions import APIError

from routes import inventory, shopping
from test_inventory import CORE, FakeTable


@pytest.fixture
def tables(monkeypatch):
    shop = FakeTable(["id", "name", "amount", "recipe", "checked", "created_at"])
    inv = FakeTable(CORE + list(inventory.OPTIONAL_COLUMNS))
    shop_insert = shop.run

    def run(q):   # new rows start unchecked, like the table's default
        if q.op == "insert":
            q.payload = [{"checked": False, **r} for r in q.payload]
        return shop_insert(q)
    shop.run = run
    monkeypatch.setattr(shopping, "table", lambda: shop)
    monkeypatch.setattr(inventory, "table", lambda name=None: inv)
    monkeypatch.setattr(inventory, "_missing_columns", set())
    return shop, inv


def test_add_check_and_move_to_inventory(client, tables):
    shop, inv = tables
    r = client.post("/shopping", json=[{"name": "Cherry Tomatoes", "amount": "200g", "recipe": "Salad"},
                                       {"name": "Cumin", "amount": "1 tsp"}, {"name": "Free-range Eggs"}])
    assert r.status_code == 201 and len(r.json()) == 3
    # already on the list: skipped
    assert client.post("/shopping", json=[{"name": "cumin"}, {"name": "Milk"}]).json()[0]["name"] == "Milk"
    items = {it["name"]: it for it in client.get("/shopping").json()}
    for name in ("Cherry Tomatoes", "Cumin", "Free-range Eggs"):
        assert client.patch(f"/shopping/{items[name]['id']}", json={"checked": True}).json()["checked"]
    assert [it["name"] for it in client.get("/shopping").json()][0] == "Milk"   # still to buy first

    out = client.post("/shopping/stock", params={"today": "2026-11-23"}).json()
    assert sorted(it["name"] for it in out["added"]) == ["egg", "tomato"] and out["cleared"] == 3
    egg = next(it for it in out["added"] if it["name"] == "egg")
    assert egg["purchased_on"] == "2026-11-23" and egg["expires_on"] > "2026-12-01" and egg["unit"] == "item"
    assert [it["name"] for it in client.get("/shopping").json()] == ["Milk"]
    assert len(inv.rows) == 2


def test_clear_checked_and_delete(client, tables):
    [a, b] = client.post("/shopping", json=[{"name": "Flour"}, {"name": "Rice"}]).json()
    client.patch(f"/shopping/{a['id']}", json={"checked": True})
    assert client.post("/shopping/clear-checked").json() == {"cleared": 1}
    assert client.delete(f"/shopping/{b['id']}").json() == {"ok": True}
    assert client.get("/shopping").json() == []
    assert client.delete(f"/shopping/{b['id']}").status_code == 404


def test_missing_table_is_a_clear_503(client, monkeypatch):
    class NoTable:
        def select(self, _):
            return self

        def order(self, _):
            return self

        def execute(self):
            raise APIError({"code": "PGRST205", "message": "Could not find the table", "details": None, "hint": None})
    monkeypatch.setattr(shopping, "table", lambda: NoTable())
    r = client.get("/shopping")
    assert r.status_code == 503 and "SQL" in r.json()["detail"]


def test_known_food():
    assert shopping.known_food("Red Onions")[0] == "onion"
    assert shopping.known_food("Tomato Ketchup")[0] == "ketchup"
    assert shopping.known_food("Egg Noodles") is None and shopping.known_food("Cumin") is None
