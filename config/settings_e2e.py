"""Settings of the browser tests' Hub (tests/e2e/README.md): ``config.settings`` with this machine's address let
through for the email inbox, whose fake mail servers (``apps.email_inbox.tests.fake_mail``) listen on it.

The Hub only connects an account's servers at a public internet address (``apps.email_inbox.mailserver``). This module
is the one place outside the tests that lets an address inside through, and it is never read from the environment: the
stack's Hub, and the ``manage.py`` commands the specs run, start with ``DJANGO_SETTINGS_MODULE=config.settings_e2e``.
"""

from config import settings as hub

globals().update((name, value) for name, value in vars(hub).items() if name.isupper())

EMAIL_INBOX_TRUSTED_ADDRESSES = ["127.0.0.1", "::1"]
