"""What each service costs and lasts with no professional chosen: read in pages, its price an amount of money."""

from apps.appointment.schemas.terms import ServiceTermsIn, ServiceTermsRow

from .schema_checks import errors


def test_the_terms_are_read_in_pages_of_up_to_a_hundred_and_nothing_else_is_asked():
    assert ServiceTermsIn.model_validate({}).model_dump() == {"limit": 50, "offset": 0}
    assert set(errors(ServiceTermsIn, limit=101, offset=-1, search="cut")) == {"limit", "offset", "search"}


def test_its_price_is_money_and_its_pricing_one_of_services():
    assert ServiceTermsRow.model_fields["price"].json_schema_extra == {"money": True}
    assert "pricing_type" in errors(ServiceTermsRow, id="0" * 32, price=0, pricing_type="cheap", duration_minutes=30)
