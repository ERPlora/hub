"""The hub's public door: the pages an app gives the business's customers, without a session, on the hub's own host
(``/p/<slug>/<page>``, beside the files of ``/p/media`` and ``/p/catalog``).

An app gives a page by naming it in its ``LiveAppConfig``: ``public_pages = {"<page>": "<permission>"}``, its path under
``/p/<slug>/`` and the one permission of its own that whoever opens it holds. A page whose calls carry files declares the
largest body they may weigh, ``public_body_bytes`` (Django's ceiling, 2.5 MB, for every other page). A permission of another app's, or one the
app does not declare, opens nothing: the door hands it to anybody. Two views serve a page, only on the host of a
business that has the app on and only when ``<slug>`` is that business's own (``request.hub``, the host gate): the
business is never read from the address, so another's slug is not found.

- ``GET /p/<slug>/<page>``: the SPA's HTML (``base.spa.shell``), whose route of the same path paints the page, with the
  business's money (``public-door``) for its prices: a visitor has no session to ask for it. ``GET
  /p/<slug>/<page>/<key>`` is the same HTML, for a route of the page that reads the key (a customer's personal link):
  the door never reads it, so the HTML is the same whether the key opens anything or not.
- ``POST /p/<slug>/api/<operation>``: an operation asking exactly the page's permission (one of that app's), run in
  this process as nobody signed in, with that permission and nothing else, whoever is signed in. Its input is the JSON
  body, never the query string, which servers log (a customer's personal link travels in it); its answer, the
  operation's output or the API's single error envelope in the visitor's language. Django's CSRF check guards it: the
  page's HTML set the cookie its script sends back. A send (a chat's message, a booking) is first assessed by Google's
  reCAPTCHA, ``base.public_recaptcha``. An operation that remembers the visitor's device asks for its cookie with
  :func:`keep_cookie`, and the answer leaves it only when the call succeeds, only for ``/p/<slug>/``.

A third party's signed notice comes in by a door of its own, ``base.public_notices``, which opens and runs as this one.
"""

from collections.abc import Callable, Iterable
from dataclasses import dataclass
from functools import wraps

import pydantic
from django.conf import settings
from django.core import checks
from django.http import Http404, HttpRequest, HttpResponse, JsonResponse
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

from base import business, public_recaptcha, spa
from base.activation import off_apps
from base.request_body import take_body

#: Where an app names its pages without a session, in its ``LiveAppConfig``, and the largest body their calls take.
PUBLIC_PAGES = "public_pages"
PUBLIC_BODY_BYTES = "public_body_bytes"
#: The block of the page's HTML with the business's money.
DOOR_BLOCK_ID = "public-door"
#: Where a call's request keeps the cookies its operation asked to leave on the answer (:func:`keep_cookie`).
KEPT_COOKIES_ATTR = "public_door_cookies"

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


def pages() -> dict[str, Entry]:
    """Every page the installed apps give, by its path; what ``base.E020`` refuses is left out."""
    return {
        path: Entry(config.label, permission, getattr(config, PUBLIC_BODY_BYTES, None))
        for config in all_live_app_configs()
        if not _problems(config)
        for path, permission in getattr(config, PUBLIC_PAGES, {}).items()
    }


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
def open_page(request: HttpRequest, slug: str, name: str, key: str = "") -> HttpResponse:
    entry = opened(request, slug, pages().get(name))
    currency = business.currency_of(request.hub.country)
    money = {"currency": currency, "currency_decimals": business.currency_decimals(currency)}
    sends = public_recaptcha.page_block(entry.permission)
    if not sends:
        return spa.shell(request, blocks={DOOR_BLOCK_ID: money})
    return public_recaptcha.admit_google(spa.shell(request, blocks={DOOR_BLOCK_ID: {**money, "recaptcha": sends}}))


def keep_cookie(request: HttpRequest | None, name: str, value: str, max_age: int) -> None:
    """The answer to the door's call ``request`` leaves the cookie ``name`` of ``value`` for ``max_age`` seconds;
    without a request (a job) there is no answer."""
    if request is not None:
        kept = getattr(request, KEPT_COOKIES_ATTR, {})
        kept[name] = (value, max_age)
        setattr(request, KEPT_COOKIES_ATTR, kept)


def leaving_cookies(view: Callable[..., HttpResponse]) -> Callable[..., HttpResponse]:
    """``view``, whose answer leaves the cookies its operation kept, only to the pages and calls of ``/p/<slug>/``:
    host-only, ``HttpOnly`` and ``Lax``, secure as the session's."""

    @wraps(view)
    def left(request: HttpRequest, slug: str, *args, **kwargs) -> HttpResponse:
        response = view(request, slug, *args, **kwargs)
        # A refusal undid what the operation wrote: whatever its cookie would name is not there.
        if response.status_code >= 400:
            return response
        for name, (value, max_age) in getattr(request, KEPT_COOKIES_ATTR, {}).items():
            response.set_cookie(
                name,
                value,
                max_age=max_age,
                path=f"/p/{slug}/",
                secure=settings.SESSION_COOKIE_SECURE,
                httponly=True,
                samesite="Lax",
            )
        return response

    return left


@never_cache
@require_POST
@leaving_cookies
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
