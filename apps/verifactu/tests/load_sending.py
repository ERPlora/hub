"""How long a ticket waits for the AEAT when many businesses sell at once and the gateway is slow, by hand (its name
keeps it out of the suite):

    LOAD_BUSINESSES=20 LOAD_SLOW=1 uv run pytest -q -s apps/verifactu/tests/load_sending.py

``LOAD_BUSINESSES`` businesses, each in a database of its own of this machine's test Postgres, seal a ticket at once;
then the worker makes its visits, a minute of its clock per turn, so nobody waits for the minute itself. The gateway is
a stand-in inside the process: it takes ``LOAD_SLOW_SECONDS`` with the first ``LOAD_SLOW`` businesses and
``LOAD_SECONDS`` with the others, and answers the AEAT's real preproduction answer: nothing leaves the machine. It
prints, from the sealing, when each ticket reached the gateway and when every answer was kept, and how long the worker's
loop took."""

import datetime as dt
import os
import time
import uuid
from concurrent.futures import ThreadPoolExecutor
import pytest
from django.db import connections
from django.utils import timezone
from live.context import Scope

from apps.verifactu.models.records import Record
from apps.verifactu.tests.conftest import ISSUER, answering, ctx_for, run, ticket
from base import activation, scheduler
from base.models.activation import AppActivation
from base.tenancy.connections import close_this_threads_connections
from base.tenancy.context import use_hub
from base.tenancy.tests import hubs
from base.tenancy.tests.business import plant_factory_data

BUSINESSES = int(os.environ.get("LOAD_BUSINESSES", "12"))
SLOW = int(os.environ.get("LOAD_SLOW", "1"))
SLOW_SECONDS = float(os.environ.get("LOAD_SLOW_SECONDS", "10"))
SECONDS = float(os.environ.get("LOAD_SECONDS", "0.5"))
#: Tills selling at the same instant: the test Postgres takes 100 connections.
DEVICES = 40
WAIT_TURNS = 20_000


@pytest.fixture
def businesses(hub_databases, django_db_blocker):
    """``BUSINESSES`` ready businesses, every app on, each in its own clone of the template with its issuer. No test
    case around them: one refuses the databases it was not told about."""
    before = connections.settings
    django_db_blocker.unblock()
    copied = hubs.CopiedHubs(hub_databases.template)
    every_on = activation.every_on(activation.module_graph()).items()
    try:
        made = []
        for _ in range(BUSINESSES):
            hub_id = uuid.uuid7()
            made.append(hub := copied.ready_hub(hub_id, copied.database(hub_id), country="ES"))
            with use_hub(hub):
                AppActivation.objects.bulk_create(
                    AppActivation(host=hub.slug, app=app, state=row.state, chosen=row.chosen) for app, row in every_on
                )
                plant_factory_data()
                run("invoice.issuer.update", ISSUER, ctx_for(scope=Scope("host", hub.slug)))
            close_this_threads_connections()
        yield made
    finally:
        close_this_threads_connections()
        copied.clean()
        hubs.forget_aliases(before)
        django_db_blocker.restore()


class Gateway:
    """When each business's call reached the gateway, and how long it was kept waiting."""

    def __init__(self, slow: set[str]) -> None:
        self.slow, self.at = slow, {}

    def __call__(self, payload):
        self.at.setdefault(payload["hub"], time.monotonic())
        time.sleep(SLOW_SECONDS if payload["hub"] in self.slow else SECONDS)
        return answering()(payload)


def accepted_in(hub) -> bool:
    try:
        with use_hub(hub):
            return Record.objects.filter(status="accepted").exists()
    finally:
        close_this_threads_connections()


@pytest.mark.outbound_threads
def test_many_businesses_sell_at_once_and_the_gateway_is_slow_for_some(businesses, gateway_answers, worker_visits):
    gateway = Gateway({hub.slug for hub in businesses[:SLOW]})
    gateway_answers.set(gateway)
    sealed: dict[str, float] = {}

    def sell(hub):
        try:
            with use_hub(hub):
                began = time.monotonic()
                ticket(Scope("host", hub.slug))
                sealed[hub.slug] = time.monotonic()
                charges.append(sealed[hub.slug] - began)
        finally:
            close_this_threads_connections()

    charges: list[float] = []
    # The slow businesses sell first, so the others find them already in the way.
    for group in (businesses[:SLOW], businesses[SLOW:]):
        with ThreadPoolExecutor(DEVICES) as devices:
            list(devices.map(sell, group))
    assert len(sealed) == BUSINESSES

    minute = scheduler.next_after("* * * * *", timezone.now())
    began, longest = time.monotonic(), 0.0
    for later in range(WAIT_TURNS):
        turn = time.monotonic()
        worker_visits.serve(timezone.now() if later == 0 else minute + dt.timedelta(minutes=later - 1))
        longest = max(longest, time.monotonic() - turn)
        if all(accepted_in(hub) for hub in businesses):
            break
        time.sleep(0.05)
    everything = time.monotonic() - began

    waits = {slug: gateway.at[slug] - sealed[slug] for slug in gateway.at}
    fifth = sorted(gateway.at, key=gateway.at.get)[4]
    others = sorted(wait for slug, wait in waits.items() if slug not in gateway.slow)
    assert len(waits) == BUSINESSES
    print(
        f"\n{BUSINESSES} businesses at once, {SLOW} with a gateway of {SLOW_SECONDS:g} s, the rest {SECONDS:g} s"
        f"\n  charge, the slowest:                    {max(charges):6.2f} s"
        f"\n  ticket to the gateway, the others:      first {others[0]:.2f} s, median {others[len(others) // 2]:.2f} s, "
        f"last {others[-1]:.2f} s"
        f"\n  ticket to the gateway, the fifth sent:  {waits[fifth]:6.2f} s"
        f"\n  every ticket accepted:                  {everything:6.2f} s"
        f"\n  the worker's loop, its longest turn:    {longest:6.2f} s"
    )
