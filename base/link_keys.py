"""The key of a personal link never reaches the Hub's log.

A page of the public door at the root of the business's address (``public_root_pages`` of an app's ``LiveAppConfig``,
``base.public_door``) takes the key in its path, ``/<page>/<key>``, and a path is written by the server's access log
(``config.web_server``), by Django's warnings («Not Found: …») and by a screen's error report. :func:`hidden` writes
``/<page>/…`` in the key's place, and :class:`HideLinkKeys`, the filter of the log's handler (``settings.LOGGING``),
does it to every line, its traceback included.

The log is set up before the apps are loaded: until they are, no page is known and nothing is hidden.
"""

import logging
import re

from django.apps import apps

#: Where an app names its pages at the root of the business's address, each with the pattern its key fits.
PUBLIC_ROOT_PAGES = "public_root_pages"
#: What a log writes in place of a key.
HIDDEN = "…"


def root_pages() -> dict[str, str]:
    """Every page at the root of the business's address an installed app gives, with the pattern its key fits."""
    return {
        page: key
        for config in apps.get_app_configs()
        for page, key in getattr(config, PUBLIC_ROOT_PAGES, {}).items()
    }


def _keys() -> str:
    """The pattern of a key right after the path of its page; empty while the apps are not loaded."""
    if not apps.ready:
        return ""
    return "|".join(f"(?<=/{re.escape(page)}/)(?:{key})" for page, key in root_pages().items())


def hidden(text: str) -> str:
    """``text`` with ``/<page>/…`` in place of every link's key it writes after the path of its page."""
    keys = _keys()
    return re.sub(keys, HIDDEN, text) if keys else text


class HideLinkKeys(logging.Filter):
    """A log line, and the traceback it carries, without a link's key."""

    def filter(self, record: logging.LogRecord) -> bool:
        try:
            message = record.getMessage()
        except TypeError, ValueError:
            # A call whose arguments do not fit its message: the handler reports it as it reports any.
            return True
        shown = hidden(message)
        if shown != message:
            record.msg, record.args = shown, ()
        if record.exc_info:
            record.exc_text = hidden(record.exc_text or logging.Formatter().formatException(record.exc_info))
        return True
