"""What the apps say a device of the hub does for them, before an entry on another device signs it out (BASE-F57).

Base asks every app that declares ``device_duties`` (the name of a query of its own), with the system's context on the
hub and only if the app is on (``answer_if_on``), and gathers their lines by device. An app that declares nothing is not
asked; one that fails says nothing, and the warning still names the device. Printing's own answer is tested in its app
(``apps/printing/tests/test_device_duties.py``).
"""

import logging
from types import SimpleNamespace
from uuid import UUID

from base import device_duties

TABLET = UUID("01a2239a-e766-77a5-aaff-67800b2145ba")
TILL = UUID("01a2239a-e766-77a5-aaff-67800b2145bb")


def declaring(*names):
    """The apps installed: one declaring each of ``names`` (``None``: an app that declares nothing)."""
    return lambda: [SimpleNamespace(label=f"app{n}", device_duties=name) for n, name in enumerate(names)]


def answering(lines: dict, asked: list):
    """``answer_if_on`` as the apps would answer: ``lines`` by query name (``None``: the app is off)."""

    def answer(ctx, name, data):
        asked.append((ctx.scope.key, ctx.actor, name, data))
        said = lines[name]
        if isinstance(said, Exception):
            raise said
        return None if said is None else SimpleNamespace(duties=[SimpleNamespace(device=d, text=t) for d, t in said])

    return answer


def test_each_app_that_declares_it_is_asked_as_the_system_and_its_lines_are_gathered_by_device(monkeypatch):
    asked = []
    monkeypatch.setattr(device_duties, "all_live_app_configs", declaring("printing.device.duties", None, "kitchen.screen.duties"))
    lines = {
        "printing.device.duties": [(TABLET, "Prints on Bar")],
        "kitchen.screen.duties": [(TABLET, "Shows the Kitchen orders"), (TILL, "Shows the Bar orders")],
    }
    monkeypatch.setattr(device_duties, "answer_if_on", answering(lines, asked))
    said = device_duties.duties_of("tenant-a", [TABLET, TILL])
    assert said == {TABLET: ["Prints on Bar", "Shows the Kitchen orders"], TILL: ["Shows the Bar orders"]}
    devices = {"devices": [str(TABLET), str(TILL)]}
    assert asked == [
        ("tenant-a", "system", "printing.device.duties", devices),
        ("tenant-a", "system", "kitchen.screen.duties", devices),
    ]


def test_an_app_that_is_off_says_nothing(monkeypatch):
    monkeypatch.setattr(device_duties, "all_live_app_configs", declaring("printing.device.duties"))
    monkeypatch.setattr(device_duties, "answer_if_on", answering({"printing.device.duties": None}, []))
    assert device_duties.duties_of("tenant-a", [TABLET]) == {}


def test_an_app_that_fails_says_nothing_and_leaves_a_line_in_the_log(monkeypatch, caplog):
    monkeypatch.setattr(device_duties, "all_live_app_configs", declaring("printing.device.duties", "kitchen.screen.duties"))
    lines = {"printing.device.duties": RuntimeError("its database is cut"), "kitchen.screen.duties": [(TABLET, "Shows orders")]}
    monkeypatch.setattr(device_duties, "answer_if_on", answering(lines, []))
    with caplog.at_level(logging.WARNING, logger="base.device_duties"):
        assert device_duties.duties_of("tenant-a", [TABLET]) == {TABLET: ["Shows orders"]}
    assert "printing.device.duties could not say" in caplog.text


def test_asked_about_no_device_no_app_is_asked(monkeypatch):
    asked = []
    monkeypatch.setattr(device_duties, "all_live_app_configs", declaring("printing.device.duties"))
    monkeypatch.setattr(device_duties, "answer_if_on", answering({}, asked))
    assert device_duties.duties_of("tenant-a", []) == {}
    assert asked == []
