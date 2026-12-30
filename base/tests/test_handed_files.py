"""A file a read hands the person in the assistant's chat (the CSV of an export): the turn gives the panel the whole file,
as the screen's export button saves it, and the model hears its name, never its content.

Asked «Sácame la carta entera en un CSV», the model read ``inventory.product.export``, pasted the CSV into its answer and
said it had exported «inventario-productos.csv»: the chat had no file to give. The customers came the same way.
"""

import base64
import dataclasses
import datetime as dt
import json

import pytest
from django.utils import translation
from live import assistant as shared
from live.operations import get, registry
from ninja import Field, Schema

from apps.attendance.models import Record
from apps.customer.models import Customer
from apps.inventory.models import Product
from apps.staff.models import Member
from base.assistant import handed_files
from base.models import Membership
from base.schemas.assistant import A_HANDED_FILE
from base.tenancy.tests.business import HUB_DB, in_business_a
from base.tests.assistant_context import told_in
from base.tests.test_services_data import person

__all__ = ["in_business_a"]

pytestmark = HUB_DB

BOM = "﻿"
#: What tells the model that a file is not made in the chat.
OFF_THE_CHAT = ("never in the chat", "not in the chat", "never from the chat", "not from the chat", "only on that screen")


@pytest.fixture
def owner():
    with translation.override("es"):
        yield person(Membership.Role.OWNER)


@pytest.fixture
def menu():
    Product.objects.create(name="Caña", sku="BEB-01", price=220)
    Product.objects.create(name="Croquetas", sku="TAP-01", price=750)


@pytest.fixture
def lucia():
    Customer.objects.create(name="Lucía Pérez", email="lucia@example.com", phone="600111222")


def asked(name: str, **arguments) -> tuple[list[dict], dict]:
    call = {"call_id": "c1", "name": shared.tool_name(name), "arguments": json.dumps(arguments)}
    function = {"name": call["name"], "arguments": call["arguments"]}
    asking = {"role": "assistant", "content": "", "tool_calls": [{"id": "c1", "type": "function", "function": function}]}
    return [{"role": "user", "content": "Sácame la carta entera en un CSV"}, asking], call


def turn(ctx, name: str, **arguments) -> dict:
    messages, call = asked(name, **arguments)
    op = get("base.assistant.turn")
    return op(ctx, op.input.model_validate({"messages": messages, "pending": [call]})).model_dump(mode="json")


def in_base64(text: str) -> str:
    """``text`` as the panel gets every file: in base64, in UTF-8."""
    return base64.b64encode(text.encode("utf-8")).decode("ascii")


def text_of(file: dict) -> str:
    return base64.b64decode(file["content"], validate=True).decode("utf-8")


def button(ctx, name: str, **search) -> dict:
    """What the screen's export button receives for the same search: the file it saves."""
    op = get(name)
    return op(ctx, op.input.model_validate(search)).model_dump()


def test_the_menu_exported_in_the_chat_is_the_file_of_the_products_button(owner, menu):
    plan = turn(owner, "inventory.product.export")

    [ran] = plan["executed"]
    assert (ran["name"], ran["outcome"]) == ("inventory.product.export", "ok")
    saved = button(owner, "inventory.product.export")
    assert ran["file"] == {
        "filename": "inventario-productos.csv",
        "content_type": "text/csv",
        "content": in_base64(saved["content"]),
    }
    assert text_of(ran["file"]).startswith(BOM)
    assert "Croquetas" in text_of(ran["file"])


def test_the_model_hears_the_files_name_never_its_content_in_this_round_or_the_next(owner, menu):
    plan = turn(owner, "inventory.product.export")

    [result] = plan["append"]
    told = told_in(result)
    assert {key: value for key, value in told.items() if key != "handed"} == {
        "filename": "inventario-productos.csv",
        "content_type": "text/csv",
    }
    assert told["handed"]
    # The panel sends the whole conversation back with each question, the tool's result with it.
    assert "Croquetas" not in json.dumps(plan["messages"])
    assert "Croquetas" not in json.dumps(plan["append"])


def test_the_customers_exported_in_the_chat_are_the_file_of_the_customers_button(owner, lucia):
    plan = turn(owner, "customer.customer.export")

    [ran] = plan["executed"]
    saved = button(owner, "customer.customer.export")
    # The button saves the CSV with the mark Excel needs to read it as UTF-8 («Lucía», not «LucÃ­a»).
    assert ran["file"] == {"filename": "clientes.csv", "content_type": "text/csv", "content": in_base64(BOM + saved["csv"])}
    assert "lucia@example.com" in text_of(ran["file"])
    told = json.loads(plan["append"][0]["content"])
    assert (told["filename"], told["rows"]) == ("clientes.csv", 1)
    assert "lucia@example.com" not in json.dumps(plan["messages"])


@pytest.fixture
def anas_day():
    ana = Member.objects.create(first_name="Ana", last_name="López")
    clock_in = dt.datetime(2026, 10, 5, 7, 0, tzinfo=dt.UTC)
    Record.objects.create(
        member=ana,
        clock_in_at=clock_in,
        clock_out_at=clock_in + dt.timedelta(hours=8),
        status="closed",
        work_date=clock_in.date(),
    )


def test_the_working_days_exported_in_the_chat_are_the_file_of_the_records_button(owner, anas_day):
    """Asked «Sácame en un fichero los fichajes de todo el equipo de este mes», the model pasted the days into its answer
    and said it could not attach the file."""
    month = {"date_from": "2026-10-01", "date_to": "2026-10-31"}
    plan = turn(owner, "attendance.record.export", **month)

    [ran] = plan["executed"]
    assert (ran["name"], ran["outcome"]) == ("attendance.record.export", "ok")
    saved = button(owner, "attendance.record.export", **month)
    assert ran["file"] == {
        "filename": "control-horario-2026-10.csv",
        "content_type": "text/csv",
        "content": in_base64(BOM + saved["csv"]),
    }
    assert "Ana López" in text_of(ran["file"])
    told = json.loads(plan["append"][0]["content"])
    assert (told["filename"], told["rows"]) == ("control-horario-2026-10.csv", 1)
    # In the conversation as the panel sends it back, «López» unescaped.
    assert "Ana López" not in json.dumps(plan["messages"], ensure_ascii=False)
    assert "Ana López" not in json.dumps(plan["append"], ensure_ascii=False)


def test_a_read_that_hands_no_file_is_told_whole_and_hands_nothing(owner, menu):
    plan = turn(owner, "inventory.product.list")

    [ran] = plan["executed"]
    assert ran["file"] is None
    assert "Croquetas" in plan["append"][0]["content"]


def test_an_export_the_person_may_not_run_hands_no_file(lucia):
    with translation.override("es"):
        employee = person(Membership.Role.EMPLOYEE, username="leo")
        plan = turn(employee, "customer.customer.export")

    [ran] = plan["executed"]
    assert (ran["outcome"], ran["file"]) == ("refused", None)


def test_an_export_its_read_refuses_hands_no_file_and_the_model_hears_why(owner, menu):
    plan = turn(owner, "inventory.product.export", status="nope")

    [ran] = plan["executed"]
    assert (ran["outcome"], ran["code"], ran["file"]) == ("error", "invalid_payload", None)
    assert json.loads(plan["append"][0]["content"])["error"]["fields"]["status"]


def hands_a_file(op) -> bool:
    return A_HANDED_FILE in [field.json_schema_extra for field in getattr(op.output, "model_fields", {}).values()]


def test_no_read_that_hands_a_file_in_the_chat_tells_the_model_the_file_is_not_made_in_the_chat():
    """Asked «Sácame la carta entera en un CSV», the model answered «No puedo sacar el CSV desde el chat» and sent the
    person to Settings › Data and backups: the products' export said, of the template made on that screen, «It is made
    only on that screen, never in the chat», and the model took it for the CSV the read hands in the chat."""
    handing = {name: op for name, op in registry.items() if hands_a_file(op)}
    assert {"inventory.product.export", "customer.customer.export", "attendance.record.export"} <= handing.keys()

    told_off = [name for name, op in handing.items() if any(words in shared.description(op) for words in OFF_THE_CHAT)]

    assert told_off == []


class KeptFileOut(Schema):
    """A file a read brings as it was kept, as the Chat brings the one a customer sent."""

    filename: str = Field(description="The file's name.")
    content_type: str = Field(description="Its type.")
    content_base64: str = Field(description="Its content, in base64.", json_schema_extra=A_HANDED_FILE)


#: A CSV saved by Excel in Spanish: Windows-1252 and no mark (as hub#4372 met one in Files).
EXCEL_CSV = "Nombre;Teléfono\nRaúl Peña;600111222\n".encode("cp1252")
UTF8_CSV = "Nombre;Teléfono\nLucía Muñoz;600333444\n".encode()
NOTE = "Abrimos de 9 a 14 h. Cañas a 2 €.\n".encode()


@pytest.mark.parametrize(
    ("filename", "content_type", "content"),
    [("raul.csv", "text/csv", EXCEL_CSV), ("lucia.csv", "text/csv", UTF8_CSV), ("horario.txt", "text/plain", NOTE)],
    ids=["excel-csv", "utf8-csv", "txt"],
)
def test_a_text_file_a_read_brings_in_base64_reaches_the_panel_byte_for_byte(
    owner, monkeypatch, filename, content_type, content
):
    """Asked for the CSV a customer sent through the website's chat, the person downloaded a long string of letters:
    the file's base64, with the mark of a CSV in front, never the customer's file."""
    kept = {"filename": filename, "content_type": content_type, "content_base64": base64.b64encode(content).decode()}
    bringing = dataclasses.replace(get("inventory.product.export"), output=KeptFileOut, fn=lambda ctx, data: kept)
    monkeypatch.setitem(registry, bringing.name, bringing)

    plan = turn(owner, bringing.name)

    [ran] = plan["executed"]
    assert ran["file"] == {"filename": filename, "content_type": content_type, "content": kept["content_base64"]}
    assert base64.b64decode(ran["file"]["content"]) == content
    assert kept["content_base64"] not in json.dumps(plan["append"]) + json.dumps(plan["messages"])


def test_every_read_that_hands_a_file_in_base64_names_its_datum_so():
    """The panel gets every file in base64: a datum in base64 under another name would come encoded twice, and a text
    named so would come as letters that are no file."""
    handing = {name: op for name, op in registry.items() if hands_a_file(op)}
    assert {"invoice.invoice.pdf", "inventory.product.export"} <= handing.keys()

    misnamed = [
        name
        for name, op in handing.items()
        for datum, field in op.output.model_fields.items()
        if field.json_schema_extra == A_HANDED_FILE
        and ("base64" in (field.description or "").lower()) != (datum == handed_files.IN_BASE64)
    ]

    assert misnamed == []
