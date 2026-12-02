"""Moving a file to the top of the business's files: the card said «Mover en Archivos: Facturas/marzo.pdf», without where
it goes, since the write takes the top as an empty folder or none at all. It says it as the «Move to…» dialog of Files
names the top folder: «Mover a: Archivos» (BASE-F75)."""

import pytest
from live.context import OperationContext
from live.operations import get

from base import assistant
from base.tenancy.tests.business import HUB_DB, A, in_business_a

__all__ = ["in_business_a"]

pytestmark = HUB_DB

MOVE = "base.file.move"
FILES = frozenset({"base.view_home", "base.upload_files", "base.delete_files"})


def drawn(arguments: dict, language: str = "es") -> list[tuple]:
    ctx = OperationContext(scope=A, actor="ana", permissions=FILES, language=language)
    card = assistant.cards.card(get(MOVE), arguments, language, ctx)
    return [(field["name"], field["label"], field["kind"], field["value"]) for field in card["fields"]]


@pytest.mark.parametrize("sent", [{"to": ""}, {}], ids=["empty", "not sent"])
@pytest.mark.parametrize(
    ("language", "path", "to"),
    [("es", "Archivo o carpeta", ("Mover a", "Archivos")), ("en", "File or folder", ("Move to", "Files"))],
)
def test_a_move_to_the_top_says_where_it_goes(sent, language, path, to):
    assert drawn({"path": "Facturas/marzo.pdf", **sent}, language) == [
        ("path", path, "text", "Facturas/marzo.pdf"),
        ("to", to[0], "text", to[1]),
    ]


def test_a_move_into_a_folder_says_the_folder_as_sent():
    assert drawn({"path": "marzo.pdf", "to": "Facturas"}) == [
        ("path", "Archivo o carpeta", "text", "marzo.pdf"),
        ("to", "Mover a", "text", "Facturas"),
    ]
