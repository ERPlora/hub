"""The tests ``scripts/checks.sh fast`` runs for a change no test is named after (``CONTRACTS`` of scripts/checks.py)."""

import pytest

from scripts import checks

OPERATION_TYPES = "base/tests/test_operation_types.py"


@pytest.mark.parametrize(
    ("path", "chosen"),
    [
        ("apps/sale/schemas/lines.py", True),
        ("frontend/generated/operation-types/sale.ts", True),
        # Types by hand that go away or come back: the app's are generated only without them.
        ("apps/sale/frontend/operations.ts", True),
        ("apps/sale/frontend/operations/lines.ts", True),
        ("base/frontend/operations/files.ts", True),
        ("base/frontend/operations-home.ts", True),
        ("frontend/sdk-types.ts", True),
        # Its public pages say which operations the public door opens.
        ("apps/online_order/apps.py", True),
        ("apps/sale/frontend/operations/bill.test.ts", False),
        ("apps/sale/frontend/routes.ts", False),
        ("apps/sale/models.py", False),
    ],
)
def test_what_changes_the_generated_types_runs_their_test(path, chosen):
    assert (OPERATION_TYPES in checks.contracts([path])) is chosen
