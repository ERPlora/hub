"""The hub's public door: the pages an app gives the business's customers, without a session, on the hub's own host
(``/p/<slug>/<page>``, beside the files of ``/p/media`` and ``/p/catalog``).

An app gives a page by naming it in its ``LiveAppConfig``: ``public_pages = {"<page>": "<permission>"}``, its path under
``/p/<slug>/`` and the one permission of its own that whoever opens it holds. A page that a customer's personal link opens
may be at the root of the business's address instead, ``/<page>`` and ``/<page>/<key>``: its app names it in
``public_root_pages`` with the pattern its key fits (``base.link_keys``), and the route takes only a key of that exact
form, so no screen of the team under ``/<page>/`` is its. A page whose calls carry files declares the
largest body they may weigh, ``public_body_bytes`` (Django's ceiling, 2.5 MB, for every other page). A page is framed by
nobody (``frame-ancestors 'none'``) unless its app names it in ``public_framed``: then only its own host frames it, as
the business's website does in its chat's window. A permission of another app's, or one the
app does not declare, opens nothing: the door hands it to anybody. Two views serve a page, only on the host of a
business that has the app on and only when ``<slug>`` is that business's own (``request.hub``, the host gate): the
business is never read from the address, so another's slug is not found.

- ``GET /p/<slug>/<page>``: the SPA's HTML (``base.spa.shell``), whose route of the same path paints the page, with the
  business's slug, where its calls go, its money for its prices and its time zone for its hours (``public-door``): a
  visitor has no session to ask for them; and, while the business publishes its website, the website's look (``base.public_home.look``), which the page
  may wear. ``GET /p/<slug>/<page>/<key>`` is the same HTML, for a route of the page that reads the key (a customer's
  personal link): the door never reads it, so the HTML is the same whether the key opens anything or not. A page whose
  app names a bundle of its own in ``public_entries`` gets that bundle's light HTML instead (``base.public_page``),
  with the same block.
- ``GET /<page>`` and ``GET /<page>/<key>`` of a page at the root: the same HTML, which tells the next site nothing of
  where the visitor comes from (``Referrer-Policy: no-referrer``) and which search engines do not index (``noindex`` in
  its headers and its head). The key is in the path, which the log never writes (``base.link_keys``).
- ``POST /p/<slug>/api/<operation>``: an operation asking exactly the page's permission (one of that app's), run in
  this process as nobody signed in, with that permission and nothing else, whoever is signed in. Its input is the JSON
  body, never the query string, which servers log (a customer's personal link travels in it); its answer, the
  operation's output or the API's single error envelope in the visitor's language. Django's CSRF check guards it: the
  page's HTML set the cookie its script sends back. A send (a chat's message, a booking) is first assessed by Google's
  reCAPTCHA, ``base.public_recaptcha``.

A third party's signed notice comes in by a door of its own, ``base.public_notices``, which opens and runs as this one.
"""

import re
from collections.abc import Callable, Iterable
from dataclasses import dataclass
from functools import wraps

import pydantic
from django.conf import settings
from django.core import checks
from django.http import Http404, HttpRequest, HttpResponse, JsonResponse
from django.urls import URLPattern, re_path
from django.utils.csp import CSP
from django.views.decorators.cache import never_cache
from django.views.decorators.http import require_POST, require_safe
from live.context import OperationContext, Scope
from live.database_cut import retrying
from live.errors import OperationError
from live.meta import all_live_app_configs
from live.ninja import install_error_handlers
from live.operations import Operation, registry
from ninja import NinjaAPI, Schema
from ninja.errors import ValidationError

from base import business, public_home, public_page, public_recaptcha, spa
from base.activation import off_apps
from base.link_keys import PUBLIC_ROOT_PAGES, root_pages
from base.public_language import in_visitor_language
from base.request_body import take_body

#: Where an app names its pages without a session, in its ``LiveAppConfig``, and the largest body their calls take.
PUBLIC_PAGES = "public_pages"
PUBLIC_BODY_BYTES = "public_body_bytes"
#: The pages an app lets its own host frame.
PUBLIC_FRAMED = "public_framed"
#: The block of the page's HTML with the business's slug, its money and its time zone.
DOOR_BLOCK_ID = "public-door"
#: What tells search engines not to index a page at the root, in its headers and in its head.
NOT_INDEXED = "noindex"

# The hub API's own answer to a failure, for the door's calls: the single envelope, a 422 per field, in the visitor's
# language.
_failures = NinjaAPI(urls_namespace="public-door", docs_url=None, openapi_url=None)
install_error_handlers(_failures)


@dataclass(frozen=True)
class Entry:
    """A way in an app gives to anybody: the app, and the permission whoever comes in by it holds."""

    app: str
    permission: str
    body_bytes: int | None = None
    framed: bool = False
    #: The pattern of the key of a page at the root of the business's address; empty for a page under ``/p/<slug>/``.
    root_key: str = ""
    #: The Vite entry of a page with a bundle of its own (``base.public_page``); empty for a page of the SPA.
    bundle: str = ""


def pages() -> dict[str, Entry]:
    """Every page the installed apps give, by its path; what ``base.E020`` refuses is left out."""
    return {
        path: _entry(config, path, permission)
        for config in all_live_app_configs()
        if not _problems(config)
        for path, permission in getattr(config, PUBLIC_PAGES, {}).items()
    }


def _entry(config, path: str, permission: str) -> Entry:
    return Entry(
        config.label,
        permission,
        getattr(config, PUBLIC_BODY_BYTES, None),
        path in getattr(config, PUBLIC_FRAMED, ()),
        getattr(config, PUBLIC_ROOT_PAGES, {}).get(path, ""),
        getattr(config, public_page.PUBLIC_ENTRIES, {}).get(path, ""),
    )


def page_path(name: str, slug: str) -> str:
    """Where the page ``name`` of the business ``slug`` is, from the root of its address."""
    return name if name in root_pages() else f"p/{slug}/{name}"


def root_routes() -> list[URLPattern]:
    """The routes of the pages at the root of the business's address: ``/<page>`` and ``/<page>/<key>``, with a key of
    its exact pattern alone, each with a final slash or without it, as the router of the page takes them."""
    return [
        route
        for name, entry in pages().items()
        if entry.root_key
        for route in (
            re_path(rf"^{re.escape(name)}/?$", open_root_page, {"name": name}),
            re_path(rf"^{re.escape(name)}/(?P<key>{entry.root_key})/?$", open_root_page, {"name": name}),
        )
    ]


@checks.register("base")
def check_public_pages(app_configs=None, **kwargs) -> list[checks.CheckMessage]:
    """``base.E020``: an app declares in ``public_pages`` a dict of its pages, each with a permission of its own that
    it declares, and no page another app gives."""
    return [
        checks.Error(
            f"{config.label}'s {PUBLIC_PAGES} {problem}.",
            hint=f'An app gives pages of its own: {PUBLIC_PAGES} = {{"<page>": "<label>.<permission>"}}.',
            obj=config,
            id="base.E020",
        )
        for config in all_live_app_configs()
        for problem in _problems(config)
    ]


def _problems(config) -> list[str]:
    """What is wrong with the pages ``config`` declares (none declared: nothing)."""
    declared = getattr(config, PUBLIC_PAGES, {})
    if not isinstance(declared, dict) or not all(isinstance(item, str) for pair in declared.items() for item in pair):
        return ['is not a dict of "<page>": "<permission>"']
    others = {
        path: other.label
        for other in all_live_app_configs()
        if other is not config and isinstance(getattr(other, PUBLIC_PAGES, {}), dict)
        for path in getattr(other, PUBLIC_PAGES, {})
    }
    problems = [
        f"opens {path!r} with {permission!r}, not a permission of {config.label}'s own"
        for path, permission in declared.items()
        if not owns(config, permission)
    ]
    return problems + [f"gives {path!r}, and {others[path]} gives it too" for path in declared if path in others]


def owns(config, permission: str) -> bool:
    """Whether ``permission`` is one ``config`` declares, under its own name: the only ones an app may give anybody."""
    return permission.startswith(f"{config.label}.") and permission in config.permissions


def enveloped(view: Callable[..., HttpResponse]) -> Callable[..., HttpResponse]:
    """``view``, whose failures are answered as the hub's API answers them."""

    @wraps(view)
    def answered(request: HttpRequest, *args, **kwargs) -> HttpResponse:
        try:
            return view(request, *args, **kwargs)
        except pydantic.ValidationError as invalid:
            # Located in the body, as ninja locates a route's: the envelope names each field by its own name.
            located = [{**error, "loc": ("body", *error["loc"])} for error in invalid.errors()]
            return _failures.on_exception(request, ValidationError(located))
        except (OperationError, Http404) as refused:
            return _failures.on_exception(request, refused)

    return answered


@require_safe
@in_visitor_language
def open_page(request: HttpRequest, slug: str, name: str, key: str = "") -> HttpResponse:
    entry = pages().get(name)
    return _served(request, opened(request, slug, None if entry is None or entry.root_key else entry))


@require_safe
@in_visitor_language
def open_root_page(request: HttpRequest, name: str, key: str = "") -> HttpResponse:
    hub = getattr(request, "hub", None)
    page = _served(request, opened(request, hub.slug if hub is not None else "", pages().get(name)))
    page["Referrer-Policy"] = "no-referrer"
    page["X-Robots-Tag"] = NOT_INDEXED
    page.content = page.content.replace(b"<head>", f'<head>\n  <meta name="robots" content="{NOT_INDEXED}">'.encode(), 1)
    return page


def _served(request: HttpRequest, entry: Entry) -> HttpResponse:
    """The page of ``entry``, for this host's business."""
    currency = business.currency_of(request.hub.country)
    door = {
        "slug": request.hub.slug,
        "currency": currency,
        "currency_decimals": business.currency_decimals(currency),
        "timezone": business.zone_name(business.zone_of(request.hub.timezone)),
    }
    look = public_home.look(request)
    if look is not None:
        door["look"] = look
    sends = public_recaptcha.page_block(entry.permission)
    if sends:
        door["recaptcha"] = sends
    if entry.bundle:
        page = public_page.served(request, entry.bundle, {DOOR_BLOCK_ID: door})
    else:
        page = spa.shell(request, blocks={DOOR_BLOCK_ID: door})
    if sends:
        page = public_recaptcha.admit_google(page)
    return framed_by_its_host(page) if entry.framed else page


def framed_by_its_host(page: HttpResponse) -> HttpResponse:
    """``page``, which its own host may frame and no other site."""
    page._csp_config = {**(getattr(page, "_csp_config", None) or settings.SECURE_CSP), "frame-ancestors": [CSP.SELF]}
    page["X-Frame-Options"] = "SAMEORIGIN"
    return page


@never_cache
@require_POST
@in_visitor_language
@enveloped
def call(request: HttpRequest, slug: str, operation: str) -> HttpResponse:
    op = registry.get(operation)
    page = opened(request, slug, entry_of(op, pages().values()))
    refused = take_body(request, page.body_bytes) if page.body_bytes else None
    if refused is not None:
        return refused
    data = op.input.model_validate_json(request.body or b"{}")
    # Before running, never inside its retries: a token is good for one assessment.
    public_recaptcha.verify(request, op, data)
    return run(request, op, visitor(request, page), data)


def opened(request: HttpRequest, slug: str, entry: Entry | None) -> Entry:
    """``entry``, if this host's business is ``slug`` and has the entry's app on; else not found."""
    hub = getattr(request, "hub", None)
    if entry is None or hub is None or slug != hub.slug or entry.app in off_apps(Scope("host", hub.slug)):
        raise Http404("No such page.")
    return entry


def entry_of(op: Operation | None, entries: Iterable[Entry]) -> Entry | None:
    """The one of ``entries`` whose permission ``op`` asks exactly: the only operations a door runs."""
    if op is None:
        return None
    return next((entry for entry in entries if op.permission == entry.permission), None)


def visitor(request: HttpRequest, entry: Entry) -> OperationContext:
    """Nobody signed in, holding the entry's permission and nothing more, in the host's business. The request goes with
    it: the operation counts its visitor by it."""
    return OperationContext(
        scope=Scope("host", request.hub.slug),
        actor=None,
        permissions=frozenset({entry.permission}),
        language=getattr(request, "LANGUAGE_CODE", None) or settings.LANGUAGE_CODE,
        request=request,
    )


def run(request: HttpRequest, op: Operation, caller: OperationContext, data: Schema) -> HttpResponse:
    answer = retrying(request, lambda: op(caller, data))
    return JsonResponse(answer.model_dump(mode="json"))
