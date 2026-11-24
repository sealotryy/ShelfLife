"""Inventory routes against a fake Supabase table (no network, no keys)."""
import uuid

import pytest
from postgrest.exceptions import APIError

import config
from routes import inventory


class FakeQuery:
    def __init__(self, table, op, payload=None):
        self.table, self.op, self.payload, self.filters = table, op, payload, []

    def eq(self, column, value):
        self.filters.append((column, value))
        return self

    def order(self, _column):
        return self

    def execute(self):
        return self.table.run(self)


class FakeResult:
    def __init__(self, data):
        self.data = data


class FakeTable:
    """Keeps rows in memory; columns outside `columns` are rejected like PostgREST does (PGRST204)."""

    def __init__(self, columns):
        self.columns, self.rows = set(columns), []

    def select(self, _):
        return FakeQuery(self, "select")

    def insert(self, payload):
        return FakeQuery(self, "insert", payload)

    def update(self, payload):
        return FakeQuery(self, "update", payload)

    def delete(self):
        return FakeQuery(self, "delete")

    def _check(self, row):
        for k in row:
            if k not in self.columns:
                raise APIError({"code": "PGRST204", "message": f"Could not find the '{k}' column",
                                "details": None, "hint": None})

    def run(self, q):
        match = lambda r: all(str(r.get(c)) == str(v) for c, v in q.filters)
        if q.op == "select":
            return FakeResult([dict(r) for r in self.rows])
        if q.op == "insert":
            new = q.payload if isinstance(q.payload, list) else [q.payload]
            for r in new:
                self._check(r)
            added = [{"id": str(uuid.uuid4()), "status": "available", **r} for r in new]
            self.rows += added
            return FakeResult(added)
        if q.op == "update":
            self._check(q.payload)
            hit = [r for r in self.rows if match(r)]
            for r in hit:
                r.update(q.payload)
            return FakeResult([dict(r) for r in hit])
        hit = [r for r in self.rows if match(r)]
        self.rows = [r for r in self.rows if not match(r)]
        return FakeResult(hit)


CORE = ["id", "food_name", "quantity", "storage_type", "estimated_freshness_date", "status"]


@pytest.fixture
def db(monkeypatch):
    def use(columns):
        fake = FakeTable(columns)
        monkeypatch.setattr(inventory, "table", lambda: fake)
        monkeypatch.setattr(inventory, "_missing_columns", set())
        return fake
    return use


SCAN = [
    {"name": "bell pepper", "category": "produce", "quantity": 3, "unit": "item", "storage": "fridge",
     "expires_on": "2026-11-30"},
    {"name": "milk", "category": "dairy", "quantity": 1, "unit": "carton", "storage": "fridge",
     "expires_on": "2026-11-28"},
]


def test_app_runs_without_supabase_keys(client, monkeypatch):
    monkeypatch.setattr(config, "SUPABASE_URL", "")
    inventory.get_client.cache_clear()
    assert client.get("/health").status_code == 200
    r = client.get("/inventory")
    assert r.status_code == 503 and "SUPABASE_URL" in r.json()["detail"]
    inventory.get_client.cache_clear()


def test_confirm_scan_then_list_in_website_shape(client, db):
    fake = db(CORE + list(inventory.OPTIONAL_COLUMNS))
    r = client.post("/inventory/confirm", json=SCAN)
    assert r.status_code == 201
    assert fake.rows[0]["food_name"] == "bell pepper" and fake.rows[0]["storage_type"] == "fridge"
    assert fake.rows[0]["estimated_freshness_date"] == "2026-11-30"
    items = client.get("/inventory").json()
    assert [(i["name"], i["quantity"], i["unit"], i["status"], i["expires_on"]) for i in items] == [
        ("bell pepper", 3, "item", "active", "2026-11-30"), ("milk", 1, "carton", "active", "2026-11-28")]


def test_table_without_optional_columns_still_saves(client, db):
    fake = db(CORE)   # the table as the inventory-integration branch uses it
    r = client.post("/inventory/confirm", json=SCAN)
    assert r.status_code == 201
    assert set(fake.rows[1]) == {"id", "status", "food_name", "quantity", "storage_type", "estimated_freshness_date"}
    milk = client.get("/inventory").json()[1]
    assert (milk["category"], milk["unit"]) == ("dairy", "carton")   # worked out from the food name
    # priority has nowhere to go: a clear 400, not a crash
    r = client.patch(f"/inventory/{milk['id']}", json={"priority": True})
    assert r.status_code == 400 and "column" in r.json()["detail"]


def test_patch_status_and_date_then_hidden_from_list(client, db):
    db(CORE + list(inventory.OPTIONAL_COLUMNS))
    item = client.post("/inventory", json=SCAN[0]).json()
    r = client.patch(f"/inventory/{item['id']}", json={"expires_on": "2026-12-01", "priority": True})
    assert r.status_code == 200 and r.json()["expires_on"] == "2026-12-01" and r.json()["priority"] is True
    r = client.patch(f"/inventory/{item['id']}", json={"status": "consumed"})
    assert r.json()["status"] == "consumed"
    assert client.get("/inventory").json() == []


def test_errors(client, db):
    db(CORE)
    missing = str(uuid.uuid4())
    assert client.patch(f"/inventory/{missing}", json={"quantity": 2}).status_code == 404
    assert client.delete(f"/inventory/{missing}").status_code == 404
    assert client.patch("/inventory/not-a-uuid", json={"quantity": 2}).status_code == 422
    item = client.post("/inventory", json=SCAN[1]).json()
    assert client.patch(f"/inventory/{item['id']}", json={}).status_code == 400
    assert client.delete(f"/inventory/{item['id']}").json() == {"ok": True}


def test_missing_one_column_keeps_the_others(client, db):
    fake = db(CORE + ["category", "unit", "purchased_on", "priority"])   # no finished_on yet
    item = client.post("/inventory", json=SCAN[0]).json()
    r = client.patch(f"/inventory/{item['id']}", json={"status": "consumed", "finished_on": "2026-11-20"})
    assert r.status_code == 200 and r.json()["status"] == "consumed"
    other = client.post("/inventory", json=SCAN[1]).json()
    assert client.patch(f"/inventory/{other['id']}", json={"priority": True}).json()["priority"] is True
    assert inventory._missing_columns == {"finished_on"} and fake.rows[1]["category"] == "dairy"


def test_finishing_records_the_date_and_stats(client, db):
    db(CORE + list(inventory.OPTIONAL_COLUMNS))
    a, b, c = client.post("/inventory/confirm", json=[
        {**SCAN[0], "quantity": 2},                        # 2 bell peppers
        SCAN[1],                                           # milk
        {"name": "spinach", "quantity": 1, "expires_on": "2026-11-21"},
    ]).json()
    client.patch(f"/inventory/{a['id']}", json={"status": "consumed", "finished_on": "2026-11-20"})
    r = client.patch(f"/inventory/{b['id']}", json={"status": "discarded"})
    assert r.json()["finished_on"] is not None                         # defaults to today
    client.patch(f"/inventory/{b['id']}", json={"status": "discarded", "finished_on": "2026-11-21"})
    s = client.get("/inventory/stats", params={"today": "2026-11-22"}).json()
    assert (s["in_kitchen"], s["past_date"], s["used"], s["wasted"]) == (1, 1, 1, 1)
    assert s["used_value"] == 2.6 and s["wasted_value"] == 4.0 and s["waste_rate"] == 0.5
    assert s["top_wasted"] == ["milk"] and len(s["expiring_week"]) == 7 and s["dated"] is True
    s = client.get("/inventory/stats", params={"today": "2026-11-22", "days": 2}).json()
    assert (s["used"], s["wasted"]) == (0, 1)                          # bell peppers were 2 days ago
    # the server's clock can be a day ahead of the user's (UTC): still counted
    s = client.get("/inventory/stats", params={"today": "2026-11-20", "days": 7}).json()
    assert (s["used"], s["wasted"]) == (1, 1)
