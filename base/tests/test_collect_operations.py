"""``manage.py collect_operations``: writes the catalogue of operations and says what it wrote."""

import json

import pytest
from django.conf import settings
from django.core.management import CommandError, call_command
from live.operations import registry

from base import operations_catalog
from base.operations_told import SEARCH


def test_it_writes_the_catalogue_and_says_its_size(tmp_path, capsys):
    call_command("collect_operations", out=tmp_path)
    files = {path.name: path.stat().st_size for path in tmp_path.iterdir() if path.name != SEARCH}
    assert json.loads((tmp_path / "index.json").read_text())
    said = capsys.readouterr().out
    assert f"{len(registry)} operations of {len(files) - 1} apps" in said
    assert "with an API route" in said
    assert f"{sum(files.values())} bytes" in said
    largest = max(files, key=files.get)
    assert f"{largest} ({files[largest]} bytes)" in said


def test_it_writes_beside_it_the_index_that_finds_an_operation_by_its_words(tmp_path, capsys):
    call_command("collect_operations", out=tmp_path)
    written = (tmp_path / SEARCH).read_bytes()
    assert "sale.sale.refund" in json.loads(written)["operations"]["refund"]
    assert f"{SEARCH}: {len(written)} bytes" in capsys.readouterr().out


def test_by_default_it_writes_to_the_folder_of_the_settings(tmp_path, settings):
    settings.OPERATIONS_CATALOG_DIR = tmp_path / "operations"
    call_command("collect_operations", verbosity=0)
    assert (tmp_path / "operations" / "index.json").is_file()


def test_the_folder_is_at_the_root_of_the_hub():
    assert settings.OPERATIONS_CATALOG_DIR == settings.BASE_DIR / "operations"


def test_an_operation_it_cannot_describe_stops_it_with_the_reason(tmp_path, monkeypatch):
    def refuse(directory):
        raise operations_catalog.OperationsCatalogError("demo.thing.rename: no JSON")

    monkeypatch.setattr(operations_catalog, "write_catalog", refuse)
    with pytest.raises(CommandError, match=r"demo\.thing\.rename: no JSON"):
        call_command("collect_operations", out=tmp_path)


def test_a_folder_it_cannot_write_stops_it_with_the_reason(tmp_path):
    (tmp_path / "taken").write_text("a file")
    with pytest.raises(CommandError, match="taken"):
        call_command("collect_operations", out=tmp_path / "taken")
