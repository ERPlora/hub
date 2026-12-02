"""A list of objects on the card of a write, each item in the words its app's screen says it with: the write names who
says them (``ai={"items": {"<datum>": …}}``), and without it, or when that cannot say them all, the card counts them
as before («Métodos: 1 elemento»), never a list that says fewer items or other ones than it carries."""

from django.utils import translation
from live.operations import Operation
from ninja import Field, Schema

from base import assistant
from base.tests.card_values import ctx


class Suggestion(Schema):
    percent: int = Field(ge=1, le=100)


class Method(Schema):
    method: str
    suggestions: list[Suggestion]


class MethodsIn(Schema):
    note: str | None = None
    methods: list[Method] | None = None


def write(**ai) -> Operation:
    return Operation(
        name="demo.item.suggest",
        kind="command",
        permission="demo.manage",
        input=MethodsIn,
        output=MethodsIn,
        expose_api=False,
        ai={"description": "A write with a list of objects.", **ai},
        fn=lambda context, data: data,
    )


def percents(context, methods: list[Method]) -> list[str]:
    return [f"{method.method}: {', '.join(f'{s.percent} %' for s in method.suggestions)}" for method in methods]


SENT = {"methods": [{"method": "Tarjeta", "suggestions": [{"percent": 5}, {"percent": "10"}]}, {"method": "Bizum", "suggestions": [{"percent": 3}]}]}


def methods_on(card: dict) -> dict:
    return next(field for field in card["fields"] if field["name"] == "methods")


def test_a_list_whose_write_names_who_says_it_says_each_item_in_those_words():
    said = methods_on(assistant.cards.card(write(items={"methods": percents}), SENT, "es", ctx()))
    assert (said["kind"], said["value"], said.get("named")) == ("list", ["Tarjeta: 5 %, 10 %", "Bizum: 3 %"], True)


def test_who_says_them_gets_the_items_as_the_write_takes_them_as_the_person_and_in_their_language():
    seen = {}

    def says(context, methods):
        seen.update(context=context, methods=methods, language=translation.get_language())
        return ["Tarjeta", "Bizum"]

    person = ctx(language="en")
    assistant.cards.card(write(items={"methods": says}), SENT, "en", person)
    assert seen["context"] is person and seen["language"] == "en"
    assert [type(method) for method in seen["methods"]] == [Method, Method]
    assert seen["methods"][0].suggestions[1].percent == 10


def test_without_who_says_them_the_list_is_counted_as_before():
    said = methods_on(assistant.cards.card(write(), SENT, "es", ctx()))
    assert said.get("named") is not True


def test_what_cannot_say_every_item_leaves_the_list_counted_never_fewer_items():
    for words in (None, ["Tarjeta: 5 %, 10 %"], ["Tarjeta", ""], ["Tarjeta", 3]):
        said = methods_on(assistant.cards.card(write(items={"methods": lambda context, methods, w=words: w}), SENT, "es", ctx()))
        assert said.get("named") is not True, words


def test_data_the_write_refuses_are_counted_and_nobody_is_asked_to_say_them():
    def forbidden(context, methods):
        raise AssertionError("a list the write refuses is not said")

    refused = {"methods": [{"method": "Tarjeta", "suggestions": [{"percent": 500}]}]}
    said = methods_on(assistant.cards.card(write(items={"methods": forbidden}), refused, "es", ctx()))
    assert said.get("named") is not True


def test_nobody_says_them_without_a_person_as_with_a_summary():
    def forbidden(context, methods):
        raise AssertionError("no list is said without a person")

    said = methods_on(assistant.cards.card(write(items={"methods": forbidden}), SENT, "es"))
    assert said.get("named") is not True


def test_the_other_data_of_the_card_stay_as_they_were():
    sent = {**SENT, "note": "Para la terraza"}
    plain = assistant.cards.card(write(), sent, "es", ctx())["fields"]
    said = assistant.cards.card(write(items={"methods": percents}), sent, "es", ctx())["fields"]
    assert [field for field in said if field["name"] != "methods"] == [field for field in plain if field["name"] != "methods"]
