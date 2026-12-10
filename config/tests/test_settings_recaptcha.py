"""reCAPTCHA Enterprise on the sends of the public pages (the chat's message and file, the booking): off by default,
and switched on only with both keys, the same as erplora.com's."""

import pytest
from django.core.exceptions import ImproperlyConfigured

from config.tests.settings_env import DEVELOPMENT_ENV, PRODUCTION_ENV

KEYS = {"RECAPTCHA_SITE_KEY": "site-key-of-the-page", "RECAPTCHA_API_KEY": "api-key-of-the-server"}
#: The sends of the public door, let through when Google cannot be asked.
SENDS = {"chat_public_send", "chat_public_attachment", "online_booking_public_book"}


@pytest.mark.parametrize("env", [DEVELOPMENT_ENV, PRODUCTION_ENV])
def test_off_by_default_with_or_without_keys(load_settings, env):
    recaptcha = load_settings(**env, **KEYS)["LIVE"]["recaptcha"]
    assert recaptcha["enabled"] is False
    assert load_settings(**env)["LIVE"]["recaptcha"]["enabled"] is False


def test_switched_on_it_hands_live_the_keys_the_project_and_the_threshold(load_settings):
    recaptcha = load_settings(**PRODUCTION_ENV, **KEYS, RECAPTCHA_ENABLED="true")["LIVE"]["recaptcha"]
    assert recaptcha == {
        "enabled": True,
        "project": "erplora",
        "site_key": "site-key-of-the-page",
        "api_key": "api-key-of-the-server",
        "min_score": 0.5,
        "fail_open_on_unavailable": SENDS,
    }


def test_the_project_and_the_threshold_come_from_the_environment(load_settings):
    loaded = load_settings(
        **PRODUCTION_ENV, **KEYS, RECAPTCHA_ENABLED="true", RECAPTCHA_PROJECT="other", RECAPTCHA_MIN_SCORE="0.7"
    )
    assert (loaded["LIVE"]["recaptcha"]["project"], loaded["LIVE"]["recaptcha"]["min_score"]) == ("other", 0.7)


@pytest.mark.parametrize("missing", ["RECAPTCHA_SITE_KEY", "RECAPTCHA_API_KEY"])
def test_switched_on_without_a_key_the_process_does_not_start(load_settings, missing):
    env = {name: value for name, value in KEYS.items() if name != missing}
    with pytest.raises(ImproperlyConfigured, match=missing):
        load_settings(**PRODUCTION_ENV, **env, RECAPTCHA_ENABLED="true")


@pytest.mark.parametrize("score", ["1.5", "-0.1", "half"])
def test_a_threshold_out_of_0_to_1_does_not_start(load_settings, score):
    with pytest.raises(ImproperlyConfigured, match="RECAPTCHA_MIN_SCORE"):
        load_settings(**PRODUCTION_ENV, RECAPTCHA_MIN_SCORE=score)


def test_the_hub_s_own_policy_never_names_recaptcha(load_settings):
    # Only the public pages that send admit Google's scripts, on their own response (base.public_recaptcha).
    policy = load_settings(**PRODUCTION_ENV, **KEYS, RECAPTCHA_ENABLED="true")["SECURE_CSP"]
    assert not [source for sources in policy.values() for source in sources if "recaptcha" in str(source)]
