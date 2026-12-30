"""The words of a yes and a no a condition was written with come from the screens' own texts, in every language of the
Hub: the engine reads them there and the catalog gives them to the screen (hub#5188)."""

import json

import pytest

from apps.flow import document, words

from .conftest import HUB_DB, ctx_for, run


@pytest.fixture
def one_language_more(monkeypatch, settings, tmp_path):
    """Adds French to the Hub, with the texts given for its screens."""

    def add(texts: dict) -> None:
        for language in ("en", "es"):
            (tmp_path / f"{language}.json").write_text((words.LOCALES / f"{language}.json").read_text(encoding="utf-8"), encoding="utf-8")
        (tmp_path / "fr.json").write_text(json.dumps({"flow": texts}), encoding="utf-8")
        monkeypatch.setattr(words, "LOCALES", tmp_path)
        settings.LANGUAGES = [*settings.LANGUAGES, ("fr", "Français")]
        words.screen_words.cache_clear()

    yield add
    words.screen_words.cache_clear()


@pytest.fixture
def _in_french_too(one_language_more):
    """The Hub in one language more, whose yes and no only its texts say."""
    one_language_more({"picker": {"yes": "Oui", "no": "Non"}})


def test_they_are_those_of_the_screens_with_and_without_their_accent():
    assert words.yes_no_words() == {"true": True, "false": False, "yes": True, "no": False, "sí": True, "si": True}


@pytest.mark.usefixtures("_in_french_too")
def test_a_language_more_is_understood_by_the_engine():
    data = {"input": {"by_customer": True}, "steps": {}}
    assert document.holds({"input.by_customer": {"eq": "Oui"}}, data) is True
    assert document.holds({"input.by_customer": {"neq": "Non"}}, data) is True
    assert document.holds({"input.by_customer": {"eq": "Non"}}, data) is False


@pytest.mark.parametrize("texts", [{"picker": {"yes": "Oui"}}, {"picker": {}}, {}])
def test_a_language_that_lacks_a_word_takes_nothing_from_the_others(one_language_more, texts):
    one_language_more(texts)
    data = {"input": {"by_customer": True}, "steps": {}}
    assert document.holds({"input.by_customer": {"eq": "Sí"}}, data) is True
    assert document.holds({"input.by_customer": {"eq": "Non"}}, data) is False
    assert document.holds({"input.by_customer": {"eq": "Oui"}}, data) is ("yes" in texts.get("picker", {}))


@HUB_DB
@pytest.mark.usefixtures("_in_french_too")
def test_the_catalog_gives_them_to_the_screen_once():
    given = run("flow.catalog.read", {"names": []}, ctx_for()).yes_no_words
    assert given == words.yes_no_words()
    assert (given["oui"], given["non"]) == (True, False)
