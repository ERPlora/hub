"""A setting the business keeps in one row at most: the row a command changes is locked, and made when missing."""

from django.db import models
from django.test.utils import isolate_apps
from live.operations import atomic

from base.models.single_row import SingleRow
from base.models.support_access import SupportAccess
from base.queries.single_row import single_row
from base.services.single_row import locked_single_row
from base.tenancy.tests.business import HUB_DB, in_business_a

__all__ = ["in_business_a"]

pytestmark = HUB_DB


def test_the_row_is_made_with_its_defaults_when_the_business_has_none():
    with atomic():
        row = locked_single_row(SupportAccess)
    assert row.enabled is False
    assert list(SupportAccess.objects.all()) == [row]


def test_the_row_the_business_already_has_is_the_one_returned():
    kept = SupportAccess.objects.create(enabled=True)
    with atomic():
        row = locked_single_row(SupportAccess)
    assert row == kept and row.enabled is True
    assert SupportAccess.objects.count() == 1


def test_read_without_a_row_it_is_the_defaults_and_makes_none():
    read = single_row(SupportAccess.objects)
    assert isinstance(read, SupportAccess) and read.enabled is False
    assert not SupportAccess.objects.exists()


def test_read_with_a_row_it_is_that_one():
    kept = SupportAccess.objects.create(enabled=True)
    assert single_row(SupportAccess.objects) == kept


def test_it_is_read_as_the_query_says():
    SupportAccess.objects.create(enabled=True)
    assert single_row(SupportAccess.objects.filter(enabled=False)).enabled is False


@isolate_apps("base")
def test_a_model_kept_once_gets_its_row_its_key_and_its_constraints_named_after_it():
    class Preference(SingleRow):
        class Meta(SingleRow.Meta):
            app_label = "base"

    class Counter(SingleRow):
        class Meta(SingleRow.Meta):
            app_label = "base"

    assert (SingleRow._meta.abstract, Preference._meta.abstract) == (True, False)
    assert Preference().id.version == 7
    assert Preference().singleton is True and Preference._meta.get_field("singleton").editable is False
    for model, name in ((Preference, "preference"), (Counter, "counter")):
        unique, check = model._meta.constraints
        assert isinstance(unique, models.UniqueConstraint) and unique.fields == ("singleton",)
        assert isinstance(check, models.CheckConstraint) and check.condition == models.Q(singleton=True)
        assert (unique.name, check.name) == (f"base_{name}_single_row", f"base_{name}_singleton")
