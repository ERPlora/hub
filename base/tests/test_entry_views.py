"""Entering on a device when the plan covers no more devices at a time (BASE-F57).

An entry that would sign another device of the business out (the plan's cap, ``plan.max_devices``) waits for the person
to say so, as Adobe, Steam or Deezer ask before they take the place of another device: with the account, the callback
sends to the Access page (``/login?entry=held``); with a PIN or a badge, the pad hears ``base.entry_held``. Meanwhile
``/auth/entry`` says which devices would be signed out (or that nothing is held, any more); ``POST`` enters anyway and
``DELETE`` leaves it, signing nobody out. Until then, the other device keeps its session.
"""

import datetime as dt

import pytest
from django.conf import settings
from django.test import Client
from django.utils import timezone

from base import access, device_duties
from base.models import Hub, HubUser, Membership
from base.models.access import TrustedDevice
from base.models.profile import Profile
from base.saas_store import plans_url
from base.tenancy.context import use_hub
from base.tests.conftest import ANA, SECRET
from base.tests.test_access_account import enter
from base.tests.test_access_pin import a_device, code, pin, with_pin
from base.tests.test_auth_views import A, B_HOST, HOST, ON_HUB_A
from base.tests.test_internal import HUB_ID, PATH, signed

pytestmark = ON_HUB_A


def me(client, host=HOST):
    return client.get("/api/me", HTTP_HOST=host).json()["user"]


def held(client, host=HOST):
    return client.get("/auth/entry", HTTP_HOST=host)


def enter_anyway(client, host=HOST):
    return client.post("/auth/entry", HTTP_HOST=host)


def leave_it(client, host=HOST):
    return client.delete("/auth/entry", HTTP_HOST=host)


def device_of(client) -> TrustedDevice:
    return TrustedDevice.objects.get(token_digest=access.token_digest(client.cookies[access.DEVICE_COOKIE].value))


@pytest.fixture
def one_device(hub_a):
    Hub.objects.filter(pk=hub_a.pk).update(state={"plan": {"max_devices": 1}})


@pytest.fixture
def tablet(fake_saas, one_device, hub_a):
    """The bar's tablet, the business's one device, with its session open."""
    fake_saas()
    tablet = Client()
    enter(tablet)
    with use_hub(hub_a):
        TrustedDevice.objects.update(name="Bar tablet")
    return tablet


class TestWithTheAccount:
    def test_the_entry_waits_on_the_access_page_and_the_tablet_keeps_its_session(self, tablet):
        laptop = Client()
        response = enter(laptop, "/sale/pos")
        assert response.status_code == 302
        assert response["Location"] == "/login?entry=held&next=%2Fsale%2Fpos"
        assert me(laptop) is None
        assert me(tablet) is not None

    def test_it_says_which_device_would_be_signed_out_and_where_to_cover_more(self, tablet):
        laptop = Client()
        enter(laptop)
        response = held(laptop)
        assert response.status_code == 200
        assert response.json() == {
            "held": True,
            "covered": 1,
            "devices": [{"name": "Bar tablet", "agent": "Chrome · Android", "last_user": "Ana", "duties": []}],
            "plan_url": plans_url(A),
        }

    def test_it_names_who_entered_on_each_device_as_the_team_names_them_now(self, tablet, hub_a):
        with use_hub(hub_a):
            Profile.objects.create(username="saas:42", first_name="Ana", last_name="López")
        laptop = Client()
        enter(laptop)
        assert held(laptop).json()["devices"][0]["last_user"] == "Ana López"

    def test_it_says_what_each_device_does_for_the_apps(self, tablet, hub_a, monkeypatch):
        with use_hub(hub_a):
            bar_tablet = TrustedDevice.objects.get().pk
        monkeypatch.setattr(device_duties, "duties_of", lambda slug, ids: {bar_tablet: ["Prints on Bar"]} if slug == A else {})
        laptop = Client()
        enter(laptop)
        assert held(laptop).json()["devices"][0]["duties"] == ["Prints on Bar"]

    def test_entering_anyway_signs_the_tablet_out_and_says_where_to_go(self, tablet, hub_a):
        laptop = Client()
        enter(laptop, "/sale/pos")
        response = enter_anyway(laptop)
        assert response.status_code == 200
        assert response.json() == {"next": "/sale/pos"}
        assert access.DEVICE_COOKIE in response.cookies
        assert me(laptop) is not None
        assert me(tablet) is None
        with use_hub(hub_a):
            assert device_of(tablet).ended_reason == TrustedDevice.EndedReason.DEVICE_LIMIT
        assert held(laptop).json() == {"held": False}

    def test_leaving_it_signs_nobody_out_and_forgets_the_entry(self, tablet):
        laptop = Client()
        enter(laptop)
        response = leave_it(laptop)
        assert response.status_code == 200
        assert response.cookies[settings.SESSION_COOKIE_NAME].value == ""
        assert me(tablet) is not None
        assert me(laptop) is None
        refused = enter_anyway(laptop)
        assert (refused.status_code, code(refused)) == (404, "base.entry_not_held")
        assert me(tablet) is not None

    def test_a_held_entry_lasts_five_minutes(self, tablet, monkeypatch):
        laptop = Client()
        enter(laptop)
        later = timezone.now() + dt.timedelta(minutes=5, seconds=1)
        monkeypatch.setattr(timezone, "now", lambda: later)
        refused = enter_anyway(laptop)
        assert (refused.status_code, code(refused)) == (404, "base.entry_not_held")
        assert me(tablet) is not None

    def test_a_page_opened_meanwhile_goes_back_to_the_held_entry(self, tablet):
        laptop = Client()
        enter(laptop, "/sale/pos")
        response = laptop.get("/inventory", HTTP_HOST=HOST, HTTP_ACCEPT="text/html")
        assert response.status_code == 302
        assert response["Location"] == "/login?entry=held&next=%2Fsale%2Fpos"

    def test_the_held_entry_is_only_for_the_hub_it_was_made_on(self, tablet, hub_b):
        laptop = Client()
        enter(laptop)
        refused = enter_anyway(laptop, host=B_HOST)
        assert (refused.status_code, code(refused)) == (404, "base.entry_not_held")
        assert held(laptop, host=B_HOST).json() == {"held": False}
        assert held(laptop).json()["held"] is True

    def test_with_two_devices_it_names_the_one_entered_on_longest_ago(self, fake_saas, hub_a):
        Hub.objects.filter(pk=hub_a.pk).update(state={"plan": {"max_devices": 2}})
        fake_saas()
        oldest, newer, laptop = Client(), Client(), Client()
        enter(oldest)
        with use_hub(hub_a):
            TrustedDevice.objects.update(name="Kitchen tablet")
        enter(newer)
        enter(laptop)
        answer = held(laptop).json()
        assert answer["covered"] == 2
        assert [device["name"] for device in answer["devices"]] == ["Kitchen tablet"]
        enter_anyway(laptop)
        assert me(oldest) is None
        assert me(newer) is not None


def _straight_in_on_the_same_device(tablet):
    response = enter(tablet)
    assert response["Location"] == "/"
    return response


def _held_on_another_device(tablet):
    response = enter(Client())
    assert response["Location"] == "/login?entry=held&next=%2F"
    return response


def _entering_anyway(tablet):
    laptop = Client()
    enter(laptop)
    return enter_anyway(laptop)


class TestTheLanguage:
    # The account on erplora.com is in English. The question of a held entry speaks the language the person works in
    # here, as the entry that does not ask: the one chosen in «My profile», else the business's, and the account's
    # only for a business without a language.
    @pytest.mark.parametrize(
        "door",
        [_straight_in_on_the_same_device, _held_on_another_device, _entering_anyway],
        ids=["straight in", "held", "entering anyway"],
    )
    @pytest.mark.parametrize(
        ("own", "business", "cookie"),
        [("", "es", "es"), ("es", "es", "es"), ("es", "en", "es"), ("", "", "en")],
        ids=["the business's", "my profile's, as the business's", "my profile's over the business's", "the account's"],
    )
    def test_every_entry_with_the_account_speaks_my_profile_s_then_the_business_s_then_the_account_s(
        self, tablet, fake_saas, hub_a, door, own, business, cookie
    ):
        hub_a.language = business
        hub_a.save(update_fields=["language"])
        with use_hub(hub_a):
            # A colleague's choice is never read for somebody else.
            Profile.objects.create(username="saas:7", first_name="Leo", language="en")
            Profile.objects.update_or_create(username="saas:42", defaults={"first_name": "Ana", "language": own})
        fake_saas(body={**ANA, "locale": "en"})
        response = door(tablet)
        assert response.cookies[settings.LANGUAGE_COOKIE_NAME].value == cookie


class TestNothingToWaitFor:
    def test_without_a_cap_the_entry_goes_straight_in(self, fake_saas):
        fake_saas()
        tablet, laptop = Client(), Client()
        enter(tablet)
        response = enter(laptop, "/sale/pos")
        assert response["Location"] == "/sale/pos"
        assert me(laptop) is not None and me(tablet) is not None

    def test_entering_again_on_the_same_device_goes_straight_in(self, tablet):
        response = enter(tablet, "/sale/pos")
        assert response["Location"] == "/sale/pos"
        assert me(tablet) is not None

    def test_with_no_entry_held_it_says_so(self, client):
        response = held(client)
        assert (response.status_code, response.json()) == (200, {"held": False})
        refused = enter_anyway(client)
        assert (refused.status_code, code(refused)) == (404, "base.entry_not_held")


class TestWithThePin:
    @pytest.fixture
    def till(self, make_user, hub_a):
        bea = make_user("saas:2", host=A, role=Membership.Role.EMPLOYEE, first_name="Bea")
        till = Client()
        with use_hub(hub_a):
            a_device(till)
            credential = with_pin(bea, "4826")
        return till, credential

    def test_a_right_pin_that_would_sign_the_tablet_out_waits_too(self, tablet, till):
        till, credential = till
        response = pin(till, credential.pk, "4826")
        assert (response.status_code, code(response)) == (409, "base.entry_held")
        assert me(till) is None
        assert me(tablet) is not None
        assert [device["name"] for device in held(till).json()["devices"]] == ["Bar tablet"]

    def test_entering_anyway_opens_the_pin_s_session_and_signs_the_tablet_out(self, tablet, till):
        till, credential = till
        pin(till, credential.pk, "4826")
        response = enter_anyway(till)
        assert response.json() == {"next": "/sale/pos"}
        assert me(till)["label"] == "Bea"
        assert me(tablet) is None

    def test_the_held_pin_entry_opens_nothing_on_another_device_nor_once_its_person_left(self, tablet, till, hub_a):
        till, credential = till
        held_on = till.cookies[access.DEVICE_COOKIE].value
        pin(till, credential.pk, "4826")
        with use_hub(hub_a):
            a_device(till)  # another device of the hub: its cookie takes the place of the till's
        refused = enter_anyway(till)
        assert (refused.status_code, code(refused)) == (404, "base.entry_not_held")
        till.cookies[access.DEVICE_COOKIE] = held_on
        pin(till, credential.pk, "4826")
        Membership.objects.filter(user__username="saas:2", host=A).delete()
        refused = enter_anyway(till)
        assert (refused.status_code, code(refused)) == (404, "base.entry_not_held")
        assert me(till) is None
        assert me(tablet) is not None

    def test_a_wrong_pin_is_refused_as_always(self, tablet, till):
        till, credential = till
        response = pin(till, credential.pk, "0000")
        assert (response.status_code, code(response)) == (401, "base.pin_incorrect")
        assert held(till).json() == {"held": False}


OLGA = "0199c4b0-0000-7000-8000-00000000b0b0"
BEA = "0199c4b0-0000-7000-8000-00000000c0c0"


def account(saas_id: str, role: str) -> dict:
    return {"user_id": saas_id, "email": f"{saas_id[-4:]}@example.com", "name": "Someone", "locale": "es", "role": role}


def business_photo(version: int, *people: tuple[str, str]) -> dict:
    """erplora.com's photo of the business: one device at a time, and its people with their roles."""
    members = [{"user_id": saas_id, "role": role} for saas_id, role in people]
    return {"hub_id": HUB_ID, "slug": A, "version": version, "plan": {"max_devices": 1}, "members": members}


def arrives(client, photo: dict) -> bool:
    """erplora.com sends the photo (``PUT /internal/hubs/{id}/state``); whether the Hub kept it."""
    return signed(client, "put", PATH, photo, secret=SECRET).json()["applied"]


def role_of(saas_id: str) -> str | None:
    return Membership.objects.filter(user__username=f"saas:{saas_id}", host=A).values_list("role", flat=True).first()


class TestWhatTheBusinessSaysWhileTheEntryWaits:
    """The photo erplora.com sends while the question is open is the business's latest word on who the person is in
    it: whoever it no longer lists does not enter, and whoever it gives another role enters with that one. A photo from
    before the question says nothing of a person who just came in. erplora.com is not asked again."""

    @pytest.fixture
    def waiting(self, fake_saas, one_device):
        """The owner's tablet in, and Bea's laptop on the question, as a manager."""
        fake_saas(body=account(OLGA, "hub_owner"))
        tablet = Client()
        enter(tablet)
        fake_saas(body=account(BEA, "hub_manager"))
        laptop = Client()
        assert enter(laptop)["Location"] == "/login?entry=held&next=%2F"
        return tablet, laptop

    def test_whoever_erplora_com_took_out_meanwhile_does_not_enter(self, client, waiting, hub_a):
        tablet, laptop = waiting
        assert arrives(client, business_photo(1, (OLGA, "hub_owner")))
        refused = enter_anyway(laptop)
        assert refused.status_code == 403
        assert code(refused) == "base.user_inactive"
        assert me(laptop) is None
        assert me(tablet) is not None
        assert role_of(BEA) is None
        with use_hub(hub_a):
            assert not HubUser.objects.filter(username=f"saas:{BEA}", is_active=True).exists()

    def test_whoever_erplora_com_gave_another_role_meanwhile_enters_with_it(self, client, waiting):
        _, laptop = waiting
        handover = business_photo(1, (BEA, "hub_owner"), (OLGA, "hub_admin"))
        assert arrives(client, handover)
        assert enter_anyway(laptop).status_code == 200
        assert me(laptop) is not None
        assert role_of(BEA) == "hub_owner"

    def test_a_photo_from_before_the_question_leaves_out_nobody_who_just_came_in(self, client, fake_saas, one_device):
        assert arrives(client, business_photo(1, (OLGA, "hub_owner")))
        fake_saas(body=account(OLGA, "hub_owner"))
        enter(Client())
        fake_saas(body=account(BEA, "hub_manager"))
        laptop = Client()
        enter(laptop)
        assert enter_anyway(laptop).status_code == 200
        assert role_of(BEA) == "hub_manager"

    def test_a_newer_photo_without_its_people_says_nothing_of_them(self, client, waiting):
        _, laptop = waiting
        nobody_listed = {key: value for key, value in business_photo(1).items() if key != "members"}
        assert arrives(client, nobody_listed)
        assert enter_anyway(laptop).status_code == 200
        assert role_of(BEA) == "hub_manager"
