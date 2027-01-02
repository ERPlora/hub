"""A file a read hands the person in the assistant's chat (the CSV of an export): the turn gives the panel the whole file,
as the screen's export button saves it, and the model hears its name, never its content.

Asked «Sácame la carta entera en un CSV», the model read ``inventory.product.export``, pasted the CSV into its answer and
said it had exported «inventario-productos.csv»: the chat had no file to give. The customers came the same way.
"""

import base64
import json

import pytest
from django.utils import translation
from live import assistant as shared
from live.operations import get, registry

from apps.customer.models import Customer
from apps.inventory.models import Product
from base.models import Membership
from base.schemas.assistant import A_HANDED_FILE
from base.tenancy.tests.business import HUB_DB, in_business_a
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


def text_of(file: dict) -> str:
    return base64.b64decode(file["content"], validate=True).decode("utf-8")


def button(ctx, name: str, **search) -> dict:
    """What the screen's export button receives for the same search: the file it saves."""
    op = get(name)
    return op(ctx, op.input.model_validate(search)).model_dump()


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


NOTE = "Abrimos de 9 a 14 h. Cañas a 2 €.\n".encode()


