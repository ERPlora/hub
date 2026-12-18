"""Every QR the Hub shares is printed by the platform's QR piece (BASE-F141): an app gives its cards through a read whose
output is ``QrCardsOut``, and ``base.qr_card.*`` lays them out on the page and in the PDF and sends them to the receipt
printer; the image to download is ``base.qr``'s ``qr_file``. Before, Online orders laid out its own page and PDF of the
tables' QR with ``base.qr``'s raw drawing (``qr_image``) and ordered Printing's ``qr_card`` paper itself, and a fix in
one never reached the other QR. This guard reads every app's production Python for either, and there may be none. Its
twin over the frontends is base/frontend/qr-through-the-piece.test.ts."""

import ast
import sys
from pathlib import Path

from live.operations import registry
from python_sources import HUB_DIR, production_sources

from base.schemas.qr_cards import QrCardsOut

PAPER = "qr_card"
RAW_DRAWING = "qr_image"


def _text(node: ast.AST | None) -> str | None:
    return node.value if isinstance(node, ast.Constant) and isinstance(node.value, str) else None


def _own_qr(node: ast.AST) -> bool:
    if isinstance(node, ast.ImportFrom):
        return node.module == "base.qr" and any(alias.name == RAW_DRAWING for alias in node.names)
    if isinstance(node, ast.Attribute):
        return node.attr in (RAW_DRAWING, PAPER.upper())
    if isinstance(node, ast.Dict):
        return any(_text(key) == "document_type" and _text(value) == PAPER for key, value in zip(node.keys, node.values, strict=True))
    if isinstance(node, ast.keyword):
        return node.arg == "document_type" and _text(node.value) == PAPER
    return False


def own_qr_lines(source: str) -> list[int]:
    """The lines of ``source`` that lay out a QR with the raw drawing or order Printing's QR card paper by themselves."""
    return sorted({node.lineno for node in ast.walk(ast.parse(source)) if _own_qr(node)})


def test_counts_a_page_of_its_own_and_an_order_of_the_paper_and_nothing_else():
    own = "\n".join(
        [
            "from base.qr import public_url, qr_image",
            "image = qr.qr_image(url, 'png')",
            "job = {'kind': 'document', 'document_type': 'qr_card', 'qr_data': url}",
            "call(ctx, 'printing.job.create', JobIn(document_type='qr_card'))",
            "paper = PrintJob.DocumentType.QR_CARD",
        ]
    )
    assert own_qr_lines(own) == [1, 2, 3, 4, 5]
    piece = "\n".join(
        [
            "from base.qr import QR_OPENAPI, QrFileIn, QrOut, qr_file, served",
            "from base.queries.qr_cards import cards_file, cards_page",
            "from base.services.qr_cards import send_cards",
            "DOCUMENT_TYPES = ('receipt', 'qr_card')",
            "QR_CARD = 'qr_card'",
            "job = {'document_type': 'receipt'}",
        ]
    )
    assert own_qr_lines(piece) == []


def test_no_app_lays_out_or_prints_a_qr_on_its_own():
    found = [
        f"{path}:{line}"
        for path, text in production_sources()
        if path.parts[0] == "apps"
        for line in own_qr_lines(text)
    ]
    assert found == [], "give the cards by a read with output=QrCardsOut and open them in the QR window (BASE-F141)"


def test_the_scan_reads_the_apps_that_give_qr_cards():
    sources = {
        Path(sys.modules[op.fn.__module__].__file__).relative_to(HUB_DIR).as_posix()
        for op in registry.values()
        if op.output is QrCardsOut and op.name.split(".")[0] != "base"
    }
    scanned = {str(path) for path, _ in production_sources()}
    assert len(sources) >= 4, "no app gives QR cards: the scan is blind"
    assert sources <= scanned
