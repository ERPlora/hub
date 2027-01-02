"""The forms of Products and inventory as the server describes them (``base.operation.form``): a category paints its
fields from here, and the product, the stock and the import windows read their rules here, in the order, with the labels
and the rules of the operation's own model."""

import json
from pathlib import Path

from django.utils import translation

from base.operation_form import form_of

#: The forms the screens of Products and inventory are tested with, as the server describes them in each language.
SCREEN_FORMS = Path(__file__).parents[1] / "frontend" / "__tests__" / "forms.json"
SCREENS = (
    "inventory.category.create",
    "inventory.category.update",
    "inventory.product.create",
    "inventory.product.update",
    "inventory.stock.count",
    "inventory.stock.write_off",
)
REWRITE = "uv run python manage.py shell -c 'from apps.inventory.tests.test_forms import write; write()'"


def form(operation: str, language: str = "en") -> dict[str, dict]:
    with translation.override(language):
        return {field["name"]: field for field in form_of(operation)["fields"]}


def said(fields: dict[str, dict], key: str) -> list:
    return [field[key] for field in fields.values()]


def test_a_category_asks_its_name_slug_and_tax_rate_and_nothing_its_screen_does_not_show():
    new, edit = form("inventory.category.create"), form("inventory.category.update", "es")
    assert list(new) == ["name", "slug", "tax_category_key"]
    assert list(edit) == ["name", "slug", "tax_category_key"]
    assert said(edit, "label") == ["Nombre", "Slug", "Tipo de IVA / Impuesto"]
    assert (new["name"]["required"], new["name"]["max_length"], new["slug"]["max_length"]) == (True, 100, 120)
    assert new["tax_category_key"]["kind"] == "reference"


def test_editing_a_category_requires_nothing_but_a_name_it_sends_is_never_empty():
    edit = form("inventory.category.update")
    assert said(edit, "required") == [False, False, False]
    assert edit["name"]["min_length"] == 1


def test_a_product_requires_its_name_price_and_tax_category_and_limits_its_texts():
    new, edit = form("inventory.product.create"), form("inventory.product.update")
    assert [name for name, field in new.items() if field["required"]] == ["name", "price", "tax_category_key"]
    limits = {name: new[name]["max_length"] for name in ("name", "sku", "ean13", "description")}
    assert limits == {"name": 200, "sku": 64, "ean13": 13, "description": 2000}
    assert {name: edit[name]["max_length"] for name in ("name", "ean13", "description")} == {"name": 200, "ean13": 13, "description": 2000}


def test_a_new_product_starts_physical_in_units_and_shown_on_the_website_with_its_types_named():
    new, spanish = form("inventory.product.create"), form("inventory.product.create", "es")
    defaults = {name: new[name]["default"] for name in ("product_type", "unit", "show_on_website", "low_stock_threshold")}
    assert defaults == {"product_type": "physical", "unit": "ud", "show_on_website": True, "low_stock_threshold": None}
    assert [option["label"] for option in new["product_type"]["options"]] == ["Physical", "Service"]
    assert [option["label"] for option in spanish["product_type"]["options"]] == ["Físico", "Servicio"]


def test_a_count_and_a_write_off_require_their_quantity_and_a_reason_of_up_to_500_characters():
    for operation, quantity in (("inventory.stock.count", "stock"), ("inventory.stock.write_off", "qty")):
        fields = form(operation)
        assert (fields[quantity]["required"], fields["reason"]["required"], fields["reason"]["max_length"]) == (True, True, 500)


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
