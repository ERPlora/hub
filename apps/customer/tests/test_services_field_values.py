"""The values of a card's custom fields, saved with the card (BASE-F145)."""

import uuid

import pytest
from live.errors import InvalidPayload

from apps.customer import events
from apps.customer.schemas.cards import CustomerPatchIn

from .conftest import HUB_DB, card, custom_field, invalid, keep, outbox, run, values

pytestmark = HUB_DB


# Custom field values on the update


@pytest.fixture
def fields(db):
    return {
        "allergies": custom_field(name="Allergies", is_required=True),
        "visits": custom_field(name="Visits", field_type="number"),
        "since": custom_field(name="Since", field_type="date"),
        "vegan": custom_field(name="Vegan", field_type="boolean"),
        "hair": custom_field(name="Hair", field_type="select", options=["Short", "Long"]
        ),
        "old": custom_field(name="Old", is_active=False),
    }


def field_values(fields, **sent):
    return [
        {"field_id": fields[name].id, "value": value} for name, value in sent.items()
    ]


def test_the_sheet_and_its_fields_are_saved_in_one_write(fields):
    ana = card("Ana")
    detail = run(
        "customer.customer.update",
        CustomerPatchIn(
            id=ana.id,
            notes="VIP",
            field_values=field_values(
                fields,
                allergies="Latex",
                visits="3.5",
                since="2024-02-29",
                vegan="true",
                hair="Long",
            ),
        ),
    )
    assert values(ana) == {
        "Allergies": "Latex",
        "Visits": "3.5",
        "Since": "2024-02-29",
        "Vegan": "true",
        "Hair": "Long",
    }
    assert {field.name: field.value for field in detail.custom_fields}["Hair"] == "Long"
    assert outbox() == [(events.CUSTOMER_UPDATED, {"id": str(ana.id)})]


def test_an_empty_value_clears_a_field_and_the_old_one_and_zero_still_read_as_booleans(
    fields,
):
    ana = card("Ana")
    keep(ana, fields["allergies"], "Latex")
    keep(ana, fields["visits"], "3")
    run(
        "customer.customer.update",
        CustomerPatchIn(
            id=ana.id, field_values=field_values(fields, visits="", vegan="1")
        ),
    )
    assert values(ana) == {"Allergies": "Latex", "Vegan": "true"}


def test_a_required_field_is_satisfied_by_its_stored_value(fields):
    ana = card("Ana")
    keep(ana, fields["allergies"], "Latex")
    run(
        "customer.customer.update",
        CustomerPatchIn(id=ana.id, field_values=field_values(fields, hair="Short")),
    )
    assert values(ana)["Hair"] == "Short"


def test_a_required_field_left_empty_rejects_the_whole_save(fields):
    ana = card("Ana")
    with pytest.raises(InvalidPayload) as excinfo:
        run(
            "customer.customer.update",
            CustomerPatchIn(
                id=ana.id, name="Bea", field_values=field_values(fields, hair="Short")
            ),
        )
    status, code, errors = invalid(excinfo.value)
    assert (status, code, errors) == (
        422,
        "base.record_field_required",
        {f"field_values.{fields['allergies'].id}": "This field is required."},
    )
    ana.refresh_from_db()
    assert (ana.name, values(ana)) == ("Ana", {})


@pytest.mark.parametrize(
    ("name", "value", "code", "message"),
    [
        ("visits", "three", "base.record_field_invalid_number", "Enter a number."),
        ("visits", "nan", "base.record_field_invalid_number", "Enter a number."),
        ("since", "2026-02-31", "base.record_field_invalid_date", "Enter a valid date."),
        ("since", "14/10/2026", "base.record_field_invalid_date", "Enter a valid date."),
        ("vegan", "maybe", "base.record_field_invalid_boolean", "Choose yes or no."),
        (
            "hair",
            "Purple",
            "base.record_field_invalid_option",
            "Choose one of the options.",
        ),
    ],
)
def test_a_value_that_does_not_fit_its_type_rejects_the_save(
    fields, name, value, code, message
):
    ana = card("Ana")
    sent = field_values(fields, allergies="Latex", **{name: value})
    with pytest.raises(InvalidPayload) as excinfo:
        run("customer.customer.update", CustomerPatchIn(id=ana.id, field_values=sent))
    assert invalid(excinfo.value) == (
        422,
        code,
        {f"field_values.{fields[name].id}": message},
    )
    assert values(ana) == {}


def test_an_unknown_or_inactive_field_is_unavailable(fields):
    ana = card("Ana")
    for field_id in (fields["old"].id, uuid.uuid7()):
        with pytest.raises(InvalidPayload) as excinfo:
            run(
                "customer.customer.update",
                CustomerPatchIn(
                    id=ana.id, field_values=[{"field_id": field_id, "value": "x"}]
                ),
            )
        status, code, errors = invalid(excinfo.value)
        assert (status, code, errors[f"field_values.{field_id}"]) == (
            422,
            "base.record_field_unavailable",
            "That field no longer exists.",
        )


def test_without_field_values_the_required_fields_are_not_checked(fields):
    # Creating a card and a plain edit never ask for the custom fields (BASE-F145).
    ana = card("Ana")
    assert (
        run("customer.customer.update", CustomerPatchIn(id=ana.id, city="Madrid")).city
        == "Madrid"
    )


# An option taken out of a select field (CUSTOMER-F04): the cards that had it keep it


def size_retired(ana):
    """A «Size» select whose «M» was taken out after Ana's card was saved with it."""
    size = custom_field(name="Size", field_type="select", options=["S", "M", "L"])
    keep(ana, size, "M")
    size.options = ["S", "L"]
    size.save(update_fields=["options"])
    return size


def test_a_card_keeps_an_option_since_taken_out_and_saves_the_rest():
    ana = card("Ana")
    size = size_retired(ana)
    sent = [{"field_id": size.id, "value": "M"}]
    run("customer.customer.update", CustomerPatchIn(id=ana.id, notes="Prefers mornings", field_values=sent))
    ana.refresh_from_db()
    assert (ana.notes, values(ana)) == ("Prefers mornings", {"Size": "M"})


@pytest.mark.parametrize("value", ["M", "XL"])
def test_an_option_out_of_the_list_is_still_refused_where_it_is_new(value):
    ana, bea = card("Ana"), card("Bea")
    size = size_retired(ana)
    with pytest.raises(InvalidPayload) as excinfo:
        run("customer.customer.update", CustomerPatchIn(id=bea.id, field_values=[{"field_id": size.id, "value": value}]))
    assert invalid(excinfo.value) == (
        422,
        "base.record_field_invalid_option",
        {f"field_values.{size.id}": "Choose one of the options."},
    )


def test_a_card_with_an_option_since_taken_out_changes_it_only_to_one_of_the_list():
    ana = card("Ana")
    size = size_retired(ana)
    with pytest.raises(InvalidPayload):
        run("customer.customer.update", CustomerPatchIn(id=ana.id, field_values=[{"field_id": size.id, "value": "XL"}]))
    run("customer.customer.update", CustomerPatchIn(id=ana.id, field_values=[{"field_id": size.id, "value": "L"}]))
    assert values(ana) == {"Size": "L"}


def test_a_value_the_card_holds_in_another_field_is_still_refused():
    ana = card("Ana")
    size_retired(ana)
    cut = custom_field(name="Cut", field_type="select", options=["S", "L"])
    with pytest.raises(InvalidPayload):
        run("customer.customer.update", CustomerPatchIn(id=ana.id, field_values=[{"field_id": cut.id, "value": "M"}]))
    assert values(ana) == {"Size": "M"}
