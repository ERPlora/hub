"""«Important» or «Other» by the email's own headers, with no list to keep nor classifier of our own.

To «Other»: what announces a list or a mass send (``List-Unsubscribe``, ``List-Id``, ``Precedence: bulk|list|junk``),
automatic answers (``Auto-Submitted: auto-replied``, the holiday notices' ``X-Autoreply`` and ``X-Autorespond``) and
bounces (a ``multipart/report`` delivery status, or no sender). ``Auto-Submitted: auto-generated`` alone keeps the email
where it is: a web form or a chat over email marks the email a person wrote so that no machine answers it. The view
chosen for the sender in the account (``SenderRule``) decides over everything.
"""

from apps.email_inbox.models import View

BULK_PRECEDENCE = frozenset({"bulk", "list", "junk"})
LIST_HEADERS = ("list-unsubscribe", "list-id")
HOLIDAY_HEADERS = ("x-autoreply", "x-autorespond")


def view_of(headers: dict[str, str], sender: str, *, chosen: str | None = None) -> str:
    """The view of an email with ``headers`` (lowercased names, as ``parsing`` keeps them) from ``sender``; ``chosen``
    is the view chosen for good for that sender in the account."""
    if chosen:
        return chosen
    if _from_a_list(headers) or _automatic_answer(headers) or _bounce(headers, sender):
        return View.OTHER
    return View.IMPORTANT


def _from_a_list(headers: dict[str, str]) -> bool:
    if any(name in headers for name in LIST_HEADERS):
        return True
    return headers.get("precedence", "").strip().lower() in BULK_PRECEDENCE


def _automatic_answer(headers: dict[str, str]) -> bool:
    if any(name in headers for name in HOLIDAY_HEADERS):
        return True
    return headers.get("auto-submitted", "").split(";", 1)[0].strip().lower() == "auto-replied"


def _bounce(headers: dict[str, str], sender: str) -> bool:
    if not sender.strip() or headers.get("return-path", "").strip() == "<>":
        return True
    content_type = headers.get("content-type", "").lower().replace('"', "")
    return content_type.startswith("multipart/report") and "report-type=delivery-status" in content_type.replace(" ", "")
