"""The daily expiry email (no network: SMTP and the inventory are faked)."""
from datetime import date, timedelta

import pytest

import send_expiry_email
from models import InventoryItem
from services import expiry_email
from services.expiry_email import digest

TODAY = date(2026, 12, 2)


def item(name, days, **extra):
    return InventoryItem(id=name, name=name, expires_on=None if days is None else TODAY + timedelta(days=days), **extra)


def test_lists_due_food_soonest_first():
    subject, text = digest([item("rice", 30), item("kale", 2), item("milk", 0, unit="carton"), item("salt", None),
                            item("ham", -4), item("leek", 3)], TODAY)
    assert subject == "ShelfLife: 2 foods to use soon"
    assert text.index("milk (1 carton, fridge): today, Dec 2") < text.index("kale (1, fridge): in 2 days, Dec 4")
    assert "ham (1, fridge): 4 days ago, Nov 28" in text
    assert not any(name in text for name in ("rice", "salt", "leek"))


@pytest.mark.parametrize("items", [[], [item("rice", 3)], [item("ham", -2)], [item("milk", 0, status="consumed")]])
def test_no_email_without_a_reason(items):
    assert digest(items, TODAY) is None


def test_food_that_passed_its_date_yesterday_gets_an_email():
    assert digest([item("ham", -1)], TODAY)[0] == "ShelfLife: 1 food past date"


def test_same_name_and_date_twice():
    assert digest([item("milk", 1), item("milk", 1)], TODAY)[0] == "ShelfLife: 2 foods to use soon"


class FakeSMTP:
    sent = []

    def __init__(self, host, port, timeout):
        self.server = (host, port)

    def __enter__(self):
        return self

    def __exit__(self, *_):
        pass

    def login(self, user, password):
        self.auth = (user, password)

    def send_message(self, msg):
        FakeSMTP.sent.append((self.server, self.auth, msg))


@pytest.fixture
def run(monkeypatch):
    FakeSMTP.sent = []
    monkeypatch.setattr(expiry_email.smtplib, "SMTP_SSL", FakeSMTP)
    monkeypatch.setattr(send_expiry_email.sys, "argv", ["send_expiry_email.py"])
    for name in ("SMTP_USER", "SMTP_PASSWORD", "SMTP_HOST", "SMTP_PORT", "ALERT_EMAIL_TO", "ALERT_LEAD_DAYS", "ALERT_TIMEZONE"):
        monkeypatch.setenv(name, "")   # as Actions passes settings that aren't set

    def go(items, **env):
        monkeypatch.setattr(send_expiry_email, "all_items", lambda: items)
        for name, value in env.items():
            monkeypatch.setenv(name, value)
        return send_expiry_email.main()
    return go


# due tomorrow; tests that need it use a wide window, so the time zone doesn't matter
SOON = [InventoryItem(id="1", name="secret-kale", expires_on=date.today() + timedelta(days=1))]


def test_sends_to_yourself_by_default_and_logs_nothing_private(run, capsys):
    assert run(SOON, SMTP_USER="me@example.com", SMTP_PASSWORD="test", ALERT_LEAD_DAYS="5") == 0
    server, auth, msg = FakeSMTP.sent[0]
    assert server == ("smtp.gmail.com", 465) and auth == ("me@example.com", "test")
    assert msg["To"] == "me@example.com" and "secret-kale" in msg.get_content()
    out = capsys.readouterr()
    assert "secret-kale" not in out.out + out.err and "me@example.com" not in out.out + out.err


def test_nothing_due_sends_nothing(run):
    assert run([], SMTP_USER="me@example.com", SMTP_PASSWORD="test") == 0
    assert FakeSMTP.sent == []


def test_missing_login_fails_clearly(run, capsys):
    assert run(SOON) == 1
    assert "SMTP_USER" in capsys.readouterr().err and FakeSMTP.sent == []
