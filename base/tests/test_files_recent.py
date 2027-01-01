"""The newest files of every folder of the business, and the ones whose name holds a text (``base.file.recent``).

A picker of files already kept in Files reads them: the newest first, from every folder of the business's own files
(never the folders the apps keep), and a search of the name that ignores capitals and accents. Businesses A and B
each have their own database, as production does.
"""

import datetime as dt

import pytest
from django.core.files.base import ContentFile
from django.core.files.storage import storages
from live.assistant import asks_of
from live.context import OperationContext
from live.errors import PermissionDenied
from live.operations import get

from base.operation_description import description_of
from base.files.listing import MOST_RECENT, newest
from base.files.store import Stored
from base.models import Hub
from base.storage import hub_prefix
from base.tenancy.context import use_hub
from base.tenancy.tests.business import HOST, HUB_DB, A, B, in_business_a

__all__ = ["in_business_a"]

VIEW = "base.view_files"
PDF = b"%PDF-1.7\n" + b"x" * 64


def at(day: int, hour: int = 12) -> dt.datetime:
    return dt.datetime(2026, 3, day, hour, tzinfo=dt.UTC)


def names(found: list[dict]) -> list[str]:
    return [item["path"] for item in found]


# ── What is found ────────────────────────────────────────────────────────────────────────────────────────────


def test_the_newest_come_first_from_every_folder_with_their_whole_path():
    found = newest(
        [
            Stored("old.pdf", 10, at(1)),
            Stored("Facturas/2026/makro.pdf", 20, at(9)),
            Stored("Facturas/marzo.jpg", 30, at(5)),
        ]
    )
    assert found == [
        {
            "path": "Facturas/2026/makro.pdf",
            "name": "makro.pdf",
            "size": 20,
            "modified": at(9),
            "content_type": "application/pdf",
        },
        {
            "path": "Facturas/marzo.jpg",
            "name": "marzo.jpg",
            "size": 30,
            "modified": at(5),
            "content_type": "image/jpeg",
        },
        {
            "path": "old.pdf",
            "name": "old.pdf",
            "size": 10,
            "modified": at(1),
            "content_type": "application/pdf",
        },
    ]


def test_a_file_without_a_time_goes_last_and_a_tie_goes_by_name():
    found = newest(
        [
            Stored("undated-b.pdf", 1, None),
            Stored("Zeta.pdf", 1, at(3)),
            Stored("undated-A.pdf", 1, None),
            Stored("alpha.pdf", 1, at(3)),
            Stored("newest.pdf", 1, at(4)),
        ]
    )
    assert names(found) == ["newest.pdf", "alpha.pdf", "Zeta.pdf", "undated-A.pdf", "undated-b.pdf"]


def test_at_most_the_newest_fifty_are_given():
    stored = [Stored(f"day-{index:03}.pdf", 1, at(1) + dt.timedelta(hours=index)) for index in range(MOST_RECENT + 10)]
    found = newest(reversed(stored))
    assert MOST_RECENT == 50
    assert names(found) == [f"day-{index:03}.pdf" for index in range(MOST_RECENT + 9, 9, -1)]


@pytest.mark.parametrize(
    ("search", "expected"),
    [
        ("MAKRO", ["Facturas/Makro marzo.pdf"]),
        ("cafe", ["Proveedores/Café del Sur.xlsx"]),
        ("  CAFÉ  ", ["Proveedores/Café del Sur.xlsx"]),
        ("marzo", ["Facturas/Makro marzo.pdf"]),
        ("", ["Facturas/Makro marzo.pdf", "Proveedores/Café del Sur.xlsx", "notes.txt"]),
        ("nothing like it", []),
    ],
)
def test_the_search_finds_the_name_whatever_its_capitals_or_accents(search, expected):
    stored = [
        Stored("notes.txt", 1, at(1)),
        Stored("Proveedores/Café del Sur.xlsx", 1, at(2)),
        Stored("Facturas/Makro marzo.pdf", 1, at(3)),
    ]
    assert names(newest(stored, search)) == expected


def test_the_search_reads_the_name_not_the_folders_it_is_in():
    stored = [Stored("Facturas/ticket.pdf", 1, at(1)), Stored("facturas-2025.pdf", 1, at(2))]
    assert names(newest(stored, "facturas")) == ["facturas-2025.pdf"]


@pytest.mark.parametrize(
    "key",
    [
        ".keep",
        "Facturas/.keep",
        "Facturas/.KEEP",
        "Facturas//marzo.pdf",
        "../marzo.pdf",
        "Facturas/../marzo.pdf",
        "Facturas\\marzo.pdf",
        "Facturas/mar\x07zo.pdf",
        "Bad\x00folder/marzo.pdf",
    ],
)
def test_what_the_manager_would_not_have_written_is_never_given(key):
    assert newest([Stored(key, 1, at(1)), Stored("Facturas/kept.pdf", 1, at(2))]) == newest(
        [Stored("Facturas/kept.pdf", 1, at(2))]
    )


# ── The operation ────────────────────────────────────────────────────────────────────────────────────────────


@pytest.fixture(autouse=True)
def store(settings):
    settings.STORAGES = {**settings.STORAGES, "hub_files": {"BACKEND": "django.core.files.storage.InMemoryStorage"}}
    return storages["hub_files"]


def ctx(*permissions, scope=A, language="en"):
    return OperationContext(scope=scope, actor="ana", permissions=frozenset(permissions or (VIEW,)), language=language)


def run(context=None, /, **data):
    op = get("base.file.recent")
    return op(context or ctx(), op.input.model_validate(data)).model_dump(mode="json")


def prefix(slug: str) -> str:
    return hub_prefix(Hub.objects.get(slug=slug).id)


def put(store, slug, key, content=PDF):
    store.save(f"{prefix(slug)}/{key}", ContentFile(content))


def test_whoever_sees_the_files_finds_them_and_the_assistant_and_integrations_too():
    op = get("base.file.recent")
    assert (op.kind, op.permission, op.expose_api) == ("query", VIEW, True)
    assert description_of(op)
    assert {language: len(asks) >= 2 for language, asks in asks_of(op).items()} == {"en": True, "es": True}


@HUB_DB
def test_it_gives_the_files_of_the_hub_that_asks_only(store, hub_b):
    put(store, A.key, "files/Facturas/2026/makro.pdf")
    put(store, B.key, "files/Secreto/nominas.pdf")

    [found] = run()["files"]

    # No preview code: the assistant would read it as a code, and the picker draws the icon from the type.
    assert {key: value for key, value in found.items() if key != "modified"} == {
        "path": "Facturas/2026/makro.pdf",
        "name": "makro.pdf",
        "size": len(PDF),
        "content_type": "application/pdf",
    }
    assert found["modified"]
    with use_hub(hub_b):
        assert [item["path"] for item in run(ctx(scope=B))["files"]] == ["Secreto/nominas.pdf"]


@HUB_DB
def test_what_the_apps_keep_beside_the_files_is_never_given(store):
    put(store, A.key, "website/img/hero.jpg")
    put(store, A.key, "avatars/ana.png")
    put(store, A.key, "files/Facturas/marzo.pdf")
    put(store, A.key, "files/Facturas/.keep", b"")

    assert [item["path"] for item in run()["files"]] == ["Facturas/marzo.pdf"]


@HUB_DB
def test_the_search_reaches_every_folder(store):
    put(store, A.key, "files/Facturas/2026/Makro marzo.pdf")
    put(store, A.key, "files/Proveedores/makro-tarifa.xlsx")
    put(store, A.key, "files/notes.txt")

    found = run(ctx(language="es"), search="MAKRO")["files"]

    assert sorted(item["path"] for item in found) == ["Facturas/2026/Makro marzo.pdf", "Proveedores/makro-tarifa.xlsx"]


@HUB_DB
def test_who_may_not_see_the_files_finds_none(store):
    put(store, A.key, "files/marzo.pdf")
    with pytest.raises(PermissionDenied):
        run(ctx("base.upload_files"))


@HUB_DB
def test_an_employee_finds_them_over_http(client, make_user, store):
    put(store, A.key, "files/Facturas/makro.pdf")
    client.force_login(make_user("eva", host=A.key, role="hub_employee"))

    response = client.get("/api/files/recent", {"search": "makro"}, HTTP_HOST=f"{HOST}:8000")

    assert response.status_code == 200
    assert [item["path"] for item in response.json()["files"]] == ["Facturas/makro.pdf"]


@HUB_DB
def test_without_a_session_nothing_is_found(client, store):
    put(store, A.key, "files/marzo.pdf")
    assert client.get("/api/files/recent", HTTP_HOST=f"{HOST}:8000").status_code == 401
