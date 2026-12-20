"""Guardrail of ERPlora's address: nothing of the Hub sends from it to an address someone typed freely.

ERPlora's address sends every business's mail, so whatever reaches it decides whether its mail lands in the inbox or in
spam for all of them. ``base.business_mail.send`` takes a letter only to one of the business's people (they forward it);
the one way out to anyone else is ``send_notice``, for the address a customer gave when writing to the business first
(the chat). Static, like the other guardrails: pure functions over source text, proven by made-up offenders, then run
over ``apps/`` and ``base/`` outside the tests.

- Only ``base/business_mail.py`` builds a mail with Django or speaks SMTP for ERPlora's address; the email inbox does too,
  but with each business's own servers and addresses (``MAIL_OF_ITS_OWN``).
- Only the chat (``NOTICE_CALLERS``) hands a letter to ``send_notice``, and nobody takes the private step under it.
"""

import ast
from pathlib import Path, PurePosixPath

HUB_DIR = Path(__file__).resolve().parent.parent
SOURCE_ROOTS = ("apps", "base")
#: The modules whose names say they send mail themselves.
MAIL_MODULES = ("django.core.mail", "smtplib")
#: ERPlora's address.
ERPLORA_MAIL = PurePosixPath("base/business_mail.py")
#: The email inbox: it sends through each business's own servers, never ERPlora's.
MAIL_OF_ITS_OWN = PurePosixPath("apps/email_inbox")
#: Who may send to an address nobody of the business typed: the chat, to a customer who wrote first.
NOTICE_CALLERS = frozenset({PurePosixPath("apps/chat/mail.py")})


def sends_mail_itself(source: str) -> bool:
    """Whether ``source`` imports Django's mail or ``smtplib``, by any of its names."""
    for node in ast.walk(ast.parse(source)):
        names = []
        if isinstance(node, ast.Import):
            names = [alias.name for alias in node.names]
        elif isinstance(node, ast.ImportFrom) and node.module:
            names = [node.module, *(f"{node.module}.{alias.name}" for alias in node.names)]
        if any(name == module or name.startswith(f"{module}.") for name in names for module in MAIL_MODULES):
            return True
    return False


def hands_a_notice(source: str) -> bool:
    """Whether ``source`` reaches the mail server past the check of ``send``: it names ``send_notice`` (called, passed
    on or imported) or takes from the business's mail the private step both share."""
    for node in ast.walk(ast.parse(source)):
        if isinstance(node, ast.Attribute) and (node.attr == "send_notice" or _private_step(node)):
            return True
        if isinstance(node, ast.Name) and node.id == "send_notice":
            return True
        if isinstance(node, ast.ImportFrom) and any(_imported_past_the_check(node, alias.name) for alias in node.names):
            return True
    return False


def _private_step(node: ast.Attribute) -> bool:
    return node.attr == "_hand_over" and isinstance(node.value, ast.Name) and node.value.id == "business_mail"


def _imported_past_the_check(node: ast.ImportFrom, name: str) -> bool:
    return name == "send_notice" or (name == "_hand_over" and node.module == "base.business_mail")


def production_modules() -> list[tuple[PurePosixPath, str]]:
    found = []
    for root in SOURCE_ROOTS:
        for path in sorted((HUB_DIR / root).rglob("*.py")):
            relative = PurePosixPath(path.relative_to(HUB_DIR).as_posix())
            if "tests" in relative.parts or "migrations" in relative.parts:
                continue
            found.append((relative, path.read_text(encoding="utf-8")))
    return found


def within(path: PurePosixPath, package: PurePosixPath) -> bool:
    return path == package or package in path.parents


# The checks, on made-up offenders


def test_a_module_that_builds_or_speaks_mail_itself_is_caught_by_any_name():
    for offender in (
        "from django.core.mail import EmailMessage",
        "from django.core import mail",
        "import django.core.mail.backends.smtp",
        "import smtplib",
        "from smtplib import SMTP",
    ):
        assert sends_mail_itself(offender), offender
    assert not sends_mail_itself("from base import business_mail\nbusiness_mail.send(scope, letter)")


def test_a_module_that_hands_a_notice_is_caught_however_it_names_it():
    for offender in (
        "business_mail.send_notice(letter)",
        "from base.business_mail import send_notice",
        "deliver = business_mail.send_notice",
        "business_mail._hand_over(letter)",
        "from base.business_mail import _hand_over",
    ):
        assert hands_a_notice(offender), offender
    assert not hands_a_notice("business_mail.send(scope, letter)")
    assert not hands_a_notice("def _hand_over(day): ...\n_hand_over(today)")


# The Hub


def test_only_the_business_s_mail_sends_from_erplora_s_address():
    offenders = [
        str(path)
        for path, source in production_modules()
        if sends_mail_itself(source) and path != ERPLORA_MAIL and not within(path, MAIL_OF_ITS_OWN)
    ]
    assert offenders == [], "Send through base.business_mail.send, which only takes the business's own people"


def test_only_the_chat_sends_to_an_address_nobody_of_the_business_typed():
    callers = {path for path, source in production_modules() if hands_a_notice(source) and path != ERPLORA_MAIL}
    assert callers == NOTICE_CALLERS
