"""What a calculation gives back is read into pieces with a type, or refused saying what is wrong: a sentence, a figure
with its format, a table (cut at its first 10,000 rows, saying so), a line, bar or bar-list chart, a PNG image and a
file. Anything else is not painted."""

import base64
import json

import pytest

from apps.reports import results

PNG = b"\x89PNG\r\n\x1a\n" + b"\x00" * 16


def read(*pieces, error=None) -> results.Result:
    return results.read(json.dumps({"pieces": list(pieces), "error": error}).encode())


def refusal(*pieces) -> str:
    with pytest.raises(results.InvalidResult) as refused:
        read(*pieces)
    return str(refused.value)


def test_every_kind_of_piece_is_read_with_its_type():
    pieces = read(
        {"kind": "sentence", "text": "You sold 1,250.50 € this month."},
        {"kind": "number", "label": "Sales", "value": 1250.5, "format": "money"},
        {"kind": "table", "columns": ["day", "total"], "rows": [["2026-12-01", 10.5], ["2026-12-02", None]]},
        {
            "kind": "line", "labels": ["1", "2"], "series": [{"label": "Sales", "values": [1, None]}],
            "description": "By day",
        },  # fmt: skip
        {"kind": "bar", "labels": ["Mon"], "series": [{"label": "Tickets", "values": [3]}], "description": "Tickets"},
        {"kind": "bar_list", "items": [{"label": "Coffee", "value": 40}], "format": "number"},
        {"kind": "image", "png": base64.b64encode(PNG).decode(), "description": "Share by channel"},
        {"kind": "file", "name": "sales.csv", "mime": "text/csv", "content": base64.b64encode(b"a,b\n").decode()},
    ).pieces

    assert [piece.kind for piece in pieces] == [
        "sentence", "number", "table", "line", "bar", "bar_list", "image", "file",
    ]  # fmt: skip
    number, table, line = pieces[1], pieces[2], pieces[3]
    assert (number.label, number.value, number.format) == ("Sales", 1250.5, "money")
    assert (table.columns, table.rows, table.total_rows, table.truncated) == (
        ["day", "total"], [["2026-12-01", 10.5], ["2026-12-02", None]], 2, False,
    )  # fmt: skip
    assert (line.labels, line.series[0].values, line.format) == (["1", "2"], [1, None], "number")


def test_a_figure_is_an_amount_a_number_or_a_percentage():
    for format in ("money", "number", "percent"):
        assert read({"kind": "number", "label": "x", "value": 1, "format": format}).pieces[0].format == format
    assert "format" in refusal({"kind": "number", "label": "x", "value": 1, "format": "euros"})


def test_a_table_shows_its_first_10000_rows_and_says_it_was_cut():
    rows = [[n] for n in range(10_001)]

    table = read({"kind": "table", "columns": ["n"], "rows": rows}).pieces[0]

    assert (len(table.rows), table.rows[-1], table.total_rows, table.truncated) == (10_000, [9_999], 10_001, True)


def test_a_table_row_has_one_value_per_column():
    assert "column" in refusal({"kind": "table", "columns": ["a", "b"], "rows": [[1]]})


def test_each_series_of_a_chart_has_one_value_per_label_and_a_chart_has_one_to_six_series():
    def chart(series):
        return {"kind": "bar", "labels": ["a", "b"], "series": series, "description": "d"}

    assert "label" in refusal(chart([{"label": "s", "values": [1]}]))
    assert "series" in refusal(chart([]))
    assert "series" in refusal(chart([{"label": f"s{n}", "values": [1, 2]} for n in range(7)]))
    assert len(read(chart([{"label": f"s{n}", "values": [1, 2]} for n in range(6)])).pieces[0].series) == 6


def test_a_value_that_is_not_a_finite_number_is_refused():
    # Python's json reads NaN and Infinity, which no browser reads back.
    raw = b'{"pieces": [{"kind": "number", "label": "x", "value": NaN}], "error": null}'
    with pytest.raises(results.InvalidResult):
        results.read(raw)
    assert "value" in refusal({"kind": "bar_list", "items": [{"label": "a", "value": "12"}]})


def test_an_image_is_a_png():
    gif = base64.b64encode(b"GIF89a" + b"\x00" * 16).decode()
    assert "PNG" in refusal({"kind": "image", "png": gif, "description": "x"})
    assert "PNG" in refusal({"kind": "image", "png": "not base64!", "description": "x"})


def test_a_file_comes_in_base64():
    assert "base64" in refusal({"kind": "file", "name": "a.csv", "mime": "text/csv", "content": "not base64!"})


def test_a_piece_of_another_kind_is_refused_naming_where_it_is():
    message = refusal({"kind": "sentence", "text": "ok"}, {"kind": "pie", "values": [1, 2]})
    assert "pie" in message and "1" in message


def test_what_the_code_raised_comes_back_as_its_error_without_pieces():
    result = read({"kind": "sentence", "text": "half way"}, error="Traceback…\nKeyError: 'total'")
    assert (result.pieces, result.error) == ([], "Traceback…\nKeyError: 'total'")


def test_what_is_no_result_is_refused():
    for raw in (b"", b"[]", b"{not json", b'{"error": null}'):
        with pytest.raises(results.InvalidResult):
            results.read(raw)
