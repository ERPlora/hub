"""The documents and photos attached in the assistant's chat are kept in Files with ``base.file.upload``, its card and
the person's yes, as «Upload file» keeps them: the model names each file it was attached and the Hub gives the upload
that very file, never what the model writes."""

import base64
import json

import pytest
from django.core.files.storage import storages
from live import assistant as shared
from live.operations import get

from base.models import Hub, Membership
from base.schemas.assistant import AN_ATTACHED_FILE
from base.storage import hub_prefix
from base.tenancy.tests.business import HUB_DB, A, in_business_a
from base.tests.assistant_context import asked
from base.tests.test_services_data import person

__all__ = ["in_business_a"]

pytestmark = HUB_DB

FOLDER = "Facturas de proveedores"
DELIVERY = b"%PDF-1.7\n" + b"albaran" * 16
INVOICE = b"\xff\xd8\xff\xe0" + b"factura" * 16


def b64(content: bytes) -> str:
    return base64.b64encode(content).decode()


@pytest.fixture(autouse=True)
def store(settings):
    settings.STORAGES = {**settings.STORAGES, "hub_files": {"BACKEND": "django.core.files.storage.InMemoryStorage"}}
    return storages["hub_files"]


@pytest.fixture
def owner():
    context = person(Membership.Role.OWNER)
    get("base.file.create_folder")(context, get("base.file.create_folder").input(parent="", name=FOLDER))
    return context


def attaching() -> dict:
    pdf = {"type": "input_file", "filename": "albaran.pdf", "mime_type": "application/pdf", "data": b64(DELIVERY)}
    photo = {"type": "image_url", "image_url": {"url": f"data:image/jpeg;base64,{b64(INVOICE)}"}, "filename": "factura.jpg"}
    return {"role": "user", "content": [{"type": "text", "text": "te paso dos papeles del proveedor"}, pdf, photo]}


def keep(name: str, call_id: str) -> dict:
    arguments = {"folder": FOLDER, "name": name, "content_base64": name}
    return {"call_id": call_id, "name": shared.tool_name("base.file.upload"), "arguments": json.dumps(arguments)}


def kept(store, name: str) -> bytes:
    with store.open(f"{hub_prefix(Hub.objects.get(slug=A.key).id)}/files/{FOLDER}/{name}") as file:
        return file.read()


def conversation(*calls) -> list[dict]:
    # The files come in a message before the last one: the panel sends the whole conversation with each question.
    return [
        attaching(),
        {"role": "assistant", "content": "Ya los tengo. ¿Qué hago con ellos?"},
        {"role": "user", "content": f"guárdalos en la carpeta «{FOLDER}»"},
        asked(*calls),
    ]


def test_the_upload_takes_an_attached_file_by_its_name():
    field = get("base.file.upload").input.model_fields["content_base64"]

    assert field.json_schema_extra == AN_ATTACHED_FILE
