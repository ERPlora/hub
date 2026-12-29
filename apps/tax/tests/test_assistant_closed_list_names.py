"""The tax family of the business, the tax class of an operation, how a category was found and which rule set a rate
reach the assistant's model as the screens of Taxes say them, never by codes such as «vat», «subject_reverse» or
«fallback_zero»."""

import json
from pathlib import Path

import pytest
from django.apps import apps
from django.utils import translation

from apps.tax.models import TaxRule
from base.tests.screen_read import read_as

LOCALE = Path(apps.get_app_config("tax").path) / "frontend" / "locale"


def on_screen(language: str, group: str) -> dict[str, str]:
    return json.loads((LOCALE / f"{language}.json").read_text(encoding="utf-8"))["tax"][group]


def read(code: str, word: str) -> str:
    """What the model reads of ``code`` its screens say as ``word``: the code itself when the word only capitalizes it."""
    return code if word.casefold() == code.casefold() else word


@pytest.mark.parametrize("language", ["es", "en"])
@pytest.mark.parametrize("operation", ["tax.settings.get", "tax.settings.update"])
@pytest.mark.parametrize("code", ["vat", "igic", "ipsi"])
def test_the_tax_family_reaches_the_model_by_the_name_a_rule_gives_its_tax(operation, code, language):
    with translation.override(language):
        said = str(TaxRule.TaxType(code).label)
    assert read_as(operation, {"tax_kind": code}, language) == {"tax_kind": read(code, said)}


@pytest.mark.parametrize("language", ["es", "en"])
@pytest.mark.parametrize("code", ["subject", "subject_reverse", "exempt", "not_subject", "not_subject_location"])
def test_the_tax_class_of_an_operation_reaches_the_model_as_the_rules_say_it(code, language):
    said = read(code, on_screen(language, "classes")[code])
    assert read_as("tax.rate.calculate", {"tax_operation_class": code}, language) == {"tax_operation_class": said}


@pytest.mark.parametrize(("code", "said"), [("rule", "Regla"), ("fallback_zero", "Sin regla: 0 %")])
def test_what_set_a_rate_reaches_the_model_in_words(code, said):
    assert read_as("tax.rate.calculate", {"source": code}, "es") == {"source": said}


@pytest.mark.parametrize("code", ["key", "name", "alias"])
def test_how_a_category_was_found_reaches_the_model_as_its_list_names_the_column(code):
    columns = {**on_screen("es", "categories")["columns"], "alias": "Alias"}
    assert read_as("tax.alias.resolve", {"matched_by": code}, "es") == {"matched_by": read(code, columns[code])}
