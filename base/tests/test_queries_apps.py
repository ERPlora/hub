"""``base.app.list``: the Apps screen.

Every module of the deployment the scope shows (``home.shown_modules.shown_modules``), from its ``LiveAppConfig`` in
this process (never the SaaS): name, icon, category, one line, whether it is paid and where its right comes from
(``base.entitlement``), its state (``on``, or ``blocked`` without the right), the first screen this person may open,
what it needs and what needs it, and erplora.com's Store of this business's modules. Re-run when the SaaS's photo
changes (``base.hub.state_applied``): a module bought there turns up here without reloading.
"""

import pytest
from django.apps import apps
from live.context import OperationContext
from live.live_registry import live_registry
from live.meta import module_configs
from live.operations import get

from base.events import HUB_STATE_APPLIED
from base.models import Hub
from base.schemas.apps import AppListIn, AppListOut
from base.tenancy.context import use_hub
from base.tenancy.tests.business import HOST, HUB_DB, A, B, in_business_a

pytestmark = HUB_DB

#: Business A, entered for every test with its own database.
__all__ = ["in_business_a"]

HOME = "base.view_home"


def app_list(*permissions, scope=A, language="en"):
    ctx = OperationContext(scope=scope, actor="ana", permissions=frozenset({HOME, *permissions}), language=language)
    return get("base.app.list")(ctx, AppListIn()).model_dump(mode="json")


def by_id(document):
    return {app["id"]: app for app in document["apps"]}


def keep(slug, state):
    Hub.objects.update_or_create(slug=slug, defaults={"status": "ready", "state": state, "state_version": 1})


@pytest.fixture
def paid_demo(monkeypatch):
    """The reference app, sold: no module of the deployment is paid yet, so a test makes one."""
    monkeypatch.setattr(apps.get_app_config("demo"), "premium", True)


def test_declaration():
    op = get("base.app.list")
    assert (op.kind, op.permission, op.input, op.output) == ("query", HOME, AppListIn, AppListOut)
    assert "base.app.list" in live_registry.affected([HUB_STATE_APPLIED])


def test_every_module_of_the_deployment_from_its_own_config():
    document = app_list()
    shown = [config for config in module_configs()]
    assert [app["id"] for app in document["apps"]] == [config.label for config in shown]
    assert "base" not in by_id(document)  # the platform is always there and never listed
    demo = by_id(document)["demo"]
    config = apps.get_app_config("demo")
    assert {key: demo[key] for key in ("name", "icon", "category", "summary", "premium", "right", "state")} == {
        "name": str(config.verbose_name),
        "icon": config.navigation[0].icon,
        "category": config.category,
        "summary": str(config.summary),
        "premium": False,
        "right": "free",
        "state": "on",
    }


def test_each_app_shows_the_icon_the_shell_paints_for_it():
    """The icon of an app is its first menu entry's, as the launcher and «My apps» paint it (registered in the shell:
    frontend/icons.test.ts); without a menu, the shell's own for an app. The module's ``icon`` is the store's, baked
    apart for erplora.com (base/catalog/app_registry.py), and HubIcon refuses a name the shell does not know: the whole screen went
    blank on Staff's ``ion:id-card-outline``."""
    document = by_id(app_list())
    for config in module_configs():
        expected = config.navigation[0].icon if config.navigation else "ion:apps-outline"
        assert document[config.label]["icon"] == expected, config.label
    assert document["staff"]["icon"] != apps.get_app_config("staff").icon


def test_names_and_categories_in_the_language_of_who_asks():
    tax_es = by_id(app_list(language="es"))["tax"]
    tax_en = by_id(app_list(language="en"))["tax"]
    assert (tax_en["name"], tax_es["name"]) == ("Taxes", "Impuestos")
    assert (tax_en["category_label"], tax_es["category_label"]) == (
        "Sales, payments and tax",
        "Venta, cobro y fiscalidad",
    )


def test_each_app_says_whether_the_business_must_have_it_on_in_its_country():
    """hub#997: Apps says «Mandatory in {country}» of what the business's country requires (each app declares it:
    Taxes everywhere, VeriFactu in Spain), on or off; A has no country, so it is in Spain."""
    document = app_list()
    mandatory = {row["id"] for row in document["apps"] if row["mandatory"]}
    assert mandatory == {"tax", "verifactu"}
    assert document["country_name"] == "Spain"
    assert app_list(language="es")["country_name"] == "España"

    Hub.objects.filter(slug=A.key).update(country="PL")
    document = app_list(language="es")
    assert {row["id"] for row in document["apps"] if row["mandatory"]} == {"tax"}
    assert document["country_name"] == "Polonia"


def test_each_business_reads_its_own_country(hub_b):
    Hub.objects.filter(slug=A.key).update(country="PL")
    Hub.objects.filter(slug=B.key).update(country="ES")
    in_a = by_id(app_list())["verifactu"]["mandatory"]
    with use_hub(hub_b):
        in_b = by_id(app_list(scope=B))["verifactu"]["mandatory"]
    assert (in_a, in_b) == (False, True)


def test_open_leads_to_the_first_screen_of_the_app_for_who_may_see_it():
    """«Open» only where the person has a screen to open; no permission of the app, no «Open»."""
    with_permission = by_id(app_list("demo.view"))["demo"]
    without = by_id(app_list())["demo"]
    assert (with_permission["path"], without["path"]) == ("/demo/items", None)


def test_open_leads_to_the_first_screen_the_person_may_open_not_the_first_of_the_menu():
    """Whoever may only ask for time off opens Staff on «Time off»; whoever only reads the taxes for the till has no
    screen of Taxes to open."""
    document = by_id(app_list("staff.view_time_off", "staff.request_time_off", "tax.view"))
    assert (document["staff"]["path"], document["tax"]["path"]) == ("/staff/time-off", None)


def test_what_an_app_needs_and_what_needs_it():
    """What comes along with an app (its ``requires``, transitively) and what an app is needed by."""
    document = by_id(app_list())
    for config in module_configs():
        assert set(document[config.label]["requires"]) >= set(config.requires)
    invoice = apps.get_app_config("invoice")
    for required in invoice.requires:
        assert "invoice" in document[required]["required_by"]


def test_the_store_of_this_business(settings):
    settings.SAAS_URL = "https://erplora.com"
    hub = Hub.objects.get(slug=A.key)
    assert app_list()["store_url"] == f"https://erplora.com/dashboard/store/modules?business={hub.id}"


def test_a_paid_app_without_its_right_is_blocked_and_says_so(paid_demo):
    """Bought on erplora.com; until then its state is ``blocked`` and it has no «Open»."""
    keep(A.key, {"modules": []})
    demo = by_id(app_list("demo.view"))["demo"]
    assert {key: demo[key] for key in ("premium", "right", "state", "path")} == {
        "premium": True,
        "right": "missing",
        "state": "blocked",
        "path": None,
    }


def test_a_paid_app_says_where_its_right_comes_from(paid_demo, hub_b):
    """«Included in your plan» or «Subscribed», from the SaaS's photo."""
    keep(A.key, {"modules": [{"id": "demo", "source": "plan"}]})
    keep(B.key, {"modules": [{"id": "demo", "source": "purchase"}]})
    in_a = by_id(app_list("demo.view"))["demo"]
    with use_hub(hub_b):
        in_b = by_id(app_list("demo.view", scope=B))["demo"]
    assert (in_a["right"], in_a["state"], in_a["path"]) == ("plan", "on", "/demo/items")
    assert (in_b["right"], in_b["state"]) == ("purchase", "on")


def test_each_business_reads_its_own_photo(paid_demo, hub_b):
    keep(A.key, {"modules": [{"id": "demo", "source": "purchase"}]})
    keep(B.key, {"modules": []})
    assert by_id(app_list(scope=A))["demo"]["state"] == "on"
    with use_hub(hub_b):
        assert by_id(app_list(scope=B))["demo"]["state"] == "blocked"


def test_a_module_out_of_the_store_stays_out_on_a_customers_hub(settings):
    settings.SHOW_UNLISTED_MODULES = False
    assert "demo" not in by_id(app_list())


def test_an_anonymous_visitor_or_a_stranger_gets_no_list(client):
    response = client.get("/api/apps", HTTP_HOST=HOST)
    assert response.status_code in (401, 403)


def test_over_http(client, make_user):
    from django.urls import resolve

    from base.api.apps import router

    [route] = router.path_operations["/apps"].operations
    assert (route.methods, route.operation_id) == (["GET"], "base.app.list")
    assert resolve("/api/apps").url_name
    client.force_login(make_user("ana", host=A.key, role="hub_employee"))
    response = client.get("/api/apps", HTTP_HOST=HOST, HTTP_ACCEPT_LANGUAGE="es")
    assert response.status_code == 200
    assert by_id(response.json())["tax"]["name"] == "Impuestos"


# ── base.plan.usage: how much of the plan's limits the business uses ─────────────────────────────────────────


def plan_usage(*permissions, scope=A):
    from base.schemas.usage import PlanUsageIn

    ctx = OperationContext(scope=scope, actor="ana", permissions=frozenset(permissions), language="en")
    return get("base.plan.usage")(ctx, PlanUsageIn()).model_dump(mode="json")


def test_plan_usage_is_for_who_runs_the_business():
    from base.schemas.usage import PlanUsageIn, PlanUsageOut

    op = get("base.plan.usage")
    assert (op.kind, op.permission, op.input, op.output) == ("query", "base.administer_hub", PlanUsageIn, PlanUsageOut)
    assert "base.plan.usage" in live_registry.affected([HUB_STATE_APPLIED])


def test_the_people_against_the_plans_limit_and_the_devices_limit(make_user):
    keep(A.key, {"plan": {"slug": "starter", "max_users": 3, "max_devices": 2}})
    make_user("ana", host=A.key, role="hub_owner")
    make_user("leo", host=A.key, role="hub_employee")
    make_user("old", host=A.key, role="hub_employee", is_active=False)
    make_user("bea", host=B.key, role="hub_owner")

    usage = plan_usage("base.administer_hub")
    assert (usage["known"], usage["demo"]) == (True, False)
    assert usage["people"] == {"used": 2, "limit": 3}
    # The devices in use are those with a session open here (base/tests/test_access_devices.py): none yet.
    assert usage["devices"] == {"used": 0, "limit": 2}
    # A's own database, not measured yet: its size comes with the night's measure (base/tests/test_usage.py,
    # BASE-F40); the rest of what this answer says of the business, in base/tests/test_plan_usage_figures.py.
    assert usage["database"] == {"bytes": None, "day": None}


def test_the_people_the_photo_names_take_a_place_before_they_enter(make_user):
    keep(A.key, {
        "plan": {"slug": "starter", "max_users": 3, "max_devices": 2},
        "members": [
            {"user_id": "ana", "role": "hub_owner", "email": "ana@example.com", "name": "Ana"},
            {"user_id": "pau", "role": "hub_employee", "email": "pau@example.com", "name": "Pau"},
            {"user_id": "firm", "role": "hub_accountant", "email": "firm@example.com", "name": "Firm"},
        ],
    })
    make_user("saas:ana", host=A.key, role="hub_owner")
    make_user("tea", host=A.key, role="hub_accountant")

    assert plan_usage("base.administer_hub")["people"] == {"used": 2, "limit": 3}


def test_zero_in_the_plan_is_no_limit():
    keep(A.key, {"plan": {"slug": "standard", "max_users": 0, "max_devices": 0}})
    usage = plan_usage("base.administer_hub")
    assert (usage["people"]["limit"], usage["devices"]["limit"]) == (None, None)


@pytest.mark.parametrize("state", [{}, {"plan": None}, {"plan": "free"}, {"plan": {"slug": "x", "max_users": "3"}}])
def test_without_a_readable_plan_it_says_it_does_not_know_it(state):
    keep(A.key, state)
    usage = plan_usage("base.administer_hub")
    assert usage["known"] is False
    assert (usage["people"]["limit"], usage["devices"]["limit"]) == (None, None)


def test_each_business_its_own_plan(make_user, hub_b):
    keep(A.key, {"plan": {"max_users": 3, "max_devices": 1}})
    keep(B.key, {"plan": {"max_users": 10, "max_devices": 5}})
    with use_hub(hub_b):
        assert plan_usage("base.administer_hub", scope=B)["people"]["limit"] == 10


def test_plan_usage_over_http(client, make_user):
    from django.urls import resolve

    from base.api.apps import router

    [route] = router.path_operations["/system/plan"].operations
    assert (route.methods, route.operation_id) == (["GET"], "base.plan.usage")
    assert resolve("/api/system/plan").url_name
    keep(A.key, {"plan": {"max_users": 3, "max_devices": 2}})
    client.force_login(make_user("leo", host=A.key, role="hub_employee"))
    assert client.get("/api/system/plan", HTTP_HOST=HOST).status_code == 403
    client.force_login(make_user("ana", host=A.key, role="hub_owner"))
    assert client.get("/api/system/plan", HTTP_HOST=HOST).json()["people"] == {"used": 2, "limit": 3}
