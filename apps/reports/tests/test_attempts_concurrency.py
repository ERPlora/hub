"""The same attempt at a copy sent several times at once (REPORTS-F05, REPORTS-F07), each in its own session: one copy."""

from functools import partial

import pytest

from apps.reports.models import Block, Report
from base.tenancy.tests.concurrency import at_once

from .conftest import HUB_DB_COMMITTED, saved
from .test_attempts import KEY, block, duplicate, order

pytestmark = HUB_DB_COMMITTED


@pytest.mark.parametrize(("what", "reports", "copied"), [("report", 2, 2), ("block", 1, 2)])
def test_the_same_copy_three_times_at_once_is_one_copy(what, reports, copied):
    report = saved()
    first = block(report)
    results = at_once(*[partial(duplicate, what, {"report": report, "block": first}[what], attempt_key=KEY)] * 3)
    assert len({result.id for result in results}) == 1
    assert (Report.objects.count(), Block.objects.count()) == (reports, copied)
    assert order(report)[-1][1] == (1 if what == "report" else 2)
