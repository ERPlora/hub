"""A tool takes back, as its code, the name the answers about the same records tell a value by.

The model reads a value of a closed list by its name in place of its code, and the name it gives back is taken as the
code only where the tool names that code the same way (``base.assistant.screen_words``). The list of products told its
rows' status as «Activo» while its filter knew no name for «active»: asked for the active products, the model filtered
by a word the filter does not hold. A list also filters by the status its rows show (``shown_status``) under the plain
name of the filter (``status``).
"""

from django.utils import translation
from live import assistant as shared
from live.operations import Operation
from ninja import Field, Schema

from base.tests.test_assistant_card_values_amounts import tools
from base.tests.test_assistant_screen_names import FiguresOut, Status, closed_lists, figures


def told_names(op: Operation) -> dict[str, dict[str, str]]:
    """The names ``op``'s answer tells the values of its closed lists by, by the datum's name and then by the code."""
    found: dict[str, dict[str, str]] = {}
    for closed in closed_lists(op):
        for value in closed.values:
            name = shared.screen_name(op, closed.name, closed.mark, value)
            if name is not None and name.casefold() != str(value).casefold():
                found.setdefault(closed.name, {})[str(value)] = name
    return found


def not_taken_back(operations, language: str = "es") -> dict[str, list[str]]:
    """By tool and datum, the codes a tool takes whose name, told by an answer about the same records (the same app and
    entity), the tool would not take back as that code."""
    with translation.override(language):
        told: dict[tuple[str, str], dict[str, dict[str, str]]] = {}
        for op in operations:
            for name, codes in told_names(op).items():
                told.setdefault(tuple(op.name.split(".")[:2]), {}).setdefault(name, {}).update(codes)
        found: dict[str, list[str]] = {}
        for op in operations:
            names = told.get(tuple(op.name.split(".")[:2]), {})
            for closed in closed_lists(op, shared.input_schema(op)):
                read = {**names.get(closed.name, {}), **names.get(f"shown_{closed.name}", {})}
                for value in closed.values:
                    said = read.get(str(value))
                    taken = shared.screen_name(op, closed.name, closed.mark, value)
                    if said is not None and (taken or "").casefold() != said.casefold():
                        found.setdefault(f"{op.name}:{closed.path}", []).append(str(value))
    return {key: sorted(set(codes)) for key, codes in sorted(found.items())}


class StateIn(Schema):
    state: Status | None = None


class NamedStateIn(Schema):
    state: Status | None = Field(None, json_schema_extra={shared.CHOICES_OF: "status"})


def demo_filter(given: type[Schema]) -> Operation:
    return Operation(
        name="demo.item.filtered",
        kind="query",
        permission="demo.view",
        input=given,
        output=FiguresOut,
        expose_api=False,
        ai={"description": "A list filtered by a closed list."},
        fn=lambda ctx, data: {},
    )


def test_the_class_finds_a_filter_that_does_not_take_back_the_name_its_records_are_told_by():
    assert not_taken_back([figures({}), demo_filter(StateIn)]) == {"demo.item.filtered:state": ["done", "open"]}
    assert not_taken_back([figures({}), demo_filter(NamedStateIn)]) == {}


def test_every_tool_takes_back_the_names_its_records_are_told_by():
    assert not_taken_back(tools()) == {}
