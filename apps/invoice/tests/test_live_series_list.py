"""The open live list of numbering series (INVOICE-F12) on ERPlora's own business, which leaves out the series
erplora.com numbers, gets a series created after it opened, as in any other business. Driven with the process's
executor, the Hub's context builder and the real operations, as an ``/api/live`` stream of the Series screen runs them."""

import asyncio
import json

import pytest
from asgiref.sync import sync_to_async
from django.db import close_old_connections
from django.test import RequestFactory
from live.executor import Stream, Subscription, executor
from live.operations import get

from apps.invoice.models import InvoiceSeries
from apps.invoice.platform_series import PLATFORM_SERIES_TYPES
from apps.invoice.tests.conftest import ctx_for, run
from base.models import Hub, Membership
from base.operations import HubContextBuilder
from base.tenancy.context import use_hub
from base.tenancy.tests.business import HOST, HUB_DB_COMMITTED, A

pytestmark = [HUB_DB_COMMITTED, pytest.mark.usefixtures("hub_a")]

#: What the Series screen asks: this year's first, its first page.
SCREEN = {"sort": "year", "dir": "desc", "limit": 50, "offset": 0}


async def db(fn, *args, **kwargs):
    def call():
        try:
            return fn(*args, **kwargs)
        finally:
            close_old_connections()

    return await sync_to_async(call)()


@pytest.fixture(autouse=True)
def fresh_executor():
    executor.reset()
    yield
    executor.reset()


@pytest.fixture
def erploras_own(settings):
    """Business A is ERPlora's own, as erp.erplora.com is, with the series erplora.com numbers: its list says 0 series."""
    settings.PLATFORM_HUB_SLUG = A.key
    Hub.objects.filter(slug=A.key).update(is_platform=True)
    with use_hub(Hub.objects.get(slug=A.key)):
        for code, kind in PLATFORM_SERIES_TYPES.items():
            InvoiceSeries.objects.create(code=code, invoice_type=kind, year=2026, prefix=code, current_number=12)


def open_stream(django_user_model) -> Stream:
    """The stream the owner of business A opens on Series: the list of series."""
    user = django_user_model.objects.create_user(username="ana", password="pw")
    Membership.objects.create(user=user, host=A.key, role=Membership.Role.OWNER)
    request = RequestFactory().get("/api/live", HTTP_HOST=HOST)
    request.user = user
    request.LANGUAGE_CODE = "en"
    stream = Stream(HubContextBuilder().from_request(request))
    op = get("invoice.series.list")
    stream.subs["series"] = Subscription(id="series", op=op, params=op.input.model_validate(SCREEN))
    return stream


def create_series(code: str) -> None:
    with use_hub(Hub.objects.get(slug=A.key)):
        run("invoice.series.create", {"code": code, "name": "Web shop", "invoice_type": "F1", "year": 2026}, ctx_for())


def rows_of(frame: bytes) -> dict:
    data = frame.decode().split("data: ", 1)[1]
    return json.loads(data)["data"]


@pytest.mark.usefixtures("erploras_own")
async def test_a_series_created_reaches_the_open_list(django_user_model):
    stream = await db(open_stream, django_user_model)
    await executor.run_all(stream)
    assert rows_of(stream.queue.get_nowait())["total"] == 0

    await db(create_series, "WEB")
    await executor.on_events(stream, ["invoice.series.created"])

    page = rows_of(await asyncio.wait_for(stream.queue.get(), 5))
    assert (page["total"], [row["code"] for row in page["rows"]]) == (1, ["WEB"])
