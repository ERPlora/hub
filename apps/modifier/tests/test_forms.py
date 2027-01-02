"""The forms of Modifiers as the server describes them (``base.operation.form``): a group paints its fields from here,
and an option reads its rules here, in the order, with the labels, the hints and the rules of the operation's own
model."""

import json
from pathlib import Path

from django.utils import translation

from base.operation_form import form_of

#: The forms the screens of Modifiers are tested with, as the server describes them in each language.
SCREEN_FORMS = Path(__file__).parents[1] / "frontend" / "__tests__" / "forms.json"
SCREENS = (
    "modifier.group.create",
    "modifier.group.update",
    "modifier.option.create",
    "modifier.option.update",
)
REWRITE = "uv run python manage.py shell -c 'from apps.modifier.tests.test_forms import write; write()'"
GROUP_FIELDS = ["name", "kitchen_name", "min_choices", "max_choices", "allow_repeat", "sort_order"]
OPTION_FIELDS = ["name", "kitchen_name", "price_delta", "tax_category_key", "is_default", "sort_order"]


def form(operation: str, language: str = "en") -> dict[str, dict]:
    with translation.override(language):
        return {field["name"]: field for field in form_of(operation)["fields"]}


def said(fields: dict[str, dict], key: str) -> list:
    return [field[key] for field in fields.values()]


def test_a_group_asks_what_its_screen_shows_and_never_which_group_an_edit_acts_on():
    assert list(form("modifier.group.create")) == GROUP_FIELDS
    assert list(form("modifier.group.update")) == GROUP_FIELDS


def test_a_group_names_each_datum_as_its_form_always_did_in_both_languages():
    assert said(form("modifier.group.create"), "label") == [
        "Name",
        "Kitchen ticket name",
        "Minimum",
        "Maximum",
        "An option can be chosen more than once",
        "Order",
    ]
    assert said(form("modifier.group.update", "es"), "label") == [
        "Nombre",
        "Nombre en la comanda",
        "Mínimo",
        "Máximo",
        "Se puede repetir una opción",
        "Orden",
    ]


def test_a_group_says_under_its_kitchen_name_minimum_and_maximum_what_an_empty_or_a_zero_means():
    english, spanish = form("modifier.group.create"), form("modifier.group.update", "es")
    assert said(english, "hint") == ["", "Empty: the kitchen reads the name.", "0, optional; 1 or more, required.", "0, no ceiling.", "", ""]
    assert said(spanish, "hint") == ["", "Vacío: cocina lee el nombre.", "0, opcional; 1 o más, obligatorio.", "0, sin techo.", "", ""]


def test_a_new_group_requires_its_name_and_starts_optional_without_ceiling_nor_repeats():
    new = form("modifier.group.create")
    assert [name for name, field in new.items() if field["required"]] == ["name"]
    assert (new["name"]["max_length"], new["kitchen_name"]["max_length"]) == (255, 255)
    assert said(new, "default")[1:] == ["", 0, 0, False, 0]
    assert (new["min_choices"]["maximum"], new["max_choices"]["maximum"]) == (50, 50)


def test_editing_a_group_requires_nothing_but_a_name_it_sends_is_never_empty():
    edit = form("modifier.group.update")
    assert not any(said(edit, "required"))
    assert edit["name"]["min_length"] == 1


def test_an_option_asks_what_its_screen_shows_and_never_which_group_or_option_it_acts_on():
    assert list(form("modifier.option.create")) == OPTION_FIELDS
    assert list(form("modifier.option.update")) == OPTION_FIELDS


def test_a_new_option_requires_its_name_and_its_supplement_and_limits_its_names():
    new, edit = form("modifier.option.create"), form("modifier.option.update")
    assert [name for name, field in new.items() if field["required"]] == ["name", "price_delta"]
    assert (new["name"]["max_length"], new["kitchen_name"]["max_length"]) == (255, 255)
    assert (new["price_delta"]["kind"], new["price_delta"]["minimum"]) == ("money", -99_999_999)
    assert said(new, "default")[3:] == ["", False, 0]
    assert not any(said(edit, "required"))
    assert edit["name"]["min_length"] == 1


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
