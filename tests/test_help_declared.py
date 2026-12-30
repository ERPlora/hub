"""Every module a business can turn on declares its help, so the «?» of the header opens it on each of its screens.

Once a module declares it, tests/test_help_workbooks.py checks what its window publishes. The demo app is left out: it is
the reference every module copies, kept out of the store (``listed = False``), so no business turns it on.
"""

from django.apps import apps

from base.home.shown_modules import business_apps
from base.queries.app_help import ready_apps


def without_help() -> list[str]:
    return sorted(set(business_apps()) - set(ready_apps()))


def test_every_module_a_business_can_turn_on_declares_its_help():
    assert without_help() == []


def test_a_module_that_stops_declaring_its_help_is_caught(monkeypatch):
    monkeypatch.setattr(apps.get_app_config("sale"), "help", None)
    assert without_help() == ["sale"]


def test_the_demo_app_is_left_out_because_no_business_turns_it_on():
    assert "demo" not in business_apps()
