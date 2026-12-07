import base64
from decimal import Decimal

import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
import pytest

from runner.show import Show


@pytest.fixture
def show():
    return Show()


def test_text_is_shown_as_text(show):
    show.text("Sales went up")
    show.text(42)

    assert show.outputs == [{"type": "text", "text": "Sales went up"}, {"type": "text", "text": "42"}]


def test_a_figure_carries_its_label_value_and_format(show):
    show.figure("Sales", np.float64(18639.0), format="currency")
    show.figure("Tickets", np.int64(312))
    show.figure("Average", float("nan"), format="percent")

    assert show.outputs == [
        {"type": "figure", "label": "Sales", "value": 18639.0, "format": "currency"},
        {"type": "figure", "label": "Tickets", "value": 312.0, "format": "number"},
        {"type": "figure", "label": "Average", "value": None, "format": "percent"},
    ]


def test_a_figure_with_another_format_is_refused_naming_the_ones_there_are(show):
    with pytest.raises(ValueError, match="currency, number, percent"):
        show.figure("Sales", 1, format="money")

    assert show.outputs == []


def test_a_figure_needs_a_number(show):
    with pytest.raises((TypeError, ValueError)):
        show.figure("Sales", "a lot")


def test_a_table_of_a_dataframe_keeps_its_columns_and_converts_its_cells(show):
    frame = pd.DataFrame({
        "day": pd.to_datetime(["2026-11-01", "2026-11-02"]),
        "total": [Decimal("10.50"), np.nan],
        "tickets": np.array([3, 4], dtype="int64"),
    })

    show.table(frame)

    assert show.outputs == [{
        "type": "table",
        "columns": ["day", "total", "tickets"],
        "rows": [["2026-11-01", 10.5, 3], ["2026-11-02", None, 4]],
        "formats": {},
    }]


def test_a_table_keeps_a_meaningful_index_as_its_first_columns(show):
    sales = pd.DataFrame({"staff": ["Ana", "Luis", "Ana"], "total": [10.0, 5.0, 2.5]})

    show.table(sales.groupby("staff")["total"].agg(["sum", "count"]))
    show.table(sales.groupby("staff")["total"].sum())

    assert show.outputs[0]["columns"] == ["staff", "sum", "count"]
    assert show.outputs[0]["rows"] == [["Ana", 12.5, 2], ["Luis", 5.0, 1]]
    assert show.outputs[1]["columns"] == ["staff", "total"]


def test_a_table_leaves_out_the_row_numbers_that_filtering_or_sorting_leaves_in_its_index(show):
    sales = pd.DataFrame({"number": ["0001", "0002", "0003", "0004"], "total": [10.0, 2.5, 5.0, 7.5]})

    show.table(sales[sales["total"] > 3].sort_values("total"))
    show.table(pd.Series({"Cash": 3, "Card": 5}, name="sales"))
    show.table(pd.Series({9: 3, 13: 5}, name="sales"))

    assert show.outputs[0] == {
        "type": "table", "columns": ["number", "total"], "rows": [["0003", 5.0], ["0004", 7.5], ["0001", 10.0]],
        "formats": {},
    }
    # A Series's index is its labels, whatever they are: only a table's unnamed whole numbers are row numbers.
    assert show.outputs[1]["rows"] == [["Cash", 3], ["Card", 5]]
    assert show.outputs[2]["rows"] == [[9, 3], [13, 5]]


def test_a_table_flattens_grouped_column_names(show):
    sales = pd.DataFrame({"staff": ["Ana", "Luis"], "total": [10.0, 5.0]})

    show.table(sales.groupby("staff").agg({"total": ["sum", "mean"]}))

    assert show.outputs[0]["columns"] == ["staff", "total sum", "total mean"]


def test_a_table_of_rows_takes_its_columns(show):
    show.table([["Coffee", 3], ["Tea", 1]], columns=["product", "units"])

    assert show.outputs == [{
        "type": "table", "columns": ["product", "units"], "rows": [["Coffee", 3], ["Tea", 1]], "formats": {},
    }]


def test_a_table_says_which_columns_hold_amounts_or_percentages_with_the_formats_of_a_figure(show):
    by_method = pd.DataFrame({"Method": ["Card", "Cash"], "Amount": [665.6, 19.8], "Share": [97.1, 2.9]})

    show.table(by_method, formats={"Amount": "currency", "Share": "percent"})

    assert show.outputs[0]["formats"] == {"Amount": "currency", "Share": "percent"}
    # The values stay as they were calculated: whoever paints the table writes them in its format.
    assert show.outputs[0]["rows"] == [["Card", 665.6, 97.1], ["Cash", 19.8, 2.9]]


def test_a_table_names_a_grouped_column_in_its_formats_as_it_names_it_among_its_columns(show):
    sales = pd.DataFrame({"staff": ["Ana", "Luis"], "total": [10.0, 5.0]})

    show.table(sales.groupby("staff").agg({"total": ["sum"]}), formats={("total", "sum"): "currency"})

    assert show.outputs[0]["formats"] == {"total sum": "currency"}


def test_a_table_with_another_format_is_refused_naming_the_ones_there_are(show):
    with pytest.raises(ValueError, match="currency, number, percent"):
        show.table(pd.DataFrame({"Amount": [1.0]}), formats={"Amount": "money"})

    assert show.outputs == []


def test_a_table_refuses_a_format_for_a_column_it_does_not_have_naming_the_ones_it_has(show):
    with pytest.raises(ValueError, match=r"'total'.*Method, Amount"):
        show.table(pd.DataFrame({"Method": ["Card"], "Amount": [1.0]}), formats={"total": "currency"})

    assert show.outputs == []


def test_a_chart_of_a_series_takes_its_index_as_labels(show):
    by_day = pd.Series([120.0, np.nan], index=pd.to_datetime(["2026-11-01", "2026-11-02"]), name="total")

    show.chart(by_day, kind="line", title="Sales by day")

    assert show.outputs == [{
        "type": "chart", "kind": "line", "title": "Sales by day",
        "labels": ["2026-11-01", "2026-11-02"], "values": [120.0, None], "format": "number",
    }]


def test_a_chart_of_a_mapping_is_a_bar_chart_by_default(show):
    show.chart({"Coffee": np.int64(30), 2026: 4})

    assert show.outputs == [{"type": "chart", "kind": "bar", "title": "", "labels": ["Coffee", "2026"],
                             "values": [30.0, 4.0], "format": "number"}]


def test_a_chart_of_another_kind_is_refused_naming_the_ones_there_are(show):
    with pytest.raises(ValueError, match="line, bar, list"):
        show.chart({"a": 1}, kind="pie")


def test_a_chart_of_a_whole_table_asks_for_one_column(show):
    with pytest.raises(TypeError, match="Series"):
        show.chart(pd.DataFrame({"a": [1]}))


def test_a_chart_carries_the_format_of_its_values(show):
    show.chart({"Coffee": 19.8}, format="currency")
    show.chart({"Tickets": 30})

    assert show.outputs == [
        {"type": "chart", "kind": "bar", "title": "", "labels": ["Coffee"], "values": [19.8], "format": "currency"},
        {"type": "chart", "kind": "bar", "title": "", "labels": ["Tickets"], "values": [30.0], "format": "number"},
    ]


def test_a_chart_with_another_format_is_refused_naming_the_ones_there_are(show):
    with pytest.raises(ValueError, match="currency, number, percent"):
        show.chart({"a": 1}, format="money")

    assert show.outputs == []


def png_of(output: dict) -> bytes:
    assert output["type"] == "image"
    assert output["media_type"] == "image/png"
    return base64.b64decode(output["data"])


def test_an_image_of_a_figure_is_a_png_and_the_figure_is_closed(show):
    figure, axes = plt.subplots()
    axes.plot([1, 2, 3])

    show.image(figure)

    assert png_of(show.outputs[0]).startswith(b"\x89PNG\r\n\x1a\n")
    assert not plt.fignum_exists(figure.number)


def test_an_image_without_a_figure_is_the_current_one(show):
    plt.bar(["a", "b"], [1, 2])
    current = plt.gcf()

    show.image()

    assert png_of(show.outputs[0]).startswith(b"\x89PNG")
    assert not plt.fignum_exists(current.number)


def file_data(output: dict) -> bytes:
    return base64.b64decode(output["data"])


def test_a_file_of_bytes_or_text_guesses_its_media_type_from_its_name(show):
    show.file("report.xlsx", b"PK\x03\x04")
    show.file("ranking.csv", "product;units\nCafé;3\n")
    show.file("notes.unknownext", b"x")

    first, second, third = show.outputs
    assert first == {"type": "file", "name": "report.xlsx",
                     "media_type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                     "data": base64.b64encode(b"PK\x03\x04").decode()}
    assert (second["media_type"], file_data(second)) == ("text/csv", "product;units\nCafé;3\n".encode())
    assert third["media_type"] == "application/octet-stream"


def test_a_file_s_media_type_given_wins(show):
    show.file("data.bin", b"{}", media_type="application/json")

    assert show.outputs[0]["media_type"] == "application/json"


def test_a_file_without_content_is_the_one_the_block_wrote(show, tmp_path, monkeypatch):
    monkeypatch.chdir(tmp_path)
    pd.DataFrame({"product": ["Coffee"], "units": [3]}).to_excel("ranking.xlsx", index=False)

    show.file("ranking.xlsx")

    output = show.outputs[0]
    assert output["name"] == "ranking.xlsx"
    assert file_data(output) == (tmp_path / "ranking.xlsx").read_bytes()
