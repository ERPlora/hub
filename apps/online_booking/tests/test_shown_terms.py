"""The booking the public page makes carries what it showed of each service (``shown_terms``, ONLINE_BOOKING-F01): its
price, how it is priced and how long it lasts, with the professional chosen or with no preference, as the page listed
them (``online_booking.public.services``).

The business may change a service while the customer's page is open. She would then be booked at another price or for
another length than the page said: nothing is booked, and the page is told (409 ``online_booking.shown_changed``) to
read the services again before she books again. What the page hides is not compared, and a caller that sends nothing
(the assistant, which reads what it booked in its answer) books as before.
"""

import pytest
from django.utils import translation
from live.errors import Conflict

from apps.appointment.models.appointments import Appointment
from apps.online_booking.schemas.public import PublicBookIn
from apps.online_booking.services.public_booking import TERMS_CHANGED
from apps.service.models.catalog import Assignment
from apps.service.models.settings import ServiceSettings

from .conftest import HUB_DB, booking_data, public

pytestmark = HUB_DB


def terms(price: int | None, minutes: int | None, pricing: str | None = "fixed") -> dict:
    return {"price": price, "pricing_type": pricing, "duration_minutes": minutes}


def changed(row, **now) -> None:
    """The business changes ``row`` while the customer's page shows it as it was."""
    type(row).objects.filter(pk=row.pk).update(**now)


def refused(salon, *shown: dict, **fields) -> Conflict:
    booked = Appointment.objects.count()
    with pytest.raises(Conflict) as refusal:
        public("book", booking_data(salon, shown_terms=list(shown), **fields))
    assert Appointment.objects.count() == booked
    return refusal.value


def test_a_service_whose_price_went_up_while_the_page_was_open_books_nothing_and_says_so(salon):
    changed(salon.cut, price=2500)
    refusal = refused(salon, terms(2000, 30))
    assert (refusal.status, refusal.code, refusal.message) == (409, "online_booking.shown_changed", str(TERMS_CHANGED))


def test_a_customer_reading_in_spanish_is_told_in_spanish(salon):
    changed(salon.cut, price=2500)
    with translation.override("es"):
        refusal = refused(salon, terms(2000, 30))
    assert refusal.message == (
        "Ha cambiado el precio o la duración de un servicio mientras reservabas: la página ya lo muestra. Revísalo y "
        "vuelve a reservar."
    )


def test_a_service_whose_length_changed_books_nothing(salon):
    changed(salon.cut, duration_minutes=60)
    assert refused(salon, terms(2000, 30)).code == "online_booking.shown_changed"


def test_a_service_now_priced_another_way_books_nothing(salon):
    changed(salon.cut, pricing_type="from")
    assert refused(salon, terms(2000, 30)).code == "online_booking.shown_changed"


def test_booked_again_with_what_the_page_shows_now_it_is_booked_at_that_price_and_length(salon):
    changed(salon.cut, price=2500, duration_minutes=45)
    answer = public("book", booking_data(salon, shown_terms=[terms(2500, 45)]))
    appointment = Appointment.objects.get(number=answer.number)
    assert (answer.services[0].price, appointment.duration_minutes) == (2500, 45)


def test_each_service_is_compared_in_the_order_they_were_chosen(salon):
    chosen = [str(salon.colour.id), str(salon.cut.id)]
    assert public("book", booking_data(salon, service_ids=chosen, shown_terms=[terms(4500, 60), terms(2000, 30)]))
    changed(salon.cut, price=2100)
    shown = [terms(4500, 60), terms(2000, 30)]
    assert refused(salon, *shown, service_ids=chosen, start=booking_data(salon, "12:00")["start"]).code == (
        "online_booking.shown_changed"
    )


def test_with_a_professional_chosen_her_own_price_is_the_one_compared(salon):
    Assignment.objects.filter(service=salon.cut, member=salon.ana).update(custom_price=3000, custom_duration=45)
    staff = {"staff_id": str(salon.ana.id)}
    assert public("book", booking_data(salon, shown_terms=[terms(3000, 45)], **staff))
    Assignment.objects.filter(service=salon.cut, member=salon.ana).update(custom_price=3200)
    assert refused(salon, terms(3000, 45), start=booking_data(salon, "12:00")["start"], **staff).code == (
        "online_booking.shown_changed"
    )


def test_with_no_preference_the_terms_shown_for_anyone_are_the_ones_compared(salon):
    Assignment.objects.filter(service=salon.cut, member=salon.bea).update(custom_price=1500)
    assert public("book", booking_data(salon, shown_terms=[terms(1500, 30, "from")]))
    changed(salon.cut, price=1200)
    assert refused(salon, terms(1500, 30, "from"), start=booking_data(salon, "12:00")["start"]).code == (
        "online_booking.shown_changed"
    )


def test_a_price_the_business_hides_is_not_compared_the_page_never_showed_it(salon):
    ServiceSettings.objects.all().delete()
    ServiceSettings.objects.create(show_prices=False)
    changed(salon.cut, price=2500)
    assert public("book", booking_data(salon, shown_terms=[terms(None, 30, None)]))


def test_a_caller_that_sends_nothing_books_as_before(salon):
    changed(salon.cut, price=2500)
    assert public("book", booking_data(salon)).services[0].price == 2500


def test_only_the_page_sends_it_the_assistant_and_the_api_are_not_offered_it():
    assert "shown_terms" not in PublicBookIn.model_json_schema()["properties"]
