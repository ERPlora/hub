"""reCAPTCHA Enterprise at the public door: a send of a public page (the chat's message, the online booking)
carries Google's token of its action, and the door has Google assess it before running the operation. Reads never ask
Google, and the same operation reached any other way (the assistant) is not checked. Off, nothing changes."""

import json
import uuid

import pytest
from django.conf import settings as django_settings
from django.core.cache import cache
from live import recaptcha
from live.database_cut import DatabaseCut
from live.operations import registry

from apps.appointment.models.appointments import Appointment
from apps.chat.keys import key_for
from apps.chat.models import Conversation as ChatConversation
from apps.online_booking.tests.conftest import TUESDAY, anytime, booking_data, clock, open_salon, public
from base.operations import hub_id
from base.public_recaptcha import RecaptchaIn, action
from base.tenancy.tests.business import HOST, HUB_DB, A, in_business_a
from base.tests.test_public_page import data_block
from base.tests.test_spa import csp_directives, json_block

#: Fixtures of Online booking's tests: business A entered, its clock stood still, and the hours of its diary open.
__all__ = ["anytime", "clock", "in_business_a"]

SENDS = {"chat.public.send", "online_booking.public.book"}
GOOGLE_SCRIPTS = ["https://www.google.com/recaptcha/", "https://www.gstatic.com/recaptcha/"]


def first_message(**fields) -> dict:
    return {"email": "carmen@correo.example", "text": "Hola", "client_key": str(uuid.uuid4())} | fields


def door(client, operation: str, data: dict | None = None, **headers):
    return client.post(
        f"/p/{A.key}/api/{operation}", json.dumps(data or {}), content_type="application/json", HTTP_HOST=HOST, **headers
    )


@pytest.fixture
def recaptcha_on(settings):
    settings.LIVE = {
        **settings.LIVE,
        "recaptcha": {
            **settings.LIVE["recaptcha"],
            "enabled": True,
            "site_key": "site-key",
            "api_key": "api-key",
        },
    }


class Google:
    """Google's assessments, as this test has it answer: a person (0.9), a bot (0.1), or no answer at all."""

    def __init__(self):
        self.score = 0.9
        self.down = False
        self.asked: list[tuple[str, str]] = []
        self.addresses: list[str | None] = []

    def assess(self, token: str, *, action: str, remote_ip=None, user_agent=None) -> recaptcha.Assessment:
        self.asked.append((token, action))
        self.addresses.append(remote_ip)
        if self.down:
            raise recaptcha.RecaptchaUnavailable("timeout")
        return recaptcha.Assessment(score=self.score, valid=True, action_matches=True, reasons=())


@pytest.fixture
def google(monkeypatch):
    fake = Google()
    monkeypatch.setattr(recaptcha, "assess", fake.assess)
    return fake


# Which operations


def test_the_sends_checked_are_the_chat_s_message_and_the_booking():
    assert {name for name, op in registry.items() if issubclass(op.input, RecaptchaIn)} == SENDS


def test_each_send_s_action_is_its_name_as_google_takes_them():
    assert {action(registry[name]) for name in SENDS} == {"chat_public_send", "online_booking_public_book"}


def test_every_send_goes_through_when_google_cannot_be_asked():
    assert django_settings.LIVE["recaptcha"]["fail_open_on_unavailable"] == {action(registry[name]) for name in SENDS}


@pytest.mark.parametrize("name", sorted(SENDS))
def test_the_token_is_neither_published_nor_kept(name):
    op = registry[name]
    assert "recaptcha_token" not in op.input.model_json_schema().get("properties", {})
    assert op.input.model_fields["recaptcha_token"].exclude is True


# The door


@pytest.mark.usefixtures("hub_a", "recaptcha_on")
@HUB_DB
class TestTheDoorAsksGoogle:
    def test_a_booking_without_a_token_is_refused_in_the_visitor_s_language_and_nothing_is_booked(
        self, client, anytime, google
    ):
        salon = open_salon()
        refused = door(client, "online_booking.public.book", booking_data(salon), HTTP_ACCEPT_LANGUAGE="es")
        assert refused.status_code == 400
        assert refused.json()["error"] == {
            "code": "recaptcha_failed",
            "message": "No hemos podido comprobar que eres una persona. Vuelve a intentarlo.",
        }
        assert (Appointment.objects.count(), google.asked) == (0, [])

    def test_a_person_s_booking_is_made_and_google_was_asked_for_its_action(self, client, anytime, google):
        salon = open_salon()
        booked = door(client, "online_booking.public.book", booking_data(salon, recaptcha_token="tok"))
        assert booked.status_code == 200, booked.content
        assert Appointment.objects.filter(number=booked.json()["number"]).exists()
        assert google.asked == [("tok", "online_booking_public_book")]

    def test_google_is_told_the_address_the_load_balancer_saw_not_one_the_visitor_wrote(
        self, client, anytime, google, settings
    ):
        settings.TRUSTED_PROXY_HOPS = 1
        salon = open_salon()
        booked = door(
            client,
            "online_booking.public.book",
            booking_data(salon, recaptcha_token="tok"),
            # As Daphne behind the load balancer gives it: the first entry, which the visitor wrote, as the address.
            HTTP_X_FORWARDED_FOR="not-an-address, 203.0.113.9",
            REMOTE_ADDR="not-an-address",
        )
        assert booked.status_code == 200, booked.content
        assert google.addresses == ["203.0.113.9"]

    def test_a_booking_the_database_cut_before_it_ran_asks_google_once(self, client, anytime, google, monkeypatch):
        book, cuts = registry["online_booking.public.book"], [DatabaseCut(repeatable=True)]
        books = book.fn

        def cut_once(ctx, data):
            if cuts:
                raise cuts.pop()
            return books(ctx, data)

        monkeypatch.setattr(book, "fn", cut_once)
        salon = open_salon()
        booked = door(client, "online_booking.public.book", booking_data(salon, recaptcha_token="tok"))
        assert booked.status_code == 200, booked.content
        assert (cuts, google.asked) == ([], [("tok", "online_booking_public_book")])

    def test_the_team_s_preview_books_without_a_token(self, client, make_user, anytime, google):
        client.force_login(make_user("boss", host=A.key, role="hub_owner"))
        salon = open_salon()
        booked = client.post(
            "/api/online_booking/public/book",
            json.dumps(booking_data(salon)),
            content_type="application/json",
            HTTP_HOST=HOST,
        )
        assert booked.status_code == 200, booked.content
        assert google.asked == []

    def test_a_bot_s_booking_is_refused(self, client, anytime, google):
        google.score = 0.1
        salon = open_salon()
        refused = door(client, "online_booking.public.book", booking_data(salon, recaptcha_token="tok"))
        assert (refused.status_code, refused.json()["error"]["code"]) == (400, "recaptcha_failed")
        assert Appointment.objects.count() == 0

    def test_with_google_down_the_booking_is_made(self, client, anytime, google):
        google.down = True
        salon = open_salon()
        booked = door(client, "online_booking.public.book", booking_data(salon, recaptcha_token="tok"))
        assert booked.status_code == 200, booked.content
        assert google.asked == [("tok", "online_booking_public_book")]

    def test_the_page_s_reads_never_ask_google(self, client, anytime, google):
        salon = open_salon()
        assert door(client, "online_booking.public.page").status_code == 200
        assert door(client, "online_booking.public.services", {"limit": 100}).status_code == 200
        slots = door(
            client, "online_booking.public.slots", {"service_ids": [str(salon.cut.id)], "date": TUESDAY.isoformat()}
        )
        assert slots.status_code == 200
        assert google.asked == []

    def test_a_chat_message_without_a_token_is_refused_before_it_is_kept(self, client, google):
        cache.clear()
        sent = door(client, "chat.public.send", first_message())
        assert (sent.status_code, sent.json()["error"]["code"]) == (400, "recaptcha_failed")
        assert (ChatConversation.objects.count(), google.asked) == (0, [])

    def test_bringing_a_file_of_the_conversation_is_a_read_and_never_asks_google(self, client, google):
        # The photos are brought as soon as their message is on screen; what the visitor sends goes in the message.
        cache.clear()
        asked = {"key": "k" * 43, "attachment_id": str(uuid.uuid7())}
        file = door(client, "chat.public.attachment", asked)
        assert file.json()["error"]["code"] != "recaptcha_failed"
        assert google.asked == []

    def test_a_person_s_chat_message_goes_and_the_page_s_other_calls_never_ask(self, client, google):
        cache.clear()
        sent = door(client, "chat.public.send", first_message(recaptcha_token="tok"))
        assert sent.status_code == 200, sent.content
        assert door(client, "chat.public.messages", {"key": sent.json()["key"]}).status_code == 200
        assert door(client, "chat.public.page").status_code == 200
        # The emails are stopped from the link of an email, with its key: the page's own key cannot.
        email_key = key_for(hub_id(A), first_message()["email"])
        assert door(client, "chat.public.confirm", {"key": email_key}).status_code == 200
        stopped = door(client, "chat.public.set_emails", {"key": email_key, "emails": False})
        assert (stopped.status_code, stopped.json()) == (200, {"emails": False})
        assert google.asked == [("tok", "chat_public_send")]

    def test_the_assistant_books_by_the_same_operation_without_a_token(self, anytime, google):
        salon = open_salon()
        assert public("book", booking_data(salon)).number
        assert google.asked == []


# The page


@pytest.mark.usefixtures("spa_manifest", "hub_a")
@HUB_DB
class TestThePage:
    def test_switched_on_the_booking_page_gets_the_site_key_and_its_send_s_action(self, client, recaptcha_on):
        page = client.get(f"/p/{A.key}/book", HTTP_HOST=HOST)
        _, block = json_block(page, "public-door")
        assert block["recaptcha"] == {
            "site_key": "site-key",
            "actions": {"online_booking.public.book": "online_booking_public_book"},
        }

    def test_switched_on_the_chat_page_gets_the_action_of_its_message_alone_and_admits_google(self, client, recaptcha_on):
        page = client.get("/chat", HTTP_HOST=HOST)
        block = data_block(page.content.decode(), "public-door")
        assert block["recaptcha"]["actions"] == {"chat.public.send": "chat_public_send"}
        assert all(origin in csp_directives(page)["script-src"] for origin in GOOGLE_SCRIPTS)

    def test_switched_on_only_the_pages_that_send_admit_google(self, client, recaptcha_on):
        page = csp_directives(client.get(f"/p/{A.key}/book", HTTP_HOST=HOST))
        assert all(origin in page["script-src"] for origin in GOOGLE_SCRIPTS)
        assert "https://www.google.com/recaptcha/" in page["frame-src"]
        assert "goog#html" in page["trusted-types"]
        for elsewhere in (f"/p/{A.key}/invoice", "/demo/items"):
            assert "recaptcha" not in client.get(elsewhere, HTTP_HOST=HOST)["Content-Security-Policy"]

    def test_switched_off_nothing_of_google(self, client):
        page = client.get(f"/p/{A.key}/book", HTTP_HOST=HOST)
        _, block = json_block(page, "public-door")
        assert "recaptcha" not in block
        assert "recaptcha" not in page["Content-Security-Policy"]
