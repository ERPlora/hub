"""The read an app declares for the files of one of its lists (``LiveAppConfig.list_downloads``): the common download
writes its rows with the table's columns, and the columns it adds only when a row has something in them."""

import base64
import csv
import io
import json

from live.context import OperationContext
from live.operations import get, registry

from apps.customer.models import Customer
from base import list_downloads, list_reading
from base.list_downloads import ListDownload
from base.tenancy.tests.business import HUB_DB, A, in_business_a

__all__ = ["in_business_a"]


def downloaded() -> list[list[str]]:
    """The CSV of Customers with its name alone, for whoever may not run the app's own export."""
    ctx = OperationContext(scope=A, actor="tester", permissions=frozenset({"customer.view"}), language="en")
    op = get("base.list.export")
    asked = {"operation": "customer.customer.list", "format": "csv", "params": json.dumps({"sort": "name"})}
    asked["columns"] = json.dumps([{"key": "name", "label": "Name"}])
    answer = op(ctx, op.input.model_validate(asked))
    return list(csv.reader(io.StringIO(base64.b64decode(answer.content_base64).decode("utf-8-sig"))))


@HUB_DB
def test_a_column_the_download_adds_comes_after_the_table_s_only_when_a_row_fills_it(monkeypatch):
    added = ListDownload("customer.customer.list", columns=(("company_name", "Company"),))
    monkeypatch.setattr(list_downloads, "declared", lambda: {"customer.customer.list": added})
    Customer.objects.create(name="Ana")
    assert downloaded() == [["Name"], ["Ana"]]

    Customer.objects.create(name="Bea", company_name="Bar Bea")
    assert downloaded() == [["Name", "Company"], ["Ana", ""], ["Bea", "Bar Bea"]]


def test_every_declared_read_takes_what_its_list_takes_and_asks_for_the_same_permission():
    declared = list_downloads.declared()
    assert "invoice.invoice.list" in declared
    for listed, download in declared.items():
        table, read = registry[listed], list_reading.list_operation(download.read)
        assert read is not None, download.read
        assert (read.app_label, read.permission) == (table.app_label, table.permission), download.read
        assert set(table.input.model_fields) <= set(read.input.model_fields), download.read
        fields = set(list_reading.row_schema(read).model_fields)
        assert set(list_reading.row_schema(table).model_fields) <= fields, download.read
        assert {key for key, _label in download.columns} <= fields, download.read
