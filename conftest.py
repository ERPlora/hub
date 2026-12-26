"""Fixtures shared by every hub-next test."""

import datetime as dt
import json
import socket

import pytest
from django.db import connection
from django.utils import timezone, translation

from config import testing

ENTRY = "frontend/main.ts"
#: The chat page's own bundle (``public_entries`` of the chat app).
CHAT_ENTRY = "frontend/chat-page.ts"


# Fails the test that leaves a database connection with a session setting changed (config/testing.py).
session_settings_left_as_found = pytest.fixture(autouse=True)(testing.session_settings_left_as_found)

# Fails the test that leaves a database connection with its own ensure_connection, which hides pytest-django's block
# from the tests without the database after it, once its fixtures are torn down (config/testing.py, hub#822).
pytest_runtest_teardown = testing.database_block_left_as_found

# Each test starts without a connection lent by a pool that is closed, as a change of TIME_ZONE leaves (config/testing.py).
pytest_runtest_setup = testing.connections_of_closed_pools_discarded


@pytest.fixture(scope="session")
def django_db_modify_db_settings(django_db_modify_db_settings):
    """The settings of the session's test database as pytest-django leaves them, and no pool made before them: one made
    on the developer's database would take every later connection there (hub#1332;
    ``testing.close_pools_made_before_the_test_database``)."""
    testing.close_pools_made_before_the_test_database()


@pytest.fixture(scope="session")
def django_db_createdb(django_db_createdb, django_db_keepdb, django_db_modify_db_settings):
    """``--reuse-db`` makes its database again if it lost its factory data, as ``--create-db`` would, and keeps it: a
    run finds what a new database holds, whatever the run before it left (``testing.lost_its_factory_data``). After
    ``django_db_modify_db_settings``, which gives the database of an xdist worker its name."""
    return django_db_createdb or (
        django_db_keepdb and testing.lost_its_factory_data(connection.creation._get_test_db_name())
    )


@pytest.fixture(autouse=True)
def default_language():
    """Every test starts and ends in the default language (``settings.LANGUAGE_CODE``).

    A request of the test client goes through ``LocaleMiddleware``, which activates the browser's language in the
    thread and never deactivates it, so a request in Spanish would leave Spanish to the next tests of the same
    worker (base/tests/test_language_isolation.py). Resetting before covers what a fixture wider than the test
    left; resetting after, the module and session fixtures set up before the next test's own. A test that wants
    another language says so in its body or a function fixture (``translation.override("es")``).
    """
    translation.deactivate()
    yield
    translation.deactivate()


@pytest.fixture(autouse=True)
def cache_cleared():
    """Every test starts and ends with an empty cache (the process's memory in the tests).

    The doors count refused attempts per caller in the cache (``base.throttle.AttemptLimit``) and every test client
    calls from the same address: without this, the failures of earlier tests of the same worker would refuse a later
    test's first attempt."""
    from django.core.cache import cache

    cache.clear()
    yield
    cache.clear()


#: The hubs every test that uses the database finds in the registry, as ``manage.py seed_local_hubs`` leaves them.
LOCAL_HUBS = ("a", "b")


@pytest.fixture(autouse=True)
def local_hubs(request):
    """The local hubs ``a`` and ``b``, ready, in the registry (``base.Hub``) of every test that uses the database, as
    rows without a database of their own: their hosts answer 503 maintenance, as a business not cut yet does.

    The host gate (``base.middleware``) answers 404 to a slug without a row. A test that works in a business enters
    one with a database of its own (``base/tenancy/tests/hubs.py``: ``hub_a``, ``hub_b``). A test without the database
    gets nothing.
    """
    marked = request.node.get_closest_marker("django_db") is not None
    if not (marked or {"db", "transactional_db"} & set(request.fixturenames)):
        return
    request.getfixturevalue("transactional_db" if "transactional_db" in request.fixturenames else "db")
    from base.models import Hub

    for slug in LOCAL_HUBS:
        Hub.objects.get_or_create(slug=slug, defaults={"status": Hub.Status.READY})


def _every_app_on(slug):
    """Write down every app on in the business ``slug``, its roots chosen, unless it has rows already: what the
    migration ``base.0017`` left every hub that existed before apps were born off, and ``seed_local_hubs`` the
    local ones."""
    from base import activation
    from base.models.activation import AppActivation

    if AppActivation.objects.filter(host=slug).exists():
        return
    every_on = activation.every_on(activation.module_graph())
    AppActivation.objects.bulk_create(
        AppActivation(host=slug, app=app, state=row.state, chosen=row.chosen) for app, row in every_on.items()
    )


@pytest.fixture
def every_app_on():
    """``every_app_on(slug)``: a business the test creates, with every app on, as a hub that existed before apps
    were born off (a new one is born with every app off). Writes the rows, no event: it was so before the test."""
    return _every_app_on


@pytest.fixture
def hub_files(settings):
    """``storages["hub_files"]`` in memory, empty for each test."""
    from django.core.files.storage import storages

    settings.STORAGES = {**settings.STORAGES, "hub_files": {"BACKEND": "django.core.files.storage.InMemoryStorage"}}
    storages._storages.pop("hub_files", None)
    yield storages["hub_files"]
    storages._storages.pop("hub_files", None)


@pytest.fixture
def spa_manifest(settings, tmp_path):
    """A Vite build manifest for the SPA entry and the chat page's, as `vite build` writes it."""
    manifest = tmp_path / "manifest.json"
    manifest.write_text(
        json.dumps(
            {
                ENTRY: {
                    "file": "assets/main-abc123.js",
                    "src": ENTRY,
                    "isEntry": True,
                    "css": ["assets/main-def456.css"],
                    "imports": ["_vendor-789.js"],
                },
                "_vendor-789.js": {"file": "assets/vendor-789.js"},
                CHAT_ENTRY: {
                    "file": "assets/chat-page-abc123.js",
                    "src": CHAT_ENTRY,
                    "isEntry": True,
                    "css": ["assets/chat-page-def456.css"],
                    "imports": ["_vendor-789.js"],
                },
            }
        )
    )
    settings.LIVE = {**settings.LIVE, "spa": {**settings.LIVE["spa"], "manifest": manifest}}
    return manifest


# ── Slow I/O after the COMMIT, off the worker's loop (base.outbound) ─────────────────────────────────────────────────


class _InlineOutbound:
    """``base.outbound`` in the tests: a job runs at once, in the thread that committed, as Django's own ``on_commit``
    runs it (``django_capture_on_commit_callbacks`` included): a test's transaction is invisible to another thread."""

    def submit(self, job) -> bool:
        job.run()
        return True

    def stop(self, grace: float) -> bool:
        return True


@pytest.fixture(autouse=True)
def outbound_pool(request, monkeypatch):
    """Every test runs ``base.outbound``'s jobs at once (``_InlineOutbound``). One marked ``outbound_threads`` gets the
    real pool, on committed data (``django_db(transaction=True)``), stopped after it: a job still running fails it."""
    from base import outbound

    if request.node.get_closest_marker("outbound_threads") is None:
        monkeypatch.setattr(outbound, "_pool", _InlineOutbound())
        yield
        return
    pool = outbound.Pool()
    monkeypatch.setattr(outbound, "_pool", pool)
    yield
    assert pool.stop(grace=10), "a job of base.outbound was still running when the test ended"


@pytest.fixture
def told(monkeypatch):
    """Every live notice sent after a COMMIT: ``(scope key, event names)``. A module that needs another kind of record
    defines its own ``told``."""
    from live import operations as live_operations

    sent: list[tuple[str, list[str]]] = []
    real = live_operations.notify_hook

    def hook(scope, names):
        sent.append((scope.key, list(names)))
        if real is not None:
            real(scope, names)

    monkeypatch.setattr(live_operations, "notify_hook", hook)
    return sent


@pytest.fixture
def worker_visits():
    """The worker's visits to the hubs with their own database (``base.hub_visits``) as a process that has just
    started: no hub's schedule written yet, its list of visits in its memory (the suite has no Valkey) and every
    business due; its LISTEN closed after the test."""
    from base.hub_visits import HubVisits

    visits = HubVisits()
    yield visits
    visits.close()


class _NoSlowPasses:
    """``base.worker.Background`` in the tests: the worker's loop starts no slow pass. They run in threads of their own,
    on their own connections, so in a test they would commit outside its transaction (a nightly ``UsageRun`` the relay's
    tests left broke the next tests). Their own tests call ``worker_data._data``/``_usage`` directly."""

    def __init__(self, name: str) -> None:
        self.name = name

    def busy(self) -> bool:
        return False

    def start(self, piece) -> bool:
        return False

    def join(self, timeout: float) -> bool:
        return True


@pytest.fixture(autouse=True)
def worker_slow_passes(request, monkeypatch):
    """The worker's loop runs no slow pass (``_NoSlowPasses``) unless the test is marked ``worker_slow_passes``."""
    if request.node.get_closest_marker("worker_slow_passes") is None:
        from base import worker

        monkeypatch.setattr(worker, "Background", _NoSlowPasses)


# ── The tenancy: a control database and one database per hub ───────────────────────────────────────────────────────


@pytest.fixture(scope="session")
def django_db_setup(django_db_setup, request, django_db_blocker, django_db_keepdb, django_db_createdb):
    """The session's test database for any test that asks for this fixture, whatever else the session selects.

    pytest-django makes it only for a selection with a ``django_db`` mark or a ``db`` fixture. Without one, ``default``
    would stay the developer's database and whatever asks for this (``hub_databases``, ``db_dsn``…) would go on there,
    under names every such session shares (``base/tenancy/tests/test_session_databases.py``). So it is made here, with
    the options pytest-django follows, and only if pytest-django did not.
    """
    from django.db import DEFAULT_DB_ALIAS
    from django.test.utils import setup_databases, teardown_databases

    from base.tenancy.tests import hubs

    if hubs.on_the_test_database():
        yield
        return
    verbosity = request.config.option.verbose
    with django_db_blocker.unblock():
        made = setup_databases(
            verbosity=verbosity,
            interactive=False,
            aliases={DEFAULT_DB_ALIAS},
            serialized_aliases=set(),
            keepdb=django_db_keepdb and not django_db_createdb,
        )
    yield
    if not django_db_keepdb:
        with django_db_blocker.unblock():
            teardown_databases(made, verbosity=verbosity)


@pytest.fixture(scope="session")
def hub_databases(django_db_setup, django_db_blocker):
    """The template and the two hubs' databases of this session (``base/tenancy/tests/hubs.py``), dropped at its end."""
    from base.tenancy.tests import hubs

    with django_db_blocker.unblock():
        built = hubs.build()
    yield built
    with django_db_blocker.unblock():
        hubs.drop(built)


def _hub_with_its_database(request, hub_databases, hub_id, slug, db_name):
    """The row in control of a hub whose database the session made, as its sign-up leaves it (the apps its database
    has, ``Hub.schema_apps``), with every app on in it (``every_app_on``); the test names it in its ``django_db``
    (``databases=hubs.HUB_DATABASES``), whose transaction rolls both back. A ``transaction=True`` test commits in the
    hub's database: its rows are deleted after it."""
    from base.tenancy import identity
    from base.tenancy.context import use_hub
    from base.tenancy.tests import hubs
    from control.models.hubs import Hub

    hub = Hub.objects.create(
        id=hub_id, slug=slug, status=Hub.Status.READY, db_name=db_name, schema_apps=hub_databases.schema_apps[db_name]
    )
    verified = set(identity._verified)
    with use_hub(hub):
        _every_app_on(slug)
    # Its identity is read when the test opens the hub, as before this write (test_identity counts that read).
    identity._verified.intersection_update(verified)
    yield hub
    marker = request.node.get_closest_marker("django_db")
    if marker is not None and marker.kwargs.get("transaction"):
        hubs.empty(db_name)


@pytest.fixture
def hub_a(request, hub_databases):
    """The hub ``tenant-a``, ready, with its own database (``hub_databases.a``), as every hub is."""
    from base.tenancy.tests import hubs

    yield from _hub_with_its_database(request, hub_databases, hubs.HUB_A_ID, "tenant-a", hub_databases.a)


@pytest.fixture
def hub_b(request, hub_databases):
    """The hub ``tenant-b``, ready, with its own database (``hub_databases.b``)."""
    from base.tenancy.tests import hubs

    yield from _hub_with_its_database(request, hub_databases, hubs.HUB_B_ID, "tenant-b", hub_databases.b)


def pytest_collection_modifyitems(items):
    """A test whose ``django_db`` mark names a hub's alias (``hubs.HUB_DATABASES``) gets ``hub_databases``, which
    registers those aliases, set up before pytest-django's ``_django_db_marker`` makes the test case out of the mark.

    Without it, a test that asks for neither ``hub_a``, ``hub_b`` nor ``hub_databases`` only passed after another test
    of its process had made them: run alone, pytest-django refused an alias missing from the settings (hub#1007)."""
    from pytest_django.fixtures import validate_django_db

    from base.tenancy.tests import hubs

    aliases = {hubs.HUB_A_ALIAS, hubs.HUB_B_ALIAS}
    for item in items:
        marker = item.get_closest_marker("django_db")
        if marker is None or "hub_databases" in item.fixturenames:
            continue
        _transaction, _reset_sequences, databases, *_ = validate_django_db(marker)
        if databases and databases != "__all__" and aliases & set(databases):
            item.fixturenames.insert(item.fixturenames.index("_django_db_marker"), "hub_databases")


@pytest.fixture(autouse=True)
def custom_domains_forgotten():
    """A test's own domains are rolled back with it: each test's first question reads the map (``base.custom_domains``)."""
    from base import custom_domains

    custom_domains.forget()


@pytest.fixture(autouse=True)
def hub_aliases_forgotten():
    """Every alias a test registers (``use_hub``, the migrator) is closed and forgotten after it, so the next test
    case starts from the settings' own aliases (``base/tenancy/tests/hubs.py``, ``forget_aliases``)."""
    from django.db import connections

    from base.tenancy.tests import hubs

    before = connections.settings
    yield
    hubs.forget_aliases(before)




#: A business's own zone and an instant of the hours it disagrees on the day: 23:30 of 2 November 2026 in Bogotá, already
#: the 3rd both in Madrid, the deployment's clock, and in UTC, so no reading on either passes for the business's by chance
#: (in the Canaries, on UTC in November, a reading in UTC would).
ELSEWHERE = "America/Bogota"
NIGHT_THERE = dt.datetime(2026, 11, 3, 4, 30, tzinfo=dt.UTC)


@pytest.fixture
def night_elsewhere(monkeypatch):
    """A business in another zone than the deployment's, at night: it is 2 November 2026 there and the 3rd on the
    deployment's clock (hub#771)."""
    from base.models import Hub
    from base.tenancy.context import use_hub

    monkeypatch.setattr(timezone, "now", lambda: NIGHT_THERE)
    with use_hub(Hub(slug="a", timezone=ELSEWHERE)):
        yield


@pytest.fixture
def across_a_change_of_zone(monkeypatch):
    """What ``make()`` gives at one single instant in a business that moves from another zone to Madrid and back: the
    2nd, the 3rd and the 2nd again. A number of the day must carry on its day's count, never repeat one (hub#771)."""
    from base.models import Hub
    from base.tenancy.context import use_hub

    def across(make):
        monkeypatch.setattr(timezone, "now", lambda: NIGHT_THERE)
        made = []
        for zone in (ELSEWHERE, "Europe/Madrid", ELSEWHERE):
            with use_hub(Hub(slug="a", timezone=zone)):
                made.append(make())
        return made

    return across


@pytest.fixture
def nothing_leaves(monkeypatch):
    """Any connection out of the machine fails the test: what it seals for the tax agency is never sent."""
    real = socket.socket.connect

    def connect(self, address):
        if isinstance(address, tuple) and address[0] not in ("127.0.0.1", "::1", "localhost"):
            raise AssertionError(f"tried to connect to {address}")
        return real(self, address)

    monkeypatch.setattr(socket.socket, "connect", connect)
