"""ERPlora's invoices keep being issued while ERPlora's own hub chooses its apps (INVOICE-F23): without a row of its own
(it starts with every app on), once its owner turned apps off, and whatever rows its hub wrote before it could choose.
How its apps go on and off is ``base/tests/test_app_activation_platform.py``.
"""

import copy

import pytest
from live.errors import AppInactive

from apps.invoice.models import Invoice
from apps.invoice.tests.conftest import A, HUB_DB, ctx_for, run
from apps.invoice.tests.test_platform import BODY
from apps.invoice.tests.test_platform_invoices import platform_hub, system
from base import activation
from base.tests.test_app_activation_platform import erploras_hub, written_from_every_app_off

pytestmark = HUB_DB

#: ERPlora's own hub (business A), with its issuer and without a row of its own.
__all__ = ["erploras_hub", "platform_hub"]


@pytest.fixture
def without_rows(platform_hub, erploras_hub):
    """ERPlora's own hub as it is the day it starts choosing: its issuer, no row of its own, nothing kept of it."""
    return platform_hub


def issued() -> str:
    answer = run("invoice.invoice.issue_platform", copy.deepcopy(BODY), system())
    assert Invoice.objects.filter(platform_ref=BODY["id"]).exists()
    return answer.status


def test_it_issues_erploras_invoice_while_its_hub_has_no_row_of_its_own(without_rows):
    assert issued() == "issued"


def test_it_issues_erploras_invoice_once_its_owner_turned_apps_off(without_rows):
    for app in ("kitchen", "reservation", "task"):
        run("base.app.disable", {"app": app}, ctx_for())

    assert {"kitchen", "reservation", "task"} <= activation.off_apps(A)
    with pytest.raises(AppInactive):
        run("task.task.list", {}, ctx_for())
    assert issued() == "issued"


def test_it_issues_erploras_invoice_whatever_rows_its_hub_wrote_before_it_could_choose(without_rows):
    written_from_every_app_off()

    assert issued() == "issued"
