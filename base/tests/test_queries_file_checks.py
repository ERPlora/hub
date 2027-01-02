"""What Files would refuse after the person's yes draws no card (BASE-F97): the assistant asked to confirm an upload to a
folder that was never there, it failed, and the person had to confirm it again once the folder was made. Each write of
Files checks its paths and its new name before its card, and the model hears why."""

import base64
import json

import pytest
from django.core.files.storage import storages
from live import assistant as shared
from live.operations import get, registry

from base import cards
from base.models import Membership
from base.tenancy.tests.business import HUB_DB, in_business_a
from base.tests.assistant_context import asked
from base.tests.test_services_data import person

__all__ = ["in_business_a"]

pytestmark = HUB_DB

PDF = b"%PDF-1.7\n" + b"contrato" * 16
#: The data of a write of Files that say where something is, or goes.
PATHS = {"folder", "parent", "path", "to"}


@pytest.fixture(autouse=True)
def store(settings):
    settings.STORAGES = {**settings.STORAGES, "hub_files": {"BACKEND": "django.core.files.storage.InMemoryStorage"}}
    return storages["hub_files"]


@pytest.fixture
def owner():
    return person(Membership.Role.OWNER)


def run(owner, name: str, /, **data) -> None:
    op = get(name)
    op(owner, op.input(**data))


@pytest.fixture
def kept(owner):
    """The folders «Facturas» and «Contratos», and «marzo.pdf» at the top and in «Facturas»."""
    for folder in ("Facturas", "Contratos"):
        run(owner, "base.file.create_folder", parent="", name=folder)
    for folder in ("", "Facturas"):
        run(owner, "base.file.upload", folder=folder, name="marzo.pdf", content_base64=base64.b64encode(PDF).decode())


def call(name: str, call_id: str = "c1", /, **arguments) -> dict:
    return {"call_id": call_id, "name": shared.tool_name(name), "arguments": json.dumps(arguments)}


def upload(folder: str, call_id: str = "c1") -> dict:
    return call("base.file.upload", call_id, folder=folder, name="contrato.pdf", content_base64="contrato.pdf")


def conversation(*calls: dict) -> list[dict]:
    attached = {
        "type": "input_file",
        "filename": "contrato.pdf",
        "mime_type": "application/pdf",
        "data": base64.b64encode(PDF).decode(),
    }
    said = {"type": "text", "text": "Guarda este PDF en la carpeta «ZZP Contratos»"}
    return [{"role": "user", "content": [said, attached]}, asked(*calls)]


def heard(plan: dict) -> list[str]:
    """The code each call that drew no card was answered with, as the model reads it."""
    return [json.loads(message["content"])["error"]["code"] for message in plan["append"]]


def test_every_path_a_write_of_files_takes_is_checked_before_its_card():
    """A new write of Files whose path nobody looks up before the yes fails here."""
    unchecked = {}
    for op in registry.values():
        if op.kind != "command" or not op.name.startswith("base.file."):
            continue
        declared = cards.check_of(op)
        reads = [declared] if isinstance(declared, str) else list(declared or ())
        looked_up = {name for read in reads for name in registry[read].input.model_fields}
        if missing := PATHS & set(op.input.model_fields) - looked_up:
            unchecked[op.name] = missing
    assert unchecked == {}
