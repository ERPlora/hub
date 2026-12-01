"""No English text of the Hub's server quotes with the Spanish angle quotes «…»: English says “…”.

The Spanish translation keeps «…», so only the English is read: the messages of every compiled catalogue (its keys,
and the English plural form from the ``.po`` beside it) and the texts the server's code and templates say before
``makemessages`` takes them to a catalogue. The readers are the plurals guard's, ``base/tests/test_locale_plurals.py``.
The SPA's catalogues have the same guard in ``base/frontend/__tests__/catalogue-quotes.test.ts``.
"""

import re
from pathlib import Path

import pytest
from django.conf import settings

from base.tests.po import mo_entries
from base.tests.test_locale_plurals import code_messages, code_plurals, compiled, english_plurals, hub_catalogues

ANGLE_QUOTES = re.compile("[«»]")


def english_messages(path: Path) -> set[str]:
    """The English of the compiled catalogue ``path``: each key without its context, and each English plural form."""
    keys = {key if isinstance(key, str) else key[0] for key in mo_entries(path)}
    return {key.split("\x04", 1)[-1] for key in keys} | set(english_plurals(path))


def angle_quoted_in_catalogues() -> set[str]:
    return {
        f"{path.parents[3].name}: {message}"
        for path in hub_catalogues()
        for message in english_messages(path)
        if ANGLE_QUOTES.search(message)
    }


def angle_quoted_in_code() -> set[str]:
    plurals = code_plurals()
    said = {label: [*messages, *(form for pair in plurals[label] for form in pair)] for label, messages in code_messages().items()}
    return {f"{label}: {message}" for label, messages in said.items() for message in messages if ANGLE_QUOTES.search(message)}


def test_no_catalogue_quotes_english_with_angle_quotes():
    found = angle_quoted_in_catalogues()
    assert found == set(), "\n".join(sorted(found))


def test_no_server_code_quotes_english_with_angle_quotes():
    found = angle_quoted_in_code()
    assert found == set(), "\n".join(sorted(found))


def test_the_check_reads_only_the_english_of_a_catalogue(tmp_path):
    """A message with «…» in its English is caught, in a singular or a plural form, with or without a context; the
    Spanish translation keeps «…» and is not read."""
    mo = compiled(
        tmp_path,
        '\nmsgid "Delete «%(name)s»?"\nmsgstr "¿Borrar «%(name)s»?"\n'
        '\nmsgctxt "sale"\nmsgid "«%(name)s» is sold out."\nmsgstr "«%(name)s» está agotado."\n'
        '\nmsgid "%(count)s step."\nmsgid_plural "%(count)s steps of «%(name)s»."\n'
        'msgstr[0] "%(count)s paso."\nmsgstr[1] "%(count)s pasos de «%(name)s»."\n'
        '\nmsgid "Delete “%(name)s”?"\nmsgstr "¿Borrar «%(name)s»?"\n',
    )
    assert {message for message in english_messages(mo) if ANGLE_QUOTES.search(message)} == {
        "Delete «%(name)s»?",
        "«%(name)s» is sold out.",
        "%(count)s steps of «%(name)s».",
    }


def test_every_catalogue_and_the_code_of_every_module_are_read():
    """Positive control: the English of the platform's and the apps' catalogues, and the texts of their code."""
    read = {path.relative_to(settings.BASE_DIR).parts[:2] for path in hub_catalogues()}
    assert {("control", "locale"), ("base", "locale"), ("apps", "flow"), ("apps", "whatsapp_inbox")} <= read
    said = code_messages()
    assert {"control", "base", "flow", "whatsapp_inbox"} <= {label for label, messages in said.items() if messages}


@pytest.mark.parametrize("form", ["singular", "plural"])
def test_the_check_catches_a_new_text_of_the_code_before_its_catalogue(form, monkeypatch):
    """A text Automations' code says with «…», in a message or in a plural, turns the guard red before
    ``makemessages`` takes it to the catalogue."""
    messages, plurals = code_messages(), code_plurals()
    if form == "singular":
        monkeypatch.setitem(globals(), "code_messages", lambda: messages | {"flow": [*messages["flow"], "Run «%(name)s» now?"]})
    else:
        monkeypatch.setitem(globals(), "code_plurals", lambda: plurals | {"flow": [*plurals["flow"], ("%(n)s run", "%(n)s runs of «%(name)s»")]})
    assert any(line.startswith("flow: ") and "«%(name)s»" in line for line in angle_quoted_in_code())
