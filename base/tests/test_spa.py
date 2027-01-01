"""The SPA's HTML embeds base.session.me as JSON with the CSP nonce, next to spa-config."""

import json
import re
from urllib.parse import urljoin, urlsplit

import pytest
from django.utils.csp import CSP
from live.csp import base_policy, debug_policy

from base import table_tools
from base.assistant.tools import NOT_FROM_CHAT
from base.attempt_fields import attempt_fields
from base.queries import app_help
from base.tenancy.tests.business import HOST, HUB_DB, A, B
from base.tests.test_middleware import through_the_jump

pytestmark = [HUB_DB, pytest.mark.usefixtures("spa_manifest", "hub_a", "hub_b")]
B_HOST = f"{B.key}.localhost"


def json_block(response, block_id: str) -> tuple[str, dict]:
    match = re.search(
        rf'<script id="{block_id}" type="application/json" nonce="([^"]+)">(.*?)</script>',
        response.content.decode(),
        re.S,
    )
    assert match, f"no {block_id} block"
    return match.group(1), json.loads(match.group(2))


def csp_nonce(response) -> str:
    [nonce] = re.findall(r"'nonce-([^']+)'", response["Content-Security-Policy"])
    return nonce


def csp_directives(response) -> dict[str, str]:
    return dict(
        directive.strip().split(" ", 1) for directive in response["Content-Security-Policy"].split(";") if directive.strip()
    )


def assert_an_employee_of_a_holds_nothing_in_b(on_a: dict, on_b: dict) -> None:
    """The session documents of ana, an employee of business A, as A's host and B's host give them."""
    # demo is the reference app; the other modules' grants and menus are pinned by their own tests.
    demo_permissions = [permission for permission in on_a["permissions"] if permission.startswith("demo.")]
    assert (on_a["user"]["label"], demo_permissions) == ("ana", ["demo.view"])
    assert "demo" in [g["id"] for g in on_a["menu"]]
    assert (on_b["permissions"], on_b["menu"]) == ([], [])


def test_anonymous_shell_embeds_an_empty_session(client):
    response = client.get("/demo/items", HTTP_HOST=HOST)
    assert response.status_code == 200
    nonce, me = json_block(response, "session-me")
    assert nonce == csp_nonce(response)
    assert (me["user"], me["permissions"], me["menu"], me["scope"]) == (None, [], [], {"kind": "host", "key": A.key})
    config_nonce, config = json_block(response, "spa-config")
    assert config_nonce == nonce
    assert config["liveUrl"] == "/api/live"


def test_logged_in_shell_embeds_its_session_on_that_host(client, make_user):
    client.force_login(make_user("ana", host=A.key, role="hub_employee"))
    _, on_a = json_block(client.get("/demo/items", HTTP_HOST=HOST), "session-me")
    _, on_b = json_block(client.get("/demo/items", HTTP_HOST=B_HOST), "session-me")
    assert_an_employee_of_a_holds_nothing_in_b(on_a, on_b)


def test_embedded_json_cannot_close_the_script(client, make_user):
    client.force_login(make_user("eve", host=A.key, first_name="</script><script>alert(1)//"))
    response = client.get("/demo/items", HTTP_HOST=HOST)
    assert "</script><script>alert(1)" not in response.content.decode()
    _, me = json_block(response, "session-me")
    assert me["user"]["label"].startswith("</script>")


def test_shell_is_never_cached_and_sets_the_csrf_cookie(client, settings):
    response = client.get("/demo/items", HTTP_HOST=HOST)
    assert "no-store" in response["Cache-Control"]
    assert settings.CSRF_COOKIE_NAME in response.cookies


def test_only_get_and_head(client):
    assert client.post("/demo/items", HTTP_HOST=HOST).status_code == 405
    assert client.head("/demo/items", HTTP_HOST=HOST).status_code == 200


@pytest.mark.parametrize("host", [HOST, B_HOST])
def test_spa_config_points_the_auth_gate_at_the_hub_s_own_jump_to_the_saas_login(client, host):
    # /auth/login gives the jump its state (and this browser its cookie); the gate appends `?next=`.
    _, config = json_block(client.get("/demo/items", HTTP_HOST=host), "spa-config")
    assert config["loginUrl"] == "/auth/login"


def test_the_csp_header_lets_the_logout_form_go_on_to_the_saas_and_a_payment_to_redsys(client, settings):
    # /auth/logout answers 302 to the SaaS's logout; form-action filters that redirect too. A table's customer posts
    # the signed form of their payment to Redsys's live or test environment.
    response = client.get("/demo/items", HTTP_HOST=HOST)
    assert csp_directives(response)["form-action"] == (
        f"'self' {settings.SAAS_URL.rstrip('/')} https://sis.redsys.es https://sis-t.redsys.es:25443"
    )


def test_the_csp_header_lets_the_thread_show_the_saas_s_attachments_and_widens_nothing_else(client, settings):
    # WHATSAPP_INBOX-F06: the SaaS serves a conversation's photos and voice notes (/whatsapp/media/<id>); the
    # thread shows and plays them from its origin only. default-src, script-src and connect-src (Tauri's ipc:
    # bridge) stay as live.csp gives them.
    response = client.get("/demo/items", HTTP_HOST=HOST)
    directives = csp_directives(response)
    saas = "{0.scheme}://{0.netloc}".format(urlsplit(settings.SAAS_URL))
    # The policy was built at import, with the DEBUG of the checkout (the test run turns DEBUG off later).
    dev_server = settings.LIVE["spa"]["dev_server"]
    policy = debug_policy(dev_server) if dev_server else base_policy()
    nonce = f"'nonce-{csp_nonce(response)}'"
    assert directives["img-src"] == " ".join([*policy["img-src"], saas])
    # The support chat previews a video before it is sent from a blob: of the page.
    assert directives["media-src"] == f"'self' blob: {saas}"
    for name in ("default-src", "script-src", "connect-src"):
        assert directives[name] == " ".join(nonce if value == CSP.NONCE else value for value in policy[name])


@pytest.mark.parametrize(
    ("cookie", "painted"),
    [*[(p, p) for p in ("erplora", "terracotta", "corporate", "minimal", "forest", "ocean", "violet")], ("neon", "erplora")],
)
def test_the_shell_paints_every_palette_of_the_ui_and_the_default_for_any_other(client, cookie, painted):
    client.cookies["ep_palette"] = cookie
    response = client.get("/demo/items", HTTP_HOST=HOST)
    assert f'data-ep-palette="{painted}"' in response.content.decode()


LIGHT, DARK = "(prefers-color-scheme: light)", "(prefers-color-scheme: dark)"


@pytest.mark.parametrize(
    ("mode", "palette", "colours"),
    [
        ("dark", "erplora", [("#0b0c0e", None)]),
        ("light", "erplora", [("#f6f7f9", None)]),
        ("dark", "terracotta", [("#0B0A09", None)]),
        ("system", "ocean", [("#F4F8FC", LIGHT), ("#060B14", DARK)]),
        (None, "erplora", [("#f6f7f9", LIGHT), ("#0b0c0e", DARK)]),
        ("neon", "erplora", [("#f6f7f9", LIGHT), ("#0b0c0e", DARK)]),
    ],
)
def test_the_shell_tells_the_device_the_colour_of_its_status_bar_before_it_paints(client, mode, palette, colours):
    """The Hub installed on an iPhone kept the strip of the hour in the colour it found first: the tag the shell added once
    running came too late, so the HTML names it, in the mode and the palette this device painted last."""
    client.cookies["ep_palette"] = palette
    if mode is not None:
        client.cookies["ep_mode"] = mode
    html = client.get("/demo/items", HTTP_HOST=HOST).content.decode()
    head = html[: html.index('<script type="module"')]
    metas = re.findall(r'<meta name="theme-color" content="([^"]+)"(?: media="([^"]+)")?>', head)
    assert metas == [(colour, media or "") for colour, media in colours]


@pytest.mark.parametrize("slug", [A.key, B.key])
def test_the_shell_embeds_this_hub_s_name_and_where_its_plan_is_changed_on_the_saas(client, settings, make_user, slug):
    # The Home is headed by the business's name; «Upgrade plan» opens its plan on erplora.com. The user menu's
    # «My account» opens the SaaS's own page; «Support» is a screen of the hub, which says the address to write to when
    # erplora.com does not answer.
    from base.models import Hub

    Hub.objects.filter(slug=slug).update(name=f"Bar {slug.upper()}")
    hub = Hub.objects.get(slug=slug)
    saas = settings.SAAS_URL.rstrip("/")
    client.force_login(make_user("ana", host=slug, role="hub_employee"))
    _, home = json_block(client.get("/demo/items", HTTP_HOST=f"{slug}.localhost:8000"), "hub-home")
    assert home["access"].pop("session")
    assert home == {
        "name": f"Bar {slug.upper()}",
        "plan_url": f"{saas}/dashboard/store/plans?business={hub.id}",
        "account_url": f"{saas}/dashboard/account",
        "support_email": "support@erplora.com",
        # BASE-F11: this business and its «Members» on erplora.com, only for who manages it there, not an employee
        # (test_the_bar_s_way_to_erplora_com_is_for_who_manages_the_business_there).
        "members_url": "",
        "manage_url": "",
        # The session's way in (base/tests/test_access_spa.py).
        "access": {"credential": "account", "switch_user": False, "idle_minutes": None},
        "preferences": {"theme_mode": "", "palette": ""},
        # A customer's business, not ERPlora's own (base/tests/test_platform_hub_no_plan.py).
        "platform": False,
        # hub#683: where erplora.com serves the ERPlora app of each system it publishes (PUBLIC-F24: no macOS), to anyone.
        "app_downloads": {
            "windows": f"{saas}/app/download/windows/",
            "linux": f"{saas}/app/download/linux/",
            "android": f"{saas}/app/download/android/",
        },
        # The apps whose help is ready, those that declare it (the test below).
        "help_apps": app_help.ready_apps(),
        # The pieces the apps put on every list's toolbar, which the shell mounts for the apps on (base/table_tools.py).
        "table_tools": table_tools.declared(),
        # Whether it also has the assistant of the browser, and whether the chat runs on the server (the tests below).
        "assistant_browser": False,
        "assistant_catalog": False,
        "assistant_server": True,
    }


def test_the_shell_says_whether_this_business_also_has_the_assistant_of_the_browser(client, settings, make_user, hub_b):
    settings.ASSISTANT_BROWSER_HUBS = [A.key]
    client.force_login(make_user("ana", host=A.key, role="hub_employee"))
    _, home = json_block(client.get("/demo/items", HTTP_HOST=HOST), "hub-home")
    assert home["assistant_browser"] is True
    client.force_login(make_user("bea", host=B.key, role="hub_employee"))
    _, other = json_block(client.get("/demo/items", HTTP_HOST=f"{B.key}.localhost:8000"), "hub-home")
    assert other["assistant_browser"] is False


def test_the_shell_says_whether_the_assistant_of_the_browser_reads_the_catalogue(client, settings, make_user):
    settings.ASSISTANT_BROWSER_HUBS = settings.ASSISTANT_CATALOG_HUBS = [A.key]
    client.force_login(make_user("ana", host=A.key, role="hub_employee"))
    _, home = json_block(client.get("/demo/items", HTTP_HOST=HOST), "hub-home")
    assert home["assistant_catalog"] is True


def test_the_assistant_of_the_browser_knows_the_field_of_each_write_that_is_the_key_of_its_attempt(
    client, settings, make_user
):
    settings.ASSISTANT_BROWSER_HUBS = [A.key]
    client.force_login(make_user("ana", host=A.key, role="hub_employee"))
    _, home = json_block(client.get("/demo/items", HTTP_HOST=HOST), "hub-home")
    assert home["attempt_keys"] == attempt_fields()
    assert home["attempt_keys"]["chat.message.send"] == ["client_key"]


def test_the_assistant_of_the_browser_knows_what_is_never_done_from_the_chat(client, settings, make_user):
    settings.ASSISTANT_BROWSER_HUBS = [A.key]
    client.force_login(make_user("ana", host=A.key, role="hub_employee"))
    _, home = json_block(client.get("/demo/items", HTTP_HOST=HOST), "hub-home")
    assert home["not_from_chat"] == sorted(NOT_FROM_CHAT) == ["base.blueprint.export", "base.hub.reset"]


def test_the_shell_says_whether_the_chat_of_the_assistant_runs_on_the_server(client, settings, make_user):
    client.force_login(make_user("ana", host=A.key, role="hub_employee"))
    settings.ASSISTANT_SERVER_CHAT_ENABLED = False
    _, home = json_block(client.get("/demo/items", HTTP_HOST=HOST), "hub-home")
    assert home["assistant_server"] is False


def test_the_shell_names_the_apps_whose_help_is_ready_so_only_they_show_the_help_button(client, make_user, monkeypatch):
    from django.apps import apps
    from live.meta import Help, all_live_app_configs

    for config in all_live_app_configs():
        monkeypatch.setattr(config, "help", None)
    monkeypatch.setattr(apps.get_app_config("table"), "help", Help())
    client.force_login(make_user("ana", host=A.key, role="hub_employee"))
    _, home = json_block(client.get("/demo/items", HTTP_HOST=HOST), "hub-home")
    assert home["help_apps"] == ["table"]


def test_the_csp_header_frames_only_the_page_itself_and_youtube_s_player_without_cookies(client):
    # A module's help window plays its video in YouTube's privacy-enhanced player; the website editor's preview is a
    # frame of the page's own origin. No page of the Hub may be framed by another (frame-ancestors).
    directives = csp_directives(client.get("/demo/items", HTTP_HOST=HOST))
    assert (directives["frame-src"], directives["frame-ancestors"]) == ("'self' https://www.youtube-nocookie.com", "'none'")


@pytest.mark.parametrize(
    ("role", "offered"),
    [
        ("hub_owner", True),
        ("hub_admin", True),
        ("hub_manager", False),
        ("hub_employee", False),
        ("hub_accountant", False),
    ],
)
def test_the_bar_s_way_to_erplora_com_is_for_who_manages_the_business_there(client, settings, make_user, role, offered):
    # BASE-F11: «Manage on erplora.com» opens this business on erplora.com's panel, which only the owner and an
    # administrator may manage: a manager there gets «You do not have permission to manage this business».
    from base.models import Hub

    hub = Hub.objects.get(slug=A.key)
    client.force_login(make_user("ana", host=A.key, role=role))
    _, home = json_block(client.get("/demo/items", HTTP_HOST=HOST), "hub-home")
    business = f"{settings.SAAS_URL.rstrip('/')}/dashboard/businesses/{hub.id}"
    assert (home["manage_url"], home["members_url"]) == ((business, f"{business}/members") if offered else ("", ""))


def test_a_role_of_the_business_that_runs_the_hub_gives_a_manager_no_way_to_manage_on_erplora_com(
    client, make_user, hub_a
):
    # erplora.com knows the role of the invitation, not the business's own: a manager given one that runs the hub would
    # land on its refusal from «Manage on erplora.com» and from «Members» of the people's pages.
    from base.models import HubUser
    from base.models.roles import BusinessRole
    from base.tenancy.context import use_hub

    client.force_login(make_user("marta", host=A.key, role="hub_manager"))
    with use_hub(hub_a):
        states = {"base.view_home": "on", "base.administer_hub": "on", "base.open_management": "on"}
        role = BusinessRole.objects.create(name="Head of floor", origin="hub_admin", states=states)
        HubUser.objects.update_or_create(username="marta", defaults={"business_role": role})
    _, home = json_block(client.get("/demo/items", HTTP_HOST=HOST), "hub-home")
    assert (home["manage_url"], home["members_url"]) == ("", "")


def test_the_bar_s_way_to_erplora_com_names_the_business_of_this_hub(client, settings, make_user):
    # Two hubs: each one's bar opens its own business, never the other's.
    from base.models import Hub

    client.force_login(make_user("ana", host=A.key, role="hub_owner"))
    _, home_a = json_block(client.get("/demo/items", HTTP_HOST=HOST), "hub-home")
    _, home_b = json_block(client.get("/demo/items", HTTP_HOST=B_HOST), "hub-home")
    hub_a = Hub.objects.get(slug=A.key)
    assert home_a["manage_url"].endswith(f"/dashboard/businesses/{hub_a.id}")
    assert home_b["manage_url"] == ""


def test_the_platform_s_superuser_gets_no_way_to_a_business_that_is_not_its_own(client, superuser):
    # ERPlora's staff is no customer: on a business's host it holds only what a Membership there gives
    # (base.permissions; tests/test_guardrails_permissions.py), and the staff copy never has one.
    client.force_login(superuser)
    _, home = json_block(client.get("/demo/items", HTTP_HOST=HOST), "hub-home")
    assert home["manage_url"] == ""


def test_the_shell_embeds_the_persons_panels_so_the_home_opens_one_live_stream(client, make_user):
    """A Home board that learns its panels from its first live stream reopens it for their data on every load
    (``net::ERR_ABORTED``). The shell carries ``base.widget.list`` as its live query answers it to this person
    (``widget-list``), so the board subscribes everything at once."""
    client.force_login(make_user("ana", host=A.key, role="hub_admin"))
    _, embedded = json_block(client.get("/", HTTP_HOST=HOST), "widget-list")
    live = client.get("/api/home/widgets", HTTP_HOST=HOST).json()
    assert embedded == live
    assert embedded["widgets"]


def test_a_visitor_without_a_session_learns_nothing_of_the_hub(client):
    # The shell's auth gate sends a visitor without a session to the login, so the HTML carries no `hub-home`:
    # neither the business's name nor the hub's id (the one in the plan's address on erplora.com).
    from base.models import Hub

    Hub.objects.filter(slug=A.key).update(name="Bar Secreto")
    hub = Hub.objects.get(slug=A.key)
    response = client.get("/demo/items", HTTP_HOST=HOST)
    html = response.content.decode()
    assert response.status_code == 200
    assert 'id="hub-home"' not in html
    assert 'id="widget-list"' not in html
    assert "Bar Secreto" not in html
    assert str(hub.id) not in html


# flow: ninguno — the SPA's answer to a path without a URL of its own (file probes: /robots.txt, /favicon.ico).
# A path whose last segment has an extension names a file; the SPA has no route like it. A probe for a file Django
# does not serve (a crawler's robots.txt, a browser's favicon, a scanner's wp-login.php) gets a plain 404: no shell
# and no cookie, so the website's «no cookies» holds and a crawler reads no HTML as its robots.txt.
BROWSER_PAGE = "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8"
BROWSER_IMAGE = "image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8"
FILE_PROBES = [
    "/robots.txt",
    "/favicon.ico",
    "/sitemap.xml",
    "/apple-touch-icon.png",
    "/wp-login.php",
    "/demo/items/main.js.map",
    "/.env",
]
DEEP_LINK = "/demo/items/0192f0c4-7d2e-7c4a-9b1e-2f6a8d3c5e10"


def is_the_shell(response) -> bool:
    return 'id="spa-config"' in response.content.decode()


@pytest.mark.parametrize("path", FILE_PROBES)
@pytest.mark.parametrize("accept", ["*/*", BROWSER_PAGE, BROWSER_IMAGE])
def test_a_probe_for_a_file_without_a_session_gets_a_plain_404_with_no_cookie(client, path, accept):
    response = client.get(path, HTTP_HOST=HOST, HTTP_ACCEPT=accept)
    assert (response.status_code, dict(response.cookies)) == (404, {})
    assert not is_the_shell(response)


def test_a_head_of_robots_txt_is_the_same_404(client):
    response = client.head("/robots.txt", HTTP_HOST=HOST, HTTP_ACCEPT="*/*")
    assert (response.status_code, dict(response.cookies)) == (404, {})


def test_a_signed_in_browser_asking_for_the_favicon_gets_the_404_and_no_csrf_cookie(client, settings, make_user):
    client.force_login(make_user("ana", host=A.key, role="hub_employee"))
    response = client.get("/favicon.ico", HTTP_HOST=HOST, HTTP_ACCEPT=BROWSER_IMAGE)
    assert response.status_code == 404
    assert settings.CSRF_COOKIE_NAME not in response.cookies
    assert not is_the_shell(response)


@pytest.mark.parametrize("path", ["/", "/demo/items", DEEP_LINK, "/demo/items/new"])
def test_a_signed_in_navigation_still_gets_the_shell_and_its_csrf_cookie(client, settings, make_user, path):
    # Without the cookie the SDK's first write is refused (403): every page load of the SPA sets it.
    client.force_login(make_user("ana", host=A.key, role="hub_employee"))
    response = client.get(path, HTTP_HOST=HOST, HTTP_ACCEPT=BROWSER_PAGE)
    assert response.status_code == 200 and is_the_shell(response)
    assert settings.CSRF_COOKIE_NAME in response.cookies


def test_a_deep_link_without_a_session_still_jumps_to_the_saas_login(client, settings):
    page = client.get(DEEP_LINK, HTTP_HOST=HOST, HTTP_ACCEPT=BROWSER_PAGE)
    response = through_the_jump(client, page)
    location = urlsplit(response["Location"]) if response.status_code == 302 else None
    assert location is not None
    assert f"{location.scheme}://{location.netloc}{location.path}" == f"{settings.SAAS_URL.rstrip('/')}/hub-login/"


def test_a_call_without_a_session_that_does_not_ask_for_a_page_still_gets_the_shell_and_its_cookie(client, settings):
    response = client.get(DEEP_LINK, HTTP_HOST=HOST, HTTP_ACCEPT="*/*")
    assert response.status_code == 200 and is_the_shell(response)
    assert settings.CSRF_COOKIE_NAME in response.cookies


def test_the_home_page_of_a_published_website_is_still_the_website_with_no_cookie(client, monkeypatch):
    from django.apps import apps
    from django.http import HttpResponse

    from base import public_home

    class Published:
        def is_published(self, hub) -> bool:
            return True

        def respond(self, request) -> HttpResponse:
            return HttpResponse("<!doctype html><title>Bar A</title>", content_type="text/html; charset=utf-8")

    real = apps.is_installed
    monkeypatch.setattr(apps, "is_installed", lambda name: True if name == public_home.WEBSITE_APP else real(name))
    monkeypatch.setattr(public_home, "_provider", Published)
    response = client.get("/", HTTP_HOST=HOST, HTTP_ACCEPT=BROWSER_PAGE)
    assert (response.status_code, dict(response.cookies)) == (200, {})
    assert "<title>Bar A</title>" in response.content.decode() and not is_the_shell(response)


def test_a_file_s_path_with_a_trailing_slash_is_the_same_404_and_no_redirect_to_the_shell(client):
    # APPEND_SLASH sends a path without a route to the one with a slash when that one resolves: it must not.
    for path in ("/robots.txt", "/robots.txt/"):
        response = client.get(path, HTTP_HOST=HOST, HTTP_ACCEPT="*/*")
        assert (response.status_code, dict(response.cookies)) == (404, {}), path


# With /favicon.ico a 404, the shell declares its tab and home-screen icons, as the old hub's <head> did, and the web
# app manifest the browser installs it from: static files of the Hub (live.spa, LIVE["spa"]["icons"]), never a CDN.
WEB_MANIFEST = "base/manifest.webmanifest"
HUB_ICONS = [
    ("icon", "base/icons/favicon.ico", ' sizes="any"'),
    ("apple-touch-icon", "base/icons/apple-touch-icon.png", ""),
    ("manifest", WEB_MANIFEST, ""),
]


@pytest.mark.parametrize("signed_in", [False, True])
def test_the_shell_declares_the_old_hub_s_icons_from_its_static_files(client, make_user, signed_in):
    from django.contrib.staticfiles import finders

    if signed_in:
        client.force_login(make_user("ana", host=A.key, role="hub_employee"))
    response = client.get("/demo/items", HTTP_HOST=HOST, HTTP_ACCEPT="*/*")
    html = response.content.decode()
    head = html[: html.index("</head>")]
    for rel, path, sizes in HUB_ICONS:
        assert f'<link rel="{rel}" href="/static/{path}"{sizes}>' in head
        assert finders.find(path), f"{path} is no static file of the Hub"
    # The page's policy lets the manifest load: its own directive or, without one, default-src.
    directives = csp_directives(response)
    assert "'self'" in directives.get("manifest-src", directives["default-src"]).split()


def _drawing_reach(image):
    """How far from its centre an icon's drawing gets, as a fraction of its width: the farthest corner of the box
    around everything that is not its background. A launcher may crop a maskable icon down to the centred circle of
    radius 0.4, its safe zone."""
    from PIL import Image, ImageChops

    rgb = image.convert("RGB")
    background = Image.new("RGB", rgb.size, rgb.getpixel((0, 0)))
    drawn = ImageChops.difference(rgb, background).convert("L").point(lambda level: 255 if level > 16 else 0)
    left, top, right, bottom = drawn.getbbox()
    centre_x, centre_y = image.width / 2, image.height / 2
    reach_x = max(centre_x - left, right - centre_x)
    reach_y = max(centre_y - top, bottom - centre_y)
    return (reach_x**2 + reach_y**2) ** 0.5 / image.width


# flow: BASE-F132 — from the manifest, Chrome on Android offers «Install app» and opens the Hub from its icon full screen,
# without the browser's bar, and Safari adds it to the iPhone's home screen the same way. No service worker: Chrome no
# longer needs one to install.
def test_the_web_manifest_installs_the_hub_as_a_full_screen_app(settings):
    from django.contrib.staticfiles import finders
    from PIL import Image

    manifest_url = f"{settings.STATIC_URL}{WEB_MANIFEST}"
    path = finders.find(WEB_MANIFEST)
    assert path, f"{WEB_MANIFEST} is no static file of the Hub"
    with open(path, encoding="utf-8") as file:
        manifest = json.load(file)
    assert {key: manifest.get(key) for key in ("id", "name", "short_name", "start_url", "scope", "display")} == {
        "id": "/",
        "name": "ERPlora",
        "short_name": "ERPlora",
        "start_url": "/",
        "scope": "/",
        "display": "standalone",
    }
    declared = set()
    for icon in manifest["icons"]:
        # The browser resolves each icon against the manifest's own address.
        url = urljoin(manifest_url, icon["src"])
        assert url.startswith(settings.STATIC_URL), url
        found = finders.find(url.removeprefix(settings.STATIC_URL))
        assert found, f"{url} is no static file of the Hub"
        with Image.open(found) as image:
            assert (image.format, f"{image.width}x{image.height}", icon["type"]) == ("PNG", icon["sizes"], "image/png")
            if icon.get("purpose") == "maskable":
                assert _drawing_reach(image) <= 0.4, f"{url}: a round launcher would crop the drawing"
        declared.add((icon["sizes"], icon.get("purpose", "any")))
    # Chrome installs with a 192 and a 512 px icon; Android's round launcher crops the maskable one.
    assert {("192x192", "any"), ("512x512", "any"), ("512x512", "maskable")} <= declared
