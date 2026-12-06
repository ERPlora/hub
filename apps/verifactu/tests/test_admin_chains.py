"""The send control of a chain: its queue is rescheduled by the operation, never typed."""

import pytest
from django.utils import timezone, translation

from apps.verifactu.admin.chains import SendControlAdmin
from apps.verifactu.models.chains import SendControl
from apps.verifactu.tests.admin_checks import accepted, failed_once, model_admin, said
from apps.verifactu.tests.conftest import HUB_DB, ISSUER, run

pytestmark = HUB_DB


def test_a_chain_is_rescheduled_from_its_send_control(issuer, gateway_answers, request_of):
    sealed = failed_once(gateway_answers)
    request = request_of()
    model_admin(SendControlAdmin, SendControl).reschedule_chain(request, SendControl.objects.all())
    sealed.refresh_from_db()
    assert sealed.next_attempt_at <= timezone.now()
    assert said(request) == ["Rescheduled: 1 chain goes out with the next pass."]


@pytest.mark.parametrize(
    ("language", "notice"),
    [
        ("en", "Rescheduled: 2 chains go out with the next pass."),
        ("es", "Reprogramado: 2 cadenas salen en la próxima pasada."),
    ],
)
def test_rescheduling_several_chains_says_them_in_the_plural(
    issuer, gateway_answers, request_of, language, notice
):
    # Never «chain(s)» with the parentheses, whatever the number; the number is the chains', not a fixed one.
    failed_once(gateway_answers)
    run("invoice.issuer.update", {**ISSUER, "tax_id": "A58818501"})  # another issuer: its own chain
    failed_once(gateway_answers)
    assert SendControl.objects.count() == 2
    request = request_of()
    with translation.override(language):
        model_admin(SendControlAdmin, SendControl).reschedule_chain(request, SendControl.objects.all())
    assert said(request) == [notice]


def test_a_chain_with_nothing_waiting_says_so(issuer, gateway_answers, request_of):
    sealed = accepted(gateway_answers)
    request = request_of()
    model_admin(SendControlAdmin, SendControl).reschedule_chain(request, SendControl.objects.all())
    assert said(request) == [f"{sealed.issuer_nif} (testing): nothing is waiting in its queue."]


def test_the_send_controls_only_action_is_reschedule(request_of):
    actions = model_admin(SendControlAdmin, SendControl).get_actions(request_of())
    assert list(actions) == ["reschedule_chain"]
    with translation.override("es"):
        assert (
            str(actions["reschedule_chain"].description)
            == "Reprogramar su cola: enviar en la próxima pasada"
        )
