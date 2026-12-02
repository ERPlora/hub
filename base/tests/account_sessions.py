"""The two ways a person enters business A that matter to what is tied to their erplora.com account: with the account
itself, and with a PIN on a shared till, which has no account to answer to. The test module imports the fixtures it
uses."""

import pytest

from base.models import Membership
from base.tenancy.tests.business import A
from base.tests.conftest import ANA
from base.tests.test_access_account import enter
from base.tests.test_access_spa import a_device, enter_with_pin, with_pin

ACCOUNT_ID = "019a2b3c-0000-7000-8000-000000000042"


@pytest.fixture
def ana(make_user, saas, spa_manifest):
    return make_user(f"saas:{ACCOUNT_ID}", host=A.key, role=Membership.Role.MANAGER, first_name="Ana")


@pytest.fixture
def account(client, ana, fake_saas):
    """Ana enters with her erplora.com account the real way, the SaaS's jump and its one-time code, on a tablet (which
    makes it a shared device of the hub): ``_log_in`` keeps the session's credential in it. A test's own
    ``fake_saas`` then answers what comes next."""
    fake_saas(body={**ANA, "user_id": ACCOUNT_ID, "locale": "en"})
    assert enter(client).status_code == 302
    return ana


def bea_enters_with_her_pin(client, make_user):
    """Bea enters this browser, a shared till of the business, with her PIN."""
    bea = make_user("saas:2", host=A.key, role=Membership.Role.EMPLOYEE, first_name="Bea")
    a_device(client)
    enter_with_pin(client, with_pin(bea, "9071"), "9071")
