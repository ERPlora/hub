"""What the assistant is told about the checklist «Finish setting up your business» (``base.setup.status``).

Asked about the step «Your catalog» of a business with seventeen products, the model answered «It only needs at least
one product in the catalog, and you have one.»: the step came done with its line on the list, «Add at least one product
so there is something to sell.», and the model read what the step asks for as what the business has. The read says
that a step's texts never say what the business has, and where that comes from.
"""

from live.operations import get

from base.operation_description import description_of
from base.assistant.prompt import setup_block


def setup_read() -> str:
    return " ".join(description_of(get("base.setup.status")).split())


def test_a_step_text_is_what_it_asks_for_never_what_the_business_has():
    assert "A step's title and description say what it asks for, never what the business has now" in setup_read()


def test_a_done_step_is_met_and_what_there_is_comes_from_its_app():
    said = setup_read()
    assert "done only says it is met, also when there are several" in said
    assert "how many there are comes from the step's app" in said


def test_the_read_tells_the_model_to_name_the_list_by_the_title_it_answers():
    assert "The list goes by its title." in setup_read()


def test_in_setup_the_instructions_name_the_list_by_its_title_in_the_language_of_who_asks():
    """The checklist read again in setup carries its title as the Home shows it to this person (``base.setup.status``):
    the instructions name the list by it, never by the English words of the screen."""
    step = {"state": "pending", "title": "Tu equipo", "description": "Añade a las personas.", "level": "recommended",
            "actionable": True, "route": "/employees"}
    status = {"title": "Termina de configurar tu negocio", "total": 1, "pending": 1, "unavailable": 0, "items": [step]}
    said = setup_block(status, "en")
    assert "«Termina de configurar tu negocio»" in said
    assert "Finish setting up" not in said
