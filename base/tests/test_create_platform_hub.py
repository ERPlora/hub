"""``manage.py create_platform_hub [--execute]``: ERPlora's own hub, brought up repeatably.

Idempotent, a dry run unless ``--execute``, it names what it found and refuses rather than guesses — one hub is one
issuer is one chain, so it never writes over another identity. The platform hub is its reserved slug
(``PLATFORM_HUB_SLUG``, which no business can take): a row of the registry (``is_platform``) with a database of its
own, which ``--execute`` makes when it is missing, as a sign-up does; then it gives it its issuer
(``PLATFORM_ISSUER_*``) and pins VeriFactu to the deployment's environment, inside that database. A row still under the
name it had before is the same hub, never a second one, and only ``--rename`` gives it the new name. The tests below
give it the database of a business of the session (``hub_b``); the last ones make its database for real.
"""

from io import StringIO

import pytest
from django.conf import settings as deployed
from django.core.management import call_command
from django.core.management.base import CommandError
from live.context import Scope, system_context
from live.slugs import validate_hub_slug

from apps.invoice.models import Issuer
from apps.invoice.tests.conftest import ISSUER, run
from apps.verifactu.models.config import Config, Environment
from base.tenancy.context import use_hub
from base.tenancy.tests.business import HUB_DB

PLATFORM = Scope("host", "erp")


def environment(settings):
    settings.PLATFORM_HUB_SLUG = PLATFORM.key
    settings.ERPLORA_ENVIRONMENT = "pre"
    settings.PLATFORM_ISSUER_LEGAL_NAME = "ERPLORA CLOUD SL"
    settings.PLATFORM_ISSUER_TAX_ID = "B12345674"
    settings.PLATFORM_ISSUER_ADDRESS = "Avda. de Lisboa, 17, 2º C"
    settings.PLATFORM_ISSUER_POSTAL_CODE = "28822"
    settings.PLATFORM_ISSUER_CITY = "Coslada"
    settings.PLATFORM_ISSUER_PROVINCE = "Madrid"
    settings.PLATFORM_ISSUER_COUNTRY = "ES"
    return settings


@pytest.fixture
def deployment(hub_b, settings):
    """ERPlora's own hub, ready on a database of its own (``hub_b``), and the deployment's settings."""
    from control.models.hubs import Hub

    Hub.objects.filter(pk=hub_b.pk).update(is_platform=True)
    environment(settings)
    settings.PLATFORM_HUB_SLUG = hub_b.slug
    return settings


def in_the_platform_hub():
    """Inside the platform hub's own database, where the command writes."""
    from control.models.hubs import Hub

    return use_hub(Hub.objects.get(slug=deployed.PLATFORM_HUB_SLUG))


def command(*args) -> str:
    out = StringIO()
    call_command("create_platform_hub", *args, stdout=out)
    return out.getvalue()


def test_its_slug_is_reserved_so_no_business_can_take_it():
    with pytest.raises(ValueError):
        validate_hub_slug(PLATFORM.key)


@HUB_DB
def test_without_execute_nothing_is_written_and_it_says_what_it_would_do(deployment):
    out = command()

    with in_the_platform_hub():
        assert not Issuer.objects.exists()
        assert not Config.objects.exists()
    assert "Dry run" in out
    assert "would set the issuer ERPLORA CLOUD SL (B12345674)" in out


@HUB_DB
def test_it_sets_the_issuer_from_the_environment(deployment):
    out = command("--execute")

    with in_the_platform_hub():
        issuer = Issuer.objects.get()
    assert (
        issuer.legal_name,
        issuer.tax_id,
        issuer.address,
        issuer.postal_code,
        issuer.city,
        issuer.province,
        issuer.country,
    ) == (
        "ERPLORA CLOUD SL",
        "B12345674",
        "Avda. de Lisboa, 17, 2º C",
        "28822",
        "Coslada",
        "Madrid",
        "ES",
    )
    assert "issuer set" in out
    assert "ready to issue ERPlora's invoices" in out


@HUB_DB
@pytest.mark.parametrize(
    ("where", "opened", "environment"),
    [
        ("pre", True, Environment.TESTING),
        ("prod", True, Environment.PRODUCTION),
        # With production closed on the server, ERPlora's own hub files in testing like any business.
        ("prod", False, Environment.TESTING),
    ],
)
def test_verifactu_files_where_the_deployment_does(
    deployment, where, opened, environment
):
    deployment.ERPLORA_ENVIRONMENT = where
    deployment.VERIFACTU_PRODUCTION_ENABLED = opened

    command("--execute")

    with in_the_platform_hub():
        config = Config.objects.get()
    assert (config.environment, config.route) == (environment, Config.Route.ERPLORA)
    assert (config.production_since is not None) is (
        environment == Environment.PRODUCTION
    )


@HUB_DB
def test_running_it_twice_writes_nothing_the_second_time(deployment):
    command("--execute")
    with in_the_platform_hub():
        issuer = Issuer.objects.get()
        config = Config.objects.get()

    out = command("--execute")

    with in_the_platform_hub():
        assert Issuer.objects.get().updated_at == issuer.updated_at
        assert Config.objects.get().updated_at == config.updated_at
    assert "issuer found" in out


def its_row(hub):
    from control.models.hubs import Hub

    return Hub.objects.get(pk=hub.pk)


@HUB_DB
def test_it_gives_erplora_s_business_spanish_and_leaves_every_other_business_s_language_alone(deployment, hub_a, hub_b):
    """The row made before the command set a language had none: the business's language was the platform's, English."""
    from control.models.hubs import Hub

    Hub.objects.filter(pk=hub_a.pk).update(language="en")
    assert its_row(hub_b).language == ""

    out = command("--execute")

    assert (its_row(hub_b).language, its_row(hub_a).language) == ("es", "en")
    assert "its business's language set to es" in out


@HUB_DB
def test_its_business_s_language_follows_the_server_s_setting(deployment, hub_b):
    command("--execute")
    deployment.PLATFORM_HUB_LANGUAGE = "en"

    command("--execute")

    assert its_row(hub_b).language == "en"


@HUB_DB
def test_without_execute_its_business_s_language_is_only_said(deployment, hub_b):
    out = command()

    assert its_row(hub_b).language == ""
    assert "would set its business's language to es" in out


@HUB_DB
def test_its_business_s_language_already_set_is_not_written_again(deployment, hub_b):
    command("--execute")
    written = its_row(hub_b).updated_at

    out = command("--execute")

    assert its_row(hub_b).updated_at == written
    assert "its business's language: es" in out


@HUB_DB
def test_another_identity_on_the_database_is_never_overwritten(deployment):
    # An issuer already in its database that is not ERPlora's is a business's, with its own chain.
    with in_the_platform_hub():
        run(
            "invoice.issuer.update",
            {**ISSUER, "tax_id": "B27593136"},
            system_context(Scope("host", deployment.PLATFORM_HUB_SLUG)),
        )

    with pytest.raises(CommandError, match="B27593136"):
        command("--execute")

    with in_the_platform_hub():
        assert Issuer.objects.get().tax_id == "B27593136"
        assert not Config.objects.exists()


@HUB_DB
def test_without_an_issuer_in_the_environment_it_refuses(deployment):
    deployment.PLATFORM_ISSUER_TAX_ID = ""

    with pytest.raises(CommandError, match="PLATFORM_ISSUER_TAX_ID"):
        command("--execute")

    with in_the_platform_hub():
        assert not Issuer.objects.exists()


@HUB_DB
def test_it_reminds_what_real_filing_still_needs(deployment):
    deployment.ERPLORA_ENVIRONMENT = "prod"
    deployment.VERIFACTU_PRODUCTION_ENABLED = False

    out = command()

    assert "would pin VeriFactu to testing" in out
    assert "VERIFACTU_PRODUCTION_ENABLED" in out
    assert "PLATFORM_INVOICING_ENABLED" in out
    assert "FISCAL_SEAL_CURRENT" in out


@HUB_DB
def test_with_production_open_its_dry_run_pins_production(deployment):
    deployment.ERPLORA_ENVIRONMENT = "prod"
    deployment.VERIFACTU_PRODUCTION_ENABLED = True

    out = command()

    assert "would pin VeriFactu to production" in out


# ── Its row under the name it had before, and the rename ───────────────────────────────────────────────────────────


@pytest.fixture
def former(hub_b, settings):
    """ERPlora's own hub as it was made, its row still under the name it had before (``hub_b``'s database)."""
    from control.models.hubs import Hub

    environment(settings)
    Hub.objects.filter(pk=hub_b.pk).update(slug="erplora", is_platform=True)
    return Hub.objects.get(pk=hub_b.pk)


def rows() -> dict:
    """Every column of the registry's platform rows, by id, but for when they were last written."""
    from control.models.hubs import Hub

    found = Hub.objects.filter(is_platform=True).values()
    return {row["id"]: {name: value for name, value in row.items() if name != "updated_at"} for row in found}


def issuer_of(hub) -> str:
    from control.models.hubs import Hub

    with use_hub(Hub.objects.get(pk=hub.pk)):
        return Issuer.objects.get().tax_id


@HUB_DB
def test_a_row_under_its_former_name_is_the_same_hub_and_keeps_that_name(former):
    before = rows()

    for _ in range(2):
        out = command("--execute")

    assert rows() == {former.pk: {**before[former.pk], "language": "es"}}
    assert issuer_of(former) == "B12345674"
    assert "erplora" in out and "--rename" in out


@HUB_DB
def test_rename_without_execute_only_says_so(former):
    before = rows()

    out = command("--rename")

    assert rows() == before
    assert "would rename its row from erplora to erp" in out


@HUB_DB
def test_rename_gives_it_its_name_and_touches_nothing_else_of_it(former):
    command("--execute")
    before = rows()

    out = command("--rename", "--execute")

    assert rows() == {former.pk: {**before[former.pk], "slug": "erp"}}
    assert "renamed from erplora to erp" in out
    assert "issuer found" in out
    assert issuer_of(former) == "B12345674"


@HUB_DB
def test_renaming_it_again_changes_nothing(former):
    command("--rename", "--execute")
    renamed = rows()

    out = command("--rename", "--execute")

    assert rows() == renamed
    assert "renamed" not in out


@HUB_DB
def test_the_rename_is_undone_by_naming_it_as_before(former, settings):
    command("--execute")
    before = rows()
    command("--rename", "--execute")
    settings.PLATFORM_HUB_SLUG = "erplora"

    command("--rename", "--execute")

    assert rows() == before


@HUB_DB
def test_the_rename_takes_its_people_with_it_and_undoing_it_brings_them_back(former, hub_a, make_user, settings):
    from base.models import Membership
    from control.models.usage import HubVisit

    ana = make_user("ana", host="erplora", role="hub_owner")
    Membership.objects.create(user=ana, host=hub_a.slug, role="hub_employee")
    HubVisit.objects.create(host="erplora", saas_user_id="ana", day="2026-11-24")

    def where() -> tuple:
        people = set(Membership.objects.values_list("host", "role"))
        return people, set(HubVisit.objects.values_list("host", flat=True))

    command("--rename", "--execute")
    assert where() == ({("erp", "hub_owner"), (hub_a.slug, "hub_employee")}, {"erp"})

    settings.PLATFORM_HUB_SLUG = "erplora"
    command("--rename", "--execute")
    assert where() == ({("erplora", "hub_owner"), (hub_a.slug, "hub_employee")}, {"erplora"})


@HUB_DB
def test_it_is_never_renamed_over_another_row_with_that_name(former, hub_a):
    from control.models.hubs import Hub

    Hub.objects.filter(pk=hub_a.pk).update(slug="erp")

    with pytest.raises(CommandError, match="no platform hub's"):
        command("--rename", "--execute")

    assert Hub.objects.get(pk=former.pk).slug == "erplora"
    assert Hub.objects.get(pk=hub_a.pk).slug == "erp"


@HUB_DB
def test_two_platform_rows_are_refused_and_neither_is_touched(former, hub_a):
    from control.models.hubs import Hub

    Hub.objects.filter(pk=hub_a.pk).update(slug="erp", is_platform=True)
    before = rows()

    for args in (("--execute",), ("--rename", "--execute")):
        with pytest.raises(CommandError, match="more than one"):
            command(*args)

    assert rows() == before


@HUB_DB
def test_a_row_under_its_former_name_that_never_finished_is_the_one_made(former, monkeypatch):
    """Its database was never made: the command makes that row's, never another row under the new name."""
    from base.tenancy import provision
    from control.models.hubs import Hub

    Hub.objects.filter(pk=former.pk).update(status=Hub.Status.REQUESTED)
    made = []

    def finished(hub, **kwargs):
        made.append(hub.pk)
        Hub.objects.filter(pk=hub.pk).update(status=Hub.Status.READY)
        return True

    monkeypatch.setattr(provision, "provision", finished)

    command("--execute")

    assert made == [former.pk]
    assert list(rows()) == [former.pk]


# ── Its own database, for real: no test case around, the database made and dropped ────────────────────────────────


@pytest.fixture
def made_for_real(django_db_blocker, hub_databases, settings, monkeypatch):
    """No row yet; the database it makes is cloned from the session's template and dropped after the test."""
    from base.tenancy import connections as tenancy_connections
    from base.tenancy import identity, names, provision
    from base.tenancy.tests import hubs
    from control.models.hubs import Hub, HubDue

    monkeypatch.setattr(identity, "_verified", set())
    monkeypatch.setattr(provision, "template_for", lambda hub: hub_databases.template)
    environment(settings)
    with django_db_blocker.unblock():
        yield
        made = Hub.objects.filter(slug=PLATFORM.key).first()
        if made is not None:
            hubs.drop_database(names.hub_db_name(tenancy_connections.control_name(), made.id))
            HubDue.objects.filter(pk=made.pk).delete()
            made.delete()


@pytest.mark.django_db
def test_the_module_sets_the_tests_databases_up():
    """pytest-django sets the test databases up only for a session with a ``django_db`` test."""


@pytest.mark.usefixtures("made_for_real")
def test_execute_makes_the_platform_hub_its_own_database_and_sets_its_issuer_there():
    from base.tenancy.context import use_hub
    from control.models.hubs import Hub

    out = command("--execute")

    hub = Hub.objects.get(slug=PLATFORM.key)
    assert hub.is_platform and hub.status == Hub.Status.READY and hub.db_name
    assert hub.language == "es"
    with use_hub(hub):
        assert Issuer.objects.get().tax_id == "B12345674"
    assert f"its own database {hub.db_name}" in out
    # Again: the same row, the same database, nothing written twice.
    assert "issuer found" in command("--execute")
    assert Hub.objects.filter(slug=PLATFORM.key).count() == 1


@pytest.mark.usefixtures("made_for_real")
def test_the_hub_it_makes_is_on_its_own_limits_with_no_photo_and_no_step_by_hand(monkeypatch):
    from base.tenancy import limits
    from base.tenancy.context import current_alias, use_hub
    from control.models.hubs import Hub

    command("--execute")
    monkeypatch.setattr(limits, "_limiters", {})

    hub = Hub.objects.get(slug=PLATFORM.key)
    with use_hub(hub):
        limiter = limits.limiter_for(current_alias())

    assert (hub.state, hub.state_version) == ({}, 0)
    assert limiter.limits == limits.PlanLimits(max_transactions=6, statement_timeout_seconds=30)


@pytest.mark.usefixtures("made_for_real")
def test_without_execute_a_missing_platform_hub_is_only_said():
    from control.models.hubs import Hub

    out = command()

    assert "would make its registry row and its own database" in out
    assert not Hub.objects.filter(slug=PLATFORM.key).exists()


@pytest.mark.django_db
def test_its_row_is_never_left_due_for_the_worker_to_take_meanwhile():
    """The command makes the platform hub's database itself, under its lease: the worker's pass over ``hub_due``
    never finds the row to take first (it would leave the command with «could not be made»)."""
    from base.services import provisioning
    from base.tenancy.context import use_control
    from control.models.hubs import Hub, HubDue

    with use_control():
        hub = provisioning.platform_hub_register(PLATFORM.key)

    assert hub.status == Hub.Status.REQUESTED and hub.db_name
    assert not HubDue.objects.filter(pk=hub.pk).exists()


@HUB_DB
def test_when_the_worker_holds_it_the_command_waits_for_it_to_be_ready(deployment, monkeypatch):
    """A row left due by an older run may be the worker's when the command comes: it waits for it, never fails."""
    from base.management.commands import create_platform_hub
    from base.tenancy import provision
    from control.models.hubs import Hub

    Hub.objects.filter(slug=deployment.PLATFORM_HUB_SLUG).update(status=Hub.Status.MIGRATING)
    polls = []

    def the_worker_finishes(seconds):
        polls.append(seconds)
        Hub.objects.filter(slug=deployment.PLATFORM_HUB_SLUG).update(status=Hub.Status.READY)

    monkeypatch.setattr(provision, "provision", lambda hub, **kwargs: False)
    monkeypatch.setattr(create_platform_hub, "wait", the_worker_finishes)

    out = command("--execute")

    assert polls and "issuer set" in out
