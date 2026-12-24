"""A text said with its data, which keeps its words and its data apart to be said again in another language."""

from django.utils import translation
from django.utils.translation import gettext_lazy

from base.interpolated import Interpolated

DELIVERED = gettext_lazy("Delivered to %(app)s.")


def test_it_is_the_text_said_with_its_data_in_the_active_language():
    with translation.override("es"):
        said = Interpolated(DELIVERED, app="Facturación")

    assert isinstance(said, str)
    assert said == "Entregado a Facturación."


def test_it_keeps_its_words_and_its_data_to_say_them_again_in_another_language():
    with translation.override("es"):
        said = Interpolated(DELIVERED, app="Facturación")
    with translation.override(None):
        words = str(said.template)

    assert words == "Delivered to %(app)s."
    assert said.params == {"app": "Facturación"}


def test_a_datum_may_be_called_template():
    said = Interpolated("Use %(template)s.", template="the invoice's")

    assert said == "Use the invoice's."
    assert said.params == {"template": "the invoice's"}
