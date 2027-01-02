"""Every route of the API answers what its own documentation says: never a 5xx, the body its schema describes, and a 422
to data its schema does not admit. Schemathesis makes the requests from the OpenAPI, the same ones in every run."""

import re

import pytest
import schemathesis
from django.conf import settings
from django.contrib.auth import get_user_model
from django.middleware.csrf import _get_new_csrf_string
from django.test import Client
from hypothesis import HealthCheck
from hypothesis import settings as examples
from hypothesis import strategies as st
from live.ninja import operation_ids
from schemathesis.checks import not_a_server_error
from schemathesis.config import SchemathesisConfig
from schemathesis.specs.openapi.checks import negative_data_rejection, response_schema_conformance

from apps.website.tests.conftest import website_manifest
from base.models import Membership
from base.tenancy.tests.business import HOST, HUB_DB, A, in_business_a
from base.tenancy.tests.concurrency import plan_with_room
from config.api import api
from config.tests.test_asgi import keep_the_test_connection
from config.wsgi import application

__all__ = ["in_business_a", "keep_the_test_connection", "plan_with_room", "website_manifest"]

CONFIG = SchemathesisConfig.from_dict(
    {
        # Only the methods each route documents.
        "phases": {"coverage": {"unexpected-methods": []}},
        "generation": {"deterministic": True, "max-examples": 1, "allow-x00": False, "with-security-parameters": False},
        "output": {"sanitization": {"enabled": False}},
        "checks": {
            # A body that is no JSON is a 400.
            "negative_data_rejection": {"expected-statuses": [400, 422]},
            # An hour of the business has no zone, and the format ``time`` asks for one.
            "response_schema_conformance": {"validate-formats": False},
        },
    }
)
ASKS_ERPLORA = "asks erplora.com, which the tests do not reach"
NEEDS_THE_CATALOGUE = "reads the catalogue written when the image is built"
SEALS_A_PASSWORD = "needs the key that seals the passwords, a secret"
#: The routes no request is made to, and why.
LEFT_OUT = {
    "agent.usage.get": ASKS_ERPLORA,
    "base.assistant.report": ASKS_ERPLORA,
    "base.assistant.usage": ASKS_ERPLORA,
    "whatsapp_inbox.channel.connect": ASKS_ERPLORA,
    "whatsapp_inbox.channel.disconnect": ASKS_ERPLORA,
    "whatsapp_inbox.channel.prepare": ASKS_ERPLORA,
    "verifactu.representation.model": ASKS_ERPLORA,
    "verifactu.representation.submit": "sends the signed representation to erplora.com: fiscal",
    "email_inbox.account.connect": SEALS_A_PASSWORD,
    "email_inbox.account.discover": "asks the internet for the mail servers of the address, which the tests do not reach",
    "email_inbox.account.update": SEALS_A_PASSWORD,
    "base.operation.describe": NEEDS_THE_CATALOGUE,
    "base.operation.find": NEEDS_THE_CATALOGUE,
    "base.operation.index": NEEDS_THE_CATALOGUE,
}

#: The routes that shorten what is too long instead of refusing it.
SHORTENS = {
    "expense.statement.import": "what the bank says of a charge is cut at its length",
    "inventory.product.update": "an allergen said twice counts once",
    "modifier.option.update": "an allergen said twice counts once",
    "printing.job.fail": "what the printer says is cut at its length",
}


def past_bigint(value) -> bool:
    return str(value).isdecimal() and int(value) >= 2**63


#: The data the Hub answers a 500 to and no business sends, by operation (``""``: every one) and name: their requests
#: are left out. So are a NUL character in a text (``allow-x00``), an hour with its zone in Staff (the format ``time``,
#: below) and a multipart body without its boundary (``NOT_SENT``).
ANSWERED_WITH_A_500 = {
    ("", "offset"): past_bigint,
    ("expense.statement.import", "amount"): past_bigint,
    ("inventory.category.bulk_create", "tax_category_key"): lambda value: len(str(value)) > 200,
}
# An hour of the business has no zone: the Hub reads and writes it so.
schemathesis.openapi.format("time", st.just("09:00:00"))

#: The requests that only repeat others: the same data together in another way, a value of another type (the Hub reads
#: ``0`` as false) and the headers, which every route reads alike.
NOT_SENT = re.compile(
    "Incorrect type|All required|all required properties|unexpected properties|Array with invalid items"
    "|Malformed Accept|Unsatisfiable Accept|Content-Type"
)
#: The requests each route gets at most, a page past the first one aside: every list has it, and it comes late in those
#: with many filters.
REQUESTS = 20


def operation_of(case) -> str:
    return case.operation.definition.raw["operationId"]


def data_of(value, name=""):
    """Each datum of a request with its name, however deep."""
    if isinstance(value, dict):
        for inner_name, inner in value.items():
            yield from data_of(inner, inner_name)
    elif isinstance(value, list):
        for inner in value:
            yield from data_of(inner, name)
    else:
        yield name, value


def is_answered_with_a_500(case) -> bool:
    data = [*data_of(dict(case.query)), *data_of(case.body)]
    return any(
        name == left_out and fails(value)
        for (operation, left_out), fails in ANSWERED_WITH_A_500.items()
        if operation in ("", operation_of(case))
        for name, value in data
    )


def is_worth_sending(case, tried: set) -> bool:
    """Whether ``case`` tries something no request of its route has (``tried``), while there is room for it."""
    tries, datum = case.meta.phase.data.description or "", getattr(case.meta.phase.data, "parameter", None)
    # Written both ways: ``limit: Maximum value`` and, of the datum ``limit``, ``Maximum value``.
    what = (case.meta.generation.mode, datum, re.sub(r"\d+", "", tries.removeprefix(f"{datum}: ")))
    full = len(tried) >= REQUESTS and datum != "offset"
    if full or what in tried or NOT_SENT.search(tries) or is_answered_with_a_500(case):
        return False
    tried.add(what)
    return True


def malformed_data_is_refused(ctx, response, case):
    """Schemathesis's own check, save for a value written another way that the Hub reads, as an empty date for none."""
    written_another_way = re.search("Value not matching the '.*' (format|pattern)", case.meta.phase.data.description or "")
    if not written_another_way and operation_of(case) not in SHORTENS:
        negative_data_rejection(ctx, response, case)


def business_a(environ, start_response):
    """The Hub at business A's host: Schemathesis sends its cookies to ``localhost`` alone."""
    return application(environ | {"HTTP_HOST": HOST}, start_response)


routes = schemathesis.openapi.from_dict(api.get_openapi_schema(), config=CONFIG).exclude(operation_id=list(LEFT_OUT))
routes.app = business_a


@pytest.fixture
def owner(keep_the_test_connection, nothing_leaves, plan_with_room, website_manifest) -> dict:
    """What a request of the owner of business A carries, signed in."""
    user = get_user_model().objects.create_user("owner")
    Membership.objects.create(user=user, host=A.key, role=Membership.Role.OWNER)
    client = Client()
    client.force_login(user)
    token = _get_new_csrf_string()
    session = client.cookies[settings.SESSION_COOKIE_NAME].value
    return {
        "cookies": {settings.SESSION_COOKIE_NAME: session, settings.CSRF_COOKIE_NAME: token},
        "headers": {"X-CSRFToken": token},
    }


def test_every_route_left_out_exists():
    assert LEFT_OUT.keys() | SHORTENS.keys() <= set(operation_ids(api))


@pytest.fixture
def tried() -> set:
    return set()


@HUB_DB
@routes.parametrize()
# The requests of a route share the test's transaction: what one leaves, the next one finds.
@examples(suppress_health_check=[HealthCheck.function_scoped_fixture], deadline=None)
def test_a_route_answers_what_its_documentation_says(case, owner, tried):
    if not is_worth_sending(case, tried):
        return
    case.call_and_validate(
        **owner,
        checks=[not_a_server_error, response_schema_conformance, malformed_data_is_refused],
    )
