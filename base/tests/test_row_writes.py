"""What every edit of a record does: take the fields sent and set the ones that change."""

from live.models import OutboxEvent
from ninja import Schema

from base.models.support_access import SupportAccess
from base.services.row_writes import apply_changes, sent_fields
from base.tenancy.tests.business import HUB_DB, in_business_a

__all__ = ["in_business_a"]


class CardPatch(Schema):
    id: int | None = None
    name: str | None = None
    birthday: str | None = None


class TestSentFields:
    def test_only_what_was_sent_and_never_what_names_the_record(self):
        assert sent_fields(CardPatch(id=1, name="Ana"), exclude={"id"}) == {"name": "Ana"}

    def test_a_null_leaves_its_field_as_it_is(self):
        assert sent_fields(CardPatch(name=None, birthday=None)) == {}

    def test_a_null_clears_only_the_fields_that_may_be_cleared(self):
        assert sent_fields(CardPatch(name=None, birthday=None), clearable={"birthday"}) == {"birthday": None}

    def test_an_empty_value_is_a_value(self):
        assert sent_fields(CardPatch(name="")) == {"name": ""}


class TestApplyChanges:
    def test_it_sets_and_answers_only_what_differs(self):
        event = OutboxEvent(name="demo.item.created", scope_key="a")

        assert apply_changes(event, {"name": "demo.item.updated", "scope_key": "a"}) == {"name": "demo.item.updated"}
        assert (event.name, event.scope_key) == ("demo.item.updated", "a")

    def test_nothing_that_differs_is_no_change(self):
        assert apply_changes(OutboxEvent(name="same"), {"name": "same"}) == {}

    @HUB_DB
    def test_it_saves_nothing_by_itself(self):
        row = SupportAccess.objects.create(enabled=False)

        apply_changes(row, {"enabled": True})

        assert SupportAccess.objects.get().enabled is False
