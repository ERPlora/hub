"""The editor names a datum an action asks for or leaves by the words its own operation gives it, in the reader's
language, and only without them by its common word (FLOW-F11): the address an email goes to is never the «Hasta» of a
range of dates, nor the order of a list a «Pedido» of Sales."""

import pytest
from django.utils import translation
from live.operations import get

from apps.flow import queries

from .conftest import HUB_DB, ctx_for, run

pytestmark = HUB_DB


def title(language: str, name: str, field: str) -> str | None:
    """The words the action ``name`` gives the datum ``field`` it asks for, said in ``language``."""
    with translation.override(language):
        return {one["name"]: one["title"] for one in queries.catalog.action_fields(get(name))}[field]


def left(language: str, name: str) -> dict[str, str]:
    """The words the action ``name`` gives what a step of it leaves, by path, said in ``language``."""
    with translation.override(language):
        return queries.catalog.output_titles(get(name))


@pytest.mark.parametrize(
    "name",
    [
        "email_inbox.conversation.list",
        "staff.role.create",
        "staff.role.update",
        "inventory.category.create",
        "inventory.category.update",
        "inventory.category.recover",
    ],
)
def test_the_order_of_a_list_or_of_a_position_is_named_order(name):
    assert title("es", name, "order") == "Orden"
    assert title("en", name, "order") == "Sort order"


def test_a_datum_without_words_of_its_own_has_none_and_goes_by_its_common_word():
    assert title("es", "task.task.create", "title") is None
    assert title("en", "task.task.create", "title") is None


@pytest.mark.parametrize("name", ["email_inbox.message.get", "email_inbox.message.list"])
def test_who_an_email_was_sent_to_is_named_as_a_mail_program_names_it(name):
    assert left("es", name)["to"] == "Para"
    assert left("en", name)["to"] == "Sent to"


@pytest.mark.parametrize(
    "name", ["staff.role.create", "staff.role.detail", "inventory.category.create", "inventory.category.get"]
)
def test_the_place_a_step_leaves_of_a_role_or_a_category_is_named_order(name):
    assert left("es", name)["order"] == "Orden"


def test_what_a_step_leaves_without_words_of_its_own_has_no_title():
    assert "to" not in left("es", "appointment.recurring.create")


def test_the_catalog_says_them_in_the_language_of_whoever_reads_it():
    actions = {one.name: one for one in run("flow.catalog.read", ctx=ctx_for(language="es")).actions}
    [order] = [field for field in actions["inventory.category.create"].fields if field.name == "order"]
    assert order.title == "Orden"
    assert actions["inventory.category.create"].output_titles["order"] == "Orden"
