"""The forms of Price lists as the server describes them (``base.operation.form``): the windows of a price list, a price
and a discount rule read here what is required, the longest texts, the options and what a new one starts with, from the
operation's own model."""

import json
from pathlib import Path

from django.utils import translation

from base.operation_form import form_of

#: The forms the screens of Price lists are tested with, as the server describes them in each language.
SCREEN_FORMS = Path(__file__).parents[1] / "frontend" / "__tests__" / "forms.json"
SCREENS = (
    "pricing.price_list.create",
    "pricing.price_list.update",
    "pricing.price_item.add",
    "pricing.rule.create",
    "pricing.rule.update",
)
REWRITE = "uv run python manage.py shell -c 'from apps.pricing.tests.test_forms import write; write()'"
LIST_FIELDS = ["code", "name", "currency", "tax_included", "customer_group_id", "valid_from", "valid_until", "is_default"]
RULE_FIELDS = [
    "code",
    "name",
    "rule_type",
    "percent",
    "amount",
    "buy_quantity",
    "get_quantity",
    "applies_to",
    "category_id",
    "product_id",
    "service_id",
    "customer_group_id",
    "min_quantity",
    "valid_from",
    "valid_until",
    "priority",
]


def form(operation: str, language: str = "en") -> dict[str, dict]:
    with translation.override(language):
        return {field["name"]: field for field in form_of(operation)["fields"]}


def said(fields: dict[str, dict], key: str) -> list:
    return [field[key] for field in fields.values()]


def required(fields: dict[str, dict]) -> list[str]:
    return [name for name, field in fields.items() if field["required"]]


def test_a_price_list_asks_what_its_window_shows_never_a_group_by_its_words_nor_which_list_an_edit_acts_on():
    assert list(form("pricing.price_list.create")) == LIST_FIELDS
    assert list(form("pricing.price_list.update")) == LIST_FIELDS[:-1]


def test_a_new_price_list_requires_its_code_and_name_limits_them_and_its_currency_and_starts_not_general():
    new = form("pricing.price_list.create")
    assert required(new) == ["code", "name"]
    assert [new[name]["max_length"] for name in ("code", "name", "currency")] == [50, 200, 3]
    assert new["is_default"]["default"] is False


def test_editing_a_price_list_requires_nothing_but_a_code_or_a_name_it_sends_is_never_empty():
    edit = form("pricing.price_list.update")
    assert required(edit) == []
    assert (edit["code"]["min_length"], edit["name"]["min_length"]) == (1, 1)
    assert edit["currency"]["max_length"] == 3


def test_a_price_asks_for_its_article_its_price_and_its_quantity_never_its_list_nor_an_article_by_its_words():
    assert list(form("pricing.price_item.add")) == ["service_id", "product_id", "price", "min_quantity"]
    assert list(form("pricing.price_item.update")) == ["price", "min_quantity"]


def test_a_new_price_requires_its_price_as_an_amount_and_starts_from_one_unit():
    new = form("pricing.price_item.add")
    assert required(new) == ["price"]
    assert (new["price"]["kind"], new["min_quantity"]["kind"]) == ("money", "number")
    assert new["min_quantity"]["default"] == "1"


def test_a_rule_asks_what_its_window_shows_never_a_record_by_its_words_nor_which_rule_an_edit_acts_on():
    assert list(form("pricing.rule.create")) == RULE_FIELDS
    assert list(form("pricing.rule.update")) == RULE_FIELDS


def test_a_new_rule_requires_its_code_name_and_type_and_starts_on_everything_at_priority_100():
    new, edit = form("pricing.rule.create"), form("pricing.rule.update")
    assert required(new) == ["code", "name", "rule_type"]
    assert (new["code"]["max_length"], new["name"]["max_length"]) == (50, 200)
    assert (new["applies_to"]["default"], new["priority"]["default"]) == ("all", 100)
    assert required(edit) == []
    assert (edit["code"]["min_length"], edit["name"]["min_length"]) == (1, 1)


def test_a_rule_names_its_types_and_what_it_applies_to_as_its_window_always_did_in_both_languages():
    english, spanish = form("pricing.rule.create"), form("pricing.rule.update", "es")
    assert [option["label"] for option in english["rule_type"]["options"]] == [
        "Percentage",
        "Amount per unit",
        "Buy X, get Y",
        "Tiered",
    ]
    assert [option["label"] for option in spanish["rule_type"]["options"]] == [
        "Porcentaje",
        "Importe por unidad",
        "Compra X, llévate Y",
        "Por tramos",
    ]
    assert [option["value"] for option in english["applies_to"]["options"]] == [
        "all",
        "products",
        "services",
        "category",
        "product",
        "service",
    ]
    assert [option["label"] for option in spanish["applies_to"]["options"]] == [
        "Todo",
        "Todos los productos",
        "Todos los servicios",
        "Una categoría",
        "Un producto",
        "Un servicio",
    ]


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
