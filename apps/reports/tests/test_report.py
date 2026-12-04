"""The helper a block's code imports as ``report`` in the isolated environment, and in the notebook it is exported to:
it reads the rows of the block's sources and the business's today, and keeps each piece the code gives back as plain
JSON, whatever the code calculated it with (pandas' frames, series and scalars, matplotlib's figures).

pandas and matplotlib live in the environment, not in the Hub: their shapes are played here by the few stand-ins below.
"""

import base64
import datetime as dt
import json
import math
from zoneinfo import ZoneInfo

import pytest

from apps.reports.sandbox import report

PNG = b"\x89PNG\r\n\x1a\n" + b"\x00" * 8


class Scalar:
    """A numpy scalar: a number that is not Python's until ``item()``."""

    def __init__(self, value) -> None:
        self.value = value

    def item(self):
        return self.value


class Index:
    def __init__(self, names) -> None:
        self.names = names


class Frame:
    """A pandas DataFrame: ``to_dict(orient="records")``, and an index that is data only when it has a name."""

    def __init__(self, records, index_names=(None,), index_values=()) -> None:
        self.records, self.index, self.index_values = records, Index(list(index_names)), list(index_values)
        self.columns = list(records[0]) if records else []

    def reset_index(self):
        name = self.index.names[0]
        return Frame([{name: key, **row} for key, row in zip(self.index_values, self.records, strict=True)])

    def to_dict(self, orient):
        assert orient == "records"
        return self.records


class Figure:
    """A matplotlib figure: it saves itself as PNG into a file."""

    def savefig(self, file, format):
        assert format == "png"
        file.write(PNG)


@pytest.fixture(autouse=True)
def in_a_session(tmp_path, monkeypatch):
    """A session's folder, as the Hub leaves it, with no piece given yet."""
    monkeypatch.chdir(tmp_path)
    (tmp_path / "context.json").write_text(json.dumps({"today": "2026-12-04", "timezone": "Atlantic/Canary"}))
    (tmp_path / "source-sales.json").write_text(json.dumps([{"total": 10.5, "day": "2026-12-01"}]))
    report.pieces.clear()
    yield
    report.pieces.clear()


def test_it_reads_a_sources_rows_today_and_the_businesss_time_zone():
    assert report.rows("sales") == [{"total": 10.5, "day": "2026-12-01"}]
    assert report.today() == dt.date(2026, 12, 4)
    assert report.timezone() == ZoneInfo("Atlantic/Canary")


def test_a_sentence_and_figures_with_their_format():
    report.sentence("You sold 10.50 € this month.")
    report.number("Sales", Scalar(10.5), format="money")
    report.number("Growth", 0.25, format="percent")
    report.number("Tickets", Scalar(3))

    assert report.pieces == [
        {"kind": "sentence", "text": "You sold 10.50 € this month."},
        {"kind": "number", "label": "Sales", "value": 10.5, "format": "money"},
        {"kind": "number", "label": "Growth", "value": 0.25, "format": "percent"},
        {"kind": "number", "label": "Tickets", "value": 3, "format": "number"},
    ]


def test_a_missing_number_is_no_value():
    report.number("Average", math.nan)
    report.number("Top", None)
    report.bar_list(["a", "b"], [math.inf, Scalar(math.nan)])

    assert [piece.get("value") for piece in report.pieces[:2]] == [None, None]
    assert [item["value"] for item in report.pieces[2]["items"]] == [None, None]


def test_a_table_of_rows_with_their_columns_in_the_order_they_come():
    report.table([{"day": dt.date(2026, 12, 1), "total": Scalar(10.5)}, {"day": "2026-12-02", "items": 3}])

    assert report.pieces == [{
        "kind": "table",
        "columns": ["day", "total", "items"],
        "rows": [["2026-12-01", 10.5, None], ["2026-12-02", None, 3]],
    }]  # fmt: skip


def test_a_frame_is_a_table_and_its_named_index_one_more_column():
    report.table(Frame([{"total": 10}, {"total": 4}]))
    report.table(Frame([{"total": 10}, {"total": 4}], index_names=["day"], index_values=["Mon", "Tue"]))

    assert [(piece["columns"], piece["rows"]) for piece in report.pieces] == [
        (["total"], [[10], [4]]),
        (["day", "total"], [["Mon", 10], ["Tue", 4]]),
    ]


def test_line_and_bar_charts_take_their_labels_and_one_list_of_values_per_series():
    report.line([dt.date(2026, 12, 1), "2"], {"Sales": [Scalar(1.5), math.nan]}, "Sales by day", format="money")
    report.bar(("Mon", "Tue"), {"This week": [1, 2], "Last week": (3, 4)}, "Tickets by day")

    assert report.pieces == [
        {
            "kind": "line", "labels": ["2026-12-01", "2"], "series": [{"label": "Sales", "values": [1.5, None]}],
            "description": "Sales by day", "format": "money",
        },
        {
            "kind": "bar", "labels": ["Mon", "Tue"],
            "series": [{"label": "This week", "values": [1, 2]}, {"label": "Last week", "values": [3, 4]}],
            "description": "Tickets by day", "format": "number",
        },
    ]  # fmt: skip


def test_a_bar_list_pairs_each_label_with_its_value():
    report.bar_list(["Coffee", "Tea"], [Scalar(40), 12], description="Best sellers")

    assert report.pieces == [{
        "kind": "bar_list", "items": [{"label": "Coffee", "value": 40}, {"label": "Tea", "value": 12}],
        "description": "Best sellers", "format": "number",
    }]  # fmt: skip


def test_an_image_from_a_figure_or_from_its_png_and_a_file_in_base64():
    report.image(Figure(), "Share by channel")
    report.image(PNG, "Again")
    report.file("sales.csv", "a,b\n", mime="text/csv")

    figure, again, csv = report.pieces
    assert figure == {"kind": "image", "png": base64.b64encode(PNG).decode(), "description": "Share by channel"}
    assert again["png"] == figure["png"]
    content = base64.b64encode(b"a,b\n").decode()
    assert csv == {"kind": "file", "name": "sales.csv", "mime": "text/csv", "content": content}


def test_every_piece_is_plain_json():
    report.table([{"when": dt.datetime(2026, 12, 4, 9, 30), "what": object}])

    assert json.loads(json.dumps(report.pieces, allow_nan=False))[0]["rows"][0][0] == "2026-12-04T09:30:00"
