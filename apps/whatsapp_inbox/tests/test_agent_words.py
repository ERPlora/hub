"""What the agent is told before it answers a customer (``apps.whatsapp_inbox.agent_words``)."""

from apps.whatsapp_inbox import agent_words as words


def test_it_hears_only_of_what_the_business_has_on():
    everything = words.task({"appointment", "reservation", "sales_order"})
    assert "appointment" in everything and "table" in everything and "order" in everything
    only_questions = words.task({"task"})
    assert "You cannot book" in only_questions
    assert "cancel" not in only_questions.split("You cannot book")[0]


def test_what_she_wrote_goes_between_its_lines_apart_from_what_was_said_and_from_the_business():
    asked = words.asked(
        who=("Lucía", "+34600111222"),
        message="[2026-10-15 12:00] Customer: Hola",
        history="",
        business="Name: Bar",
        proposals="",
    )
    assert "———\n[2026-10-15 12:00] Customer: Hola\n———" in asked
    assert "Lucía" in asked and "+34600111222" in asked and "Name: Bar" in asked


def test_what_was_proposed_is_told_only_when_there_is_something():
    told = {"who": ("Lucía", "+34"), "message": "m", "history": "h", "business": "b"}
    assert "waits for" in words.asked(**told, proposals="- a: it waits for their yes")
    assert words.PROPOSED not in words.asked(**told, proposals="")
