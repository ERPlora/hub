"""What is said of continuing the chain of another application (VERIFACTU-F29): the three data of its last invoice, which
is not in Invoicing, and what becomes of the chain held here.
"""

import inspect

import pytest
from live.errors import Conflict
from live.operations import get

from apps.verifactu.tests.conftest import HUB_DB, run
from apps.verifactu.tests.write_checks import create, ticket

MIGRATION = "verifactu.chain.recover_manual"


@HUB_DB
def test_the_refusal_it_names_is_the_tools_own(issuer):
    create(ticket())
    data = {"fingerprint": "ab" * 32, "invoice_number": "A-2026-0456", "issue_date": "2026-11-20"}
    with pytest.raises(Conflict) as refused:
        run(MIGRATION, data)
    assert refused.value.code == "verifactu.pending_in_chain"


def test_the_migration_says_where_the_previous_invoice_is_and_what_becomes_of_the_chain_held_here():
    said = " ".join(inspect.getdoc(get(MIGRATION).fn).split())
    assert "is not in Invoicing" in said
    assert "the records already sealed here stay as they are" in said


def test_the_migration_needs_the_three_data_of_the_previous_invoice():
    required = get(MIGRATION).input.model_json_schema()["required"]
    assert sorted(required) == ["fingerprint", "invoice_number", "issue_date"]
