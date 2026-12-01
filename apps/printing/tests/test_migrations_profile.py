"""Migration 0008 of the printing app, both ways, on a business's own database cloned from the template and through the
migrator's alias, as ``migrate_hubs`` runs it. Forward, every printer gets its print profile: the printers already
there print as they always did (text, CP437, no table selected, raster, cut) and a new one takes the profile a new
printer has (graphic, raster, CP858, table 19, cut), also one the previous code adds while the deploy migrates. Back,
the profile goes and the printers stay."""

from base.tests.hub_migration import database, migrate

#: The fixture of a business's database cloned from the template.
__all__ = ["database"]

APP = "printing"
BEFORE = [(APP, "0007_printdevice_hub_device")]
AFTER = [(APP, "0008_printer_profile")]
PROFILE = ("print_mode", "graphic_command", "encoding", "code_table", "auto_cut")


def printers(state, database):
    return state.get_model(APP, "Printer").objects.using(database.alias)


def profiles(state, database) -> dict:
    return {row["name"]: tuple(row[field] for field in PROFILE) for row in printers(state, database).values("name", *PROFILE)}


def test_the_printers_already_there_print_as_before_and_a_new_one_takes_the_new_profile(database):
    of_before = migrate(database, BEFORE)
    printers(of_before, database).create(name="Till", kind="network", address="10.0.0.1", port=9100, usage="receipt")

    after = migrate(database, AFTER)
    printers(after, database).create(name="Kitchen", kind="network", address="10.0.0.2", port=9100, usage="kitchen")
    # The previous code, still running while the deploy migrates, adds a printer knowing no profile.
    printers(of_before, database).create(name="Bar", kind="network", address="10.0.0.3", port=9100, usage="bar")
    assert profiles(after, database) == {
        "Till": ("text", "raster", "cp437", None, True),
        "Kitchen": ("graphic", "raster", "cp858", 19, True),
        "Bar": ("graphic", "raster", "cp858", 19, True),
    }

    before = migrate(database, BEFORE)
    assert sorted(printers(before, database).values_list("name", flat=True)) == ["Bar", "Kitchen", "Till"]
    assert not {field.name for field in before.get_model(APP, "Printer")._meta.fields} & set(PROFILE)
