"""BASE-F68: «Devices» says «In use right now» only of a device someone used in the last 5 minutes, the way System counts
the people «Active now»; any other one says when it was last used, also while its session is still open (until when,
the line below says). A session stays open for hours after its browser was closed, and the list is where a lost phone
is told apart from the rest.

A device's last use is the last activity of its sessions open on this hub (``base.meter`` notes each session's and
writes it to its ``SessionOwner`` once a minute) or, when none was noted later, its last entry.
"""

import datetime as dt
import uuid

import pytest
from django.contrib.sessions.models import Session
from django.test import Client
from django.utils import timezone
from live.broker import broker
from live.context import OperationContext, Scope
from live.executor import Stream
from live.operations import get as get_operation

from base import meter
from base.models import Membership
from base.models.access import TrustedDevice
from base.models.sessions import SessionOwner
from base.schemas.devices import DeviceByIdIn
from base.tenancy.context import use_hub
from base.tests.test_access_account import enter
from base.tests.test_access_devices import get
from base.tests.test_auth_views import A, B, ON_HUB_A
from control.models.usage import HubVisit

pytestmark = ON_HUB_A

HOURS_AGO = dt.timedelta(hours=7)


def ago(delta: dt.timedelta) -> dt.datetime:
    """A moment the API answers as it is: it says milliseconds, and these have none."""
    return (timezone.now() - delta).replace(microsecond=0)


@pytest.fixture
def owner(client, make_user):
    """The owner looks at the list from a browser of their own."""
    user = make_user("saas:1", host=A, role=Membership.Role.OWNER, first_name="Olga")
    client.force_login(user)
    return user


def another_device(**fields) -> TrustedDevice:
    fields.setdefault("last_entry_at", ago(HOURS_AGO))
    return TrustedDevice.objects.create(token_digest=uuid.uuid4().hex * 2, agent="Safari · iPhone", **fields)


def open_session(device: TrustedDevice, *, host: str = A, ends_in=dt.timedelta(hours=5), **owner) -> SessionOwner:
    session = Session.objects.create(
        session_key=f"session-{uuid.uuid4().hex}", session_data="", expire_date=timezone.now() + ends_in
    )
    return SessionOwner.objects.create(session=session, saas_user_id="7", host=host, device_id=device.pk, **owner)


def row_of(client, device: TrustedDevice) -> dict:
    [row] = [row for row in get(client, "/devices").json()["devices"] if row["id"] == str(device.pk)]
    return row


def parsed(value: str) -> dt.datetime:
    return dt.datetime.fromisoformat(value)


class TestInUseRightNow:
    def test_a_device_nobody_used_for_hours_is_not_in_use_though_its_session_is_still_open(self, client, owner, hub_a):
        with use_hub(hub_a):
            phone = another_device()
        open_session(phone)
        row = row_of(client, phone)
        assert (row["in_use"], row["session_until"] is not None) == (False, True)
        assert parsed(row["last_used_at"]) == phone.last_entry_at

    def test_activity_on_its_open_session_in_the_last_5_minutes_makes_it_in_use(self, client, owner, hub_a):
        with use_hub(hub_a):
            tablet = another_device()
        open_session(tablet, last_seen_at=ago(dt.timedelta(minutes=2)))
        assert row_of(client, tablet)["in_use"] is True

    def test_activity_longer_ago_is_when_it_was_last_used(self, client, owner, hub_a):
        seen = ago(dt.timedelta(hours=3))
        with use_hub(hub_a):
            phone = another_device()
        open_session(phone, last_seen_at=seen)
        row = row_of(client, phone)
        assert (row["in_use"], parsed(row["last_used_at"])) == (False, seen)

    def test_an_entry_after_the_last_noted_activity_is_its_last_use(self, client, owner, hub_a):
        with use_hub(hub_a):
            phone = another_device(last_entry_at=ago(dt.timedelta(minutes=1)))
        open_session(phone, last_seen_at=ago(HOURS_AGO))
        row = row_of(client, phone)
        assert (row["in_use"], parsed(row["last_used_at"])) == (True, phone.last_entry_at)

    def test_the_latest_of_its_open_sessions_counts(self, client, owner, hub_a):
        with use_hub(hub_a):
            till = another_device()
        open_session(till, last_seen_at=ago(dt.timedelta(hours=4)))
        latest = open_session(till, last_seen_at=ago(dt.timedelta(hours=1)))
        assert parsed(row_of(client, till)["last_used_at"]) == latest.last_seen_at

    def test_an_ended_session_or_another_hub_s_is_no_use_of_it_now(self, client, owner, hub_a):
        recently = ago(dt.timedelta(minutes=1))
        with use_hub(hub_a):
            ended, elsewhere = another_device(), another_device()
        open_session(ended, ends_in=-dt.timedelta(minutes=1), last_seen_at=recently)
        open_session(elsewhere, host=B, last_seen_at=recently)
        for device in (ended, elsewhere):
            row = row_of(client, device)
            assert (row["in_use"], parsed(row["last_used_at"])) == (False, device.last_entry_at)

    def test_the_one_in_hand_is_in_use_whatever_its_sessions_noted(self, client, fake_saas, hub_a):
        fake_saas()
        enter(client)
        Membership.objects.filter(host=A).update(role=Membership.Role.OWNER)
        with use_hub(hub_a):
            TrustedDevice.objects.update(last_entry_at=ago(HOURS_AGO))
        SessionOwner.objects.update(last_seen_at=ago(HOURS_AGO))
        [row] = get(client, "/devices").json()["devices"]
        assert (row["current"], row["in_use"]) == (True, True)


class TestTheOrder:
    def test_the_last_used_comes_first_though_another_was_entered_on_later(self, client, owner, hub_a):
        with use_hub(hub_a):
            idle = another_device(last_entry_at=ago(dt.timedelta(hours=2)))
            busy = another_device(last_entry_at=ago(dt.timedelta(hours=5)))
        open_session(idle)
        open_session(busy, last_seen_at=ago(dt.timedelta(minutes=1)))
        order = [row["id"] for row in get(client, "/devices").json()["devices"]]
        assert order.index(str(busy.pk)) < order.index(str(idle.pk))


class TestTheRemovalCard:
    """Two devices without a name read the same: «Remove this device» tells them apart by the same last use."""

    def removal(self, hub_a, device) -> dict:
        ctx = OperationContext(
            scope=Scope("host", A), actor="ana", permissions=frozenset({"base.administer_hub"}), language="en"
        )
        with use_hub(hub_a):
            return get_operation("base.device.removal")(ctx, DeviceByIdIn(id=device.pk)).model_dump(mode="json")

    def test_it_says_the_last_use_the_list_says(self, client, owner, hub_a):
        seen = ago(dt.timedelta(hours=2))
        with use_hub(hub_a):
            phone = another_device()
        open_session(phone, last_seen_at=seen)
        assert parsed(self.removal(hub_a, phone)["last_used_at"]) == seen == parsed(row_of(client, phone)["last_used_at"])


@pytest.fixture
def counting(monkeypatch):
    """This process counts, from nothing."""
    monkeypatch.setattr(meter, "_recording", True)
    monkeypatch.setattr(meter, "_activity", {})
    monkeypatch.setattr(meter, "_seen", {})
    monkeypatch.setattr(meter, "_sessions", {})
    monkeypatch.setattr(meter, "_hosts", set())


class TestTheMeterNotesEachSession:
    def test_a_request_of_the_business_notes_its_session_s_activity(self, counting, fake_saas, hub_a):
        fake_saas()
        tablet = Client()
        enter(tablet)
        noted = SessionOwner.objects.get(session_id=tablet.session.session_key)
        SessionOwner.objects.filter(pk=noted.pk).update(last_seen_at=ago(HOURS_AGO))
        assert get(tablet, "/device").status_code == 200
        meter.flush()
        noted.refresh_from_db()
        assert noted.last_seen_at > ago(dt.timedelta(minutes=1))

    def test_a_pass_writes_each_session_s_last_moment(self, counting, hub_a, monkeypatch):
        with use_hub(hub_a):
            device = another_device()
        first, second = open_session(device), open_session(device)
        moment = ago(dt.timedelta(seconds=30))
        monkeypatch.setattr(meter.timezone, "now", lambda: moment)
        meter.note_seen(A, "7", first.session_id)
        meter.note_seen(A, "7", second.session_id)
        meter.flush()
        assert {owner.last_seen_at for owner in SessionOwner.objects.all()} == {moment}
        assert meter._sessions == {}

    def test_a_session_that_ended_meanwhile_is_nothing_to_write(self, counting, hub_a):
        with use_hub(hub_a):
            device = another_device()
        kept = open_session(device)
        meter.note_seen(A, "7", kept.session_id)
        meter.note_seen(A, "7", "a-session-that-ended")
        meter.flush()
        kept.refresh_from_db()
        assert kept.last_seen_at is not None
        assert meter._sessions == {}

    def test_the_sessions_that_could_not_be_written_stay_for_the_next_pass(self, counting, hub_a, monkeypatch, caplog):
        with use_hub(hub_a):
            device = another_device()
        kept = open_session(device)
        meter.note_seen(A, "7", kept.session_id)
        monkeypatch.setattr(meter_services().usage, "sessions_seen", failing)
        meter.flush()
        assert list(meter._sessions) == [kept.session_id]
        assert "base.meter.not_written" in caplog.text


@pytest.fixture
def clock(monkeypatch):
    """The clock, moved by the test: ``clock(moment)``."""
    moved = {"now": timezone.now()}
    monkeypatch.setattr(meter.timezone, "now", lambda: moved["now"])

    def move(moment: dt.datetime) -> None:
        moved["now"] = moment

    return move


@pytest.fixture
def live_streams(monkeypatch):
    """The ``/api/live`` connections this process holds open: ``live_streams.append(connection_on(key))``."""
    held: list[Stream] = []
    monkeypatch.setattr(broker, "streams_for", lambda channel: [stream for stream in held if stream.channel == channel])
    return held


def connection_on(session_key: str, host: str = A) -> Stream:
    request = type("Request", (), {"session": type("Session", (), {"session_key": session_key})()})()
    return Stream(OperationContext(scope=Scope("host", host), actor="saas:7", request=request))


class TestAnOpenLiveConnection:
    """A screen that only looks, like Kitchen's, makes no request while it receives: its connection open is its use."""

    def test_a_screen_left_open_stays_in_use_past_5_minutes(self, counting, clock, live_streams, client, owner, hub_a):
        now = timezone.now()
        with use_hub(hub_a):
            kitchen = another_device()
        screen = open_session(kitchen)
        clock(now - dt.timedelta(minutes=6))
        meter.note_seen(A, "7", screen.session_id)  # the request that opened its connection
        meter.flush()
        live_streams.append(connection_on(screen.session_id))
        clock(now)
        meter.flush()
        assert row_of(client, kitchen)["in_use"] is True

    def test_once_its_connection_closes_nothing_more_is_noted(self, counting, clock, live_streams, hub_a):
        now = timezone.now()
        with use_hub(hub_a):
            kitchen = another_device()
        screen = open_session(kitchen)
        clock(now - dt.timedelta(minutes=6))
        meter.note_seen(A, "7", screen.session_id)
        meter.flush()
        closed = now - dt.timedelta(minutes=6)
        clock(now)
        meter.flush()
        screen.refresh_from_db()
        assert screen.last_seen_at == closed

    def test_an_open_connection_counts_only_on_its_own_business(self, counting, clock, live_streams, hub_a, hub_b):
        now = timezone.now()
        with use_hub(hub_a):
            kitchen = another_device()
        with use_hub(hub_b):
            till = another_device()
        here, there = open_session(kitchen), open_session(till, host=B)
        clock(now - dt.timedelta(minutes=6))
        meter.note_seen(A, "7", here.session_id)
        meter.note_seen(B, "8", there.session_id)
        meter.flush()
        live_streams.append(connection_on(there.session_id, host=B))
        clock(now)
        meter.flush()
        here.refresh_from_db()
        there.refresh_from_db()
        assert (here.last_seen_at, there.last_seen_at) == (now - dt.timedelta(minutes=6), now)

    def test_it_is_a_device_s_use_not_a_person_s_activity(self, counting, clock, live_streams, hub_a):
        """System's «Active now» counts activity, not presence: an open connection leaves the person's visit as it was."""
        now = timezone.now()
        with use_hub(hub_a):
            kitchen = another_device()
        screen = open_session(kitchen)
        opened = now - dt.timedelta(minutes=6)
        clock(opened)
        meter.note_seen(A, "7", screen.session_id)
        meter.flush()
        live_streams.append(connection_on(screen.session_id))
        clock(now)
        meter.flush()
        assert HubVisit.objects.get(host=A, saas_user_id="7").last_seen_at == opened


def meter_services():
    from base import services

    return services


def failing(*args, **kwargs):
    raise RuntimeError("control is down")
