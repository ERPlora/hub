"""The forms of Taxes as the server describes them (``base.operation.form``): each screen paints or reads its fields from
here, in the order, with the labels and the rules of the operation's own model."""

import json
from pathlib import Path

from django.utils import translation

from base.operation_form import form_of

#: The forms the screens of Taxes are tested with, as the server describes them in each language.
SCREEN_FORMS = Path(__file__).parents[1] / "frontend" / "__tests__" / "forms.json"
SCREENS = ("tax.category.create", "tax.alias.create", "tax.rule.create", "tax.rule.end")
REWRITE = "uv run python manage.py shell -c 'from apps.tax.tests.test_forms import write; write()'"


def form(operation: str, language: str = "en") -> dict[str, dict]:
    with translation.override(language):
        return {field["name"]: field for field in form_of(operation)["fields"]}


def said(fields: dict[str, dict], key: str) -> list:
    return [field[key] for field in fields.values()]


def test_a_new_category_asks_its_key_name_and_description_and_never_whether_it_is_a_factory_one():
    english, spanish = form("tax.category.create"), form("tax.category.create", "es")
    assert list(english) == ["key", "name", "description"]
    assert said(english, "label") == ["Key", "Name", "Description"]
    assert said(spanish, "label") == ["Clave", "Nombre", "Descripción"]
    assert said(english, "required") == [True, True, False]
    assert said(english, "max_length") == [80, 255, 1000]
    assert said(english, "placeholder") == ["restaurant.food", "general VAT", ""]
    assert said(spanish, "placeholder") == ["restaurant.food", "IVA general", ""]


def test_a_new_alias_asks_its_text_category_and_source_learned_first():
    english, spanish = form("tax.alias.create"), form("tax.alias.create", "es")
    assert list(english) == ["alias", "tax_category_key", "source"]
    assert said(english, "required") == [True, True, False]
    assert (english["alias"]["max_length"], english["alias"]["placeholder"], spanish["alias"]["placeholder"]) == (200, "food", "comida")
    assert english["source"]["default"] == "learned"
    assert english["source"]["options"] == [{"value": "learned", "label": "Learned"}, {"value": "shipped", "label": "Shipped"}]
    assert [option["label"] for option in spanish["source"]["options"]] == ["Aprendido", "De fábrica"]


def test_a_new_rule_says_which_fields_it_needs_and_how_long_each_code_may_be():
    rule = form("tax.rule.create")
    assert [name for name, field in rule.items() if field["required"]] == ["country_code", "tax_category_key", "rate_pct"]
    assert {name: rule[name]["max_length"] for name in ("region_code", "exempt_reason", "regime_key", "component_label")} == {
        "region_code": 6,
        "exempt_reason": 10,
        "regime_key": 10,
        "component_label": 120,
    }


def test_ending_a_rule_needs_its_last_day():
    end = form("tax.rule.end")
    assert (end["valid_to"]["kind"], end["valid_to"]["required"]) == ("date", True)


def described() -> dict[str, dict]:
    told = {}
    for language in ("en", "es"):
        with translation.override(language):
            told[language] = {name: form_of(name) for name in SCREENS}
    return told


def write() -> None:
    SCREEN_FORMS.write_text(json.dumps(described(), ensure_ascii=False, separators=(",", ":")) + "\n")


def test_the_screens_are_tested_with_the_forms_the_server_describes():
    assert SCREEN_FORMS.exists(), f"Write it with: {REWRITE}"
    assert json.loads(SCREEN_FORMS.read_text()) == described(), f"The server changed them; write them again: {REWRITE}"
