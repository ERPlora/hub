"""The card of a write of Sales (hub#561) says which record it acts on by its name, read as whoever asks, never by its
id, and left out when that person may not read it. A value of a closed list goes by the word its screens give it, in
English and in Spanish.

Sales requires only Taxes and Customers: what Inventory, Services, Menus, Modifiers, Staff and Appointments name reaches
the card through ``sale.record.get``, which asks each of those apps by its own operation.
"""

import dataclasses
import datetime as dt
import json
import uuid
from pathlib import Path

import pytest
from django.apps import apps
from django.utils import timezone
from live.assistant import NAMED
from live.context import Scope, system_context
from live.errors import InvalidPayload, NotFound, PermissionDenied
from live.operations import get
from pydantic import ValidationError

from apps.customer.tax_ids import ID_TYPES
from apps.sale.models.departments import QuickNote
from apps.sale.models.orders import Order, OrderLine
from apps.sale.models.sales import ForeignIdType
from apps.sale.tests.conftest import HUB_DB, A, ctx_for, run
from apps.tax.models import TaxCategory
from base import assistant
from base import cards
from base.business import business_zone
from base.tenancy.context import use_hub
from base.tenancy.tests import hubs
from base.tests.test_assistant_card_values_references import AN_ID

KEY = "card-attempt-0001"


def setup(name: str, data: dict):
    return run(name, data, system_context(A))


def fields_of(write: str, arguments: dict, language: str = "en", ctx=None) -> dict:
    card = cards.card(get(write), arguments, language, ctx or ctx_for(language=language))
    return {field["name"]: field for field in card["fields"]}


def shown(write: str, arguments: dict, language: str = "en", ctx=None) -> dict:
    return {name: field["value"] for name, field in fields_of(write, arguments, language, ctx).items()}


def flat(value) -> str:
    """Money as the reader writes it, with its no-break space said as a space."""
    return value.replace("\xa0", " ")


@pytest.fixture
def shampoo(product):
    return product("Shampoo", "SHP", 1210, "product.generic")


@pytest.fixture
def order(shampoo):
    return run("sale.order.open", {"label": "Table 4", "lines": [{"product_id": str(shampoo.id)}]})


@pytest.fixture
def sale(shampoo):
    cash = run("sale.payment_method.list", {}).rows[0]
    return run(
        "sale.sale.complete",
        {
            "idempotency_key": KEY,
            "lines": [{"product_id": str(shampoo.id)}],
            "payments": [{"method_id": str(cash.id)}],
        },
    )


# ── Sales' own records ────────────────────────────────────────────────────────────────────────────────────────────────


@HUB_DB
@pytest.mark.parametrize(("language", "title"), [("en", "Section"), ("es", "Sección")])
def test_a_section_is_said_by_its_name_and_titled_as_its_screen(language, title):
    section = run("sale.department.create", {"name": "Fruit", "tax_category_key": "product.generic"})
    for write in ("sale.department.delete", "sale.department.update"):
        field = fields_of(write, {"id": str(section.id)}, language)["id"]
        assert (field["value"], field["label"]) == ("Fruit", title)


@HUB_DB
@pytest.mark.parametrize(
    ("language", "vat"), [("en", "Product — generic · 21%"), ("es", "Producto — general · 21\xa0%")]
)
def test_a_new_section_says_the_tax_category_it_charges_at_and_its_rate_as_its_screen(language, vat):
    """«Varios» at the general rate: its category by the name the Taxes screens give it, never «product.generic», with
    the rate the Sections screen gives it; the yes is for that category (its id among the records the card read)."""
    found: list = []
    arguments = {"name": "Varios", "tax_category_key": "product.generic", "sort_order": 0}
    card = cards.card(get("sale.department.create"), arguments, language, ctx_for(language=language), found=found)
    assert {field["name"]: field["value"] for field in card["fields"]}["tax_category_key"] == vat
    assert str(TaxCategory.objects.get(key="product.generic").id) in {str(one) for one in found}
    section = run("sale.department.create", arguments, ctx_for(language=language))
    assert vat.startswith(f"{section.tax_category_name} · {section.tax_rate_pct.normalize()}")


@HUB_DB
@pytest.mark.parametrize(("language", "title"), [("en", "Quick note"), ("es", "Nota rápida")])
def test_a_quick_note_is_said_by_its_text_and_titled_as_its_screen(language, title):
    note = run("sale.quick_note.create", {"text": "No salt"})
    for write in ("sale.quick_note.delete", "sale.quick_note.update"):
        field = fields_of(write, {"id": str(note.id)}, language)["id"]
        assert (field["value"], field["label"]) == ("No salt", title)


#: What the card says of a new check with nothing on it: it starts as the till names one without a title.
BLANK_CHECK = {
    "en": "New check, empty and with no table or title",
    "es": "Cuenta nueva, vacía y sin mesa ni título",
}


@HUB_DB
@pytest.mark.parametrize("language", ["en", "es"])
@pytest.mark.parametrize("sent", [{}, {"label": "", "notes": "", "lines": [], "open_lines": []}], ids=["none", "empty"])
def test_a_new_check_with_nothing_on_it_says_so(language, sent):
    """«Ábreme una cuenta nueva» drew «Abrir en Ventas / TPV.»: nothing said what was opened."""
    (said,) = [field for field in fields_of("sale.order.open", sent, language).values() if field["kind"] != "empty"]
    assert (said["kind"], said["value"]) == ("text", BLANK_CHECK[language])
    till = json.loads((Path(apps.get_app_config("sale").path) / "frontend/locale" / f"{language}.json").read_text())
    assert said["value"].startswith(till["sale"]["pos"]["newCheckTitle"])


@HUB_DB
def test_a_new_check_with_only_its_notes_or_who_serves_it_says_it_is_new_first():
    bea = setup("staff.member.create", {"first_name": "Bea", "last_name": "Ruiz"})
    said = shown("sale.order.open", {"staff_id": str(bea.id), "notes": "No ice"}, "es")
    assert said == {"label": BLANK_CHECK["es"], "staff_id": "Bea Ruiz", "notes": "No ice"}
    assert next(iter(said)) == "label"


@HUB_DB
def test_a_new_check_with_a_title_or_lines_says_only_them(shampoo):
    line = {"product_id": str(shampoo.id), "quantity": "2"}
    price = {"name": "Candle", "tax_category_key": "product.generic", "unit_price": 500}
    assert shown("sale.order.open", {"label": "Ana"}) == {"label": "Ana"}
    assert shown("sale.order.open", {"lines": [line]}) == {"lines": ["Shampoo · 2"]}
    assert list(shown("sale.order.open", {"open_lines": [price]})) == ["open_lines"]
    assert list(shown("sale.order.open", {"service_lines": [{"service": "Cut"}]})) == ["service_lines"]
    assert list(shown("sale.order.open", {"combo_lines": [{"combo": "Lunch", "choices": []}]})) == ["combo_lines"]


@HUB_DB
def test_a_new_check_of_a_booking_is_never_said_to_be_blank():
    """Not even when the person may not read the booking, and the card leaves it out."""
    assert shown("sale.order.open", {"appointment_id": AN_ID}) == {}


@HUB_DB
def test_a_check_is_said_by_its_title(order):
    assert shown("sale.order.void", {"order_id": str(order.id)})["order_id"] == "Table 4"


@HUB_DB
@pytest.mark.parametrize(("language", "said"), [("en", "€12.10 · 9:15\u202fAM"), ("es", "12,10 € · 9:15")])
def test_a_check_with_no_title_is_said_by_its_amount_and_when_it_was_opened_as_the_open_checks_list_does(
    shampoo, language, said
):
    """The case seen on the tablet, «Añadir en Ventas / TPV: Peinado · Cuenta abierta: 0,00 €»: an amount alone does
    not tell one untitled check from another; «Open checks» lists each one by its amount and the hour it was opened."""
    untitled = run("sale.order.open", {"lines": [{"product_id": str(shampoo.id)}]})
    opened = dt.datetime.combine(timezone.localdate(), dt.time(9, 15), tzinfo=business_zone())
    Order.objects.filter(pk=untitled.id).update(created_at=opened)
    assert flat(shown("sale.order.void", {"order_id": str(untitled.id)}, language)["order_id"]) == said


@HUB_DB
def test_a_check_with_no_title_says_the_hour_on_the_businesss_clock_as_the_open_checks_list_does(
    shampoo, night_elsewhere
):
    """Opened at 23:30 in a business in Bogotá: never the 5:30 of the deployment's clock."""
    untitled = run("sale.order.open", {"lines": [{"product_id": str(shampoo.id)}]})
    assert flat(shown("sale.order.void", {"order_id": str(untitled.id)})["order_id"]) == "€12.10 · 11:30\u202fPM"


@HUB_DB
def test_the_two_checks_of_a_merge_are_said(shampoo, order):
    other = run("sale.order.open", {"label": "Table 9", "lines": [{"product_id": str(shampoo.id)}]})
    said = shown("sale.order.merge", {"from_order_id": str(order.id), "to_order_id": str(other.id)})
    assert said == {"from_order_id": "Table 4", "to_order_id": "Table 9"}


@HUB_DB
def test_a_line_of_a_check_is_said_by_its_name(order):
    line = str(order.lines[0].id)
    assert shown("sale.order.remove_line", {"order_id": str(order.id), "line_id": line})["line_id"] == "Shampoo"


@HUB_DB
def test_the_lines_a_split_moves_are_said_one_by_one(order):
    field = fields_of("sale.order.split", {"order_id": str(order.id), "line_ids": [str(order.lines[0].id)]})["line_ids"]
    assert field["value"] == ["Shampoo"]
    assert field[NAMED] is True


@HUB_DB
def test_a_sale_is_said_by_its_number(sale):
    said = shown("sale.sale.void", {"sale_id": str(sale.id), "reason": "Wrong one"})
    assert said["sale_id"] == sale.number


@HUB_DB
@pytest.mark.parametrize(("language", "method"), [("en", "Cash"), ("es", "Efectivo")])
def test_a_refund_says_the_tender_the_method_and_the_line_of_the_sale(sale, language, method):
    tender = sale.payments[0]
    other = next(row for row in run("sale.payment_method.list", {}).rows if row.id != tender.method_id)
    said = shown(
        "sale.sale.refund",
        {
            "sale_id": str(sale.id),
            "reason": "Broken",
            "allocations": [{"payment_id": str(tender.id), "amount": 100, "to_method_id": str(other.id)}],
            "lines": [{"line_id": str(sale.lines[0].id)}],
        },
        language,
    )
    assert said["allocations"][0]["payment_id"] == method
    assert said["allocations"][0]["to_method_id"] and not AN_ID.search(said["allocations"][0]["to_method_id"])
    assert said["lines"] == [{"line_id": "Shampoo"}]


@HUB_DB
@pytest.mark.parametrize(("language", "method"), [("en", "Cash"), ("es", "Efectivo")])
def test_a_charge_says_the_payment_method_in_the_persons_language(shampoo, language, method):
    cash = next(row for row in run("sale.payment_method.list", {}).rows if row.type == "cash")
    said = shown(
        "sale.sale.complete",
        {"idempotency_key": KEY, "lines": [{"product_id": str(shampoo.id)}], "payments": [{"method_id": str(cash.id)}]},
        language,
    )
    assert said["payments"] == [{"method": method, "amount": {"kind": "money", "value": 1210}}]


@HUB_DB
def test_a_charge_says_the_customer_by_their_name(shampoo, customer):
    ana = customer("Ana López")
    said = shown(
        "sale.sale.complete",
        {"idempotency_key": KEY, "lines": [{"product_id": str(shampoo.id)}], "customer_id": str(ana.id)},
    )
    assert said["customer_id"] == "Ana López"


# ── What the apps Sales does not require name ─────────────────────────────────────────────────────────────────────────


@HUB_DB
def test_a_line_says_its_product_and_who_serves_it(shampoo, order):
    bea = setup("staff.member.create", {"first_name": "Bea", "last_name": "Ruiz"})
    said = shown(
        "sale.order.add_line",
        {"order_id": str(order.id), "product_id": str(shampoo.id), "staff_id": str(bea.id)},
    )
    assert (said["product_id"], said["staff_id"], said["order_id"]) == ("Shampoo", "Bea Ruiz", "Table 4")


@HUB_DB
def test_a_line_says_the_professional_a_write_gives_it(order):
    bea = setup("staff.member.create", {"first_name": "Bea", "last_name": "Ruiz"})
    arguments = {"order_id": str(order.id), "line_id": str(order.lines[0].id), "staff_id": str(bea.id)}
    assert shown("sale.order.set_line_staff", arguments)["staff_id"] == "Bea Ruiz"


@HUB_DB
def test_a_line_says_its_modifiers_one_by_one(shampoo, order):
    setup("modifier.group.create", {"name": "Extras", "max_choices": 4})
    cheese = setup("modifier.option.create", {"group": "Extras", "name": "Cheese", "price_delta": 100})
    field = fields_of(
        "sale.order.add_line",
        {"order_id": str(order.id), "product_id": str(shampoo.id), "option_ids": [str(cheese.id)]},
    )["option_ids"]
    assert field["value"] == ["Cheese"]
    assert field[NAMED] is True


@HUB_DB
def test_a_section_of_an_open_price_line_is_said(order):
    section = run("sale.department.create", {"name": "Fruit", "tax_category_key": "product.generic"})
    said = shown(
        "sale.order.add_open_line",
        {"order_id": str(order.id), "unit_price": 100, "department_id": str(section.id)},
    )
    assert said["department_id"] == "Fruit"


@HUB_DB
def test_a_service_line_says_its_service(order):
    haircut = setup("service.service.create", {"name": "Haircut", "price": 2500, "tax_category_key": "service.generic"})
    said = shown("sale.order.add_service_line", {"order_id": str(order.id), "service_id": str(haircut.id)})
    assert said["service_id"] == "Haircut"


@HUB_DB
@pytest.mark.parametrize(("language", "title"), [("en", "Section"), ("es", "Sección")])
def test_the_section_of_an_open_price_line_is_titled_as_its_screen(order, language, title):
    """Its model calls it a department; the screen and the card of the write that deletes one, a section."""
    department = run("sale.department.create", {"name": "Fruit", "tax_category_key": "product.generic"})
    arguments = {"order_id": str(order.id), "unit_price": 100, "department_id": str(department.id)}
    assert fields_of("sale.order.add_open_line", arguments, language)["department_id"]["label"] == title


@HUB_DB
@pytest.mark.parametrize(("language", "title"), [("en", "Service"), ("es", "Servicio")])
def test_the_service_of_a_line_is_titled_by_what_it_is_never_as_an_id(order, language, title):
    haircut = setup("service.service.create", {"name": "Haircut", "price": 2500, "tax_category_key": "service.generic"})
    arguments = {"order_id": str(order.id), "service_id": str(haircut.id)}
    assert fields_of("sale.order.add_service_line", arguments, language)["service_id"]["label"] == title


@HUB_DB
def test_a_menu_line_says_its_menu_and_its_dishes(product, order):
    product("Lentils", "LEN", 500, "restaurant.food", initial_stock="10")
    setup("combo.combo.create", {"name": "Menu of the day", "price": 1350, "tax_category_key": "restaurant.food"})
    setup("combo.group.create", {"combo": "Menu of the day", "name": "Starters"})
    choice = setup("combo.option.create", {"combo": "Menu of the day", "group": "Starters", "product": "LEN"})
    menu = run("combo.combo.for_sale", {}, system_context(A)).rows[0]
    said = shown(
        "sale.order.add_combo_line",
        {"order_id": str(order.id), "combo_id": str(menu.id), "choices": [{"option_id": str(choice.id)}]},
    )
    assert said["combo_id"] == "Menu of the day"
    assert said["choices"] == ["Lentils"]


@HUB_DB
def test_a_voucher_is_said_by_its_package(order, customer):
    haircut = setup("service.service.create", {"name": "Haircut", "price": 2500, "tax_category_key": "service.generic"})
    package = setup(
        "service.package.create",
        {"name": "Five cuts", "max_uses": 5, "validity_days": None, "items": [{"service_id": str(haircut.id)}]},
    )
    grant = setup(
        "service.grant.create",
        {"package_id": str(package.id), "customer_id": str(customer("Lucía Pérez").id), "amount": 10000},
    )
    arguments = {"order_id": str(order.id), "line_id": str(order.lines[0].id), "grant_id": str(grant.id)}
    assert shown("sale.order.apply_voucher", arguments)["grant_id"] == "Five cuts"


@HUB_DB
def test_an_appointment_is_said_as_the_agenda_tells_it_never_by_its_number(order, customer):
    """«Lucía Pérez · Monday, … · 10:00 · Ana López»: whose it is, when and with whom, as Appointments' cards say it."""
    haircut = setup("service.service.create", {"name": "Haircut", "price": 2000, "tax_category_key": "service.generic"})
    ana = setup("staff.member.create", {"first_name": "Ana", "last_name": "López"})
    setup("service.assignment.assign", {"service_id": str(haircut.id), "member_id": str(ana.id)})
    from apps.schedule.models import ScheduleSettings, WeekDay

    WeekDay.objects.all().delete()
    ScheduleSettings.objects.all().delete()
    start = timezone.localtime() + dt.timedelta(days=7)
    booked = setup(
        "appointment.appointment.create",
        {
            "customer_id": str(customer("Lucía Pérez").id),
            "services": [{"service_id": str(haircut.id)}],
            "staff_id": str(ana.id),
            "start": start.replace(hour=10, minute=0, second=0, microsecond=0, tzinfo=None).isoformat(),
        },
    )
    said = shown("sale.order.set_appointment", {"order_id": str(order.id), "appointment_id": str(booked.id)})
    assert said["appointment_id"] == booked.label
    assert booked.number not in said["appointment_id"]


# ── Never by its id ───────────────────────────────────────────────────────────────────────────────────────────────────


@HUB_DB
def test_a_record_that_is_not_there_is_left_out_never_by_its_id(order):
    gone = str(uuid.uuid4())
    said = shown("sale.order.remove_line", {"order_id": gone, "line_id": gone})
    assert said == {}


@HUB_DB
def test_a_record_the_person_may_not_read_is_left_out_never_by_its_id(order):
    """The read of another app runs as whoever asks: without Staff's permission, its member stays out of the card."""
    bea = setup("staff.member.create", {"first_name": "Bea", "last_name": "Ruiz"})
    allowed = ctx_for("hub_employee")
    denied = dataclasses.replace(allowed, permissions=allowed.permissions - {"staff.view"})
    arguments = {"order_id": str(order.id), "line_id": str(order.lines[0].id), "staff_id": str(bea.id)}
    assert shown("sale.order.set_line_staff", arguments, ctx=allowed)["staff_id"] == "Bea Ruiz"  # positive control
    said = shown("sale.order.set_line_staff", arguments, ctx=denied)
    assert "staff_id" not in said
    assert not AN_ID.search(str(said))


@pytest.mark.django_db(databases=hubs.HUB_DATABASES)
def test_a_record_of_another_business_is_left_out(hub_a, hub_b):
    """Each business in its own database, as production: an id of A names nothing in B."""
    in_a, in_b = ctx_for(scope=Scope("host", hub_a.slug)), ctx_for(scope=Scope("host", hub_b.slug))
    with use_hub(hub_a):
        note = run("sale.quick_note.create", {"text": "No salt"}, in_a)
        assert shown("sale.quick_note.delete", {"id": str(note.id)}, ctx=in_a)["id"] == "No salt"  # positive control
    with use_hub(hub_b):
        assert shown("sale.quick_note.delete", {"id": str(note.id)}, ctx=in_b) == {}


# ── The read that names them ──────────────────────────────────────────────────────────────────────────────────────────


@HUB_DB
def test_the_read_needs_the_right_to_see_sales():
    note = run("sale.quick_note.create", {"text": "No salt"})
    # Everything but this right, so it is this one the read asks for.
    everything = ctx_for()
    without = dataclasses.replace(everything, permissions=everything.permissions - {"sale.view_sale"})
    with pytest.raises(PermissionDenied):
        run("sale.record.get", {"quick_note_id": str(note.id)}, without)


@pytest.mark.parametrize("data", [{}, {"quick_note_id": str(uuid.uuid4()), "order_id": str(uuid.uuid4())}])
def test_the_read_takes_one_record(data):
    with pytest.raises(ValidationError):
        get("sale.record.get").input.model_validate(data)


@HUB_DB
def test_the_read_says_not_found_for_a_retired_record():
    note = run("sale.quick_note.create", {"text": "No salt"})
    QuickNote.objects.filter(pk=note.id).update(is_deleted=True)
    with pytest.raises(NotFound):
        run("sale.record.get", {"quick_note_id": str(note.id)})


@HUB_DB
def test_the_read_says_not_found_for_a_voided_line(order):
    line = order.lines[0].id
    OrderLine.objects.filter(pk=line).update(removed_at=timezone.now())
    with pytest.raises(NotFound):
        run("sale.record.get", {"line_id": str(line)})


@HUB_DB
@pytest.mark.parametrize(("language", "said"), [("en", "Refund of sale {}"), ("es", "Devolución de la venta {}")])
def test_the_read_says_a_refund_by_the_sale_it_gives_back(sale, language, said):
    """A refund has no number of its own: «Sales» lists it under its sale (SALE-F31, SALE-F32). Services' card names by it
    the refund that gives back a voucher's sessions (hub#756)."""
    refund = run(
        "sale.sale.refund",
        {"sale_id": str(sale.id), "reason": "Broken", "allocations": [{"payment_id": str(sale.payments[0].id), "amount": 100}]},
    )
    named = run("sale.record.get", {"refund_id": str(refund.refund_id)}, ctx_for(language=language))
    assert named.name == said.format(sale.number)


@HUB_DB
def test_the_read_says_not_found_for_a_refund_that_is_not_there(sale):
    """The id of a sale is no refund: the card of a void asks for the sale."""
    for missing in (str(uuid.uuid4()), str(sale.id)):
        with pytest.raises(NotFound) as caught:
            run("sale.record.get", {"refund_id": missing})
        assert caught.value.code == "sale.refund_not_found"


@HUB_DB
def test_the_read_names_the_category_of_a_line_by_its_name_in_inventory():
    """A line keeps the product's first category by its id: a report groups the lines by that category's name."""
    category = setup("inventory.category.create", {"name": "Coffees"})
    assert run("sale.record.get", {"category_id": str(category.id)}).name == "Coffees"
    with pytest.raises(NotFound):
        run("sale.record.get", {"category_id": str(uuid.uuid4())})


def test_the_read_is_no_tool_of_the_assistant():
    assert assistant.tools.is_tool(get("sale.record.get")) is False


def test_an_input_the_read_does_not_take_is_refused():
    with pytest.raises((ValidationError, InvalidPayload)):
        get("sale.record.get").input.model_validate({"nothing": str(uuid.uuid4())})


# ── The closed lists ──────────────────────────────────────────────────────────────────────────────────────────────────


@pytest.mark.parametrize(
    ("language", "value", "word"),
    [
        ("en", "dine_in", "Dine in"),
        ("en", "takeaway", "Takeaway"),
        ("en", "delivery", "Delivery"),
        ("es", "dine_in", "En sala"),
        ("es", "takeaway", "Para llevar"),
        ("es", "delivery", "A domicilio"),
    ],
)
@HUB_DB
def test_the_order_type_of_a_round_is_said_as_the_kitchen_says_it(order, language, value, word):
    said = shown("sale.order.fire", {"order_id": str(order.id), "channel": value}, language)
    assert said["channel"] == word


@pytest.mark.parametrize(
    ("language", "word"),
    [("en", "EU VAT number"), ("es", "NIF-IVA de la UE")],
)
@pytest.mark.parametrize("write", ["sale.sale.complete", "sale.sale.complete_over_limit"])
def test_the_kind_of_a_foreign_customers_document_is_said_in_words(write, language, word):
    said = shown(write, {"customer_id_type": "02"}, language)
    assert said["customer_id_type"] == word


def test_every_kind_of_document_a_charge_takes_has_its_word():
    assert tuple(ForeignIdType.values) == ID_TYPES
    assert get("sale.sale.complete").input.model_json_schema()["properties"]["customer_id_type"]["enum"] == [
        "",
        *ID_TYPES,
    ]


@HUB_DB
def test_the_lines_of_a_sale_are_said_by_their_product_and_who_serves_it(shampoo):
    """A line with two records the card names is said by both and its quantity, never «1 item»."""
    bea = setup("staff.member.create", {"first_name": "Bea", "last_name": "Ruiz"})
    lines = [{"product_id": str(shampoo.id), "staff_id": str(bea.id), "quantity": "2"}]
    said = fields_of("sale.sale.complete", {"idempotency_key": KEY, "lines": lines})["lines"]
    assert (said["value"], said.get(NAMED)) == (["Shampoo · Bea Ruiz · 2"], True)
