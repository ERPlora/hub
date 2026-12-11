"""Settings of the browser tests' Hub (tests/e2e/README.md): ``config.settings`` with this machine's address let
through for the email inbox, whose fake mail servers (``apps.email_inbox.tests.fake_mail``) listen on it, and the fake
Microsoft they serve (``apps.email_inbox.tests.fake_microsoft_server``) in place of Microsoft's sign-in and Graph.

The Hub only connects an account's servers at a public internet address (``apps.email_inbox.mailserver``). This module
is the one place outside the tests that lets an address inside through, and it is never read from the environment: the
stack's Hub, and the ``manage.py`` commands the specs run, start with ``DJANGO_SETTINGS_MODULE=config.settings_e2e``.
"""

from decouple import config

from config import settings as hub

globals().update((name, value) for name, value in vars(hub).items() if name.isupper())

EMAIL_INBOX_TRUSTED_ADDRESSES = ["127.0.0.1", "::1"]

#: The fake Microsoft, at the port the stack gave it (``fake_mail --microsoft-port``), and the application it knows.
FAKE_MICROSOFT = f"https://127.0.0.1:{config('E2E_FAKE_MICROSOFT_PORT', default=1444, cast=int)}"
MICROSOFT_AUTHORITY = f"{FAKE_MICROSOFT}/common"
MICROSOFT_GRAPH_URL = f"{FAKE_MICROSOFT}/v1.0"
MICROSOFT_CLIENT_ID, MICROSOFT_CLIENT_SECRET = "hub-application", "hub-application-secret"
