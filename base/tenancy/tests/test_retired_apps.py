"""A business that had on an app the code no longer has (Payments, Cart and checkout): its rows of
``base.AppActivation`` are no app of its. What a migration does with that app's tables is ``test_migrator_schema.py``."""

import pytest

from base import activation, apps_on
from base.activation import ON, Activation
from base.models.activation import AppActivation
from base.tenancy.tests.business import HUB_DB, A, in_business_a
from base.tests.test_app_activation import app_list, enable, rows, set_rows, with_limit

__all__ = ["in_business_a"]

RETIRED = ("payment", "cart_checkout")


def test_the_code_has_neither_app():
    assert not set(RETIRED) & set(activation.module_graph())


@pytest.fixture
def had_them_on():
    """Business A with Tasks and the two retired apps on, each chosen by the business."""
    set_rows(task="on*")
    AppActivation.objects.bulk_create(AppActivation(host=A.key, app=app, state=ON, chosen=True) for app in RETIRED)


@HUB_DB
def test_its_apps_screen_lists_and_counts_only_the_apps_of_the_code(had_them_on):
    document = app_list()

    assert not set(RETIRED) & {app["id"] for app in document["apps"]}
    assert document["enabled"] == 1
    assert not set(RETIRED) & apps_on.active_apps(A)


@HUB_DB
def test_they_take_no_place_of_its_plan_and_their_rows_stay_as_they_were(had_them_on):
    with_limit(A.key, 2)  # Tasks and one more: the two retired would fill it if they counted

    enable("reports")

    assert app_list()["enabled"] == 2
    assert {app: rows()[app] for app in RETIRED} == {app: Activation(ON, True) for app in RETIRED}
