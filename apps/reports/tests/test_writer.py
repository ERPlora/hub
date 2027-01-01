"""The code of a block, written on the Hub's side: the chat only asks for a block in words, and the model that writes
its code is asked through erplora.com's door for a turn answered at once, so the code never travels to the screen. A
code that fails is told to the model with what it printed, which writes another, up to three; what the person reads is
said in plain words elsewhere."""

import json

import pytest

from apps.reports import writer
from base.assistant import once

ASKED = writer.Asked(
    request="Sales by day",
    data='"sales" with {}: Sales; columns: total (amount), created_at (date and time).',
    params={"period": "this_month", "language": "es", "currency": "EUR"},
)
DONE = {"status": "done", "outputs": [{"type": "text", "text": "Hecho"}]}
WRONG = {"status": "failed", "error_code": "code_error", "error_message": "", "traceback": "KeyError: 'amount'"}


class Door:
    """erplora.com's door as the writer sees it: each turn answered with the next answer, and what it was sent."""

    def __init__(self, *answers) -> None:
        self.answers = list(answers)
        self.sent: list[dict] = []

    def __call__(self, hub: str, **turn) -> once.Answer:
        self.sent.append({"hub": hub, **turn})
        answer = self.answers.pop(0)
        if isinstance(answer, Exception):
            raise answer
        return answer


def code(text: str, call_id: str = "c1", continuation: str = "next") -> once.Answer:
    return once.Answer("", [{"call_id": call_id, "name": "run_code", "arguments": json.dumps({"code": text})}], continuation)


@pytest.fixture
def door(monkeypatch):
    def answering(*answers) -> Door:
        fake = Door(*answers)
        monkeypatch.setattr(once, "turn", fake)
        return fake

    return answering


def test_the_model_writes_the_code_on_the_hub_s_side_and_the_hub_runs_it(door):
    fake = door(code("show.text('Hecho')"))
    ran: list[str] = []
    written = writer.write("a", ASKED, lambda text: ran.append(text) or DONE)
    assert (written.code, written.outcome, written.corrected, ran) == ("show.text('Hecho')", DONE, False, ["show.text('Hecho')"])
    [turn] = fake.sent
    assert turn["hub"] == "a" and [tool["name"] for tool in turn["tools"]] == ["run_code"]
    for said in ('data["', "show.figure", "show.table", "1.234,50 €", "no network", "21 for 21 %, never 0.21", "business_day"):
        assert said in turn["instructions"], said
    asked = turn["messages"][0]["content"]
    assert "Sales by day" in asked and "total (amount)" in asked and '"language": "es"' in asked


def test_the_model_is_told_that_what_is_missing_is_never_a_zero(door):
    """pandas adds a missing value up as zero: a cost nobody noted would read as «it cost nothing»."""
    fake = door(code("show.text('Hecho')"))
    writer.write("a", ASKED, lambda text: DONE)
    said = (
        "An empty value (NaN) is something the business has not noted, never a zero, though pandas adds it up as one: "
        "calculate a total with the rows that have the value and say in the sentence what it leaves out; when none of "
        "them has it, say that it cannot be calculated, never 0, and leave it empty in a table."
    )
    assert said in fake.sent[0]["instructions"]


def test_a_code_that_fails_is_told_to_the_model_which_corrects_it_once(door):
    fake = door(code("wrong", continuation="c-1"), code("show.text('Hecho')", call_id="c2"))
    outcomes = [WRONG, DONE]
    written = writer.write("a", ASKED, lambda text: outcomes.pop(0))
    assert (written.code, written.outcome, written.corrected) == ("show.text('Hecho')", DONE, True)
    second = fake.sent[1]
    assert second["continuation"] == "c-1"
    called, told = second["messages"][-2:]
    assert called["tool_calls"][0]["id"] == "c1"
    assert told["tool_call_id"] == "c1" and "KeyError" in told["content"]


def test_a_code_that_fails_every_time_leaves_its_last_failure(door):
    fake = door(code("wrong"), code("still wrong", call_id="c2"), code("wrong again", call_id="c3"))
    written = writer.write("a", ASKED, lambda text: WRONG)
    assert (written.code, written.outcome, written.corrected) == ("wrong again", WRONG, False)
    assert len(fake.sent) == writer.RUNS == 3


def test_what_a_code_prints_is_only_for_the_model_and_what_it_shows_is_the_answer_never_a_check_of_the_data():
    """«Sales by payment method in a bar chart» showed the person «{'completed': 17, …}»: the model's check of the
    data, put in the block's sentence."""
    assert (
        "- What the code prints never reaches the person: when the code shows nothing or fails, `run_code` tells you "
        "what it printed. What `show` shows is the block the person reads: the answer, never a check of the data (its "
        "columns, its values or its rows as they come)."
    ) in writer.WRITE


def test_a_change_asks_the_model_to_start_from_the_block_s_code_and_apply_only_the_change(door):
    """What the block calculates stays what it answered: the change is said apart, never as a new thing to calculate."""
    fake = door(code("show.text('Sorted')"))
    changing = writer.Asked(**{**ASKED.__dict__, "request": "lowest first", "before": ("Sales by day", "OLD")})
    writer.write("a", changing, lambda text: DONE)
    asked = fake.sent[0]["messages"][0]["content"]
    assert asked.startswith("Calculate: Sales by day\n") and "Calculate: lowest first" not in asked
    assert "OLD" in asked and "«lowest first»" in asked
    for said in ("Start from this code", "apply only this change", "what it calculates", "same kind of output"):
        assert said in asked, said


@pytest.mark.parametrize(
    ("answer", "reason"),
    [
        (once.Failed("assistant.quota_exceeded", False, 402), "assistant.quota_exceeded"),
        (once.Failed("assistant.unreachable", True), "assistant.unavailable"),
        (once.Answer("I would group the sales by day.", []), "code_error"),
    ],
)
def test_without_a_code_nothing_is_run_and_the_reason_is_said(door, answer, reason):
    door(answer)
    with pytest.raises(writer.NotWritten) as failed:
        writer.write("a", ASKED, lambda text: pytest.fail("nothing is run without a code"))
    assert failed.value.reason == reason


def test_the_model_is_told_to_write_the_dates_and_the_amounts_of_the_texts_with_fmt_and_never_by_hand():
    """A date or an amount written by hand comes out technical («2026-12-01», «EUR»): ``fmt`` writes them."""
    for said in ("fmt.date(", "fmt.date_range(", "fmt.amount(", "fmt.number(", "fmt.percent(", "never by hand", "1 de diciembre de 2026"):
        assert said in writer.WRITE, said
    # An all-time report has no dates to give ``fmt.date_range``: without this, the model tries and fails.
    assert "write no period" in writer.WRITE


def test_a_source_the_period_does_not_date_holds_every_day_and_the_code_keeps_the_period_in_it():
    """«The expenses» from a list the period does not filter: summed whole, it would give every expense. A block counts
    the report's period, so it is kept also when the request does not say «this month», and also when it names another:
    «the sales and the expenses of last year» gave the sales of the report's period beside the expenses of last year."""
    assert (
        "already filtered by its filters, and by the report's period when the source says the period sets its dates. A "
        "source that has no dates of the period holds every day. What is asked is about the report's period, whatever "
        "period the request names or leaves out: keep only the rows of such a source whose date is within it, unless "
        "what is asked is about every day (how many customers there are)."
    ) in " ".join(writer.WRITE.split())
    assert "Use them to name the period and to keep it in a source that has no dates of the period." in writer.WRITE
    assert "the data is already filtered by it" not in writer.WRITE


def test_the_code_names_the_period_from_params_because_it_runs_again_with_any_other_period():
    """A block asked with «Today» named its day by ``date_from``: with «This year» it said «on January 1» of today's
    sales, since a new period runs the same code again without asking the model."""
    assert (
        "The same code runs again, unchanged, each time the person picks another period for the report (a single day, "
        "a week, a year or the whole time), so it never assumes the period it is written with. Every text names the "
        "period from `params` each time it runs, never by one date alone (`date_from`, `date_to` or `today`), by a date "
        "typed in the code nor by a word such as today or this month."
    ) in " ".join(writer.WRITE.split())


def test_a_sentence_names_the_period_in_its_words_and_a_title_by_its_label():
    """The label inside a sentence read «Durante 1 de enero – 25 de diciembre de 2026 se vendieron…»."""
    assert (
        'A sentence names it with `params["period_in_words"]`, already in words with its own preposition (in Spanish '
        "«el 25 de diciembre de 2026» for a single day and «entre el 1 de enero y el 25 de diciembre de 2026»), put as "
        "it comes inside the sentence, never at its start nor after another word such as during or in. A title, a "
        'label or a column names it with `fmt.date_range(params["date_from"], params["date_to"])`, which writes a '
        "single day as its date. For the whole time both dates and `period_in_words` are null: name no period."
    ) in " ".join(writer.WRITE.split())
    assert "Every text names the period from `params` each time it runs, with" not in " ".join(writer.WRITE.split())
    assert (
        "`params` holds the report's period: `period`, `date_from` and `date_to` (ISO dates; None for the whole time), "
        "`period_in_words` and `today`; and the business's `language` and `currency`."
    ) in " ".join(writer.WRITE.split())


def test_a_code_never_reaches_for_data_the_block_does_not_read_and_its_sentence_says_which():
    """«Sales to compare with the expenses» with the sales alone: reaching for the expenses failed, and failed again
    corrected, so the block was kept as «This block could not be calculated.»."""
    assert (
        "`data` holds only the sources of the request: never reach for another. If what is asked needs data that is "
        "not in `data`, calculate with what it holds and say in the sentence which data this block does not read."
    ) in " ".join(writer.WRITE.split())


def test_a_change_uses_a_source_it_adds_and_keeps_all_it_does_not_touch():
    assert "Keep the same sources" not in writer.CHANGE
    assert (
        "Keep what it calculates and the same kind of output (its chart or its table), and all the change does not "
        "touch: its grouping, its figures and its texts; a source the change adds is in `data` for it."
    ) in writer.CHANGE


def test_the_model_marks_the_columns_of_amounts_and_percentages_of_a_table_and_keeps_them_numbers():
    for said in ('show.table(dataframe, formats={"<column>": "currency" | "percent"})', "kept as numbers"):
        assert said in writer.WRITE, said


def test_the_model_marks_the_values_of_a_chart_of_amounts_or_percentages():
    said = 'show.chart(series, kind="line" | "bar" | "list", title="", format="currency" | "number" | "percent")'
    assert said in writer.WRITE
