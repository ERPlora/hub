"""The forms of Customers as the server describes them (``base.operation.form``): the card, a group and a tag paint their
fields from here, in the order, with the labels and the rules of the operation's own model."""

import json
from pathlib import Path

from django.utils import translation

from base.operation_form import form_of

#: The forms the screens of Customers are tested with, as the server describes them in each language.
SCREEN_FORMS = Path(__file__).parents[1] / "frontend" / "__tests__" / "forms.json"
SCREENS = (
    "customer.customer.create",
    "customer.customer.update",
    "customer.group.create",
    "customer.group.update",
    "customer.tag.create",
    "customer.tag.update",
)
REWRITE = "uv run python manage.py shell -c 'from apps.customer.tests.test_forms import write; write()'"

CARD = [
    "name",
    "email",
    "phone",
    "tax_id",
    "company_name",
    "address",
    "city",
    "postal_code",
    "country",
    "birthday",
    "anniversary",
    "source",
    "lifecycle_stage",
    "preferred_channel",
    "notes",
]


def form(operation: str, language: str = "en") -> dict[str, dict]:
    with translation.override(language):
        return {field["name"]: field for field in form_of(operation)["fields"]}


def said(fields: dict[str, dict], key: str) -> list:
    return [field[key] for field in fields.values()]


def test_a_new_card_asks_every_datum_of_the_card_but_its_picture_and_only_the_name_is_required():
    english, spanish = form("customer.customer.create"), form("customer.customer.create", "es")
    assert list(english) == CARD
    assert said(spanish, "label") == [
        "Nombre",
        "Email",
        "Teléfono",
        "NIF/CIF",
        "Empresa",
        "Dirección",
        "Ciudad",
        "Código postal",
        "País",
        "Cumpleaños",
        "Aniversario",
        "Origen",
        "Etapa",
        "Canal preferido",
        "Notas internas",
    ]
    assert [name for name, field in english.items() if field["required"]] == ["name"]


def test_the_card_types_its_email_phone_and_notes_with_their_own_controls_and_says_how_a_phone_is_read():
    card = form("customer.customer.create", "es")
    kinds = {name: card[name]["kind"] for name in ("name", "email", "phone", "notes", "source", "birthday")}
    assert kinds == {"name": "text", "email": "email", "phone": "phone", "notes": "textarea", "source": "choice", "birthday": "date"}
    assert card["phone"]["hint"] == (
        "Sin prefijo se lee como un número del país del negocio; si es de otro, escribe su prefijo (+44…)."
    )


def test_the_preferred_channels_are_named_as_the_screens_name_them():
    card = form("customer.customer.create", "es")
    assert [option["label"] for option in card["preferred_channel"]["options"]] == ["Ninguno", "Email", "SMS", "WhatsApp", "Teléfono"]


def test_editing_a_card_asks_the_same_and_whether_it_is_active_and_never_which_card_it_is():
    edit = form("customer.customer.update")
    assert list(edit) == [*CARD, "is_active"]
    assert (edit["name"]["required"], edit["name"]["min_length"]) == (False, 1)
    assert edit["is_active"]["kind"] == "switch"


def test_a_group_asks_its_name_description_and_order_and_never_its_colour():
    new, edit = form("customer.group.create"), form("customer.group.update", "es")
    assert list(new) == ["name", "description", "sort_order"]
    assert (new["description"]["kind"], new["sort_order"]["kind"], new["sort_order"]["default"]) == ("textarea", "integer", 0)
    assert list(edit) == ["name", "description", "sort_order", "is_active"]
    assert said(edit, "label") == ["Nombre", "Descripción", "Orden", "Activo"]


def test_a_tag_asks_its_name_and_colour_and_says_it_is_active_as_a_tag_is():
    new, edit = form("customer.tag.create"), form("customer.tag.update", "es")
    assert list(new) == ["name", "color"]
    assert list(edit) == ["name", "color", "is_active"]
    assert edit["is_active"]["label"] == "Activa"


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
