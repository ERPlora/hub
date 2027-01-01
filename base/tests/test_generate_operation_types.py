"""``manage.py generate_operation_types``: the files it writes, and what it says it wrote."""

from django.core.management import call_command

from base.operation_types import ROOT, api_types


def test_the_command_writes_each_app_and_takes_away_what_is_no_longer_generated(tmp_path, capsys):
    (tmp_path / "gone.ts").write_text("export {};\n")
    call_command("generate_operation_types", out=tmp_path)
    assert {path.stem: path.read_text() for path in tmp_path.glob("*.ts")} == api_types(ROOT)
    assert "attendance" in capsys.readouterr().out


def test_every_app_can_be_written_also_those_still_written_by_hand(tmp_path):
    call_command("generate_operation_types", out=tmp_path, every=True, verbosity=0)
    assert {"attendance", "base", "sale"} <= {path.stem for path in tmp_path.glob("*.ts")}
