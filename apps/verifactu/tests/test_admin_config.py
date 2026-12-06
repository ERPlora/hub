"""The configuration and the own certificate in the admin: seen whole, never typed, and never the certificate's
sealed material."""

import pytest
from live.errors import PermissionDenied

from apps.verifactu.admin_config import ConfigAdmin, OwnCertificateAdmin
from apps.verifactu.admin_support import _staff_context
from apps.verifactu.models.config import Config, OwnCertificate
from apps.verifactu.tests.admin_checks import model_admin
from apps.verifactu.tests.conftest import HUB_DB, PLATFORM, A, run

pytestmark = HUB_DB


def test_the_own_certificate_shows_its_holder_kind_and_expiry_and_never_its_material(
    request_of,
):
    request = request_of()
    instance = model_admin(OwnCertificateAdmin, OwnCertificate)
    shown = set(instance.get_fields(request)) | set(instance.list_display)
    assert {"holder", "holder_tax_id", "kind", "expires_at"} <= shown
    assert "sealed_blob" not in shown


@pytest.fixture
def config(issuer):
    return Config.objects.create()


def test_the_configuration_is_seen_whole_and_nothing_is_typed(config, request_of):
    request = request_of()
    instance = model_admin(ConfigAdmin, Config)
    assert instance.has_change_permission(request, config) is False
    assert instance.has_add_permission(request) is False
    assert instance.has_delete_permission(request, config) is False
    readonly = set(instance.get_readonly_fields(request, config))
    assert {
        "route",
        "environment",
        "representation_status",
        "representation_updated_at",
        "representation_reason",
        "hub_status",
        "hub_id",
        "synced_version",
        "synced_at",
    } <= readonly
    # The retired live option is not shown: its column only waits to be dropped.
    assert "live_paid" not in instance.list_display
    assert "live_paid" not in readonly
    assert "live_paid" not in instance.get_fields(request, config)


def test_support_runs_nothing_that_configures_the_business(config, request_of):
    # Going live, the certificate and the environment are the business's: nothing support runs here needs them.
    with pytest.raises(PermissionDenied):
        run("verifactu.config.go_live", ctx=_staff_context(request_of()))


def test_the_route_is_never_typed_in_the_admin(client, staff, config):
    # It is fixed when the business goes live: the page shows it and a POST changes nothing.
    client.force_login(staff)
    client.get(f"/admin/hub/{A.key}/", HTTP_HOST=PLATFORM)
    page = f"/admin/verifactu/config/{config.pk}/change/"
    assert client.get(page, HTTP_HOST=PLATFORM).status_code == 200
    response = client.post(page, {"route": "own", "_save": "Save"}, HTTP_HOST=PLATFORM)
    assert response.status_code == 403
    config.refresh_from_db()
    assert config.route == Config.Route.ERPLORA
