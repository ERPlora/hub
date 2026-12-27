"""A new section of the open price (SALE-F35) or a new quick note (SALE-F36) sent again by the same attempt: the answer
of the first was lost on its way, and the window sends it again with its key. The retry answers with the one the first
created, and there is one."""

import pytest
from live.errors import Conflict, NotFound
from live.models import OutboxEvent

from apps.sale.models.departments import Department, QuickNote
from apps.sale.tests.conftest import run
from base.tenancy.tests.business import HUB_DB, HUB_DB_COMMITTED
from base.tenancy.tests.concurrency import at_once

pytestmark = HUB_DB
KEY = "sale-department-0190c5a0-0001"


class Window:
    """What a window creates: ``create`` sends it, ``other`` sends it with something changed, ``reused`` is what the
    server says when its key comes back with something changed, and ``gone`` when the one it made was deleted since."""

    def __init__(self, name: str, model, fields: dict, changed: dict, reused: str, gone: str):
        self.name, self.model, self.fields, self.changed = name, model, fields, changed
        self.reused, self.gone = reused, gone

    def create(self, **more):
        return run(f"sale.{self.name}.create", {**self.fields, **more})

    def other(self, **more):
        return self.create(**self.changed, **more)

    def made(self) -> int:
        return OutboxEvent.objects.filter(name=f"sale.{self.name}.created").count()


WINDOWS = {
    "a new section": Window(
        "department",
        Department,
        {"name": "Fruit", "tax_category_key": "product.super_reduced"},
        {"sort_order": 3},
        "The section Fruit was already added, as it was before your latest changes: adding it again adds another one.",
        "That section is no longer in this business. Reload the list and try again.",
    ),
    "a new quick note": Window(
        "quick_note",
        QuickNote,
        {"text": "no salt"},
        {"text": "no ice"},
        "The quick note «no salt» was already added, as it was before your latest changes: adding it again adds another "
        "one.",
        "That quick note is no longer in this business. Reload the list and try again.",
    ),
}


@pytest.fixture(params=WINDOWS.values(), ids=WINDOWS.keys())
def window(request) -> Window:
    return request.param


def test_created_again_by_the_same_attempt_it_answers_the_one_the_first_created(window):
    first = window.create(attempt_key=KEY)
    again = window.create(attempt_key=KEY)
    assert again == first
    assert window.model.objects.count() == 1
    assert window.made() == 1


def test_without_a_key_or_with_another_it_is_another_one(window):
    window.create(attempt_key=KEY)
    window.create(attempt_key=f"{KEY}-other")
    window.create()
    assert window.model.objects.count() == 3


def test_its_key_with_something_changed_is_refused_naming_the_one_created(window):
    window.create(attempt_key=KEY)
    with pytest.raises(Conflict) as refused:
        window.other(attempt_key=KEY)
    assert (refused.value.code, refused.value.message) == ("sale.attempt_key_reused", window.reused)
    assert window.model.objects.count() == 1


def test_deleted_since_it_is_not_created_a_second_time(window):
    first = window.create(attempt_key=KEY)
    run(f"sale.{window.name}.delete", {"id": str(first.id)})
    with pytest.raises(NotFound) as refused:
        window.create(attempt_key=KEY)
    assert (refused.value.code, refused.value.message) == (f"sale.{window.name}_not_found", window.gone)
    assert window.model.objects.count() == 1


@HUB_DB_COMMITTED
@pytest.mark.usefixtures("factory_data", "plan_with_room")
def test_sent_three_times_at_once_by_the_same_attempt_it_is_created_once(window):
    def send():
        return window.create(attempt_key=KEY)

    results = at_once(send, send, send)
    assert not [result for result in results if isinstance(result, Exception)], results
    assert {result.id for result in results} == set(window.model.objects.values_list("id", flat=True))
    assert window.model.objects.count() == 1
    assert window.made() == 1
