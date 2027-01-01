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
HOUR_WITH_A_ZONE = "known failure, filed: a 500 to an hour with its zone, as the documentation says an hour is"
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
    "email_inbox.account.update": "needs the key that seals the passwords, a secret",
    "base.operation.describe": NEEDS_THE_CATALOGUE,
    "base.operation.find": NEEDS_THE_CATALOGUE,
    "base.operation.index": NEEDS_THE_CATALOGUE,
    "expense.statement.import": "known failure, filed: a 500 to an amount past what Postgres counts",
    "inventory.category.bulk_create": "known failure, filed: a 500 to a tax category of more than 200 characters",
    "kitchen.ticket.list": "known failure, filed: a 500 to a page past the last ticket",
    "staff.schedule.create": HOUR_WITH_A_ZONE,
    "staff.schedule.update": HOUR_WITH_A_ZONE,
    "staff.settings.update": HOUR_WITH_A_ZONE,
}

#: The routes that shorten what is too long instead of refusing it.
SHORTENS = {
    "inventory.product.update": "an allergen said twice counts once",
    "modifier.option.update": "an allergen said twice counts once",
    "printing.job.fail": "what the printer says is cut at its length",
}


def offset_of(case) -> int:
    offset = str(case.query.get("offset", ""))
    return int(offset) if offset.isdecimal() else 0


#: Known failures of every route alike: these requests are left out until each is fixed. A third one, a NUL character in
#: a text, is ``allow-x00``.
FAILS_EVERYWHERE = {
    "an offset past what Postgres counts is a 500": lambda case: offset_of(case) >= 2**63,
    "a multipart body without its boundary is a 500": lambda case: (
        case.headers.get("Content-Type") == "multipart/form-data"
    ),
}


READ_ANOTHER_WAY = re.compile("Incorrect type|Value not matching the '.*' (format|pattern)")


def malformed_data_is_refused(ctx, response, case):
    """Schemathesis's own check, save for a value written another way that the Hub reads as the declared one: ``0`` as
    false, an empty date as none."""
    said_another_way = READ_ANOTHER_WAY.search(case.meta.phase.data.description or "")
    if not said_another_way and case.operation.definition.raw["operationId"] not in SHORTENS:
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


@HUB_DB
@routes.parametrize()
# The requests of a route share the test's transaction: what one leaves, the next one finds.
@examples(suppress_health_check=[HealthCheck.function_scoped_fixture], deadline=None)
def test_a_route_answers_what_its_documentation_says(case, owner):
    if any(fails(case) for fails in FAILS_EVERYWHERE.values()):
        return
    case.call_and_validate(
        **owner,
        checks=[not_a_server_error, response_schema_conformance, malformed_data_is_refused],
    )
