"""``manage.py migrate_hubs``: what the ``hub-migrate`` task runs on every deploy (ERPlora/aws's README).

Control (``base.tenancy.migrator.control_database.migrate_control``, its lock:
``base/tenancy/tests/test_migrator_control_database.py``), then the templates of every server the hubs live on
(``clusters_to_migrate``, ``ensure_template``), then every hub behind, each through its own server (``ensure_schema``,
``base/tenancy/tests/test_migrator_schema.py``). The command is thin: a summary, and any failure exits non-zero (a
``CommandError``), which the infra's ``task_failed`` rule reports. ``--check`` applies nothing: it lists what a run
would apply and exits 1 if anything (the e2e's ``global-setup.ts``).

The migrator registers ``<db_name>__ddl`` aliases, which a Django test case refuses, so the tests that reach a template
or a hub run without one (``hubs.committed_database``, as ``db``), with this module's two small templates
(``small_templates``) instead of the catalog's: the platform's and a vertical's with ``tax``.
"""

import time
import uuid
from dataclasses import replace
from io import StringIO

import psycopg
import pytest
from django.utils import timezone
from django.core.management import CommandError, call_command
from django.db import DatabaseError, OperationalError, connection, connections
from django.db.migrations.loader import MigrationLoader
from django.db.migrations.recorder import MigrationRecorder

from base.tenancy import connections as tenancy_connections
from base.tenancy import migrator, names
from base.tenancy.context import use_control
from base.tenancy.tests import hubs
from base.tenancy.tests.hubs import (  # noqa: F401 (fixtures)
    committed_database,
    make_cluster,
    make_database,
    make_hub,
    new_database,
    opened_at,
    same_server_by_another_name,
    template_name,
)
from control.models.hubs import Hub

PLATFORM = ("base", "live")
#: The tables a migration took out of the state and a later deploy drops.
NO_LONGER_USED = {"customer_customfield", "customer_customfieldvalue"}
#: The deployment's own templates, kept before the ``small`` fixture replaces them.
REAL_TEMPLATES = migrator.hub_templates.templates
SMALL_VERTICAL = "small"


def leaves() -> dict[str, str]:
    return dict(MigrationLoader(None, ignore_no_migrations=True).graph.leaf_nodes())


def small_templates(control: str | None = None) -> list[migrator.hub_templates.Template]:
    """The platform's template and one vertical's, with ``tax``: what ``migrator.hub_templates.templates`` gives in this module."""
    control = tenancy_connections.control_name() if control is None else control
    platform = migrator.hub_templates.Template(db_name=names.template_db_name(control), apps=PLATFORM)
    vertical = migrator.hub_templates.Template(
        db_name=names.template_db_name(control, SMALL_VERTICAL),
        apps=(*PLATFORM, "tax"),
        source=platform.db_name,
        left_out=("staff",),
    )
    return [platform, vertical]


@pytest.fixture(scope="module")
def templates_built(django_db_setup, django_db_blocker):
    """This module's templates, built once on the test database's server and dropped at its end."""
    with pytest.MonkeyPatch.context() as patch, django_db_blocker.unblock():
        patch.setattr(migrator.hub_templates, "templates", small_templates)
        before = connections.settings
        try:
            hubs.bootstrap_template(small_templates()[0].db_name)  # db-bootstrap's, never the migrator's
            for template in small_templates():
                migrator.hub_templates.ensure_template(template)
        finally:
            # Its aliases would outlive the module, and a later test case refuses an alias it was not told about.
            hubs.forget_aliases(before)
        yield small_templates()
        for template in reversed(small_templates()):
            hubs.drop_database(template.db_name)


@pytest.fixture
def small(templates_built, monkeypatch):
    """``migrator.hub_templates.templates`` is this module's two templates, already up to date."""
    monkeypatch.setattr(migrator.hub_templates, "templates", small_templates)
    return templates_built


def migrate_hubs() -> str:
    out = StringIO()
    call_command("migrate_hubs", stdout=out)
    return out.getvalue()


def migrate_hubs_check() -> tuple[int, str]:
    """``migrate_hubs --check``: its exit status (1 if anything is pending) and its output."""
    out = StringIO()
    try:
        call_command("migrate_hubs", "--check", stdout=out)
    except SystemExit as exit_:
        return exit_.code, out.getvalue()
    return 0, out.getvalue()


def applied() -> set[tuple[str, str]]:
    return set(MigrationRecorder(connection).applied_migrations())


def missing_database() -> str:
    """A hub's database name of this control database that no database has."""
    return names.hub_db_name(tenancy_connections.control_name(), uuid.uuid7())


def at_the_leaf() -> dict[str, str]:
    """A hub with its own database at the code's leaf: the platform (an app's tables are made when it is turned on,
    never by ``migrate_hubs``)."""
    leaf = leaves()
    return {label: leaf[label] for label in PLATFORM}


# ── A run ───────────────────────────────────────────────────────────────────────────────────────────────────────


def test_migrates_the_control_database_and_a_second_run_applies_nothing(small, db):
    # A control database one module behind: demo's tables are gone, as before its first deploy.
    call_command("migrate", "demo", "zero", database="default", verbosity=0)
    try:
        first = migrate_hubs()
        second = migrate_hubs()
    finally:
        call_command("migrate", database="default", verbosity=0)

    assert "migrate_hubs: control database migrated, 2 migration(s) applied." in first
    assert "migrate_hubs: control database migrated, 0 migration(s) applied." in second
    assert second.splitlines()[-4:] == [
        f"migrate_hubs: template {small[0].db_name} up to date.",
        f"migrate_hubs: template {small[1].db_name} up to date.",
        f"migrate_hubs: template {small[1].db_name} leaves out staff: its tables reference a model of control's database.",
        "migrate_hubs: hubs: 0 migrated, 0 left behind, 0 up to date.",
    ]


def test_a_run_goes_control_then_templates_then_the_hubs_behind(small, new_database, make_hub, monkeypatch):
    hub = make_hub(new_database)
    order = []
    for module, name in (
        (migrator.control_database, "migrate_control"),
        (migrator.hub_templates, "ensure_template"),
        (migrator.schema, "ensure_schema"),
    ):
        real = getattr(module, name)

        def spied(*args, _real=real, _name=name, **kwargs):
            order.append(_name)
            return _real(*args, **kwargs)

        monkeypatch.setattr(module, name, spied)

    out = migrate_hubs()

    assert order == ["migrate_control", "ensure_template", "ensure_template", "ensure_schema"]
    assert [alias for alias in connections.settings if alias.endswith(names.DDL_SUFFIX)] == []
    assert "migrate_hubs: hubs: 1 migrated, 0 left behind, 0 up to date." in out
    hub.refresh_from_db()
    assert hub.schema_apps == at_the_leaf()
    assert hub.schema_state == Hub.SchemaState.CURRENT
    assert hubs.table_names(new_database) == hubs.hub_tables(tuple(at_the_leaf())) | {"django_migrations"}


def test_a_missing_template_is_created_by_a_run(small, template_name, monkeypatch):
    extra = migrator.hub_templates.Template(db_name=template_name(), apps=(*PLATFORM, "customer"), source=small[0].db_name)
    monkeypatch.setattr(migrator.hub_templates, "templates", lambda control=None: [*small_templates(control), extra])

    out = migrate_hubs()

    assert f"migrate_hubs: template {extra.db_name}: " in out
    assert hubs.table_names(extra.db_name) == hubs.hub_tables(extra.apps) | {"django_migrations"} | NO_LONGER_USED


def test_a_hub_that_fails_is_left_behind_and_the_others_still_migrate(small, new_database, make_hub):
    broken = make_hub(missing_database())  # its database is gone: the connection fails
    fine = make_hub(new_database)

    with pytest.raises(CommandError, match=f"1 hub\\(s\\) left behind: {broken.slug} ") as raised:
        migrate_hubs()

    assert raised.value.returncode != 0
    broken.refresh_from_db()
    fine.refresh_from_db()
    assert broken.schema_state == Hub.SchemaState.BEHIND
    assert fine.schema_state == Hub.SchemaState.CURRENT
    assert fine.schema_apps == at_the_leaf()


def test_hubs_at_the_leaf_are_not_opened(small, make_hub):
    """A deploy without migrations opens no hub's database: this one does not even exist."""
    make_hub(missing_database(), schema_apps=at_the_leaf())

    assert "migrate_hubs: hubs: 0 migrated, 0 left behind, 1 up to date." in migrate_hubs()


def test_only_the_hubs_with_a_complete_database_of_their_own_are_migrated(small, make_database, make_hub):
    """Ready, cancelled or archiving (kept to come back) and expired (until its purge), once their database was made;
    never one on control's database, one being made (the worker's), a failed one or a purged one, nor one cancelled or
    expired before its database was ever made (a sign-up deleted while requested, or after failing): there is nothing to
    migrate, and a deploy must not stop for it."""
    made = timezone.now()
    alive = [make_hub(make_database(), status=Hub.Status.READY, ready_at=made)] + [
        make_hub(make_database(), status=status, ready_at=made)
        for status in (Hub.Status.CANCELLED, Hub.Status.ARCHIVING, Hub.Status.EXPIRED)
    ]
    make_hub("")
    for status in (Hub.Status.REQUESTED, Hub.Status.FAILED, Hub.Status.DROPPING, Hub.Status.PURGED):
        make_hub(missing_database(), status=status)
    for status in (Hub.Status.CANCELLED, Hub.Status.EXPIRED):
        make_hub(missing_database(), status=status)  # never ready: no database

    out = migrate_hubs()

    assert "migrate_hubs: hubs: 4 migrated, 0 left behind, 0 up to date." in out
    for hub in alive:
        hub.refresh_from_db()
        assert hub.schema_apps == at_the_leaf()


def test_erploras_own_hub_goes_first_then_the_others_one_at_a_time(small, make_hub, monkeypatch):
    platform = make_hub(missing_database(), is_platform=True)
    others = sorted(make_hub(missing_database()).slug for _ in range(4))
    events: list[tuple[str, str]] = []

    def ensure_schema(hub, **kwargs):
        events.append(("start", hub.slug))
        time.sleep(0.05)  # long enough for another one to start meanwhile, if it could
        events.append(("end", hub.slug))
        return []

    monkeypatch.setattr(migrator.schema, "ensure_schema", ensure_schema)

    out = migrate_hubs()

    assert events == [(event, slug) for slug in (platform.slug, *others) for event in ("start", "end")]
    assert "migrate_hubs: hubs: 5 migrated, 0 left behind, 0 up to date." in out


def lock_timeout() -> OperationalError:
    """What Django raises when ``lock_timeout`` cuts a statement (SQLSTATE 55P03)."""
    error = OperationalError("canceling statement due to lock timeout")
    error.__cause__ = psycopg.errors.LockNotAvailable("canceling statement due to lock timeout")
    return error


def test_a_lock_timeout_is_tried_again_up_to_three_times(small, make_hub, monkeypatch):
    late = make_hub(missing_database())
    stuck = make_hub(missing_database())
    calls = {late.slug: 0, stuck.slug: 0}

    def ensure_schema(hub, **kwargs):
        calls[hub.slug] += 1
        if hub.slug == stuck.slug or calls[hub.slug] < 3:
            raise lock_timeout()
        return []

    monkeypatch.setattr(migrator.schema, "ensure_schema", ensure_schema)

    with pytest.raises(CommandError, match=f"1 hub\\(s\\) left behind: {stuck.slug} "):
        migrate_hubs()

    assert calls == {late.slug: 3, stuck.slug: 3}
    stuck.refresh_from_db()
    assert stuck.schema_state == Hub.SchemaState.BEHIND


def test_a_missing_platform_template_stops_the_run_before_any_hub(small, template_name, make_hub, monkeypatch):
    missing = migrator.hub_templates.Template(db_name=template_name(), apps=PLATFORM)
    monkeypatch.setattr(migrator.hub_templates, "templates", lambda control=None: [missing, *small_templates(control)[1:]])
    make_hub(missing_database())
    touched = []
    monkeypatch.setattr(migrator.schema, "ensure_schema", lambda hub, **kwargs: touched.append(hub))

    with pytest.raises(CommandError, match=f"{missing.db_name} does not exist on the settings' server: run db-boot"):
        migrate_hubs()

    assert touched == []
    assert not migrator.hub_templates.database_exists(missing.db_name)


def test_a_template_that_fails_stops_the_run_before_any_hub(small, make_hub, monkeypatch):
    make_hub(missing_database())
    touched = []

    def broken(template, **kwargs):
        raise DatabaseError("relation already exists")

    monkeypatch.setattr(migrator.hub_templates, "ensure_template", broken)
    monkeypatch.setattr(migrator.schema, "ensure_schema", lambda hub, **kwargs: touched.append(hub))

    with pytest.raises(CommandError, match=f"the template {small[0].db_name} was not migrated: relation already"):
        migrate_hubs()

    assert touched == []


def test_every_server_gets_its_templates_and_each_hub_migrates_on_its_own(
    small, make_cluster, make_hub, new_database, opened_at, monkeypatch
):
    """``CREATE DATABASE … TEMPLATE`` clones only within one server: two «clusters» on the tests'
    own Postgres, named apart (``control``) so their templates do not meet; a closed one without hubs is never
    reached (its writer does not even resolve)."""
    other_host = same_server_by_another_name()
    second = make_cluster("second")
    holding = make_cluster("closed-holding", is_open=False, host=other_host)
    make_cluster("closed-empty", is_open=False, host="closed-empty.invalid")
    hub = make_hub(new_database, cluster=holding)
    second_control = f"{tenancy_connections.control_name()}_c2"
    real = migrator.servers.clusters_to_migrate

    def apart(**kwargs):
        return [
            replace(target, control=second_control) if target.name == second.name else target
            for target in real(**kwargs)
        ]

    monkeypatch.setattr(migrator.servers, "clusters_to_migrate", apart)
    made = [template.db_name for template in small_templates(second_control)]
    hubs.bootstrap_template(made[0], control=second_control)  # db-bootstrap ran on the second cluster
    try:
        out = migrate_hubs()

        for name in made:
            assert hubs.table_names(name) >= hubs.hub_tables(PLATFORM)
            assert f"migrate_hubs: template {name} on cluster {second.name}: " in out
        assert hubs.database_access(made[1]) == hubs.database_access(made[0])
        assert "closed-empty.invalid" not in {host for host, _name in opened_at}
        assert {host for host, name in opened_at if name == new_database} == {other_host}
        hub.refresh_from_db()
        assert hub.schema_apps == at_the_leaf()
    finally:
        for name in reversed(made):
            hubs.drop_database(name, control=second_control)


def test_the_templates_of_this_module_leave_no_migrator_alias_behind(small):
    """A ``__ddl`` alias left in the settings breaks every later test case of the process that reaches all of them
    (``makemigrations --check``'s consistency check: «queries to '…__ddl' are not allowed in this test»)."""
    assert [alias for alias in connections.settings if alias.endswith(names.DDL_SUFFIX)] == []


def test_a_failure_exits_non_zero_with_the_reason(monkeypatch, db):
    def broken_migrate_control(**kwargs):
        raise DatabaseError("could not connect to server")

    monkeypatch.setattr(migrator.control_database, "migrate_control", broken_migrate_control)

    with pytest.raises(CommandError, match="could not connect to server") as raised:
        migrate_hubs()

    assert raised.value.returncode != 0


# ── --check ─────────────────────────────────────────────────────────────────────────────────────────────────────


def test_check_lists_the_pending_migrations_exits_1_and_applies_nothing(small, db):
    # The control database one module behind, as a local database another branch left.
    call_command("migrate", "demo", "zero", database="default", verbosity=0)
    try:
        before = applied()
        status, out = migrate_hubs_check()
        after = applied()
    finally:
        call_command("migrate", database="default", verbosity=0)

    assert status == 1
    assert out.splitlines() == [
        "migrate_hubs: unapplied migrations in the control database:",
        "demo.0001_initial",
        "demo.0002_custom_data",
    ]
    assert after == before


def test_check_with_everything_up_to_date_exits_0(small, db, make_hub):
    make_hub(missing_database(), schema_apps=at_the_leaf())

    status, out = migrate_hubs_check()

    assert status == 0
    assert out.splitlines() == [
        "migrate_hubs: the control database, 2 template(s) and 1 hub(s) are up to date.",
    ]


def test_check_sees_a_new_migration_of_a_templates_app(small, db):
    vertical = small[1].db_name
    leaf = leaves()["tax"]
    with hubs._maintenance(vertical) as conn:  # as if the code had just gained tax's leaf
        conn.execute("DELETE FROM django_migrations WHERE app = 'tax' AND name = %s", [leaf])
    try:
        status, out = migrate_hubs_check()
    finally:
        with hubs._maintenance(vertical) as conn:
            conn.execute("INSERT INTO django_migrations (app, name, applied) VALUES ('tax', %s, now())", [leaf])

    assert status == 1
    assert out.splitlines() == [f"migrate_hubs: unapplied migrations in {vertical}:", f"tax.{leaf}"]


def test_check_counts_a_template_without_the_portable_apps_as_behind(small, db, monkeypatch):
    """Every template carries every portable app (``migrator.hub_templates.templates``): one built with the platform alone is
    behind, and a run gives it them."""
    platform = small[0]  # the platform alone
    up_to_date = migrator.hub_templates.Template(db_name=platform.db_name, apps=REAL_TEMPLATES()[0].apps)
    monkeypatch.setattr(migrator.hub_templates, "templates", lambda control=None: [up_to_date])

    status, out = migrate_hubs_check()

    lines = out.splitlines()
    assert status == 1
    assert lines[0] == f"migrate_hubs: unapplied migrations in {platform.db_name}:"
    assert any(line.startswith("tax.") for line in lines) and any(line.startswith("sale.") for line in lines)


def test_check_lists_a_missing_verticals_template_and_creates_nothing(small, template_name, monkeypatch):
    extra = migrator.hub_templates.Template(db_name=template_name(), apps=(*PLATFORM, "customer"), source=small[0].db_name)
    monkeypatch.setattr(migrator.hub_templates, "templates", lambda control=None: [*small_templates(control), extra])

    status, out = migrate_hubs_check()

    lines = out.splitlines()
    assert status == 1
    assert lines[0] == (
        f"migrate_hubs: {extra.db_name} does not exist; a run clones it from {small[0].db_name} and applies:"
    )
    assert "customer.0001_initial" in lines[1:]
    assert not migrator.hub_templates.database_exists(extra.db_name)


def test_check_says_a_missing_platform_template_is_db_bootstraps(small, template_name, monkeypatch):
    missing = migrator.hub_templates.Template(db_name=template_name(), apps=PLATFORM)
    monkeypatch.setattr(migrator.hub_templates, "templates", lambda control=None: [missing, *small_templates(control)[1:]])

    status, out = migrate_hubs_check()

    assert status == 1
    assert out.splitlines() == [
        f"migrate_hubs: {missing.db_name} does not exist on the settings' server: run db-bootstrap there.",
    ]
    assert not migrator.hub_templates.database_exists(missing.db_name)


def test_check_lists_the_hubs_behind_without_opening_them(small, make_hub):
    behind = make_hub(missing_database())  # never confirmed: behind, and its database does not even exist

    status, out = migrate_hubs_check()

    assert status == 1
    assert out.splitlines() == ["migrate_hubs: hubs behind the code:", f"{behind.slug} ({behind.db_name})"]


def test_check_that_cannot_read_the_database_exits_non_zero_with_the_reason(monkeypatch):
    def broken_pending_control():
        raise DatabaseError("could not connect to server")

    monkeypatch.setattr(migrator.control_database, "pending_control", broken_pending_control)

    with pytest.raises(CommandError, match="could not connect to server") as raised:
        migrate_hubs_check()

    assert raised.value.returncode != 0


# ── The freeze (hub#930) ─────────────────────────────────────────────────────────────────────────────────────────────


@pytest.fixture
def switch(db):
    """Freeze and lift the platform (``control.freeze.set``) on this module's ``db``, which commits: taken back after
    the test, the switch not frozen and the events it recorded gone, so no later test finds the platform frozen."""
    from types import SimpleNamespace

    from control.models.freeze import Freeze
    from control.schemas import FreezeIn
    from control.services.freeze import freeze_set
    from live.context import system_context
    from live.models import OutboxEvent

    from base.registry import REGISTRY_SCOPE

    platform = system_context(REGISTRY_SCOPE)
    started = timezone.now()

    def freeze(reason: str = "Aurora upgrade with Blue/Green") -> None:
        freeze_set(platform, FreezeIn(frozen=True, reason=reason))

    def lift() -> None:
        freeze_set(platform, FreezeIn(frozen=False))

    yield SimpleNamespace(freeze=freeze, lift=lift)
    Freeze.objects.update(frozen=False, reason="", since=None, by="")
    with use_control():  # the platform's events, in control's outbox
        OutboxEvent.objects.filter(name__startswith="control.freeze.", created_at__gte=started).delete()


def test_frozen_it_refuses_to_start_says_why_and_migrates_nothing(switch, monkeypatch):
    """A deploy during a database upgrade stops at its migration: nothing reaches control, a template or a hub."""
    switch.freeze()
    touched: list[str] = []
    monkeypatch.setattr(migrator.control_database, "migrate_control", lambda **kwargs: touched.append("control") or 0)
    monkeypatch.setattr(migrator.servers, "clusters_to_migrate", lambda: touched.append("templates") or [])
    monkeypatch.setattr(migrator.hubs_pass, "migrate_hubs_behind", lambda **kwargs: touched.append("hubs"))

    with pytest.raises(CommandError, match="frozen") as raised:
        migrate_hubs()

    assert raised.value.returncode != 0
    assert "Aurora upgrade with Blue/Green" in str(raised.value) and "control.freeze.set" in str(raised.value)
    assert touched == []


def test_once_lifted_it_runs_again(small, switch):
    switch.freeze()
    switch.lift()

    out = migrate_hubs()

    assert "migrate_hubs: control database migrated, 0 migration(s) applied." in out


def test_check_still_says_what_a_run_would_apply_while_frozen(small, switch, make_hub):
    """It applies nothing: the e2e's global setup and the staff may look while frozen."""
    make_hub(missing_database(), schema_apps=at_the_leaf())
    switch.freeze()

    status, out = migrate_hubs_check()

    assert status == 0
    assert out.splitlines() == [
        "migrate_hubs: the control database, 2 template(s) and 1 hub(s) are up to date.",
    ]


# ── A deploy over an older control database ──────────────────────────────────────────────────────────────────────────

#: The control migration that made the freeze switch's table. A deploy may find control there: without any column a
#: later migration adds to a control model, while the switch is read before control is migrated.
SWITCH_BORN = "0010_freeze"


@pytest.fixture
def control_where_the_switch_was_born(db):
    """The control database as the deploy that made the switch left it; back at the code's leaf, not frozen, after."""
    call_command("migrate", "control", SWITCH_BORN, database="default", verbosity=0)
    try:
        yield
    finally:
        with connection.cursor() as cursor:
            cursor.execute("""UPDATE control_freeze SET frozen = false, reason = '', since = NULL, "by" = ''""")
        call_command("migrate", database="default", verbosity=0)


def test_a_deploy_over_an_older_control_database_reads_the_switch_and_migrates_it(
    small, control_where_the_switch_was_born
):
    out = migrate_hubs()

    assert "migrate_hubs: control database migrated," in out
    assert ("control", leaves()["control"]) in applied()


def test_frozen_on_an_older_control_database_it_still_refuses_and_migrates_nothing(control_where_the_switch_was_born):
    with connection.cursor() as cursor:
        cursor.execute(
            """UPDATE control_freeze SET frozen = true, reason = %s, since = now(), "by" = %s""",
            ["Aurora upgrade with Blue/Green", "Ana Root"],
        )

    with pytest.raises(CommandError, match="frozen") as raised:
        migrate_hubs()

    assert "Aurora upgrade with Blue/Green" in str(raised.value) and "Ana Root" in str(raised.value)
    assert ("control", "0011_hub_restore") not in applied()
