"""The assistant's card of Tips' settings names the suggestion that comes chosen as Tips › Settings does («Sugerencia
1», «Sin propina»), never by its position (TIP-F01): «Cambiar en Propinas: Sugerencia marcada: 1»."""

import dataclasses

import pytest
from live.operations import get

from apps.sale.models.payment_methods import PaymentMethod
from base import assistant

from .conftest import HUB_DB, ctx_for

pytestmark = HUB_DB

SAID = {
    "es": {0: "Sin propina", 1: "Sugerencia 1", 3: "Sugerencia 3"},
    "en": {0: "No tip", 1: "Suggestion 1", 3: "Suggestion 3"},
}


@pytest.mark.parametrize("language", ["es", "en"])
@pytest.mark.parametrize("chosen", [0, 1, 3])
def test_the_suggestion_that_comes_chosen_is_said_as_the_settings_say_it(language, chosen):
    ctx = dataclasses.replace(ctx_for("hub_owner"), language=language)
    fields = assistant.cards.card(get("tip.settings.update"), {"preselected": chosen}, language, ctx)["fields"]
    (said,) = [field for field in fields if field["name"] == "preselected"]
    assert (said["value"], said.get("choice")) == (SAID[language][chosen], True)


#: The suggestions a person dictated for paying by card: «5 %, 10 % y 2 euros».
DICTATED = [{"percent": 5}, {"percent": 10}, {"amount": 200}]

#: How Tips › Settings shows them, under the payment method's name.
METHOD_SAID = {"es": "Tarjeta: 5\xa0%, 10\xa0%, 2,00\xa0€", "en": "Card: 5%, 10%, €2.00"}


def card_method():
    return PaymentMethod.objects.get(type="card", is_active=True)


@pytest.mark.parametrize("language", ["es", "en"])
def test_each_payment_method_is_said_with_its_suggestions_as_the_settings_show_them(language):
    """«… con tarjeta 5 %, 10 % y 2 euros» drew «Cambiar en Propinas: Métodos: 1 elemento»: the person could not see
    which payment method changed nor what it will suggest."""
    ctx = dataclasses.replace(ctx_for("hub_owner"), language=language)
    methods = [{"method_id": str(card_method().id), "suggestions": DICTATED}]
    fields = assistant.cards.card(get("tip.settings.update"), {"methods": methods}, language, ctx)["fields"]
    (said,) = [field for field in fields if field["name"] == "methods"]
    assert (said["value"], said.get("named")) == ([METHOD_SAID[language]], True)


def test_a_payment_method_the_business_does_not_have_is_counted_never_made_up():
    methods = [{"method_id": "0190f0f0-0000-7000-8000-000000000000", "suggestions": DICTATED}]
    fields = assistant.cards.card(get("tip.settings.update"), {"methods": methods}, "es", ctx_for("hub_owner"))["fields"]
    (said,) = [field for field in fields if field["name"] == "methods"]
    assert said.get("named") is not True


def test_who_cannot_read_the_settings_sees_them_counted_never_named_by_guess():
    ctx = dataclasses.replace(ctx_for("hub_owner"), permissions=frozenset({"tip.manage_settings"}))
    methods = [{"method_id": str(card_method().id), "suggestions": DICTATED}]
    fields = assistant.cards.card(get("tip.settings.update"), {"methods": methods}, "es", ctx)["fields"]
    (said,) = [field for field in fields if field["name"] == "methods"]
    assert said.get("named") is not True


#: The name Tips › Settings gives the suggestions of each payment method, above them.
METHODS_NAMED = {"es": "Sugerencias por forma de pago", "en": "Suggestions by payment method"}


@pytest.mark.parametrize("language", ["es", "en"])
def test_the_suggestions_of_each_payment_method_go_by_the_name_the_settings_give_them(language):
    """A write of settings names every datum on its line, the first too: «Métodos: Tarjeta: …» did not say what the
    screen calls them."""
    ctx = dataclasses.replace(ctx_for("hub_owner"), language=language)
    methods = [{"method_id": str(card_method().id), "suggestions": DICTATED}]
    card = assistant.cards.card(get("tip.settings.update"), {"methods": methods}, language, ctx)
    assert card["settings"] is True
    assert [field["label"] for field in card["fields"]] == [METHODS_NAMED[language]]
