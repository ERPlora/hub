"""The operations each flow uses, read from the «Flujos» column of the manuals' services tables: the QA and the
assistant's help both ask for them here."""

import pytest

from base import workbook_operations
from base.tests.test_qa_assistant import MANUAL, manual


def cited(root, header, *rows):
    """The operations each flow cites in a manual whose only table has ``header`` and ``rows``."""
    table = "\n".join((header, "|---" * (header.count("|") - 1) + "|", *rows))
    return workbook_operations.cited_operations(manual(root, f"# Workbook\n\n### Servicios\n\n{table}\n"))


class TestTheOperationsOfAFlow:
    HEADER = "| Qué da | Quién puede | Flujos | Servicio |"

    def test_they_are_those_of_the_rows_that_name_it_in_the_order_written(self, tmp_path):
        assert cited(
            tmp_path,
            self.HEADER,
            "| Las cosas | ver | F01, F02 | `sample.item.list` |",
            "| Crea | gestionar | F02 | `sample.item.create`, `sample.item.check` |",
            "| Las cosas, otra vez | ver | F02 | `sample.item.list` |",
        ) == {
            "SAMPLE-F01": ("sample.item.list",),
            "SAMPLE-F02": ("sample.item.list", "sample.item.create", "sample.item.check"),
        }

    @pytest.mark.parametrize(
        ("header", "row"),
        [
            ("| Servicios | Flujos |", "| `sample.item.list` | F01 |"),
            ("| Operación | Qué da | Permiso | Flujos |", "| `sample.item.list` | Las cosas | ver | F01 |"),
            ("| Qué da | Flujos | En vivo | Servicio |", "| Las cosas | F01 | sí | `sample.item.list` |"),
        ],
        ids=["services", "operation", "another-column"],
    )
    def test_they_are_read_whatever_the_order_of_the_columns(self, tmp_path, header, row):
        assert cited(tmp_path, header, row) == {"SAMPLE-F01": ("sample.item.list",)}

    @pytest.mark.parametrize(
        ("header", "row"),
        [
            ("| Aviso de | Flujos | Servicio que escucha |", "| Ventas | F01 | `sale.sale.completed` |"),
            ("| Pieza | Flujos que la usan | Servicio |", "| El formulario | F01 | `sample.item.create` |"),
            ("| Qué da | Servicio |", "| Las cosas (F01) | `sample.item.list` |"),
        ],
        ids=["events", "shared-pieces", "no-flows"],
    )
    def test_a_table_without_both_columns_says_nothing(self, tmp_path, header, row):
        assert cited(tmp_path, header, row) == {}

    @pytest.mark.parametrize(
        ("flows", "ids"),
        [
            ("F01", ["SAMPLE-F01"]),
            ("F09–F11", ["SAMPLE-F09", "SAMPLE-F10", "SAMPLE-F11"]),
            ("F01, F99-F101", ["SAMPLE-F01", "SAMPLE-F99", "SAMPLE-F100", "SAMPLE-F101"]),
            ("F113, KITCHEN-F16, WHATSAPP_INBOX-F09", ["SAMPLE-F113", "KITCHEN-F16", "WHATSAPP_INBOX-F09"]),
            ("F97, en las tarjetas de Personal", ["SAMPLE-F97"]),
            ("ninguno: solo el asistente y la API", []),
            ("—", []),
        ],
    )
    def test_a_flow_is_named_by_its_number_its_id_or_a_range(self, tmp_path, flows, ids):
        assert list(cited(tmp_path, self.HEADER, f"| Algo | ver | {flows} | `sample.item.list` |")) == ids

    @pytest.mark.parametrize(
        ("services", "names"),
        [
            ("`sample.item.deactivate` / `.activate`", ["sample.item.deactivate", "sample.item.activate"]),
            (
                "`sample.tag.create`, `.update`; `.delete`",
                ["sample.tag.create", "sample.tag.update", "sample.tag.delete"],
            ),
            (
                "`sample.tag.create`, `.delete`, `sample.item.create`, `.delete`",
                ["sample.tag.create", "sample.tag.delete", "sample.item.create", "sample.item.delete"],
            ),
        ],
    )
    def test_a_name_that_starts_with_a_dot_takes_the_entity_of_the_one_before(self, tmp_path, services, names):
        assert cited(tmp_path, self.HEADER, f"| Algo | ver | F01 | {services} |") == {"SAMPLE-F01": tuple(names)}

    def test_a_model_written_beside_them_is_no_operation(self, tmp_path):
        services = "modelo `tax.TaxCategory`; el selector usa `tax.category.list`"
        assert cited(tmp_path, self.HEADER, f"| Algo | ver | F01 | {services} |") == {"SAMPLE-F01": ("tax.category.list",)}

    def test_a_pipe_written_inside_a_cell_does_not_move_the_columns(self, tmp_path):
        row = r"| Las cosas (a \| b) | ver | F01 | `sample.item.list` |"
        assert cited(tmp_path, self.HEADER, row) == {"SAMPLE-F01": ("sample.item.list",)}

    def test_every_manual_is_read_whole_and_a_flow_of_another_app_adds_up(self, tmp_path):
        manual(tmp_path, MANUAL)
        manual(tmp_path, "| Servicios | Flujos |\n|---|---|\n| `other.item.list` | SAMPLE-F01, F01 |\n", app="other")
        operations = workbook_operations.cited_operations(tmp_path)
        assert operations["OTHER-F01"] == ("other.item.list",)
        assert operations["SAMPLE-F01"] == ("other.item.list", "sample.item.list", "sample.item.create")
        assert operations["SAMPLE-F06"] == ("sample.item.close",)


class TestReadOnce:
    """The manuals only change with a new image, so they are read once per process; with DEBUG, each time."""

    TABLE = "| Servicios | Flujos |\n|---|---|\n| `sample.item.{}` | F01 |\n"

    @pytest.fixture
    def root(self, tmp_path, settings, monkeypatch):
        settings.BASE_DIR = tmp_path
        monkeypatch.setattr(workbook_operations, "_READ", {})
        return manual(tmp_path, self.TABLE.format("list"))

    def test_the_operations_of_a_flow_are_read_from_the_repository_s_manuals(self, root):
        assert workbook_operations.operations_of("SAMPLE-F01") == ("sample.item.list",)
        assert workbook_operations.operations_of("SAMPLE-F99") == ()

    @pytest.mark.parametrize(("debug", "read"), [(False, "sample.item.list"), (True, "sample.item.create")])
    def test_a_manual_edited_later_is_read_again_only_with_debug(self, root, settings, debug, read):
        settings.DEBUG = debug
        workbook_operations.operations_of("SAMPLE-F01")
        manual(root, self.TABLE.format("create"))
        assert workbook_operations.operations_of("SAMPLE-F01") == (read,)
