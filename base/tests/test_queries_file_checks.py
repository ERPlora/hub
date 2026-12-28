"""What Files would refuse after the person's yes draws no card (BASE-F97): the assistant asked to confirm an upload to a
folder that was never there, it failed, and the person had to confirm it again once the folder was made. Each write of
Files checks its paths and its new name before its card, and the model hears why."""

import base64
import json

import pytest
from django.core.files.storage import storages
from live import assistant as shared
from live.operations import get, registry

from base import assistant
from base.models import Hub, Membership
from base.storage import hub_prefix
from base.tenancy.tests.business import HUB_DB, A, in_business_a
from base.tests.assistant_context import asked, said_yes, turn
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


def test_an_upload_to_a_folder_that_is_not_there_draws_no_card_and_the_model_hears_which_folder(owner):
    calls = [upload("ZZP Contratos", "c1"), upload("ZZP Contratos", "c2")]

    plan = turn(owner, conversation(*calls), calls)

    assert plan["confirm"] is None
    assert plan["executed"] == []
    assert heard(plan) == ["base.file_folder_missing"] * 2
    assert "«ZZP Contratos»" in json.loads(plan["append"][0]["content"])["error"]["message"]


def test_the_folder_made_and_the_upload_to_it_asked_together_take_one_yes_each(owner, store):
    calls = [call("base.file.create_folder", "c1", parent="", name="ZZP Contratos"), upload("ZZP Contratos", "c2")]
    messages, pending, ran = conversation(*calls), calls, []

    for operation in ("base.file.create_folder", "base.file.upload"):
        drawn = turn(owner, messages, pending)
        assert drawn["confirm"]["operation"] == operation
        done = said_yes(owner, messages, drawn)
        ran += [(row["name"], row["outcome"]) for row in done["executed"]]
        pending = done["pending"]

    assert ran == [("base.file.create_folder", "ok"), ("base.file.upload", "ok")]
    assert store.exists(f"{hub_prefix(Hub.objects.get(slug=A.key).id)}/files/ZZP Contratos/contrato.pdf")


@pytest.mark.parametrize(
    ("name", "arguments", "code"),
    [
        ("base.file.create_folder", {"parent": "Legal", "name": "2026"}, "base.file_folder_missing"),
        ("base.file.create_folder", {"parent": "", "name": "Facturas"}, "base.file_exists"),
        ("base.file.rename", {"path": "abril.pdf", "name": "mayo.pdf"}, "base.file_missing"),
        ("base.file.rename", {"path": "Facturas", "name": "Contratos"}, "base.file_exists"),
        ("base.file.move", {"path": "abril.pdf", "to": "Facturas"}, "base.file_missing"),
        ("base.file.move", {"path": "marzo.pdf", "to": "Legal"}, "base.file_folder_missing"),
        ("base.file.move", {"path": "marzo.pdf", "to": "Facturas"}, "base.file_exists"),
        ("base.file.move", {"path": "marzo.pdf"}, "base.file_already_there"),
        ("base.file.delete", {"path": "Facturas/2025"}, "base.file_missing"),
    ],
)
def test_what_files_would_refuse_after_the_yes_draws_no_card(owner, kept, name, arguments, code):
    asked_for = call(name, **arguments)

    plan = turn(owner, conversation(asked_for), [asked_for])

    assert plan["confirm"] is None
    assert heard(plan) == [code]


@pytest.mark.parametrize(
    ("name", "arguments"),
    [
        ("base.file.upload", {"folder": "", "name": "contrato.pdf", "content_base64": "contrato.pdf"}),
        ("base.file.upload", {"folder": "Facturas", "name": "marzo.pdf", "content_base64": "contrato.pdf"}),
        ("base.file.create_folder", {"parent": "Facturas", "name": "2026"}),
        ("base.file.rename", {"path": "marzo.pdf", "name": "abril.pdf"}),
        ("base.file.move", {"path": "marzo.pdf", "to": "Contratos"}),
        ("base.file.delete", {"path": "Facturas"}),
    ],
)
def test_what_files_would_do_draws_its_card_and_changes_nothing_yet(owner, kept, name, arguments):
    before = files_of(owner)
    asked_for = call(name, **arguments)

    plan = turn(owner, conversation(asked_for), [asked_for])

    assert plan["confirm"]["operation"] == name
    assert plan["append"] == []
    assert files_of(owner) == before


def files_of(owner) -> tuple[list, list]:
    listed = get("base.file.list")
    top = listed(owner, listed.input())
    return [folder.path for folder in top.folders], [file.path for file in top.files]


def test_every_path_a_write_of_files_takes_is_checked_before_its_card():
    """A new write of Files whose path nobody looks up before the yes fails here."""
    unchecked = {}
    for op in registry.values():
        if op.kind != "command" or not op.name.startswith("base.file."):
            continue
        declared = assistant.cards.check_of(op)
        reads = [declared] if isinstance(declared, str) else list(declared or ())
        looked_up = {name for read in reads for name in registry[read].input.model_fields}
        if missing := PATHS & set(op.input.model_fields) - looked_up:
            unchecked[op.name] = missing
    assert unchecked == {}
