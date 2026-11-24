"""Numbers for the dashboard: what's in the kitchen, what expires this week, and food used vs
thrown away (with rough money values from services/prices.py)."""
from collections import Counter
from datetime import date, timedelta

from models import DayCount, InventoryItem, InventoryStats
from services.prices import item_value


def inventory_stats(items: list[InventoryItem], today: date, period_days: int = 30,
                    dated: bool = True) -> InventoryStats:
    active = [it for it in items if it.status == "active"]
    days_left = lambda it: None if it.expires_on is None else (it.expires_on - today).days

    week = []
    for offset in range(7):
        day = today + timedelta(days=offset)
        names = sorted(it.name for it in active if it.expires_on == day)
        week.append(DayCount(date=day, count=len(names), names=names))

    since = today - timedelta(days=period_days)
    # without a finished date (table has no finished_on column yet) every finished item counts
    # no upper bound: a date a day "ahead" (server clock in another time zone) still counts
    in_period = lambda it: not dated or (it.finished_on is not None and it.finished_on > since)
    used = [it for it in items if it.status == "consumed" and in_period(it)]
    wasted = [it for it in items if it.status == "discarded" and in_period(it)]
    value = lambda group: round(sum(item_value(it.name, it.category, it.quantity) for it in group), 2)
    total = len(used) + len(wasted)

    return InventoryStats(
        today=today,
        in_kitchen=len(active),
        use_soon=sum(1 for it in active if it.priority or (days_left(it) is not None and 0 <= days_left(it) <= 2)),
        past_date=sum(1 for it in active if days_left(it) is not None and days_left(it) < 0),
        no_date=sum(1 for it in active if it.expires_on is None),
        expiring_week=week,
        period_days=period_days,
        dated=dated,
        used=len(used),
        wasted=len(wasted),
        used_value=value(used),
        wasted_value=value(wasted),
        waste_rate=round(len(wasted) / total, 3) if total else 0.0,
        top_wasted=[name for name, _ in Counter(it.name.lower() for it in wasted).most_common(3)],
    )
