"""What Services answers reaches the assistant's model by the words its screens say, never by the code: the state of a
service, a voucher or a voucher sold, the kind of a movement, why a voucher cannot be voided, adjusted or spent, and
why the till spends one voucher first."""

import pytest

from base.tests.screen_read import read_as

SERVICE_READS = [
    "service.service.get",
    "service.service.create",
    "service.service.update",
    "service.service.archive",
    "service.service.restore",
    "service.service.set_image",
]
PACKAGE_READS = ["service.package.get", "service.package.create", "service.package.update"]
GRANT_READS = ["service.grant.get", "service.grant.create", "service.grant.adjust", "service.grant.link", "service.grant.void"]


@pytest.mark.parametrize("operation", SERVICE_READS)
def test_a_service_reaches_the_model_by_the_state_its_list_shows(operation):
    assert read_as(operation, {"status": "active"}, "es") == {"status": "Activo"}
    assert read_as(operation, {"status": "unconfigured"}, "es") == {"status": "Sin configurar"}
    assert read_as(operation, {"status": "unconfigured"}, "en") == {"status": "Not configured"}


def test_the_list_of_services_names_each_state():
    rows = {"rows": [{"status": "active"}, {"status": "unconfigured"}, {"status": "archived"}]}
    told = read_as("service.service.list", rows, "es")
    assert told == {"rows": [{"status": "Activo"}, {"status": "Sin configurar"}, {"status": "Archivado"}]}


@pytest.mark.parametrize("operation", PACKAGE_READS)
def test_a_voucher_reaches_the_model_by_the_state_its_list_shows(operation):
    assert read_as(operation, {"status": "archived"}, "es") == {"status": "Archivado"}
    assert read_as(operation, {"status": "deleted"}, "es") == {"status": "Eliminado"}


def test_the_list_of_vouchers_names_each_state():
    rows = {"rows": [{"status": "active"}, {"status": "deleted"}]}
    assert read_as("service.package.list", rows, "es") == {"rows": [{"status": "Activo"}, {"status": "Eliminado"}]}


@pytest.mark.parametrize("operation", GRANT_READS)
def test_a_voucher_sold_reaches_the_model_by_the_state_its_sheet_shows(operation):
    assert read_as(operation, {"status": "active"}, "es") == {"status": "Activo"}
    assert read_as(operation, {"status": "voided"}, "es") == {"status": "Anulado"}


def test_the_vouchers_sold_name_each_state():
    rows = {"rows": [{"status": "voided"}, {"status": "active"}]}
    assert read_as("service.grant.list", rows, "es") == {"rows": [{"status": "Anulado"}, {"status": "Activo"}]}


def test_each_movement_of_a_voucher_reaches_the_model_by_the_name_its_sheet_shows():
    kinds = ["held", "consumed", "released", "expired", "returned", "adjusted", "corrected"]
    told = read_as("service.movement.list", {"rows": [{"kind": kind} for kind in kinds]}, "es")
    names = ["Reservada", "Entregada", "Liberada", "Caducada", "Devuelta", "Cortesía", "Corrección"]
    assert told == {"rows": [{"kind": name} for name in names]}


def test_why_a_session_cannot_be_spent_reaches_the_model_as_the_dialog_says_it():
    said = {
        "voided": "Este bono está anulado: ya no se puede usar.",
        "expired": "Este bono ha caducado.",
        "no_uses_left": "Este bono ya no tiene sesiones disponibles.",
        "does_not_cover_service": "Este bono no cubre ese servicio.",
    }
    for code, sentence in said.items():
        assert read_as("service.grant.redeem_check", {"reason": code}, "es") == {"reason": sentence}


def test_why_a_voucher_cannot_be_voided_or_adjusted_reaches_the_model_as_the_dialog_says_it():
    assert read_as("service.grant.void_check", {"reason": "already_voided"}, "es") == {"reason": "Ese bono ya estaba anulado."}
    assert read_as("service.grant.void_check", {"reason": "in_use"}, "es") == {"reason": "Ese bono ya se ha usado: no se puede anular."}
    assert read_as("service.grant.adjust_check", {"reason": "already_voided"}, "es") == {"reason": "Ese bono ya estaba anulado."}


def test_why_the_till_spends_a_voucher_first_reaches_the_model_as_the_till_says_it():
    said = {
        "only_option": "Es el único bono que cubre este servicio.",
        "finite_before_unlimited": "Se gasta primero porque tiene un número limitado de sesiones.",
        "expires_first": "Se gasta primero porque es el que antes caduca.",
        "already_started": "Se gasta primero para terminar el bono que ya estaba empezado.",
        "fewest_sessions_left": "Se gasta primero porque es al que le quedan menos sesiones.",
        "oldest_voucher": "Se gasta primero porque se compró antes.",
        "stable_order": "Los dos bonos son equivalentes; este va siempre primero.",
    }
    rows = {"rows": [{"default_reason": code} for code in said]}
    told = read_as("service.grant.tender_options", rows, "es")
    assert told == {"rows": [{"default_reason": sentence} for sentence in said.values()]}
