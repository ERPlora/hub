"""Every page of VeriFactu's Django admin is registered and opens for the platform's staff, only for them, and
nothing fiscal is typed, added, changed nor deleted."""

import pytest
from django.contrib import admin

from apps.verifactu.admin_chains import ChainAdmin, SendControlAdmin
from apps.verifactu.admin_config import OwnCertificateAdmin
from apps.verifactu.admin_records import AeatRecordAdmin, EventAdmin, RecordAdmin
from apps.verifactu.models.aeat_records import AeatRecord
from apps.verifactu.models.audit import Event
from apps.verifactu.models.chains import Chain, SendControl
from apps.verifactu.models.config import Config, OwnCertificate
from apps.verifactu.models.records import Record
from apps.verifactu.tests.admin_checks import model_admin, record, signed_in
from apps.verifactu.tests.conftest import HUB_DB, PLATFORM, RECORDS, A

pytestmark = HUB_DB


def test_every_model_is_registered():
    for model in (Config, Chain, SendControl, Record, Event, AeatRecord, OwnCertificate):
        assert model in admin.site._registry, model


@pytest.mark.parametrize(
    ("admin_class", "model"),
    [
        (OwnCertificateAdmin, OwnCertificate),
        (ChainAdmin, Chain),
        (SendControlAdmin, SendControl),
        (RecordAdmin, Record),
        (EventAdmin, Event),
        (AeatRecordAdmin, AeatRecord),
    ],
)
def test_nothing_fiscal_is_typed_added_changed_nor_deleted(admin_class, model, request_of):
    # The route, the environment and the SaaS's photo move only through their operations (their guards are the
    # law's: no filing under ERPlora's seal without the approved authorisation); what was sealed never changes.
    request = request_of()
    instance = model_admin(admin_class, model)
    assert instance.has_view_permission(request) is True
    assert instance.has_add_permission(request) is False
    assert instance.has_change_permission(request) is False
    assert instance.has_delete_permission(request) is False


@pytest.mark.parametrize(
    "model", ["config", "owncertificate", "chain", "sendcontrol", "record", "event", "aeatrecord"]
)
def test_every_list_opens(client, staff, issuer, model):
    record()
    signed_in(client, staff)
    assert client.get(f"/admin/verifactu/{model}/", HTTP_HOST=PLATFORM).status_code == 200


def test_without_staff_the_records_are_forbidden(client, make_user):
    client.force_login(make_user("ana", host=A.key, role="hub_owner"))
    assert client.get(RECORDS, HTTP_HOST=PLATFORM).status_code == 403
