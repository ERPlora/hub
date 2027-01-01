"""The Hub's context builder (``settings.LIVE["context_builder"]``).

Scope = the one label of the Host in front of ``settings.HUB_BASE_DOMAIN`` (``a.localhost`` → ``a``,
``acme.erplora.com`` → ``acme``) when a hub is served under it (``base.platform_hub``: a business's slug, or the
name of ERPlora's own hub); any other host (another reserved name such as ``hub`` or ``www``, an invalid label, the bare host, an IP, a host of another domain such
as pre's ``acme.pre.erplora.com`` on prod's Hub) is no hub and raises ``Http404``: the SPA, the API,
``/api/live`` and ``/auth/callback`` answer 404. prod and pre share one ALB, whose wildcard
``*.erplora.com`` also matches ``*.pre.erplora.com``: the base domain keeps each Hub on its own hosts.
An empty ``HUB_BASE_DOMAIN`` takes the Host's first label wherever it is. The platform host
(``settings.PLATFORM_HOST_LABEL`` on the base domain, ``hubs.erplora.com``: the Hub admin)
is no hub either; :func:`is_platform_host` tells it apart so ``base.middleware`` serves it the admin.
Actor = the session's user; permissions from ``base.permissions``. :func:`hub_id`, :func:`is_demo_hub` and
:func:`is_platform_hub` are what the apps ask about a hub's registry (``base.registry``; a module never reads it), and
:func:`business_currency` the currency its business charges in, :func:`business_country` the country it is in and
:func:`business_name` the name it goes by (``base.business.get``, read as the platform;
:func:`current_business_country` for the business at work). An app runs another app's operation with :func:`call`,
and says with :func:`allow_idle_wait` that its transaction waits for an answer from outside.
:meth:`HubContextBuilder.enter` gives a live re-run its hub's database (``use_hub``); the request's own is
``base.middleware.HubDatabaseMiddleware``'s.
"""

import dataclasses
import ipaddress
import uuid
from collections.abc import Iterator
from contextlib import AbstractContextManager, contextmanager, nullcontext
from contextvars import ContextVar
from typing import Any

import pydantic
from django.conf import settings
from django.db import DatabaseError
from django.http import Http404, HttpRequest
from django.utils.translation import gettext
from live.context import OperationContext, Scope, system_context
from live.errors import AppInactive, InvalidPayload, NotFound, OperationError, PermissionDenied, Unauthorized
from live.operations import UnknownOperation
from live.operations import get as get_operation

from base import meter, platform_hub, registry
from base.access import CREDENTIAL_SESSION_KEY
from base.api_keys import KeyCaller, reading_on_the_way
from base.approvals import Approved, consequence_context
from base.business import country_or_market
from base.models.sessions import SessionOwner
from base.permissions import access_for, reload_user
from base.tenancy import connections as tenancy_connections
from base.tenancy.context import HUB_SCOPE_KIND, HubContextMissing, current_hub, use_hub
from base.tenancy.identity import HubIdentityMismatch
from base.validation_messages import refused_datum, refused_fields

#: Sales' settings, which say whether the business's prices carry the tax.
SALE_SETTINGS = "sale.settings.get"
#: Whether the operation running is one an app asked of another (:func:`call`), not one somebody asked for.
_on_the_way: ContextVar[bool] = ContextVar("base_on_the_way", default=False)


class HostScopeResolver:
    def resolve(self, request: HttpRequest) -> Scope:
        """The hub of the request's Host; ``Http404`` if that host is no hub."""
        host = _host_name(request)
        if _is_ip_address(host):
            raise Http404("An IP address is no hub's host.")
        slug = _hub_label(host)
        if slug is None:
            raise Http404(f"{host!r} is not a host on {settings.HUB_BASE_DOMAIN!r}.")
        try:
            # A demo's slug (``demo-…``) is a hub's host too; whether it answers is the registry's (base.middleware).
            platform_hub.validate_served_slug(slug, allow_demo=True)
        except ValueError as exc:
            raise Http404(f"{slug!r} is no hub's slug ({exc}).") from None
        return Scope("host", slug)


def is_platform_host(request: HttpRequest) -> bool:
    """Whether the Host is the platform's (``hubs.erplora.com``, locally ``hubs.localhost:8000``)."""
    host = _host_name(request)
    return not _is_ip_address(host) and _hub_label(host) == settings.PLATFORM_HOST_LABEL


def hub_id(scope: Scope) -> uuid.UUID:
    """The id of ``scope``'s hub: the registry's ``Hub.id`` (the SaaS's UUIDv7), the
    one that names what a module keeps for its hub outside the database (``hub-<id>/`` in ``storages["hub_files"]``).
    A scope that is no hub's host, or a slug without a row, has none: ``NotFound``."""
    found = registry.hub_id(scope.key) if scope.kind == "host" else None
    if found is None:
        raise NotFound(gettext("No hub answers on this host."))
    return found


def is_demo_hub(scope: Scope) -> bool:
    """Whether ``scope``'s hub is an ephemeral demo (pinned to the AEAT's test environment): the registry's
    ``is_demo``. A scope that is no hub's host, or a slug without a row, is no demo."""
    return scope.kind == "host" and registry.is_demo(scope.key)


def is_platform_hub(scope: Scope) -> bool:
    """Whether ``scope``'s hub is ERPlora's own, the one that issues ERPlora's invoices, under either of its names
    (``base.platform_hub``)."""
    return platform_hub.is_platform_slug(scope.key)


#: The operation that answers a hub's business (``business_currency``).
BUSINESS = "base.business.get"


def business_currency(scope: Scope) -> str:
    """The currency (ISO 4217) ``scope``'s business charges in, as ``base.business.get`` answers it: its country's;
    on ERPlora's own hub, its issuer's country's (``PLATFORM_ISSUER_COUNTRY``), as its invoices; a demo without a
    country, the euro. Read as the platform: an API key holds only the permissions of what it charges, and every
    person of the hub may see it anyway. A scope that is no hub's has none: the operation's ``NotFound``, never a
    silent euro. The one question every app that charges asks (BASE-F50)."""
    read = get_operation(BUSINESS)
    return read(system_context(scope), read.input()).currency


def business_name(scope: Scope) -> str:
    """The name ``scope``'s business goes by, as erplora.com registered it (Settings › Business): ``base.business.get``'s,
    read as the platform as :func:`business_currency` reads the currency. ERPlora's own hub answers its issuer's legal
    name; a demo, which has no business on erplora.com, an empty one."""
    read = get_operation(BUSINESS)
    return read(system_context(scope), read.input()).name


def privacy_policy_url() -> str:
    """The privacy policy a public page's form links to: ERPlora's, on erplora.com. The business decides on its
    customers' details and ERPlora processes them on its behalf, as that policy says."""
    return f"{settings.SAAS_URL.rstrip('/')}/legal/privacy/"


def business_country(scope: Scope) -> str:
    """The country (ISO 3166-1 alpha-2) ``scope``'s business is in for every rule by country an app reads, such as the
    country of a phone written without prefix (CUSTOMER-F11): ``base.business.get``'s, read as the platform as
    :func:`business_currency` reads the currency, through base's one reading of a business without one
    (``base.business.country_or_market``: ERPlora's market, Spain). ERPlora's own hub answers its issuer's country. A
    scope that is no hub's has none: the operation's ``NotFound``, never a silent Spain."""
    read = get_operation(BUSINESS)
    return country_or_market(read(system_context(scope), read.input()).country)


def current_business_country() -> str:
    """The country (ISO 3166-1 alpha-2) of the business at work, the hub whose database the active context opened
    (``use_hub``), as :func:`business_country` reads it: for a reading with no scope at hand, such as Taxes' jurisdiction
    deep inside a sale (TAX-F11, hub#996), as ``base.business.business_zone`` tells its clock. Where no business is at
    work (the platform's context), ERPlora's market, Spain, as a business without a country
    (``base.business.country_or_market``)."""
    hub = current_hub()
    if hub is None:
        return country_or_market("")
    return business_country(Scope(HUB_SCOPE_KIND, hub.slug))


def current_business_scope() -> Scope:
    """The scope of the business at work, the hub whose database the active context opened (``use_hub``): for a reading
    with no caller at hand that asks another app as the platform (``system_context``), such as which of its records
    stands for one of a separate copy's while the copy is given back (BASE-F114). Without a business at work there is
    none to ask in: ``HubContextMissing``."""
    hub = current_hub()
    if hub is None:
        raise HubContextMissing("No business at work: ask inside use_hub(hub).")
    return Scope(HUB_SCOPE_KIND, hub.slug)


def allow_idle_wait(seconds: int) -> None:
    """The running transaction is about to wait for an answer from outside: it may sit idle for ``seconds``, for that
    transaction only (``base.tenancy.connections.allow_idle_wait``). An app has no connection of its own to say it on."""
    tenancy_connections.allow_idle_wait(seconds)


def call(ctx: OperationContext, name: str, data: dict, *, unavailable: OperationError | None = None) -> Any:
    """Runs another app's operation ``name`` with ``data`` for the caller: the one way an app asks another for
    something (BASE-F84). Its permission and its active-app check apply, its refusals reach the caller as they are and,
    nested in a write, it runs in a savepoint, so a refusal the caller catches leaves nothing of it behind. Inside a
    command a manager approved for this request, a command of another app goes with it (``consequence_context``); inside
    one an API key opened, a read its maker may do (``base.api_keys.reading_on_the_way``). An
    app absent or off is ``unavailable`` when given (the caller's own 409), else ``UnknownOperation``/``AppInactive``;
    an input it does not take is the caller's 422, as a route would answer it."""
    try:
        op = get_operation(name)
    except UnknownOperation:
        if unavailable is not None:
            raise unavailable from None
        raise
    try:
        payload = op.input.model_validate(data)
    except pydantic.ValidationError as invalid:
        raise InvalidPayload(refused_datum(op, invalid), code="invalid_payload", fields=refused_fields(invalid)) from None
    on_the_way = _on_the_way.set(True)
    try:
        return op(reading_on_the_way(consequence_context(ctx, op), op), payload)
    except AppInactive:
        if unavailable is not None:
            raise unavailable from None
        raise
    finally:
        _on_the_way.reset(on_the_way)


def asked_on_the_way() -> bool:
    """Whether the operation running is part of another one, asked by its app (:func:`call`), rather than something a
    person or the assistant asked for themselves."""
    return _on_the_way.get()


def answer_if_on(ctx: OperationContext, name: str, data: dict) -> Any:
    """The answer of the read ``name`` of an app the caller's app does not require (``call``), or ``None`` when that app
    is absent, off or not the caller's to read: for what only adds to what the caller's app says on its own."""
    try:
        return call(ctx, name, data)
    except (UnknownOperation, AppInactive, PermissionDenied):
        return None


def prices_carry_tax(ctx: OperationContext) -> bool:
    """Whether the business's prices carry the tax: Sales' «Prices include VAT», read as the platform (whoever asks
    needs not manage the till to be priced as it), or yes without Sales, as at any till."""
    settings_read = get_operation(SALE_SETTINGS)
    as_platform = dataclasses.replace(ctx, permissions=ctx.permissions | {settings_read.permission})
    settings = answer_if_on(as_platform, SALE_SETTINGS, {})
    return settings is None or settings.default_tax_included


def _host_name(request: HttpRequest) -> str:
    return request.get_host().split(":", 1)[0].lower()


def _hub_label(host: str) -> str | None:
    """The one label in front of ``HUB_BASE_DOMAIN`` (``acme`` of ``acme.erplora.com``), or ``None``
    when the host is not exactly one label on it; the first label when there is no base domain."""
    base_domain = settings.HUB_BASE_DOMAIN
    if not base_domain:
        return host.split(".", 1)[0]
    label, dot, rest = host.partition(".")
    return label if dot and rest == base_domain else None


def _is_ip_address(host: str) -> bool:
    try:
        ipaddress.ip_address(host)
    except ValueError:
        return False
    return True


class HostClosed(Unauthorized):
    """The host stopped serving the app while a live stream or the print socket held its context: the registry's
    refusal (``base.registry.refusal``), with the gate's status, code and message (402 ``base.hub_suspended``…).
    An ``Unauthorized`` because that is how live ends a stream whose right to it is gone (``bye``); its
    reconnection, like any request, then hears the gate itself."""


class SessionEnded(Unauthorized):
    """The session a live stream or the print socket was opened with ended (the SaaS revoked it, a logout): the
    stream ends (``bye``) and its reconnection, without that session, is anonymous."""


def _session_ended(request: HttpRequest | None) -> bool:
    """Whether the session ``request`` came with is gone from the session store; a request without one (the
    system's, a test's) has none to end."""
    session = getattr(request, "session", None)
    key = getattr(session, "session_key", None)
    return key is not None and not session.exists(key)


def _note_the_person(request: HttpRequest, user: Any) -> None:
    """The person of this request has activity in its business, on its session (``base.meter``, BASE-F40 and BASE-F68):
    here their session is already read, so it adds no statement, and an API key or a visitor never get here. A demo is
    not measured, nor ERPlora's support, who is none of the business's people; the platform's host has no
    ``request.hub``."""
    from base.services.devices import saas_user_id_of

    hub = getattr(request, "hub", None)
    session = getattr(request, "session", None)
    support = session is not None and session.get(CREDENTIAL_SESSION_KEY) == SessionOwner.Credential.SUPPORT
    if hub is not None and not hub.is_demo and not support:
        meter.note_seen(hub.slug, saas_user_id_of(user), getattr(session, "session_key", None))


class HubContextBuilder:
    def __init__(self, resolver: HostScopeResolver | None = None) -> None:
        self.resolver = resolver or HostScopeResolver()

    def from_request(self, request: HttpRequest) -> OperationContext:
        scope = self.resolver.resolve(request)
        caller = getattr(request, "auth", None)
        if isinstance(caller, KeyCaller):
            # A business's API key opened this published operation (``base.api_keys``): the key acts,
            # with what its maker holds today of that operation's permission and of the data.
            return OperationContext(
                scope=scope,
                actor=caller,
                permissions=caller.permissions,
                language=getattr(request, "LANGUAGE_CODE", None) or settings.LANGUAGE_CODE,
                request=request,
            )
        user: Any = getattr(request, "user", None)
        actor = user if user is not None and user.is_authenticated else None
        if actor is not None:
            _note_the_person(request, actor)
        permissions = access_for(actor, scope)
        approved = getattr(request, "approved", None)
        if isinstance(approved, Approved):
            # A manager approved this very request (``base.approvals``): its one permission more. What that
            # command asks of other apps on the way goes with it through ``call`` (``approvals.consequence_context``).
            permissions = frozenset(permissions) | {approved.permission}
        return OperationContext(
            scope=scope,
            actor=actor,
            permissions=permissions,
            language=getattr(request, "LANGUAGE_CODE", None) or settings.LANGUAGE_CODE,
            request=request,
        )

    def enter(self, ctx: OperationContext) -> AbstractContextManager:
        """The database a live re-run of ``ctx`` works on, in the executor's thread (live's ``ContextBuilder.enter``):
        ``use_hub`` of its hub, read again from the registry. A hub that stopped serving the app, or
        whose database is not its own, ends the stream (``HostClosed``); a scope that is no hub's enters nothing."""
        if ctx.scope.kind != HUB_SCOPE_KIND:
            return nullcontext()
        hub = registry.hub_by_slug(ctx.scope.key)
        refusal = registry.refusal(hub)
        if refusal is not None:
            raise HostClosed(refusal.message, code=refusal.code, status=refusal.status)
        if hub.db_name:
            try:
                tenancy_connections.open_hub_alias(hub)
            except (HubIdentityMismatch, DatabaseError):
                # Not its own (an alarm on the request's side) or unreachable now: the stream ends and reconnects.
                refusal = registry.unavailable()
                raise HostClosed(refusal.message, code=refusal.code, status=refusal.status) from None
        return _entered(hub, ctx.scope.key)

    def refresh(self, ctx: OperationContext) -> OperationContext:
        """Re-read the session, the registry, the user and its Membership, so a session that ended
        (``/internal/sessions/revoke``, a logout: ``SessionEnded``), a revocation, or a hub that stopped serving the
        app (suspended, gone, being prepared: ``HostClosed``), reaches the next live re-run. Inside the :meth:`enter`
        of the same business the registry was read a moment ago, and is not read again."""
        if ctx.actor is None:
            return ctx
        if _session_ended(ctx.request):
            raise SessionEnded(gettext("Your session ended: sign in again."), code="base.session_ended")
        if _entered_business.get() != ctx.scope.key:
            refusal = registry.refusal(registry.hub_by_slug(ctx.scope.key))
            if refusal is not None:
                raise HostClosed(refusal.message, code=refusal.code, status=refusal.status)
        return dataclasses.replace(ctx, permissions=access_for(reload_user(ctx.actor), ctx.scope))


#: The business whose registry row :meth:`HubContextBuilder.enter` read for what runs inside it (a live batch).
_entered_business: ContextVar[str | None] = ContextVar("entered_business", default=None)


@contextmanager
def _entered(hub, key: str) -> Iterator[None]:
    token = _entered_business.set(key)
    try:
        with use_hub(hub):
            yield
    finally:
        _entered_business.reset(token)
