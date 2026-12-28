"""An employee who asks the assistant what the business invoiced (INVOICE-F46). The revenue report is not among her
tools, since it asks for «See all invoices», and the list she can read keeps her to her own documents. What the model
hears of that list says its figures are hers alone, so it tells her that her role does not let her see the business's
income instead of adding up hers as the business's. The records are sealed in VeriFactu's testing environment and never
sent: nothing here leaves the machine."""

import datetime as dt
import json

import pytest
from live.context import OperationContext
from live.operations import get

from apps.invoice.tests.conftest import A, HUB_DB, ctx_for
from apps.invoice.tests.manual import HUNDRED, manual
from base import assistant
from base.models import Membership
from base.only_theirs import ONLY_THEIRS
from base.permissions import access_for
from base.tests.test_only_theirs import BUSINESS_FIGURES

pytestmark = [HUB_DB, pytest.mark.usefixtures("issuer", "nothing_leaves")]

#: Noon of 1 December 2026 in Madrid.
DEC_1 = ("Europe/Madrid", dt.datetime(2026, 12, 1, 11, 0, tzinfo=dt.UTC))
REVENUE = "invoice.invoice.revenue"
LIST = "invoice.invoice.list"


def employee(make_user) -> OperationContext:
    user = make_user("ana", role=Membership.Role.EMPLOYEE)
    return OperationContext(scope=A, actor=user, permissions=access_for(user, A))


def read(ctx: OperationContext, name: str, arguments: dict) -> dict:
    """What the model hears of the read ``name``, run for ``ctx`` as the assistant runs it."""
    outcome = assistant.tools.run(ctx, get(name), json.dumps(arguments))
    assert outcome.outcome == "ok", outcome.content
    return json.loads(outcome.content)


def test_an_employee_has_the_invoices_list_among_her_tools_and_not_the_revenue_report(make_user):
    tools = assistant.tools.catalog(employee(make_user))
    assert LIST in tools
    assert REVENUE not in tools


def test_the_invoices_an_employee_reads_say_their_figures_are_never_the_business_s(at, make_user):
    ana = employee(make_user)
    at(DEC_1)
    hers = manual(ana)
    manual(lines=[HUNDRED])
    answer = read(ana, LIST, {"limit": 100})
    assert [row["number"] for row in answer["rows"]] == [hers.number]
    assert BUSINESS_FIGURES in answer[ONLY_THEIRS]


def test_who_opens_every_invoice_without_the_business_s_totals_hears_the_same_of_the_revenue(at, make_user):
    ana = employee(make_user)
    every_invoice = OperationContext(
        scope=A,
        actor=ana.actor,
        permissions=ana.permissions | {"invoice.view_all_invoices"} - {"base.view_business_totals"},
    )
    at(DEC_1)
    assert BUSINESS_FIGURES in read(every_invoice, REVENUE, {"period": "this_month"})[ONLY_THEIRS]


def test_the_owner_reads_the_business_s_revenue_and_hears_nothing_of_the_kind(at):
    at(DEC_1)
    manual(lines=[HUNDRED])
    answer = read(ctx_for("hub_owner"), REVENUE, {"period": "this_month"})
    assert ONLY_THEIRS not in answer
