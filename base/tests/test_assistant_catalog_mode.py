"""The businesses whose assistant of the browser reads the catalogue of operations (``base/assistant_catalog_mode.py``)."""

import pytest

from base import assistant_catalog_mode
from base.tenancy.tests.business import A


def test_it_is_off_everywhere_unless_the_deployment_names_a_business(settings):
    settings.ASSISTANT_BROWSER_HUBS = ["*"]
    assert settings.ASSISTANT_CATALOG_HUBS == []
    assert assistant_catalog_mode.is_on(A) is False


@pytest.mark.parametrize(("hubs", "on"), [(["other"], False), (["other", A.key], True), (["*"], True)])
def test_it_is_on_in_the_businesses_named_or_in_all(settings, hubs, on):
    settings.ASSISTANT_BROWSER_HUBS = ["*"]
    settings.ASSISTANT_CATALOG_HUBS = hubs
    assert assistant_catalog_mode.is_on(A) is on


def test_it_is_off_where_the_assistant_of_the_browser_is(settings):
    settings.ASSISTANT_BROWSER_HUBS = []
    settings.ASSISTANT_CATALOG_HUBS = ["*"]
    assert assistant_catalog_mode.is_on(A) is False
