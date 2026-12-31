"""What of Customers travels in an export of the business (BASE-F35) besides the customers: its active groups, tags
and custom fields, read with Customers' own lists and written with its own creates, so that loading the file brings
them back as they were; and, in a backup only, what each card keeps in those custom fields, which comes back with the
card.

Every test runs against the real apps, in business A's own database, as production does.
"""

import base64

import pytest
from live.errors import InvalidPayload

from apps.customer import blueprint as customer_blueprint
from apps.customer.tests.conftest import HUB_DB, in_business_a
from base import blueprint
from base.tests.blueprint_round_trip import app_report, call, ctx, data_of, exported, loaded_back

__all__ = ["ctx", "in_business_a"]
pytestmark = HUB_DB

GROUP = {"name": "VIP", "description": "Our best", "color": "#AA0000", "sort_order": 1}
TAG = {"name": "Allergic", "color": "#00AA00"}
FIELD = {"entity": "customer.customer", "name": "Shoe size", "field_type": "select", "options": ["38", "39"], "is_required": False, "sort_order": 2}
LISTS = {"customer.group": ("customer.group.list", GROUP), "customer.tag": ("customer.tag.list", TAG),
         "customer.customer_field": ("base.record_field.list", FIELD)}  # fmt: skip


def a_catalogue(ctx):
    call(ctx, "customer.group.create", **GROUP)
    call(ctx, "customer.tag.create", **TAG)
    call(ctx, "base.record_field.create", **FIELD)


def the_catalogue(ctx) -> dict:
    return {
        key: sorted(tuple(str(getattr(row, name)) for name in shape) for row in call(ctx, operation, limit=100).rows)
        for key, (operation, shape) in LISTS.items()
    }


def test_a_backup_brings_the_groups_tags_and_custom_fields_back(ctx):
    a_catalogue(ctx)
    before = the_catalogue(ctx)
    file = exported(ctx, ["customer"])
    for _key, (operation, _) in LISTS.items():
        for row in call(ctx, operation, limit=100).rows:
            call(ctx, operation.replace(".list", ".delete"), id=row.id)

    report = loaded_back(ctx, file)

    assert the_catalogue(ctx) == before
    created = {part["key"]: part["created"] for part in app_report(report, "customer")["datasets"]}
    assert {key: created[key] for key in LISTS} == {"customer.group": 1, "customer.tag": 1, "customer.customer_field": 1}


def test_loading_the_file_again_duplicates_nothing(ctx):
    a_catalogue(ctx)

    report = loaded_back(ctx, exported(ctx, ["customer"]))

    assert {part["key"]: part["already"] for part in app_report(report, "customer")["datasets"] if part["key"] in LISTS} == {
        "customer.group": 1, "customer.tag": 1, "customer.customer_field": 1,
    }  # fmt: skip


def test_the_catalogue_travels_in_a_template_too(ctx):
    a_catalogue(ctx)

    assert set(LISTS) <= set(data_of(ctx, ["customer"], purpose="template"))


def cards_with_values(ctx):
    a_catalogue(ctx)
    call(ctx, "base.record_field.create", entity="customer.customer", name="Allergies", field_type="text")
    fields = {row.name: str(row.id) for row in call(ctx, "base.record_field.list", limit=100).rows}
    lucia = call(ctx, "customer.customer.create", name="Lucía Pérez", phone="+34600111222")
    call(ctx, "customer.customer.update", id=lucia.id, field_values=[
        {"field_id": fields["Shoe size"], "value": "38"}, {"field_id": fields["Allergies"], "value": "Nuts"},
    ])  # fmt: skip
    ana = call(ctx, "customer.customer.create", name="Ana García", email="ana@example.com")
    call(ctx, "customer.customer.update", id=ana.id, field_values=[{"field_id": fields["Allergies"], "value": "None"}])


def the_values(ctx) -> list[tuple[str, str, str]]:
    """What each card keeps in its custom fields, as its card reads it."""
    return sorted(
        (card.name, field.name, field.value)
        for row in call(ctx, "customer.customer.list", limit=100).rows
        for card in [call(ctx, "customer.customer.detail", id=row.id)]
        for field in card.custom_fields
        if field.value
    )


def no_cards_nor_fields(ctx) -> None:
    for row in call(ctx, "customer.customer.list", limit=100).rows:
        call(ctx, "customer.customer.delete", id=row.id)
    for row in call(ctx, "base.record_field.list", limit=100).rows:
        call(ctx, "base.record_field.delete", id=row.id)


def values_part(report: dict) -> dict:
    return next(part for part in app_report(report, "customer")["datasets"] if part["key"] == "customer.customer_field_value")


def test_a_backup_brings_what_each_card_keeps_in_its_custom_fields_back_with_the_card(ctx):
    cards_with_values(ctx)
    before = the_values(ctx)
    file = exported(ctx, ["customer"])
    no_cards_nor_fields(ctx)

    report = loaded_back(ctx, file)

    assert the_values(ctx) == before
    assert (values_part(report)["created"], values_part(report)["already"]) == (3, 0)


def test_a_card_without_a_required_field_brings_back_the_values_it_has(ctx):
    cards_with_values(ctx)
    call(ctx, "base.record_field.create", entity="customer.customer", name="Birthplace", is_required=True)
    before = the_values(ctx)
    file = exported(ctx, ["customer"])
    no_cards_nor_fields(ctx)

    report = loaded_back(ctx, file)

    assert (the_values(ctx), values_part(report)["failed"]) == (before, 0)


def test_loading_the_backup_again_duplicates_no_value(ctx):
    cards_with_values(ctx)

    report = loaded_back(ctx, exported(ctx, ["customer"]))

    assert (values_part(report)["created"], values_part(report)["already"]) == (0, 3)


def test_the_cards_values_never_travel_in_a_template(ctx):
    cards_with_values(ctx)

    assert "customer.customer_field_value" in data_of(ctx, ["customer"])
    assert "customer.customer_field_value" not in data_of(ctx, ["customer"], purpose="template")


def test_a_value_of_a_field_the_business_does_not_have_is_told_and_the_others_load(ctx):
    cards_with_values(ctx)
    bundle = blueprint.archive.read_base64(exported(ctx, ["customer"]))
    shoe = next(row for row in bundle.data["customer.customer_field_value"] if row["field"] == "Shoe size")
    shoe["field"] = "Hat size"
    no_cards_nor_fields(ctx)

    report = loaded_back(ctx, base64.b64encode(blueprint.archive.write_zip(bundle)).decode())

    assert (values_part(report)["created"], values_part(report)["failed"]) == (2, 1)
    assert values_part(report)["problems"][0].startswith("“Lucía Pérez”: ")
    assert the_values(ctx) == [("Ana García", "Allergies", "None"), ("Lucía Pérez", "Allergies", "Nuts")]


def a_card_with_everything(ctx) -> str:
    """Lucía, in two groups and with a tag, her dates and her preferred channel; Ana, with nothing of that and switched
    off."""
    a_catalogue(ctx)
    call(ctx, "customer.group.create", name="Freelancers")
    lucia = call(ctx, "customer.customer.create", name="Lucía Pérez", phone="+34600111222", birthday="1988-03-05",
                 anniversary="--06-12", preferred_channel="email", avatar="https://example.com/lucia.webp")  # fmt: skip
    call(ctx, "customer.customer.set_groups", id=lucia.id, groups=["VIP", "Freelancers"])
    call(ctx, "customer.customer.set_tags", id=lucia.id, tags=["Allergic"])
    ana = call(ctx, "customer.customer.create", name="Ana García", email="ana@example.com")
    call(ctx, "customer.customer.update", id=ana.id, is_active=False)
    return str(lucia.id)


def the_cards(ctx) -> list[tuple]:
    """Each card as its screen reads it: its dates, channel and picture, its groups and tags by name, and whether it is
    active."""
    groups = {row.id: row.name for row in call(ctx, "customer.group.list", limit=100).rows}
    tags = {row.id: row.name for row in call(ctx, "customer.tag.list", limit=100).rows}
    return sorted(
        (card.name, card.birthday, card.anniversary, card.preferred_channel, card.avatar,
         sorted(groups[pk] for pk in card.group_ids), sorted(tags[pk] for pk in card.tag_ids), card.is_active)  # fmt: skip
        for row in call(ctx, "customer.customer.list", limit=100).rows
        for card in [call(ctx, "customer.customer.detail", id=row.id)]
    )


def no_cards(ctx) -> None:
    for row in call(ctx, "customer.customer.list", limit=100).rows:
        call(ctx, "customer.customer.delete", id=row.id)


def nothing_of_customers(ctx) -> None:
    no_cards(ctx)
    for _key, (operation, _) in LISTS.items():
        for row in call(ctx, operation, limit=100).rows:
            call(ctx, operation.replace(".list", ".delete"), id=row.id)


def members_part(report: dict) -> dict:
    return next(part for part in app_report(report, "customer")["datasets"] if part["key"] == "customer.membership")


@pytest.mark.parametrize("lost", [no_cards, nothing_of_customers], ids=["the cards", "everything of customers"])
def test_a_backup_brings_each_card_back_with_its_groups_tags_dates_and_channel(ctx, lost):
    a_card_with_everything(ctx)
    before = the_cards(ctx)
    file = exported(ctx, ["customer"])
    lost(ctx)

    report = loaded_back(ctx, file)

    assert the_cards(ctx) == before
    assert (members_part(report)["created"], members_part(report)["already"]) == (3, 0)
    assert report["status"] == "complete"


@pytest.fixture
def calls(monkeypatch) -> list[str]:
    """The operations the load of who is in each group calls, in order."""
    made: list[str] = []
    real = customer_blueprint.call

    def spy(ctx, operation, /, **data):
        made.append(operation)
        return real(ctx, operation, **data)

    monkeypatch.setattr(customer_blueprint, "call", spy)
    return made


def test_loading_the_backup_again_joins_no_card_twice_nor_reads_it_again(ctx, calls):
    a_card_with_everything(ctx)

    report = loaded_back(ctx, exported(ctx, ["customer"]))

    assert (members_part(report)["created"], members_part(report)["already"]) == (0, 3)
    assert calls == []


def test_a_group_of_a_card_the_business_does_not_have_is_told(ctx):
    a_card_with_everything(ctx)
    bundle = blueprint.archive.read_base64(exported(ctx, ["customer"]))
    bundle.data["customer.customer"] = [row for row in bundle.data["customer.customer"] if row["name"] != "Lucía Pérez"]
    no_cards(ctx)

    report = loaded_back(ctx, base64.b64encode(blueprint.archive.write_zip(bundle)).decode())

    assert (members_part(report)["created"], members_part(report)["failed"]) == (0, 3)
    assert members_part(report)["problems"][0].startswith("“Lucía Pérez”: ")
    assert report["status"] == "partial"


def test_a_change_the_card_refuses_is_told_and_its_other_groups_and_tags_load(ctx, monkeypatch):
    a_card_with_everything(ctx)
    file = exported(ctx, ["customer"])
    no_cards(ctx)
    spy = customer_blueprint.call

    def refusing(ctx, operation, /, **data):
        if operation == "customer.customer.set_groups":
            raise InvalidPayload("No groups today.", fields={"groups": "No groups today."})
        return spy(ctx, operation, **data)

    monkeypatch.setattr(customer_blueprint, "call", refusing)

    report = loaded_back(ctx, file)

    assert (members_part(report)["created"], members_part(report)["failed"]) == (1, 2)
    assert members_part(report)["problems"] == ["“Lucía Pérez”: No groups today."]
    lucia = next(card for card in the_cards(ctx) if card[0] == "Lucía Pérez")
    assert lucia[5:] == ([], ["Allergic"], True)


def test_who_is_in_each_group_never_travels_in_a_template(ctx):
    a_card_with_everything(ctx)

    assert "customer.membership" in data_of(ctx, ["customer"])
    assert "customer.membership" not in data_of(ctx, ["customer"], purpose="template")


def test_a_group_the_business_does_not_have_is_told_and_the_rest_of_the_card_loads(ctx):
    a_card_with_everything(ctx)
    bundle = blueprint.archive.read_base64(exported(ctx, ["customer"]))
    freelancers = next(row for row in bundle.data["customer.membership"] if row.get("group") == "Freelancers")
    freelancers["group"] = "Retired"
    no_cards(ctx)

    report = loaded_back(ctx, base64.b64encode(blueprint.archive.write_zip(bundle)).decode())

    assert (members_part(report)["created"], members_part(report)["failed"]) == (2, 1)
    assert members_part(report)["problems"][0].startswith("“Lucía Pérez”: ")
    assert report["status"] == "partial"
    lucia = next(card for card in the_cards(ctx) if card[0] == "Lucía Pérez")
    assert lucia[5:] == (["VIP"], ["Allergic"], True)


def test_joining_a_card_that_is_still_there_keeps_the_groups_the_file_does_not_carry(ctx):
    lucia = a_card_with_everything(ctx)
    old = call(ctx, "customer.group.create", name="Old clients")
    call(ctx, "customer.customer.set_groups", id=lucia, groups=["VIP", "Freelancers", "Old clients"])
    call(ctx, "customer.group.update", id=old.id, is_active=False)
    file = exported(ctx, ["customer"])
    call(ctx, "customer.customer.set_groups", id=lucia, group_ids=[old.id])

    report = loaded_back(ctx, file)

    assert sorted(call(ctx, "customer.customer.detail", id=lucia).group_ids) == sorted(
        row.id for row in call(ctx, "customer.group.list", limit=100).rows
    )
    assert (members_part(report)["created"], members_part(report)["already"]) == (2, 1)


def two_customers_alike_but_for_their_tax_id(ctx) -> None:
    """Each with a group, a tag and a custom field value of her own."""
    a_catalogue(ctx)
    call(ctx, "customer.group.create", name="Freelancers")
    [size] = call(ctx, "base.record_field.list", limit=100).rows
    for tax_id, group, value in (("00000001R", "VIP", "38"), ("00000002W", "Freelancers", "39")):
        maria = call(ctx, "customer.customer.create", name="María García", tax_id=tax_id, address=f"Street {value}")
        call(ctx, "customer.customer.set_groups", id=maria.id, groups=[group])
        call(ctx, "customer.customer.update", id=maria.id, field_values=[{"field_id": str(size.id), "value": value}])


def cards_by_tax_id(ctx) -> dict[str, tuple]:
    groups = {row.id: row.name for row in call(ctx, "customer.group.list", limit=100).rows}
    details = [call(ctx, "customer.customer.detail", id=row.id) for row in call(ctx, "customer.customer.list", limit=100).rows]
    return {
        card.tax_id: (card.address, [groups[pk] for pk in card.group_ids], [field.value for field in card.custom_fields])
        for card in details
    }


def customers_part(report: dict) -> dict:
    return next(part for part in app_report(report, "customer")["datasets"] if part["key"] == "customer.customer")


def loaded_back_without(ctx, file: str, lost: int) -> dict:
    """The report of loading ``file`` once the last ``lost`` cards by tax ID were deleted."""
    rows = sorted(call(ctx, "customer.customer.list", limit=100).rows, key=lambda row: row.tax_id, reverse=True)
    for row in rows[:lost]:
        call(ctx, "customer.customer.delete", id=row.id)
    return loaded_back(ctx, file)


@pytest.mark.parametrize("lost", [1, 2], ids=["one of them", "both"])
def test_a_backup_brings_back_two_customers_alike_but_for_their_tax_id(ctx, lost):
    two_customers_alike_but_for_their_tax_id(ctx)
    before = cards_by_tax_id(ctx)
    file = exported(ctx, ["customer"])

    report = loaded_back_without(ctx, file, lost)

    assert cards_by_tax_id(ctx) == before
    assert set(before) == {"00000001R", "00000002W"}
    assert (customers_part(report)["created"], customers_part(report)["already"]) == (lost, 2 - lost)
    assert report["status"] == "complete"


def test_loading_again_two_customers_alike_but_for_their_tax_id_changes_nothing(ctx):
    two_customers_alike_but_for_their_tax_id(ctx)
    before = cards_by_tax_id(ctx)

    report = loaded_back(ctx, exported(ctx, ["customer"]))

    assert cards_by_tax_id(ctx) == before
    parts = (customers_part(report), members_part(report), values_part(report))
    assert [(part["created"], part["already"], part["failed"]) for part in parts] == [(0, 2, 0)] * 3


def test_a_row_the_file_repeats_is_told_and_not_counted_as_already_there(ctx):
    call(ctx, "customer.customer.create", name="María García", tax_id="00000001R")
    bundle = blueprint.archive.read_base64(exported(ctx, ["customer"]))
    bundle.data["customer.customer"] *= 2
    no_cards(ctx)

    report = loaded_back(ctx, base64.b64encode(blueprint.archive.write_zip(bundle)).decode())

    part = customers_part(report)
    assert (part["created"], part["already"], part["failed"]) == (1, 0, 1)


def a_backup_made_before_the_tax_id_travelled(ctx) -> str:
    bundle = blueprint.archive.read_base64(exported(ctx, ["customer"]))
    for key in ("customer.membership", "customer.customer_field_value"):
        for row in bundle.data.get(key, []):
            del row["tax_id"]
    return base64.b64encode(blueprint.archive.write_zip(bundle)).decode()


@pytest.mark.parametrize("lost", [0, 1, 2], ids=["none of them", "one of them", "both"])
def test_a_backup_without_tax_ids_never_gives_one_customer_what_is_of_another(ctx, lost):
    """What the business holds already is so; the rest is told and left out, for the file does not say whose it is."""
    two_customers_alike_but_for_their_tax_id(ctx)
    before = cards_by_tax_id(ctx)
    file = a_backup_made_before_the_tax_id_travelled(ctx)

    report = loaded_back_without(ctx, file, lost)

    without = sorted(before, reverse=True)[:lost]
    assert cards_by_tax_id(ctx) == {
        tax_id: (address, [], [""]) if tax_id in without else (address, groups, values)
        for tax_id, (address, groups, values) in before.items()
    }
    untold = "“María García”: “{}” is left out: several records are alike, and the file does not say whose it is"
    for part, names in ((members_part(report), ["Freelancers", "VIP"]), (values_part(report), ["Shoe size"] * 2)):
        assert (part["created"], part["already"], part["failed"]) == (0, 2 - lost, lost)
        assert sorted(part["problems"]) == [untold.format(name) for name in names[:lost]]
    assert report["status"] == ("partial" if lost else "complete")


def test_a_backup_without_tax_ids_still_finds_the_only_card_of_that_name(ctx):
    a_card_with_everything(ctx)
    before = the_cards(ctx)
    file = a_backup_made_before_the_tax_id_travelled(ctx)
    no_cards(ctx)

    report = loaded_back(ctx, file)

    assert (the_cards(ctx), report["status"]) == (before, "complete")
