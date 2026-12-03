"""Email the food that needs using soon. Run once a day by .github/workflows/expiry-email.yml.

    python send_expiry_email.py             # send, if anything is due
    python send_expiry_email.py --dry-run   # print the email instead (needs only the Supabase keys)

Settings (environment or .env): SUPABASE_URL, SUPABASE_KEY, SMTP_USER, SMTP_PASSWORD, and optionally
ALERT_EMAIL_TO (default: SMTP_USER), ALERT_LEAD_DAYS (2), ALERT_TIMEZONE, SMTP_HOST, SMTP_PORT.

A real run never prints food names or addresses: the repository's Actions logs are public.
"""
import os
import sys
from datetime import datetime
from zoneinfo import ZoneInfo

import config  # noqa: F401  (loads .env)
from routes.inventory import all_items
from services.expiry_email import digest, send


def setting(name: str, default: str = "") -> str:
    return os.getenv(name) or default   # Actions passes unset secrets and variables as ""


def main() -> int:
    today = datetime.now(ZoneInfo(setting("ALERT_TIMEZONE", "America/Los_Angeles"))).date()
    dry_run = "--dry-run" in sys.argv[1:]
    user, password = setting("SMTP_USER"), setting("SMTP_PASSWORD")
    if not dry_run and not (user and password):
        print("Set SMTP_USER and SMTP_PASSWORD to send email", file=sys.stderr)
        return 1

    email = digest(all_items(), today, int(setting("ALERT_LEAD_DAYS", "2")))
    if email is None:
        print("Nothing due: no email")
        return 0
    subject, text = email
    if dry_run:
        print(f"Subject: {subject}\n\n{text}")
        return 0
    send(subject, text, host=setting("SMTP_HOST", "smtp.gmail.com"), port=int(setting("SMTP_PORT", "465")),
         user=user, password=password, to=setting("ALERT_EMAIL_TO", user))
    print("Email sent")
    return 0


if __name__ == "__main__":
    sys.exit(main())
