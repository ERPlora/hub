"""The businesses the assistant that works from the browser is on in (``base/assistant/browser_mode.py``)."""

import pytest
from live.errors import OperationError

from base.assistant import browser_mode
from base.tenancy.tests.business import A, B


def test_it_is_off_everywhere_unless_the_deployment_names_a_business(settings):
    assert settings.ASSISTANT_BROWSER_HUBS == []
    assert browser_mode.is_on(A) is False


def test_it_is_on_only_in_the_businesses_named(settings):
    settings.ASSISTANT_BROWSER_HUBS = ["other"]
    assert browser_mode.is_on(A) is False
    settings.ASSISTANT_BROWSER_HUBS = ["other", A.key]
    assert browser_mode.is_on(A) is True


def test_an_asterisk_turns_it_on_in_every_business(settings):
    settings.ASSISTANT_BROWSER_HUBS = ["*"]
    assert browser_mode.is_on(A) is True
    assert browser_mode.is_on(B) is True


def test_where_it_is_off_it_is_refused_with_its_own_code(settings):
    settings.ASSISTANT_BROWSER_HUBS = []
    with pytest.raises(OperationError) as caught:
        browser_mode.require(A)
    assert (caught.value.code, caught.value.status) == ("base.assistant_browser_off", 403)
    settings.ASSISTANT_BROWSER_HUBS = [A.key]
    browser_mode.require(A)
