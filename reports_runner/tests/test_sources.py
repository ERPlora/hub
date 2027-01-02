import pandas as pd
import pytest
from pandas.api.types import is_datetime64_any_dtype, is_numeric_dtype

from runner.sources import load


@pytest.fixture
def source(tmp_path):
    def write(content: str, name: str = "sales.csv"):
        path = tmp_path / name
        path.write_text(content, encoding="utf-8")
        return path

    return write


def test_each_source_becomes_a_dataframe_by_its_name(source):
    sales = source("ticket,total,staff\n1,10.5,Ana\n2,4,Luis\n")
    lines = source("product,units\nCafé,3\n", "lines.csv")

    data = load({"sales": sales, "sale_lines": lines})

    assert list(data) == ["sales", "sale_lines"]
    assert data["sales"]["total"].tolist() == [10.5, 4.0]
    assert is_numeric_dtype(data["sales"]["ticket"])
    assert data["sale_lines"].loc[0, "product"] == "Café"


@pytest.mark.parametrize(
    "values",
    [["2026-11-01", "2026-11-02"], ["2026-11-01T10:30:00", "2026-11-01 21:05"], ["2026-11-01T10:30:00.250", ""]],
    ids=["dates", "datetimes", "with-a-blank"],
)
def test_a_column_of_iso_dates_or_datetimes_arrives_as_datetimes(source, values):
    csv = "date,total\n" + "".join(f"{value},1\n" for value in values)

    column = load({"sales": source(csv)})["sales"]["date"]

    assert is_datetime64_any_dtype(column)
    assert column.iloc[0] == pd.Timestamp(values[0])


def test_datetimes_with_one_utc_offset_keep_it(source):
    column = load({"sales": source("date\n2026-11-01T10:00:00+01:00\n2026-11-02T09:00:00+01:00\n")})["sales"]["date"]

    assert column.iloc[0] == pd.Timestamp("2026-11-01T09:00:00Z")
    assert column.iloc[0].utcoffset() == pd.Timedelta(hours=1)


@pytest.mark.parametrize(
    "values",
    [["2026-11-01", "soon"], ["2026-11", "2026-12"], ["2026-10-01T10:00:00+02:00", "2026-11-01T10:00:00+01:00"]],
    ids=["not-all-dates", "months", "mixed-offsets"],
)
def test_any_other_column_keeps_its_text(source, values):
    csv = "when\n" + "".join(f"{value}\n" for value in values)

    column = load({"sales": source(csv)})["sales"]["when"]

    assert column.tolist() == values


def test_a_column_of_json_lists_arrives_as_lists_so_a_block_counts_each_value(source):
    """The Hub writes a product's categories as a JSON list in its cell: as text, a block found no category at all, or
    joined it letter by letter («[, ", B, e, b, i, d, a, s, ", ]»)."""
    csv = 'name,category_names\nAgua,"[""Bebidas""]"\nGambas,"[""Mariscos"", ""Principales""]"\nPan,[]\nSal,\n'

    products = load({"products": source(csv)})["products"]

    assert products["category_names"].iloc[:3].tolist() == [["Bebidas"], ["Mariscos", "Principales"], []]
    assert pd.isna(products["category_names"].iloc[3])
    assert products.explode("category_names")["category_names"].value_counts().to_dict() == {
        "Bebidas": 1, "Mariscos": 1, "Principales": 1,
    }
    assert ", ".join(products["category_names"].iloc[1]) == "Mariscos, Principales"


def test_a_column_of_json_objects_arrives_as_dicts(source):
    csv = 'name,field_values\nAna,"{""allergy"": ""gluten"", ""visits"": 3}"\nLuis,{}\n'

    column = load({"customers": source(csv)})["customers"]["field_values"]

    assert column.tolist() == [{"allergy": "gluten", "visits": 3}, {}]


@pytest.mark.parametrize(
    "values",
    [["[1, 2]", "soon"], ["[1, 2]", '"soon"'], ["[draft]", "[final]"], ["{", "}"], ['"VIP"', '"New"']],
    ids=["not-all-lists", "a-list-among-quoted-words", "not-json", "broken-braces", "quoted-words"],
)
def test_a_text_column_that_is_not_all_json_lists_or_objects_keeps_its_values(source, values):
    content = "note\n" + "".join('"{}"\n'.format(value.replace('"', '""')) for value in values)

    column = load({"sales": source(content)})["sales"]["note"]

    assert column.tolist() == values


def test_a_source_without_rows_is_an_empty_dataframe_with_its_columns(source):
    assert list(load({"sales": source("ticket,total\n")})["sales"].columns) == ["ticket", "total"]
    assert load({"sales": source("")})["sales"].empty


def test_a_source_that_cannot_be_read_says_which_one(source):
    with pytest.raises(ValueError, match="^the source 'sales' cannot be read: "):
        load({"sales": source("a,b\n1,2\n1,2,3,4\n")})
