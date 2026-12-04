import pytest

from runner.request import Block, BadRequest, parse

CODE = "show.text(len(data['sales']))"
SALES = {"format": "csv", "content": "total\n1\n"}


def event(**changes) -> dict:
    full = {"code": CODE, "sources": {"sales": SALES}, "params": {"date_from": "2026-11-01"}, "timeout_seconds": 20}
    return {key: value for key, value in {**full, **changes}.items() if value is not ...}


def test_an_event_becomes_the_block_it_asks_to_run():
    assert parse(event()) == Block(
        code=CODE, sources={"sales": "total\n1\n"}, params={"date_from": "2026-11-01"}, timeout_seconds=20,
    )


def test_params_and_the_time_limit_may_be_left_out():
    block = parse(event(params=..., timeout_seconds=...))

    assert (block.params, block.timeout_seconds) == ({}, 30)


def test_no_block_runs_past_the_hard_time_limit():
    assert parse(event(timeout_seconds=900)).timeout_seconds == 55
    assert parse(event(timeout_seconds=2.5)).timeout_seconds == 2.5


def test_a_block_may_have_no_data():
    assert parse(event(sources={})).sources == {}


@pytest.mark.parametrize(
    "bad, field",
    [
        ([], "event"),
        (event(code=...), "code"),
        (event(code=3), "code"),
        (event(sources=...), "sources"),
        (event(sources=["sales"]), "sources"),
        (event(sources={"sales": "total\n1\n"}), "sales"),
        (event(sources={"sales": {"format": "json", "content": "[]"}}), "sales"),
        (event(sources={"sales": {"format": "csv"}}), "sales"),
        (event(params=["2026-11-01"]), "params"),
        (event(timeout_seconds="30"), "timeout_seconds"),
        (event(timeout_seconds=True), "timeout_seconds"),
        (event(timeout_seconds=0), "timeout_seconds"),
    ],
    ids=["not-an-object", "no-code", "code-not-text", "no-sources", "sources-not-an-object", "source-not-an-object",
         "source-not-csv", "source-without-content", "params-not-an-object", "timeout-text", "timeout-bool",
         "timeout-zero"],
)
def test_a_malformed_event_is_refused_naming_what_is_wrong(bad, field):
    with pytest.raises(BadRequest, match=field):
        parse(bad)
