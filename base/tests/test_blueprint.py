"""The blueprints' rules (``base.blueprint``): the ``.blueprint.zip``, the catalogue of seeds by vertical and what
travels of each app.

What travels of an app goes through that app's own operations, never its tables: a dataset reads its rows with the
app's list and writes them with its create, so the app's rules (a SKU never twice, a category's tax key resolved by
Taxes) hold for an import too. Rows name each other by their natural key (a product's categories by name, a table's
zone by name), never by an id of the business that made the file. People, PINs and fiscal data never travel: there is
no dataset for them, and a file that brings one has it discarded.

Every test here runs against the real apps (inventory, service, table, customer), never a stand-in, in business A's own
database, as production does.
"""

import base64
import io
import json
import struct
import zipfile

import pydantic
import pytest
from django.contrib.auth import get_user_model
from django.utils import translation
from django.utils.translation import gettext_lazy
from live import operations
from live.context import OperationContext
from live.errors import InvalidPayload
from live.operations import get

from apps.customer.schemas.importing import ImportRowIn
from base import blueprint, catalog
from base.models import Membership
from base.permissions import access_for
from base.tenancy.context import use_hub
from base.tenancy.tests.business import HUB_DB, A, B, in_business_a

__all__ = ["in_business_a"]
pytestmark = HUB_DB


@pytest.fixture
def owner():
    user = get_user_model().objects.create_user(username="olga", password="pw")
    Membership.objects.create(user=user, host=A.key, role=Membership.Role.OWNER)
    return user


@pytest.fixture
def ctx(owner):
    return OperationContext(scope=A, actor=owner, permissions=access_for(owner, A), language="es")


def call(ctx, operation, /, **data):
    op = get(operation)
    return op(ctx, op.input(**data))


def manifest(**fields):
    return {
        "format": blueprint.archive.FORMAT,
        "format_version": blueprint.archive.FORMAT_VERSION,
        "name": "Bar Pepe",
        "language": "es",
        "country": "ES",
        "purpose": "template",
        "created_at": "2026-10-24T10:00:00+00:00",
        "vertical": "restaurant",
        "version": "",
        "apps": ["inventory", "table"],
        **fields,
    }


def zipped(files: dict[str, bytes | str]) -> bytes:
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w", zipfile.ZIP_DEFLATED) as archive:
        for name, content in files.items():
            archive.writestr(name, content)
    return buffer.getvalue()


def a_file(data=None, **fields) -> bytes:
    data = {"inventory.category": [{"name": "Entrantes", "tax_category_key": "restaurant.food"}]} if data is None else data
    files = {"manifest.json": json.dumps(manifest(**fields))}
    files |= {f"data/{key}.json": json.dumps(rows) for key, rows in data.items()}
    return zipped(files)


# ── The file: a .blueprint.zip ─────────────────────────────────────────────────────────────────────────────────────


def test_a_written_file_reads_back_as_the_same_blueprint():
    bundle = blueprint.archive.Bundle(
        manifest=manifest(), data={"inventory.category": [{"name": "Postres", "tax_category_key": "restaurant.food"}]}
    )

    read = blueprint.archive.read_zip(blueprint.archive.write_zip(bundle))

    assert read == bundle
    with zipfile.ZipFile(io.BytesIO(blueprint.archive.write_zip(bundle))) as archive:
        assert sorted(archive.namelist()) == ["data/inventory.category.json", "manifest.json"]


@pytest.mark.parametrize(
    ("content", "reason"),
    [
        (b"not a zip", "not_a_blueprint"),
        (zipped({"data/inventory.category.json": "[]"}), "no_manifest"),
        (zipped({"manifest.json": "{not json"}), "unreadable"),
        (zipped({"manifest.json": json.dumps(manifest(format="something.else"))}), "not_a_blueprint"),
        (zipped({"manifest.json": json.dumps(manifest(format_version=blueprint.archive.FORMAT_VERSION + 1))}), "too_new"),
        (zipped({"manifest.json": json.dumps(manifest(purpose="everything"))}), "unreadable"),
        (zipped({"manifest.json": json.dumps(manifest(name=""))}), "unreadable"),
        (zipped({"manifest.json": json.dumps(manifest()), "data/inventory.category.json": '{"rows": 1}'}), "unreadable"),
        (zipped({"manifest.json": json.dumps(manifest()), "data/inventory.category.json": "[1, 2]"}), "unreadable"),
        (zipped({"manifest.json": json.dumps(manifest()), "../evil.json": "[]"}), "unreadable"),
        (zipped({"manifest.json": json.dumps(manifest()), "data/../../evil.json": "[]"}), "unreadable"),
    ],
    # Named, never by the bytes: a zip carries the second it was written, so two collectors (pytest-xdist's
    # workers) seconds apart would see different ids and refuse to run («Different tests were collected»).
    ids=[
        "not_a_zip",
        "no_manifest",
        "manifest_not_json",
        "another_format",
        "newer_format_version",
        "unknown_purpose",
        "no_name",
        "rows_not_a_list",
        "rows_not_objects",
        "a_path_outside_the_zip",
        "a_path_climbing_out_of_data",
    ],
)
def test_a_file_that_is_not_a_blueprint_is_refused_with_its_reason(content, reason):
    with pytest.raises(blueprint.archive.BlueprintInvalid) as refused:
        blueprint.archive.read_zip(content)

    assert refused.value.reason == reason
    assert str(refused.value)  # a sentence for the person, never empty


def test_a_file_too_big_is_refused_before_it_is_opened():
    with pytest.raises(blueprint.archive.BlueprintInvalid) as refused:
        blueprint.archive.read_zip(b"0" * (blueprint.archive.MAX_FILE_BYTES + 1))

    assert refused.value.reason == "too_big"


def test_a_zip_that_inflates_beyond_the_limit_is_refused_without_inflating_it(monkeypatch):
    monkeypatch.setattr(blueprint.archive, "MAX_INFLATED_BYTES", 1000)
    content = a_file({"inventory.category": [{"name": "x" * 50, "tax_category_key": ""}] * 100})

    with pytest.raises(blueprint.archive.BlueprintInvalid) as refused:
        blueprint.archive.read_zip(content)

    assert refused.value.reason == "too_big"


PHOTO = f"media/inventory/products/{'0' * 32}.webp"


def damaged(content: bytes, name: str, how: str) -> bytes:
    """``content`` with its member ``name`` damaged after it was written, its directory left as it was."""
    with zipfile.ZipFile(io.BytesIO(content)) as archive:
        info = archive.getinfo(name)
    local = info.header_offset
    central = content.index(b"PK\x01\x02")  # the directory's entry of the first member, ``name`` in these files
    name_length, extra_length = struct.unpack("<HH", content[local + 26 : local + 30])
    data = local + 30 + name_length + extra_length
    broken = bytearray(content)
    if how == "a_byte_flipped":
        broken[data + info.compress_size // 2] ^= 0xFF
    elif how == "a_broken_deflate_block":
        broken[data] = 0xFF
    elif how == "cut_short":
        for at in (local + 18, central + 20):  # the compressed size, in its header and in the directory
            broken[at : at + 4] = struct.pack("<I", info.compress_size // 2)
    elif how == "encrypted":
        broken[local + 6] |= 1
        broken[central + 8] |= 1
    elif how == "an_unknown_compression":
        broken[local + 8 : local + 10] = broken[central + 10 : central + 12] = struct.pack("<H", 77)
    return bytes(broken)


@pytest.mark.parametrize(
    "member, how",
    [
        ("manifest.json", "a_byte_flipped"),
        ("manifest.json", "a_broken_deflate_block"),
        ("manifest.json", "cut_short"),
        ("manifest.json", "encrypted"),
        ("manifest.json", "an_unknown_compression"),
        (PHOTO, "a_byte_flipped"),  # stored as it is, as an export writes it: only its CRC tells
    ],
)
def test_a_file_whose_contents_were_damaged_is_refused_as_unreadable(member, how):
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w", zipfile.ZIP_DEFLATED) as archive:
        if member == PHOTO:
            webp = b"RIFF" + (1000).to_bytes(4, "little") + b"WEBP" + b"VP8 " * 250
            archive.writestr(PHOTO, webp, compress_type=zipfile.ZIP_STORED)
        archive.writestr("manifest.json", json.dumps(manifest()))

    with pytest.raises(blueprint.archive.BlueprintInvalid) as refused:
        blueprint.archive.read_zip(damaged(buffer.getvalue(), member, how))

    assert refused.value.reason == "unreadable"
    assert str(refused.value) == "The file is damaged or was changed by hand, so it cannot be read."


def test_what_no_dataset_carries_is_left_out_of_the_blueprint():
    """People, PINs and fiscal data have no dataset: a file that brings them (a hand-made one, an old hub's) has them
    dropped on reading, and the blueprint says which parts it dropped."""
    content = a_file(
        {
            "inventory.category": [{"name": "Entrantes", "tax_category_key": ""}],
            "base.membership": [{"user": "ana", "role": "hub_owner", "pin": "0000"}],
            "verifactu.record": [{"nif": "B12345678"}],
        }
    )

    read = blueprint.archive.read_zip(content)

    assert list(read.data) == ["inventory.category"]
    assert read.dropped == ["base.membership", "verifactu.record"]


# ── The catalogue: the seeds by vertical ───────────────────────────────────────────────────────────────────────────


def test_the_catalogue_has_a_seed_of_every_vertical_in_spanish_and_in_english():
    templates = blueprint.seeds.catalog()

    assert sorted((template.vertical, template.language) for template in templates) == sorted(
        (vertical, language) for vertical in catalog.verticals.known_verticals() for language in ("es", "en")
    )
    for template in templates:
        assert template.key == f"{template.vertical}.{template.language}"
        assert template.name and template.description and template.version
        assert template.country == "ES"
        # What a seed turns on is its vertical's: every app that lists it, closed by requires.
        assert template.bundle.manifest["apps"] == catalog.verticals.template_apps(template.vertical)
        assert blueprint.seeds.template(template.key) == template


def test_a_seed_brings_data_only_of_its_own_apps_and_never_personal_data():
    for template in blueprint.seeds.catalog():
        assert template.bundle.data, template.key
        for key, rows in template.bundle.data.items():
            dataset = blueprint.datasets.dataset(key)
            assert dataset.app in template.bundle.manifest["apps"], (template.key, key)
            assert not dataset.personal, (template.key, key)
            assert rows, (template.key, key)


def test_an_unknown_template_is_none():
    assert blueprint.seeds.template("bakery.es") is None


@pytest.mark.parametrize(
    "key",
    [
        "restaurant.es", "restaurant.en", "hair_salon.es", "hair_salon.en", "invoicing.es", "invoicing.en",
        "distribution.es", "distribution.en",
    ],  # fmt: skip
)
def test_every_seed_loads_whole_into_an_empty_business(ctx, key):
    """The seeds are data the apps accept: every row is created, none fails (INVENTORY-F12 for the menu)."""
    seed = blueprint.seeds.template(key)

    result = blueprint.loading.apply(ctx, seed.bundle, apps=None)

    failures = [
        (app["id"], dataset["key"], dataset["problems"])
        for app in result.report["apps"]
        for dataset in app["datasets"]
        if dataset["status"] != "applied"
    ]
    assert failures == []
    assert {key: len(ids) for key, ids in result.created.items()} == {
        key: len(rows) for key, rows in seed.bundle.data.items()
    }


# ── Loading: each app by its own operations ────────────────────────────────────────────────────────────────────────


def restaurant_bundle(**data):
    return blueprint.archive.Bundle(
        manifest=manifest(),
        data={
            "inventory.category": [
                {"name": "Entrantes", "tax_category_key": "restaurant.food", "description": "", "icon": "ion:pizza-outline", "color": "#e67e22", "order": 1},
                {"name": "Bebidas", "tax_category_key": "restaurant.drink", "description": "", "icon": "ion:beer-outline", "color": "#3880ff", "order": 2},
            ],
            "inventory.product": [
                {"name": "Croquetas", "sku": "ENT-01", "price": 850, "cost": 0, "stock": "", "low_stock_threshold": "0", "unit": "ud", "ean13": "", "description": "Caseras", "tax_category_key": "restaurant.food", "categories": ["Entrantes"], "track_stock": False, "is_active": True},
                {"name": "Agua", "sku": "BEB-01", "price": 200, "cost": 50, "stock": "24", "low_stock_threshold": "6", "unit": "ud", "ean13": "", "description": "", "tax_category_key": "restaurant.drink", "categories": ["Bebidas"], "track_stock": None, "is_active": True},
            ],
            "table.zone": [{"name": "Terraza", "description": "", "color": "success", "sort_order": 1}],
            "table.table": [
                {"number": "T1", "name": "", "capacity": 4, "shape": "round", "zone": "Terraza"},
                {"number": "T2", "name": "Junto a la fuente", "capacity": 2, "shape": "square", "zone": "Terraza"},
            ],
            **data,
        },
    )


def test_a_blueprint_loads_each_app_through_its_operations_and_links_rows_by_name(ctx):
    result = blueprint.loading.apply(ctx, restaurant_bundle(), apps=None)

    products = {row.sku: row for row in call(ctx, "inventory.product.list", limit=100).rows}
    categories = {row.name: row for row in call(ctx, "inventory.category.list", limit=100).rows}
    assert products["ENT-01"].price == 850
    assert products["ENT-01"].category_ids == [categories["Entrantes"].id]
    assert products["BEB-01"].category_ids == [categories["Bebidas"].id]
    assert str(products["BEB-01"].stock) in {"24", "24.000"}
    assert categories["Entrantes"].icon == "ion:pizza-outline"
    tables = {row.number: row for row in call(ctx, "table.table.list", limit=100).rows}
    assert (tables["T2"].name, tables["T2"].capacity, tables["T2"].zone_name) == ("Junto a la fuente", 2, "Terraza")
    assert sorted(result.created["inventory.product"]) == sorted([str(products["ENT-01"].id), str(products["BEB-01"].id)])
    assert [app["id"] for app in result.report["apps"]] == ["inventory", "table"]
    assert {app["status"] for app in result.report["apps"]} == {"applied"}


def test_loading_again_duplicates_nothing_and_says_it_was_already_there(ctx):
    blueprint.loading.apply(ctx, restaurant_bundle(), apps=None)

    again = blueprint.loading.apply(ctx, restaurant_bundle(), apps=None)

    assert again.created == {}
    statuses = {dataset["key"]: dataset["status"] for app in again.report["apps"] for dataset in app["datasets"]}
    assert set(statuses.values()) == {"already"}
    assert call(ctx, "inventory.product.list", limit=1).total == 2
    assert call(ctx, "table.table.list", limit=1).total == 2


NAMELESS = {"name": "", "sku": "BAD-01", "price": 100, "cost": 0, "stock": "", "low_stock_threshold": "", "unit": "ud", "ean13": "", "description": "", "tax_category_key": "", "categories": []}


def loaded_products(ctx, row):
    """The restaurant loaded with ``row`` and a product without a name: its report, and what it says of inventory and
    of its products."""
    result = blueprint.loading.apply(ctx, restaurant_bundle(**{"inventory.product": [row, NAMELESS]}), apps=None)
    inventory = next(app for app in result.report["apps"] if app["id"] == "inventory")
    return result, inventory, next(dataset for dataset in inventory["datasets"] if dataset["key"] == "inventory.product")


def test_a_row_an_app_refuses_fails_alone_and_the_rest_loads(ctx):
    croquetas = {"name": "Croquetas", "sku": "ENT-01", "price": 850, "cost": 0, "stock": "", "low_stock_threshold": "", "unit": "ud", "ean13": "", "description": "", "tax_category_key": "restaurant.food", "categories": ["Entrantes"]}

    result, inventory, products = loaded_products(ctx, croquetas)

    assert (products["status"], products["created"], products["failed"]) == ("partial", 1, 1)
    assert products["problems"] and "BAD-01" in products["problems"][0]
    assert inventory["status"] == "partial"
    assert next(app for app in result.report["apps"] if app["id"] == "table")["status"] == "applied"
    assert result.report["status"] == "partial"


class Breaks:
    """An app's create that breaks for a reason of its own (a bug, a lost connection), not a row it refuses."""

    input = dict

    def __call__(self, ctx, data):
        raise RuntimeError("the tables broke")


def test_a_part_that_breaks_fails_alone_is_told_and_is_logged_by_the_blueprints(ctx, monkeypatch, caplog):
    monkeypatch.setitem(operations.registry, "table.table.create", Breaks())

    result = blueprint.loading.apply(ctx, restaurant_bundle(), apps=None)

    statuses = {dataset["key"]: dataset["status"] for app in result.report["apps"] for dataset in app["datasets"]}
    assert statuses == {"inventory.category": "applied", "inventory.product": "applied", "table.zone": "applied", "table.table": "failed"}
    tables = next(app for app in result.report["apps"] if app["id"] == "table")
    assert (tables["status"], tables["datasets"][1]["failed"], len(tables["datasets"][1]["problems"])) == ("partial", 1, 1)
    broke = [record.name for record in caplog.records if record.exc_info and str(record.exc_info[1]) == "the tables broke"]
    assert broke == ["base.blueprint"]


def test_a_refused_row_is_named_as_the_person_knows_it_by_its_name_and_by_its_code_only_without_one(ctx):
    bad_price = {"name": "Tarta mala", "sku": "BAD-02", "price": "abc", "cost": 0, "stock": "", "low_stock_threshold": "", "unit": "ud", "ean13": "", "description": "", "tax_category_key": "restaurant.food", "categories": []}

    _, _, products = loaded_products(ctx, bad_price)

    assert products["failed"] == 2
    assert products["problems"][0].startswith("«Tarta mala»:")
    assert products["problems"][1].startswith("«BAD-01»:")


def test_a_refusal_says_what_its_app_said_about_the_field_once():
    with_detail = InvalidPayload("The row could not be saved.", code="invalid_field", fields={"sku": "That code is taken."})
    repeated = InvalidPayload("That code is taken.", code="invalid_field", fields={"sku": "That code is taken."})

    assert blueprint.calls.reason(with_detail) == "The row could not be saved. That code is taken."
    assert blueprint.calls.reason(repeated) == "That code is taken."


def test_a_refusal_said_in_a_translatable_text_is_told_as_text():
    """An app refuses in its catalogue's text, translated when it is read (Customers' «group unavailable»), and the
    field another app puts it under says the same text: the part is told it, never «something went wrong»."""
    said = gettext_lazy("This group no longer exists.")
    refused = InvalidPayload(said, code="invalid_field", fields={"customer_group": said})

    assert blueprint.calls.reason(refused) == "This group no longer exists."


def test_a_datum_an_app_refuses_on_its_own_is_said_in_the_person_s_language():
    with pytest.raises(pydantic.ValidationError) as caught:
        get("demo.item.add_line").input(called="Mesa 4", text="Caña", qty="abc")

    with translation.override("es"):
        assert blueprint.calls.reason(caught.value) == "Introduce un número."


def test_a_row_refused_says_why_in_the_person_s_language_naming_the_datum_as_its_screen_does(ctx):
    """A file of one's own with a service whose price is not a number: the report says why in the person's language
    and names the price as Services' screens do, never pydantic's English message nor the datum's code."""
    bundle = blueprint.archive.Bundle(
        manifest=manifest(apps=["service"], vertical="salon"),
        data={
            "service.service": [
                {"name": "Corte", "price": 1500, "tax_category_key": "service.generic"},
                {"name": "ZZB-IMP Fila mal escrita", "price": "abc", "duration_minutes": -5, "tax_category_key": "service.generic"},
            ],
        },
    )

    result = blueprint.loading.apply(ctx, bundle, apps=None)

    services = next(dataset for app in result.report["apps"] for dataset in app["datasets"] if dataset["key"] == "service.service")
    assert (services["created"], services["failed"]) == (1, 1)
    assert services["problems"] == ["«ZZB-IMP Fila mal escrita»: Precio: Introduce un número entero."]


def test_a_product_whose_category_is_not_there_is_created_and_the_missing_link_is_told(ctx):
    bundle = restaurant_bundle(
        **{
            "inventory.product": [
                {"name": "Tarta", "sku": "POS-01", "price": 500, "cost": 0, "stock": "", "low_stock_threshold": "", "unit": "ud", "ean13": "", "description": "", "tax_category_key": "restaurant.food", "categories": ["Postres"]},
            ]
        }
    )

    result = blueprint.loading.apply(ctx, bundle, apps=None)

    products = next(
        dataset for app in result.report["apps"] for dataset in app["datasets"] if dataset["key"] == "inventory.product"
    )
    assert (products["status"], products["created"]) == ("partial", 1)
    assert "Postres" in products["problems"][0]


def test_only_the_apps_chosen_load(ctx):
    result = blueprint.loading.apply(ctx, restaurant_bundle(), apps={"table"})

    assert call(ctx, "inventory.product.list", limit=1).total == 0
    assert call(ctx, "table.table.list", limit=1).total == 2
    statuses = {app["id"]: app["status"] for app in result.report["apps"]}
    assert statuses == {"inventory": "not_selected", "table": "applied"}


def test_an_app_this_hub_does_not_know_is_told_and_skipped(ctx):
    bundle = restaurant_bundle()
    bundle.manifest["apps"] = ["inventory", "table", "bakery_oven"]

    result = blueprint.loading.apply(ctx, bundle, apps=None)

    assert {app["id"]: app["status"] for app in result.report["apps"]}["bakery_oven"] == "unknown"


def test_an_app_that_is_not_on_is_told_and_nothing_of_it_loads(ctx, monkeypatch):
    monkeypatch.setattr(blueprint.loading, "active_apps", lambda scope: frozenset({"table"}))

    result = blueprint.loading.apply(ctx, restaurant_bundle(), apps=None)

    assert {app["id"]: app["status"] for app in result.report["apps"]} == {"inventory": "inactive", "table": "applied"}
    assert result.report["status"] == "partial"


def test_a_template_never_brings_personal_data_even_if_its_file_says_so(ctx):
    bundle = restaurant_bundle(**{"customer.customer": [{"name": "Lucía Pérez", "email": "lucia@example.com", "phone": ""}]})
    bundle.manifest["apps"] = ["inventory", "table", "customer"]

    result = blueprint.loading.apply(ctx, bundle, apps=None)

    customers = next(app for app in result.report["apps"] if app["id"] == "customer")["datasets"][0]
    assert customers["status"] == "discarded"
    assert call(ctx, "customer.customer.list", limit=1).total == 0


def test_a_backup_brings_the_customers_back(ctx):
    bundle = blueprint.archive.Bundle(
        manifest=manifest(purpose="backup", apps=["customer"]),
        data={"customer.customer": [{"name": "Lucía Pérez", "email": "lucia@example.com", "phone": "+34600111222", "notes": "Alérgica"}]},
    )

    result = blueprint.loading.apply(ctx, bundle, apps=None)

    [row] = call(ctx, "customer.customer.list", limit=10).rows
    assert (row.name, row.email) == ("Lucía Pérez", "lucia@example.com")
    assert result.created["customer.customer"] == [str(row.id)]


def test_a_backup_keeps_a_customers_cell_that_starts_like_a_formula_as_it_was_typed(ctx):
    """The customers' export quotes a cell a spreadsheet would run as a formula; the backup carries it unquoted."""
    call(ctx, "customer.customer.create", name="Lucía Pérez", phone="+34600111222")

    [row] = blueprint.export.export_data(ctx, {"customer": ["customer.customer"]}, purpose="backup")["customer.customer"]

    assert row["phone"] == "+34600111222"


def test_a_backup_carries_every_datum_of_a_card_the_customers_import_takes(ctx):
    """What a backup holds of a card is what bringing it back writes: a datum left out comes back empty, untold."""
    call(ctx, "customer.customer.create", name="Lucía Pérez", birthday="1988-03-05", preferred_channel="email")

    [row] = blueprint.export.export_data(ctx, {"customer": ["customer.customer"]}, purpose="backup")["customer.customer"]

    assert set(row) == {*ImportRowIn.model_fields, "is_active"}
    assert (row["birthday"], row["preferred_channel"]) == ("1988-03-05", "email")


# ── Exporting: the same datasets, read by each app's list ─────────────────────────────────────────────────────────


def test_what_an_export_reads_loads_into_another_business_as_it_was(ctx):
    blueprint.loading.apply(ctx, restaurant_bundle(), apps=None)
    seed = restaurant_bundle()

    exported = blueprint.export.export_data(ctx, blueprint.export.selection_of(seed.data), purpose="template")

    for key, rows in seed.data.items():
        assert sorted(exported[key], key=json.dumps) == sorted(rows, key=json.dumps), key


def test_an_export_of_business_b_carries_its_rows_and_none_of_business_a_s(ctx, hub_b):
    blueprint.loading.apply(ctx, restaurant_bundle(), apps=None)
    patio = {"name": "Patio", "description": "", "color": "warning", "sort_order": 1}
    with use_hub(hub_b):
        user = get_user_model().objects.create_user(username="bea", password="pw")
        Membership.objects.create(user=user, host=B.key, role=Membership.Role.OWNER)
        theirs = OperationContext(scope=B, actor=user, permissions=access_for(user, B), language="es")
        blueprint.loading.apply(theirs, blueprint.archive.Bundle(manifest=manifest(), data={"table.zone": [patio]}), apps=None)

        exported = blueprint.export.export_data(theirs, blueprint.export.selection_of(restaurant_bundle().data), purpose="backup")

    assert exported == {"table.zone": [patio]}


def test_a_template_export_never_reads_personal_data(ctx):
    call(ctx, "customer.customer.create", name="Lucía Pérez", email="lucia@example.com")

    template = blueprint.export.export_data(ctx, {"customer": ["customer.customer"]}, purpose="template")
    backup = blueprint.export.export_data(ctx, {"customer": ["customer.customer"]}, purpose="backup")

    assert template == {}
    assert [row["name"] for row in backup["customer.customer"]] == ["Lucía Pérez"]


def test_the_counts_of_every_dataset_of_the_apps_on(ctx):
    blueprint.loading.apply(ctx, restaurant_bundle(), apps=None)

    counts = blueprint.export.counts(ctx)

    assert {key: counts[key] for key in ("inventory.category", "inventory.product", "table.zone", "table.table")} == {
        "inventory.category": 2,
        "inventory.product": 2,
        "table.zone": 1,
        "table.table": 2,
    }
    assert counts["customer.customer"] == 0


# ── Undoing: exactly the rows a load created ───────────────────────────────────────────────────────────────────────


def test_undoing_removes_exactly_what_the_load_created_and_keeps_what_came_after(ctx):
    result = blueprint.loading.apply(ctx, restaurant_bundle(), apps=None)
    mine = call(ctx, "inventory.product.create", name="Mi plato", sku="MIO-01", price=900, tax_category_key="restaurant.food")

    removed = blueprint.removal.undo(ctx, result.created)

    assert [row.sku for row in call(ctx, "inventory.product.list", limit=100).rows] == [mine.sku]
    assert call(ctx, "table.table.list", limit=1).total == 0
    assert call(ctx, "table.zone.list", limit=1).total == 0
    assert {(app["id"], app["removed"]) for app in removed["apps"]} == {("inventory", 4), ("table", 3)}


def test_undoing_what_is_already_gone_counts_it_as_gone(ctx):
    result = blueprint.loading.apply(ctx, restaurant_bundle(), apps=None)
    call(ctx, "table.table.delete", id=result.created["table.table"][0])

    removed = blueprint.removal.undo(ctx, result.created)

    table = next(app for app in removed["apps"] if app["id"] == "table")
    assert (table["removed"], table["failed"]) == (2, 0)


# ── Resetting: every row of the sections chosen ────────────────────────────────────────────────────────────────────


def test_the_reset_plan_says_how_many_rows_each_app_would_lose(ctx):
    blueprint.loading.apply(ctx, restaurant_bundle(), apps=None)

    plan = {section["id"]: section for section in blueprint.removal.reset_plan(ctx)}

    assert (plan["inventory"]["rows"], plan["table"]["rows"]) == (4, 3)
    assert plan["inventory"]["label"] == "Inventario"


def test_resetting_a_section_removes_every_row_of_its_app_and_nothing_else(ctx):
    blueprint.loading.apply(ctx, restaurant_bundle(), apps=None)

    report = blueprint.removal.reset(ctx, ["table"])

    assert call(ctx, "table.table.list", limit=1).total == 0
    assert call(ctx, "table.zone.list", limit=1).total == 0
    assert call(ctx, "inventory.product.list", limit=1).total == 2
    assert report["apps"] == [{"id": "table", "label": "Mesas", "removed": 3, "failed": 0, "problems": []}]


def test_an_export_names_its_file_after_the_business_and_its_language():
    assert blueprint.archive.file_name("Bar Pepe / Centro", "es") == "bar-pepe-centro_es.blueprint.zip"
    assert blueprint.archive.file_name("", "en") == "blueprint_en.blueprint.zip"


def test_a_file_in_base64_is_read_as_its_bytes():
    content = a_file()

    assert blueprint.archive.read_base64(base64.b64encode(content).decode()) == blueprint.archive.read_zip(content)
    with pytest.raises(blueprint.archive.BlueprintInvalid) as refused:
        blueprint.archive.read_base64("@@not base64@@")
    assert refused.value.reason == "not_a_blueprint"
