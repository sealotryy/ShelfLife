"""The daily "use this soon" email: what it says, and sending it over SMTP."""
import smtplib
from datetime import date
from email.message import EmailMessage
from typing import Optional

from models import InventoryItem


def _line(it: InventoryItem, days: int) -> str:
    unit = "" if it.unit in ("", "item") else f" {it.unit}"
    when = {0: "today", 1: "tomorrow", -1: "yesterday"}.get(days) or (
        f"in {days} days" if days > 0 else f"{-days} days ago")
    return f"- {it.name} ({it.quantity:g}{unit}, {it.storage}): {when}, {it.expires_on:%b} {it.expires_on.day}"


def digest(items: list[InventoryItem], today: date, lead: int = 2) -> Optional[tuple[str, str]]:
    """(subject, text), or None when there's no reason to write today.

    There's a reason when something is due within `lead` days, or passed its date yesterday. Food
    further past its date is listed in an email that goes out anyway, but doesn't cause one by
    itself, so a forgotten item doesn't mean an email every day.
    """
    dated = [((it.expires_on - today).days, it) for it in items if it.status == "active" and it.expires_on]
    due = sorted((d for d in dated if d[0] <= lead), key=lambda d: (d[0], d[1].name.lower()))
    use = [(days, it) for days, it in due if days >= 0]
    past = [(days, it) for days, it in due if days < 0]
    if not use and not any(days == -1 for days, _ in past):
        return None

    foods = lambda n: f"{n} food" if n == 1 else f"{n} foods"
    subject = f"ShelfLife: {foods(len(use))} to use soon" if use else f"ShelfLife: {foods(len(past))} past date"
    parts = []
    if use:
        parts.append("Use soon:\n" + "\n".join(_line(it, days) for days, it in use))
    if past:
        parts.append("Past the estimated date, check before eating:\n" + "\n".join(_line(it, days) for days, it in past))
    parts.append("Dates are estimates, not food-safety guarantees. Mark food eaten in ShelfLife to stop hearing about it.")
    return subject, "\n\n".join(parts) + "\n"


def send(subject: str, text: str, *, host: str, port: int, user: str, password: str, to: str) -> None:
    msg = EmailMessage()
    msg["Subject"], msg["From"], msg["To"] = subject, user, to
    msg.set_content(text)
    with smtplib.SMTP_SSL(host, port, timeout=30) as smtp:
        smtp.login(user, password)
        smtp.send_message(msg)
