"""«My profile»: one's own name, contact email, photo, language and appearance in this hub.

The profile is always the person's who has the session. The name and the contact email are this business's: the
contact email is not the one to sign in with and never gives nor takes any access. The language and the appearance
follow the person on any device of the hub; empty = the business's.

The hub is ``hub_a``, on a database of its own as every business is: its profiles, PINs and events are read there,
inside its context.
"""

import base64
import io
import json

import pytest
from django.conf import settings
from django.core.files.storage import storages
from live.models import OutboxEvent
from PIL import Image as PILImage

from base.models.access import AccessSettings, Credential
from base.models import Hub, Membership
from base.models.profile import Profile
from base.tenancy.context import use_hub
from base.tests.roles import a_role, held_by
from base.tests.test_auth_views import A, HOST, ON_HUB_A, callback

pytestmark = ON_HUB_A


def get(client, path="/api/me/profile", language="en"):
    response = client.get(path, HTTP_HOST=HOST, HTTP_ACCEPT_LANGUAGE=language)
    assert response.status_code == 200, response.content
    return response.json()


def post(client, path, body):
    return client.post(f"/api{path}", json.dumps(body), content_type="application/json", HTTP_HOST=HOST)


def png(side=8) -> str:
    buffer = io.BytesIO()
    PILImage.new("RGB", (side, side), "teal").save(buffer, format="PNG")
    return base64.b64encode(buffer.getvalue()).decode()


@pytest.fixture
def ana(client, make_user, settings):
    # ``storages["hub_files"]`` in memory, empty for each test (as apps/website/tests/conftest.py does).
    settings.STORAGES = {**settings.STORAGES, "hub_files": {"BACKEND": "django.core.files.storage.InMemoryStorage"}}
    storages._storages.pop("hub_files", None)
    user = make_user("saas:1", host=A, role=Membership.Role.MANAGER, first_name="Ana", email="ana@erplora.test")
    client.force_login(user)
    yield user
    storages._storages.pop("hub_files", None)


def test_without_a_profile_it_is_the_account_s_name_and_the_business_s_preferences(client, ana):
    answer = get(client)
    assert (answer["first_name"], answer["last_name"], answer["contact_email"]) == ("Ana", "", "")
    assert (answer["language"], answer["theme_mode"], answer["palette"], answer["avatar_url"]) == ("", "", "", "")
    assert (answer["role"], answer["has_pin"], answer["current_pin_length"], answer["pin_length"]) == ("Manager", False, None, 4)


def test_saving_my_data_names_me_so_in_this_hub(client, ana, hub_a):
    response = post(client, "/me/profile/update", {"first_name": " Ana María ", "last_name": "López", "contact_email": "ana@bar.example"})
    assert response.status_code == 200
    assert (response.json()["first_name"], response.json()["last_name"]) == ("Ana María", "López")
    assert client.get("/api/me", HTTP_HOST=HOST).json()["user"]["label"] == "Ana María López"
    with use_hub(hub_a):
        assert OutboxEvent.objects.filter(name="base.profile.updated").count() == 1


def test_a_wrong_contact_email_says_so_in_its_own_words_never_taking_django_s_message_from_other_apps(client, ana):
    # «Enter a valid email address.» is Django's, which other apps' catalogues translate their own way (Personal's
    # member form): base's catalogue comes first, so translating it here changed theirs (apps/staff test_schemas).
    response = client.post(
        "/api/me/profile/update",
        json.dumps({"first_name": "Ana", "last_name": "", "contact_email": "nope"}),
        content_type="application/json",
        HTTP_HOST=HOST,
        HTTP_ACCEPT_LANGUAGE="es",
    )
    assert response.json()["error"]["code"] == "base.email_invalid"
    assert response.json()["error"]["message"] == "Escribe un correo de contacto válido."
    catalogue = settings.BASE_DIR / "base" / "locale" / "es" / "LC_MESSAGES" / "django.po"
    assert 'msgid "Enter a valid email address."' not in catalogue.read_text()


def test_the_contact_email_must_be_an_email_and_gives_no_access(client, ana):
    assert post(client, "/me/profile/update", {"first_name": "Ana", "last_name": "", "contact_email": "nope"}).status_code == 422
    post(client, "/me/profile/update", {"first_name": "Ana", "last_name": "", "contact_email": "boss@bar.example"})
    assert ana.__class__.objects.get(pk=ana.pk).email == "ana@erplora.test"


def test_the_language_and_the_appearance_are_kept_and_the_language_applies_at_once(client, ana, hub_a):
    response = post(client, "/me/preferences", {"language": "en", "theme_mode": "dark", "palette": "forest"})
    assert response.status_code == 200
    assert response.cookies[settings.LANGUAGE_COOKIE_NAME].value == "en"
    with use_hub(hub_a):
        profile = Profile.objects.get(username="saas:1")
    assert (profile.language, profile.theme_mode, profile.palette) == ("en", "dark", "forest")
    back = post(client, "/me/preferences", {"language": "", "theme_mode": "", "palette": ""})
    business = Hub.objects.get(pk=hub_a.pk).language or settings.LANGUAGE_CODE
    assert back.cookies[settings.LANGUAGE_COOKIE_NAME].value == business


def test_the_interface_size_is_the_device_s_and_the_profile_neither_keeps_nor_returns_it(client, ana, hub_a):
    response = post(client, "/me/preferences", {"ui_scale": 90})
    assert response.status_code == 422
    assert response.json()["error"]["code"] == "invalid_payload"
    with use_hub(hub_a):
        assert not OutboxEvent.objects.filter(name="base.profile.updated").exists()
    assert "ui_scale" not in post(client, "/me/preferences", {"theme_mode": "dark"}).json()
    assert "ui_scale" not in get(client)


@pytest.mark.parametrize(
    "body",
    [
        {"language": "fr", "theme_mode": "", "palette": ""},
        {"language": "", "theme_mode": "neon", "palette": ""},
        {"language": "", "theme_mode": "", "palette": "pink"},
    ],
)
def test_a_preference_it_does_not_offer_is_refused(client, ana, body):
    assert post(client, "/me/preferences", body).status_code == 422


#: What «My profile» keeps for a person who chose each of their preferences.
CHOSEN = {"language": "es", "theme_mode": "dark", "palette": "forest"}


@pytest.mark.parametrize(
    "change",
    [
        {"language": "en"},
        {"theme_mode": "light"},
        {"palette": "ocean"},
        # Back to the business's is a choice as any other: only the one that is sent.
        {"language": ""},
        {"theme_mode": ""},
        {"palette": ""},
    ],
)
def test_a_preference_that_is_not_sent_stays_as_it_was(client, ana, hub_a, change):
    assert post(client, "/me/preferences", CHOSEN).status_code == 200
    response = post(client, "/me/preferences", change)
    assert response.status_code == 200, response.content
    with use_hub(hub_a):
        profile = Profile.objects.get(username="saas:1")
    expected = {**CHOSEN, **change}
    assert {name: getattr(profile, name) for name in expected} == expected
    answer = response.json()
    assert {name: answer[name] for name in ("theme_mode", "palette")} == {
        name: expected[name] for name in ("theme_mode", "palette")
    }


def test_a_preference_sent_as_null_stays_as_it_was(client, ana):
    assert post(client, "/me/preferences", CHOSEN).status_code == 200
    body = {"language": "en", "theme_mode": None, "palette": None}
    assert post(client, "/me/preferences", body).status_code == 200
    answer = get(client)
    assert {name: answer[name] for name in CHOSEN} == {**CHOSEN, "language": "en"}


@pytest.mark.parametrize("body", [{}, {"language": None, "palette": None}])
def test_preferences_that_name_none_are_refused_and_change_nothing(client, ana, hub_a, body):
    assert post(client, "/me/preferences", CHOSEN).status_code == 200
    response = post(client, "/me/preferences", body)
    assert response.status_code == 422
    assert response.json()["error"]["code"] == "invalid_payload"
    with use_hub(hub_a):
        assert OutboxEvent.objects.filter(name="base.profile.updated").count() == 1
    answer = get(client)
    assert {name: answer[name] for name in CHOSEN} == CHOSEN


def test_the_first_preference_of_a_person_leaves_the_others_as_the_business_s(client, ana):
    assert post(client, "/me/preferences", {"theme_mode": "dark"}).status_code == 200
    answer = get(client)
    assert {name: answer[name] for name in CHOSEN} == {"language": "", "theme_mode": "dark", "palette": ""}


def test_a_photo_is_kept_in_the_hub_s_files_and_shown_to_its_people_only(client, ana):
    response = post(client, "/me/avatar", {"content_type": "image/png", "data_base64": png()})
    assert response.status_code == 200
    url = response.json()["avatar_url"]
    assert url.startswith("/p/media/") and "/avatars/" in url
    assert client.get(url, HTTP_HOST=HOST).status_code == 200
    assert type(client)().get(url, HTTP_HOST=HOST).status_code == 404
    assert get(client)["avatar_url"] == url


def test_a_file_that_is_no_photo_or_too_heavy_is_refused(client, ana):
    not_png = base64.b64encode(b"hello").decode()
    assert post(client, "/me/avatar", {"content_type": "image/png", "data_base64": not_png}).status_code == 422
    assert post(client, "/me/avatar", {"content_type": "image/gif", "data_base64": png()}).status_code == 422
    heavy = base64.b64encode(b"\x00" * (2 * 1024 * 1024 + 1)).decode()
    assert post(client, "/me/avatar", {"content_type": "image/png", "data_base64": heavy}).status_code == 422


def test_removing_the_photo(client, ana):
    post(client, "/me/avatar", {"content_type": "image/png", "data_base64": png()})
    assert post(client, "/me/avatar/remove", {}).status_code == 200
    assert get(client)["avatar_url"] == ""


def test_it_says_whether_i_have_a_pin(client, ana, hub_a):
    with use_hub(hub_a):
        Credential.objects.create(username="saas:1", pin_hash="argon2$x")
    assert get(client)["has_pin"] is True


def test_my_current_pin_keeps_its_digits_and_a_new_one_takes_the_business_s(client, ana, hub_a):
    with use_hub(hub_a):
        AccessSettings.objects.create(pin_length=6)
    assert post(client, "/me/pin", {"pin": "482613"}).status_code == 200
    with use_hub(hub_a):
        AccessSettings.objects.update(pin_length=4)
    answer = get(client)
    assert (answer["has_pin"], answer["current_pin_length"], answer["pin_length"]) == (True, 6, 4)
    assert post(client, "/me/pin", {"pin": "9071", "current": "482613"}).status_code == 200
    assert get(client)["current_pin_length"] == 4


def test_without_a_session_there_is_no_profile(client, db):
    assert client.get("/api/me/profile", HTTP_HOST=HOST).status_code == 401


def test_a_person_who_joins_with_an_account_without_a_name_is_not_named_by_their_address(client, fake_saas, hub_a):
    # erplora.com names an account without a name by its address.
    address = "nora.ruiz+bar@example.com"
    fake_saas(body={"user_id": "77", "email": address, "name": address, "locale": "es", "role": "hub_employee"})
    callback(client, {"code": "c1", "next": "/"})
    assert get(client)["first_name"] == "nora.ruiz+bar"
    post(client, "/me/preferences", {"language": "en", "theme_mode": "", "palette": ""})
    with use_hub(hub_a):
        assert Profile.objects.get(username="saas:77").first_name == "nora.ruiz+bar"


def test_a_person_whose_account_has_a_first_and_a_last_name_finds_each_in_its_own_field(client, fake_saas, hub_a):
    fake_saas(
        body={
            "user_id": "78",
            "email": "olga@example.com",
            "name": "Olga Propietaria",
            "first_name": "Olga",
            "last_name": "Propietaria",
            "locale": "es",
            "role": "hub_owner",
        }
    )
    callback(client, {"code": "c1", "next": "/"})
    answer = get(client)
    assert (answer["first_name"], answer["last_name"]) == ("Olga", "Propietaria")
    post(client, "/me/preferences", {"language": "en", "theme_mode": "", "palette": ""})
    with use_hub(hub_a):
        profile = Profile.objects.get(username="saas:78")
        assert (profile.first_name, profile.last_name) == ("Olga", "Propietaria")


class TestTheRoleIsTheOneThatRulesHere:
    """The role under the name and in «Role in this business» is the one that rules what the person may do here, named
    as Employees › Personal and the session name it: the business's own by the name it gave it, else the invitation's
    in the reader's language."""

    def test_with_a_role_of_the_business_it_is_that_one_by_its_name(self, client, make_user, hub_a):
        javi = make_user("saas:3", host=A, role=Membership.Role.EMPLOYEE, first_name="Javi")
        with use_hub(hub_a):
            held_by(javi, a_role("ZZA5-Camarero"))
        client.force_login(javi)
        assert get(client)["role"] == "ZZA5-Camarero"
        assert get(client, language="es")["role"] == "ZZA5-Camarero"
        assert get(client, path="/api/me")["role"] == "ZZA5-Camarero"

    def test_without_one_it_is_the_invitations_in_the_readers_language(self, client, ana):
        assert get(client, language="es")["role"] == "Encargado"
        assert get(client, path="/api/me", language="es")["role"] == "Encargado"

    def test_the_owner_keeps_the_one_of_the_invitation(self, client, make_user, hub_a):
        olga = make_user("saas:2", host=A, role=Membership.Role.OWNER, first_name="Olga")
        with use_hub(hub_a):
            held_by(olga, a_role("Cashier"))
        client.force_login(olga)
        assert get(client)["role"] == "Owner"
        assert get(client, path="/api/me")["role"] == "Owner"
