"""/healthz answers before the Host is validated (the ALB probes by IP) and never touches the DB.

It is 503 only for a process whose control pool has had no connection to lend for minutes (``base.control_pool``):
the ALB and the container then replace it.

/readyz is the deploy pipeline's gate and Route 53's probe: 200 with the control
database reachable and every migration applied, 503 otherwise. It answers on a hub's host, on the
platform host (hubs.erplora.com) without a session and on the private name. Its answer is kept
10 s in the process, as the SaaS's.
"""

import logging

import pytest
from django.db import DEFAULT_DB_ALIAS, OperationalError, connection, connections
from django.db.migrations.loader import MigrationLoader
from django.db.migrations.recorder import MigrationRecorder

from base import control_pool, health, registry


@pytest.fixture(autouse=True)
def _forget_the_last_readiness():
    """Every test starts without a remembered /readyz answer."""
    health.forget_readiness()
    yield
    health.forget_readiness()


@pytest.mark.parametrize(
    "host", ["a.localhost:8000", "10.0.3.17:8000", "evil.example.com"]
)
def test_healthz_is_ok_on_any_host_without_the_database(client, host):
    # No django_db mark: any query would fail the test.
    response = client.get("/healthz", HTTP_HOST=host)
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


@pytest.fixture
def nobody_has_a_domain(monkeypatch):
    """A host outside ALLOWED_HOSTS may read who has which domain, at most every so often (base.custom_domains): no
    business has one here. Without a django_db mark, any other query on these paths would fail the test."""
    monkeypatch.setattr(registry, "custom_domains", list)


def test_other_paths_still_validate_the_host(client, nobody_has_a_domain):
    response = client.get("/demo/items", HTTP_HOST="evil.example.com")
    assert response.status_code == 400


def test_only_the_exact_path_is_answered(client, nobody_has_a_domain):
    response = client.get("/healthz/extra", HTTP_HOST="evil.example.com")
    assert response.status_code == 400


READY_HOSTS = ["a.localhost:8000", "hubs.localhost:8000", "www.localhost:8000"]


def database_unreachable(monkeypatch):
    """The control database refuses every connection until ``monkeypatch`` is undone.

    On the connection's class, where pytest-django blocks it: patched on the connection itself, the undo would leave
    there the real method read while the test had the database, hiding the block from the tests after it (hub#822)."""

    def unreachable(*args, **kwargs):
        raise OperationalError("connection refused")

    monkeypatch.setattr(type(connections[DEFAULT_DB_ALIAS]), "ensure_connection", unreachable)


def test_a_test_without_the_database_still_cannot_query_once_the_outage_is_undone(django_db_blocker):
    """The outage of ``TestReadyz`` is undone while its test still has the database (hub#822). Whatever it leaves on the
    connection must not hide pytest-django's block: a later test of the same process without the database, in any
    order and in any worker of ``-n 4``, still fails the moment it queries."""
    with django_db_blocker.unblock(), pytest.MonkeyPatch.context() as patch:
        database_unreachable(patch)

    with pytest.raises(RuntimeError, match="Database access not allowed"):
        with connection.cursor() as cursor:
            cursor.execute("SELECT 1")


@pytest.mark.django_db
class TestReadyz:
    @pytest.mark.parametrize("host", READY_HOSTS)
    def test_is_ok_with_the_database_and_every_migration_applied(self, client, host):
        response = client.get("/readyz", HTTP_HOST=host, HTTP_ACCEPT="text/html")
        assert (response.status_code, response.json()) == (200, {"status": "ok"})
        assert response["Cache-Control"].startswith("max-age=0")

    @pytest.mark.parametrize("host", READY_HOSTS)
    def test_is_503_when_the_database_is_unreachable(
        self, client, monkeypatch, caplog, host
    ):
        database_unreachable(monkeypatch)
        with caplog.at_level(logging.WARNING, logger="base.health"):
            response = client.get("/readyz", HTTP_HOST=host)
        assert (response.status_code, response.json()) == (
            503,
            {"status": "unavailable", "reason": "database"},
        )
        assert "connection refused" in caplog.text

    def test_is_503_while_a_migration_is_pending(self, client):
        # base's newest migration: an older one unapplied under an applied child is no pending plan.
        [newest] = MigrationLoader(connection).graph.leaf_nodes("base")
        MigrationRecorder(connection).record_unapplied(*newest)
        response = client.get("/readyz", HTTP_HOST="a.localhost:8000")
        assert (response.status_code, response.json()) == (
            503,
            {"status": "unavailable", "reason": "migrations"},
        )

    def test_still_validates_the_host(self, client):
        assert client.get("/readyz", HTTP_HOST="evil.example.com").status_code == 400

    @pytest.mark.parametrize("path", ["/readyz/", "/readyz/extra", "/readyzz"])
    def test_only_the_exact_path_skips_the_platform_host_gate(self, client, path):
        # Anything else on hubs.localhost without a session still goes to the SaaS admin's Hubs page.
        response = client.get(
            path, HTTP_HOST="hubs.localhost:8000", HTTP_ACCEPT="text/html"
        )
        assert response.status_code == 302


# The answer is kept 10 s in the process (Route 53 probes it about 30 times a minute): the database
# is read at most once per window. Never in Valkey: if Valkey falls, /readyz must not fall with it.

HOST = "a.localhost:8000"


class Clock:
    """``health.monotonic`` under the test's control."""

    def __init__(self) -> None:
        self.now = 1000.0

    def __call__(self) -> float:
        return self.now


@pytest.fixture
def clock(monkeypatch):
    fake = Clock()
    monkeypatch.setattr(health, "monotonic", fake)
    return fake


@pytest.fixture
def reads(monkeypatch):
    """How many times /readyz read the migrations of the control database."""
    count = {"reads": 0}
    real = health.MigrationExecutor

    def counted(*args, **kwargs):
        count["reads"] += 1
        return real(*args, **kwargs)

    monkeypatch.setattr(health, "MigrationExecutor", counted)
    return count


@pytest.mark.django_db
class TestReadyzKeepsItsAnswer:
    def test_reads_the_database_once_per_ten_seconds(self, client, clock, reads):
        first = client.get("/readyz", HTTP_HOST=HOST)
        clock.now += 9.9
        second = client.get("/readyz", HTTP_HOST=HOST)

        assert (first.status_code, second.status_code) == (200, 200)
        assert second.json() == {"status": "ok"}
        assert reads["reads"] == 1
        # The kept answer is still never cached by anything in between.
        assert second["Cache-Control"].startswith("max-age=0")

    def test_reads_the_database_again_after_ten_seconds(self, client, clock, reads):
        client.get("/readyz", HTTP_HOST=HOST)
        clock.now += 10
        client.get("/readyz", HTTP_HOST=HOST)

        assert reads["reads"] == 2

    def test_a_503_is_kept_too_and_the_next_window_recovers(
        self, client, clock, monkeypatch
    ):
        real = health.MigrationExecutor
        database = {"up": False}

        def executor(*args, **kwargs):
            if not database["up"]:
                raise OperationalError("connection refused")
            return real(*args, **kwargs)

        monkeypatch.setattr(health, "MigrationExecutor", executor)

        down = client.get("/readyz", HTTP_HOST=HOST)
        database["up"] = True
        still_kept = client.get("/readyz", HTTP_HOST=HOST)
        clock.now += 10
        recovered = client.get("/readyz", HTTP_HOST=HOST)

        assert (down.status_code, still_kept.status_code, recovered.status_code) == (
            503,
            503,
            200,
        )
        assert still_kept.json() == {"status": "unavailable", "reason": "database"}

    def test_a_kept_answer_still_validates_the_host(self, client, clock):
        assert client.get("/readyz", HTTP_HOST=HOST).status_code == 200

        assert client.get("/readyz", HTTP_HOST="evil.example.com").status_code == 400

    def test_does_not_depend_on_the_cache(self, client, clock, settings):
        """A Valkey that is down (the cache backend fails) changes nothing: the answer lives in
        the process."""
        settings.CACHES = {
            "default": {
                "BACKEND": "django.core.cache.backends.redis.RedisCache",
                "LOCATION": "redis://127.0.0.1:1",
                "OPTIONS": {"socket_connect_timeout": 0.1, "socket_timeout": 0.1},
            }
        }

        first = client.get("/readyz", HTTP_HOST=HOST)
        second = client.get("/readyz", HTTP_HOST=HOST)

        assert (first.status_code, second.status_code) == (200, 200)


class PoolClock:
    """``control_pool.monotonic`` under the test's control, with a watch that has seen nothing yet."""

    def __init__(self) -> None:
        self.now = 1000.0

    def __call__(self) -> float:
        return self.now


@pytest.fixture
def pool_clock(monkeypatch):
    fake = PoolClock()
    monkeypatch.setattr(control_pool, "monotonic", fake)
    monkeypatch.setattr(control_pool, "_watch", control_pool.PoolWatch())
    return fake


class HeldPool:
    """Every connection of the control pool lent out and kept, as by requests that never give theirs back."""

    def __init__(self) -> None:
        connection.ensure_connection()
        self.pool = control_pool.existing_pool(connections[DEFAULT_DB_ALIAS])
        self.held = []
        while (figures := self.pool.get_stats())["pool_available"] or figures["pool_size"] < self.pool.max_size:
            self.held.append(self.pool.getconn())

    def give_one_back(self) -> None:
        self.pool.putconn(self.held.pop())

    def give_back(self) -> None:
        while self.held:
            self.give_one_back()


@pytest.fixture
def held_pool():
    held = HeldPool()
    yield held
    held.give_back()


ALB_HOST = "10.0.3.17:8000"


@pytest.mark.django_db
class TestHealthzOfAStarvedProcess:
    def test_is_503_once_the_control_pool_has_lent_nothing_for_the_threshold(
        self, client, pool_clock, held_pool, caplog
    ):
        assert client.get("/healthz", HTTP_HOST=ALB_HOST).status_code == 200
        pool_clock.now += control_pool.STARVED_AFTER_SECONDS
        with caplog.at_level(logging.ERROR, logger="base.health"):
            response = client.get("/healthz", HTTP_HOST=ALB_HOST)

        assert (response.status_code, response.json()) == (
            503,
            {"status": "unavailable", "reason": "database_pool"},
        )
        assert [record.levelno for record in caplog.records if record.name == "base.health"] == [logging.ERROR]

    def test_a_shorter_outage_such_as_a_failover_keeps_it_healthy(self, client, pool_clock, held_pool):
        assert client.get("/healthz", HTTP_HOST=ALB_HOST).status_code == 200
        pool_clock.now += control_pool.STARVED_AFTER_SECONDS - 1

        response = client.get("/healthz", HTTP_HOST=ALB_HOST)
        assert (response.status_code, response.json()) == (200, {"status": "ok"})

    def test_is_healthy_again_once_the_pool_lends_a_connection(self, client, pool_clock, held_pool):
        client.get("/healthz", HTTP_HOST=ALB_HOST)
        pool_clock.now += control_pool.STARVED_AFTER_SECONDS
        assert client.get("/healthz", HTTP_HOST=ALB_HOST).status_code == 503

        held_pool.give_one_back()
        held_pool.held.append(held_pool.pool.getconn())
        assert client.get("/healthz", HTTP_HOST=ALB_HOST).status_code == 200

    def test_an_idle_process_with_a_free_connection_stays_healthy(self, client, pool_clock):
        # The test's own connection is lent for its whole transaction: one more, given back, sits free in the pool.
        connection.ensure_connection()
        pool = control_pool.existing_pool(connections[DEFAULT_DB_ALIAS])
        pool.putconn(pool.getconn())
        assert client.get("/healthz", HTTP_HOST=ALB_HOST).status_code == 200
        pool_clock.now += 10 * control_pool.STARVED_AFTER_SECONDS

        assert client.get("/healthz", HTTP_HOST=ALB_HOST).status_code == 200
