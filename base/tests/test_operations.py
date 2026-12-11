"""The context builder: scope = first label of the Host, permissions by Membership (and the role the business gave
the person, read from its own database, which its host's requests and its live streams' re-runs work in)."""

import dataclasses

import pytest
from django.contrib.auth.models import AnonymousUser
from django.http import Http404
from django.test import RequestFactory
from django.utils import translation
from live.context import OperationContext, Scope, get_builder, system_context
from live.errors import NotFound

from base import activation
from base.models import Membership
from base.operations import (
    call,
    prices_carry_tax,
    HostScopeResolver,
    HubContextBuilder,
    hub_id,
    is_demo_hub,
    is_platform_host,
    is_platform_hub,
)
from base.tenancy.context import use_hub
from base.tenancy.tests.business import HOST, HUB_DB, A


def request_for(host: str, user=None, language: str = "en"):
    request = RequestFactory().get("/", HTTP_HOST=host)
    request.user = user if user is not None else AnonymousUser()
    request.LANGUAGE_CODE = language
    return request


@pytest.fixture
def in_a(hub_a):
    """Business A entered, as a request to its host is (``base.middleware``) and a live re-run of it (``enter``)."""
    with use_hub(hub_a):
        yield hub_a


@pytest.mark.parametrize(
    ("host", "key"),
    [
        ("a.localhost:8000", "a"),
        ("b.localhost", "b"),
        ("B.localhost:8000", "b"),
        ("acme-2.localhost", "acme-2"),
        # A demo's host is a hub's too; whether it answers is the registry's (base.middleware).
        ("demo-0000beef.localhost:8000", "demo-0000beef"),
        # ERPlora's own hub: the one reserved name that is a hub's.
        ("erp.localhost:8000", "erp"),
        ("ERP.localhost", "erp"),
    ],
)
def test_scope_is_the_first_label_of_the_host(host, key):
    assert HostScopeResolver().resolve(request_for(host)) == Scope("host", key)


@pytest.mark.parametrize(
    "host",
    [
        # Reserved names (live.slugs): hubs is the Hub admin's host (no hub scope), the rest are blocked.
        "hubs.localhost:8000",
        "hub.localhost:8000",
        "www.localhost",
        "WWW.localhost:8000",
        "api.localhost",
        "test.localhost",
        # The name ERPlora's own hub had before is served no more.
        "erplora.localhost",
        # The bare host and an IP are no hub.
        "localhost:8000",
        "127.0.0.1:8000",
        # Invalid slugs.
        "-a.localhost",
        "a-.localhost",
        "ab.localhost",
        "xn--bcher-kva.localhost",
        # `demo` alone stays reserved.
        "demo.localhost:8000",
    ],
)
def test_a_host_that_is_no_hub_is_not_found(host):
    with pytest.raises(Http404):
        HostScopeResolver().resolve(request_for(host))


@pytest.mark.parametrize("host", ["hubs.localhost:8000", "HUBS.localhost", "hubs.localhost"])
def test_the_platform_host_is_the_first_label_hubs(host):
    assert is_platform_host(request_for(host))


@pytest.mark.parametrize(
    "host", ["a.localhost:8000", "hub.localhost:8000", "www.localhost", "localhost:8000", "127.0.0.1:8000", "hubsx.localhost"]
)
def test_any_other_host_is_not_the_platform_host(host):
    assert not is_platform_host(request_for(host))


def test_the_platform_host_follows_the_setting(settings):
    settings.PLATFORM_HOST_LABEL = "staff"
    assert is_platform_host(request_for("staff.localhost"))
    assert not is_platform_host(request_for("hubs.localhost"))


# ── HUB_BASE_DOMAIN: a hub is one label on the base domain ─────────────────────────────────────
# prod (erplora.com) and pre (pre.erplora.com) share one ALB, whose wildcard *.erplora.com also matches
# x.pre.erplora.com: the Hub of one environment never serves a host of the other.


@pytest.fixture
def base_domain(settings):
    """Production's slugs (3 letters at least) under the given base domain; any Host gets past
    ``ALLOWED_HOSTS``, which is not what these tests are about."""
    settings.LIVE = {**settings.LIVE, "hub_slug_min_length": 3}
    settings.ALLOWED_HOSTS = ["*"]

    def use(domain: str) -> None:
        settings.HUB_BASE_DOMAIN = domain

    return use


@pytest.mark.parametrize(
    ("domain", "host", "key"),
    [
        ("erplora.com", "acme.erplora.com", "acme"),
        ("erplora.com", "ACME.Erplora.com:443", "acme"),
        ("pre.erplora.com", "acme.pre.erplora.com", "acme"),
        ("localhost", "acme.localhost:8000", "acme"),
    ],
)
def test_with_a_base_domain_the_hub_is_the_label_on_it(base_domain, domain, host, key):
    base_domain(domain)
    assert HostScopeResolver().resolve(request_for(host)) == Scope("host", key)


@pytest.mark.parametrize(
    ("domain", "host"),
    [
        # pre's hosts on prod's Hub, and prod's on pre's.
        ("erplora.com", "acme.pre.erplora.com"),
        ("erplora.com", "hubs.pre.erplora.com"),
        ("pre.erplora.com", "acme.erplora.com"),
        # The base domain itself, a look-alike and another domain.
        ("erplora.com", "erplora.com"),
        ("pre.erplora.com", "pre.erplora.com"),
        ("erplora.com", "acmeerplora.com"),
        ("erplora.com", "acme.erplora.com.example.org"),
        ("erplora.com", "acme.example.org"),
        ("erplora.com", "acme.localhost:8000"),
        # The private name answers only /readyz (and, later, /internal): no hub there.
        ("erplora.com", "hub.erplora.internal"),
    ],
)
def test_with_a_base_domain_a_host_of_another_domain_is_no_hub(base_domain, domain, host):
    base_domain(domain)
    with pytest.raises(Http404):
        HostScopeResolver().resolve(request_for(host))


def test_pre_is_reserved_for_the_pre_environment(base_domain):
    # pre.erplora.com is pre's SaaS: no customer may take the slug pre (live.slugs).
    base_domain("erplora.com")
    with pytest.raises(Http404):
        HostScopeResolver().resolve(request_for("pre.erplora.com"))


@pytest.mark.parametrize(
    ("domain", "host", "expected"),
    [
        ("erplora.com", "hubs.erplora.com", True),
        ("erplora.com", "HUBS.erplora.com:443", True),
        ("pre.erplora.com", "hubs.pre.erplora.com", True),
        ("localhost", "hubs.localhost:8000", True),
        ("erplora.com", "hubs.pre.erplora.com", False),
        ("pre.erplora.com", "hubs.erplora.com", False),
        ("erplora.com", "hubs.localhost:8000", False),
        ("erplora.com", "hubs.erplora.com.example.org", False),
        ("erplora.com", "hubs.example.org", False),
        ("erplora.com", "erplora.com", False),
    ],
)
def test_the_platform_host_is_hubs_of_the_base_domain_only(base_domain, domain, host, expected):
    base_domain(domain)
    assert is_platform_host(request_for(host)) is expected


def test_without_a_base_domain_the_hub_is_the_first_label_anywhere(base_domain):
    base_domain("")
    assert HostScopeResolver().resolve(request_for("acme.pre.erplora.com")) == Scope("host", "acme")
    assert is_platform_host(request_for("hubs.pre.erplora.com"))


def test_production_enforces_three_letters(settings):
    settings.LIVE = {**settings.LIVE, "hub_slug_min_length": 3}
    assert HostScopeResolver().resolve(request_for("acme.localhost")) == Scope("host", "acme")
    with pytest.raises(Http404):
        HostScopeResolver().resolve(request_for("a.localhost:8000"))


def test_the_builder_has_no_context_for_a_host_that_is_no_hub():
    with pytest.raises(Http404):
        HubContextBuilder().from_request(request_for("www.localhost"))


def test_settings_point_at_this_builder():
    assert isinstance(get_builder(), HubContextBuilder)


def test_anonymous_request():
    request = request_for("a.localhost:8000", language="es")
    ctx = HubContextBuilder().from_request(request)
    assert ctx == OperationContext(
        scope=Scope("host", "a"), actor=None, permissions=frozenset(), language="es", request=request
    )


@HUB_DB
def test_authenticated_request_gets_its_role_on_that_host(make_user, in_a):
    user = make_user(host=A.key, role="hub_employee")
    ctx_a = HubContextBuilder().from_request(request_for(HOST, user))
    # demo is the reference app; the other modules' grants are pinned by their own tests.
    assert {permission for permission in ctx_a.permissions if permission.startswith("demo.")} == {"demo.view"}
    ctx_b = HubContextBuilder().from_request(request_for("b.localhost:8000", user))
    assert ctx_b.actor == user
    assert ctx_b.permissions == frozenset()


@pytest.mark.django_db
def test_a_superusers_request_holds_nothing_on_a_business_s_host_without_a_membership(superuser):
    # ERPlora's staff is no customer (base.permissions): its «*» is the platform scope's alone.
    assert HubContextBuilder().from_request(request_for("a.localhost", superuser)).permissions == frozenset()


@HUB_DB
def test_refresh_sees_a_revoked_membership(make_user, in_a):
    user = make_user(host=A.key, role="hub_admin")
    builder = HubContextBuilder()
    ctx = builder.from_request(request_for(HOST, user, language="es"))
    assert ctx.has("demo.manage")

    Membership.objects.filter(user=user).delete()
    refreshed = builder.refresh(ctx)

    assert refreshed.permissions == frozenset()
    assert dataclasses.replace(refreshed, permissions=ctx.permissions) == ctx


@HUB_DB
def test_refresh_sees_a_role_change(make_user, in_a):
    user = make_user(host=A.key, role="hub_employee")
    builder = HubContextBuilder()
    ctx = builder.from_request(request_for(HOST, user))
    Membership.objects.filter(user=user).update(role="hub_manager")
    assert builder.refresh(ctx).has("demo.manage")


@HUB_DB
def test_refresh_rereads_the_user_itself(superuser, hub_a):
    builder = HubContextBuilder()
    ctx = builder.from_request(request_for(HOST, superuser))
    superuser.__class__.objects.filter(pk=superuser.pk).update(is_superuser=False)
    assert builder.refresh(ctx).permissions == frozenset()


@HUB_DB
def test_refresh_of_a_deactivated_user(make_user, in_a):
    user = make_user(host=A.key, role="hub_admin")
    builder = HubContextBuilder()
    ctx = builder.from_request(request_for(HOST, user))
    user.__class__.objects.filter(pk=user.pk).update(is_active=False)
    assert builder.refresh(ctx).permissions == frozenset()


def test_refresh_of_an_anonymous_context():
    builder = HubContextBuilder()
    ctx = builder.from_request(request_for("a.localhost"))
    assert builder.refresh(ctx) == ctx


@pytest.mark.django_db
def test_a_demo_hub_is_the_registry_s_word():
    # A demo is an ephemeral hub with ``is_demo`` in the registry. Apps ask here, never there.
    from base.models import Hub

    Hub.objects.create(slug="demo-0000beef", status="ready", is_demo=True)
    assert is_demo_hub(Scope("host", "demo-0000beef")) is True
    assert is_demo_hub(Scope("host", "a")) is False
    assert is_demo_hub(Scope("host", "demo-00000000")) is False  # no row
    assert is_demo_hub(Scope("host", "demo")) is False


@pytest.mark.django_db
def test_a_hub_s_id_is_the_registry_s_word():
    # The id names what a module keeps for its hub outside the database (``hub-<id>/`` in the hub file store): the
    # registry's ``Hub.id``. Apps ask here, never there.
    from base.models import Hub

    acme = Hub.objects.create(slug="acme", status="ready")
    demo = Hub.objects.create(slug="demo-0000beef", status="ready", is_demo=True)
    assert hub_id(Scope("host", "acme")) == acme.id
    assert hub_id(Scope("host", "demo-0000beef")) == demo.id
    assert hub_id(Scope("host", "a")) == Hub.objects.get(slug="a").id


@pytest.mark.django_db
@pytest.mark.parametrize("scope", [Scope("host", "zzz"), Scope("platform", "acme")], ids=["no row", "no host"])
def test_a_scope_without_a_hub_has_no_id(scope):
    # A slug without a row, or a scope that is no hub's host even when its key is some hub's slug.
    from base.models import Hub

    Hub.objects.create(slug="acme", status="ready")
    with translation.override("es"), pytest.raises(NotFound) as caught:
        hub_id(scope)
    assert (caught.value.status, caught.value.message) == (404, "Ningún hub responde en este host.")


@pytest.mark.parametrize(("slug", "expected"), [("erp", True), ("erplora", True), ("a", False), ("test", False)])
def test_erploras_own_hub_is_the_one_of_its_name_and_of_the_one_it_had_before(slug, expected):
    # ERPlora's own hub issues ERPlora's invoices. Its row keeps its former name until it is renamed, and it is the
    # same hub under both. Apps ask here, never the setting.
    assert is_platform_hub(Scope("host", slug)) is expected


def a_stream_of_an_admin_of_a(make_user, language: str = "en"):
    """The builder and the context a live stream of an admin of business A holds open."""
    builder = HubContextBuilder()
    return builder, builder.from_request(request_for(HOST, make_user(host=A.key, role="hub_admin"), language=language))


@HUB_DB
class TestRefreshHearsTheHostGate:
    """A live stream (and the print socket) holds its context open, so the host gate (``base.middleware``) is not
    asked again: before every re-run, ``refresh`` reads the registry with the gate's own rule. A hub that stopped
    serving the app ends the stream (live's ``bye`` for an ``Unauthorized``) with the gate's envelope, and the
    stream's reconnection hears the gate itself (BILLING-F16 of the SaaS: the business suspended does not open)."""

    @pytest.mark.parametrize(
        "change",
        [
            pytest.param({"state": {"status": "suspended"}}, id="suspended"),
            pytest.param({"status": "cancelled"}, id="cancelled"),
            pytest.param({"status": "purged"}, id="purged"),
            pytest.param({"status": "requested"}, id="being-prepared"),
            pytest.param({"status": "failed"}, id="preparation-failed"),
        ],
    )
    def test_a_hub_that_stopped_serving_ends_the_stream_with_the_gate_s_envelope(self, in_a, make_user, client, change):
        from live.errors import Unauthorized

        from base.models import Hub

        builder, ctx = a_stream_of_an_admin_of_a(make_user, language="es")
        Hub.objects.filter(slug=A.key).update(**change)
        gate = client.get("/api/live", HTTP_HOST=HOST, HTTP_ACCEPT_LANGUAGE="es")

        with pytest.raises(Unauthorized) as ended:
            builder.refresh(ctx)

        assert gate.status_code in (402, 410, 503)
        assert (ended.value.status, ended.value.envelope()) == (gate.status_code, gate.json())

    def test_a_demo_whose_time_is_up_ends_the_stream_as_gone(self, make_user):
        import datetime as dt

        from django.utils import timezone
        from live.errors import Unauthorized

        from base.models import Hub

        Hub.objects.create(slug="demo-0000beef", status="ready", is_demo=True, expires_at=timezone.now() + dt.timedelta(hours=1))
        user = make_user(host="demo-0000beef", role="hub_owner")  # who enters a demo (base.services.demos)
        builder = HubContextBuilder()
        ctx = builder.from_request(request_for("demo-0000beef.localhost", user))
        Hub.objects.filter(slug="demo-0000beef").update(expires_at=timezone.now() - dt.timedelta(seconds=1))

        with pytest.raises(Unauthorized) as ended:
            builder.refresh(ctx)

        assert (ended.value.status, ended.value.code) == (410, "base.hub_gone")

    def test_a_hub_whose_row_is_gone_ends_the_stream_as_not_found(self, in_a, make_user, client):
        from live.errors import Unauthorized

        from base.models import Hub

        builder, ctx = a_stream_of_an_admin_of_a(make_user)
        Hub.objects.filter(slug=A.key).delete()
        gate = client.get("/api/live", HTTP_HOST=HOST)

        with pytest.raises(Unauthorized) as ended:
            builder.refresh(ctx)

        assert (ended.value.status, ended.value.envelope()) == (404, gate.json())

    def test_a_hub_in_its_grace_days_keeps_serving(self, in_a, make_user):
        from base.models import Hub

        builder, ctx = a_stream_of_an_admin_of_a(make_user)
        Hub.objects.filter(slug=A.key).update(state={"status": "past_due"})

        assert builder.refresh(ctx).has("demo.manage")


def test_the_privacy_policy_of_a_public_page_is_erploras_on_erplora_com(settings):
    from base.operations import privacy_policy_url

    settings.SAAS_URL = "https://erplora.com/"
    assert privacy_policy_url() == "https://erplora.com/legal/privacy/"


# Whether the business's prices carry the tax: Sales' «Prices include VAT», or yes without Sales, as at any till


def _seller(*permissions: str) -> OperationContext:
    return OperationContext(scope=A, actor="seller", permissions=frozenset(permissions), language="en")


@HUB_DB
@pytest.mark.parametrize("included", [True, False])
def test_the_prices_carry_the_tax_as_sales_says_whoever_asks(included, in_a):
    call(system_context(A), "sale.settings.update", {"default_tax_included": included})
    assert prices_carry_tax(_seller()) is included


@HUB_DB
def test_without_sales_the_prices_carry_the_tax_as_at_any_till(monkeypatch, in_a):
    monkeypatch.setattr(activation, "off_apps", lambda scope: frozenset({"sale"}))
    assert prices_carry_tax(_seller()) is True
