"""Asked to take the menu or the business to another venue, the assistant says where that file is made and what it takes.

Asked «Voy a abrir otro bar y quiero llevarme solo la carta y los clientes, sin las ventas. ¿Me lo sacas en un archivo?
¿Las fotos de los platos van dentro?», the model answered that the photos could not go and never named the export of
Settings › Data and backups, which packs the apps chosen with their data and the products' own photos. That export is
never done from the chat (``NOT_FROM_CHAT``), so the model only knows it by what the loading of a file says: where it
is made, as the screen names it, and what it takes, as the export does it.
"""

import json
from pathlib import Path

from django.conf import settings
from live.meta import module_configs
from live.operations import get

from apps.inventory.queries.exports import PRODUCT_HEADERS
from base.assistant.tools import NOT_FROM_CHAT
from base.blueprint.calls import STAYS_HOOK, Stays
from base.blueprint.datasets import dataset, every_dataset
from base.operation_description import description_of
from base.tenancy.tests.business import in_business_a

__all__ = ["in_business_a"]

LOCALES = Path(settings.BASE_DIR) / "base" / "frontend" / "locale"
#: Where the export is, as the screens name it: Settings › Data and backups › Export.
SCREEN_KEYS = (("settings", "title"), ("settings", "tabs", "data"), ("data", "sections", "export"))


def screen_labels(language: str) -> list[str]:
    names = json.loads((LOCALES / f"{language}.json").read_text(encoding="utf-8"))["base"]
    labels = []
    for keys in SCREEN_KEYS:
        label = names
        for key in keys:
            label = label[key]
        labels.append(label)
    return labels


def kept(*reasons: Stays) -> set[tuple[str, str]]:
    """Every model an app keeps out of the file for one of ``reasons``, as ``(app, model)``."""
    return {
        (config.label, model)
        for config in module_configs()
        for model, reason in getattr(config, STAYS_HOOK, {}).items()
        if reason in reasons
    }


def tells_where_to_export(said: str) -> bool:
    """Whether ``said`` names the export's screen by its labels."""
    return " › ".join(screen_labels("en")) in said


def test_the_loading_of_a_file_says_what_the_export_does():
    said = " ".join(description_of(get("base.blueprint.import")).split())

    assert tells_where_to_export(said)
    assert "base.blueprint.export" in NOT_FROM_CHAT
    assert {"inventory.product", "service.service"} <= {part.key for part in every_dataset() if part.images}
    assert "the products and services with their own photos" in said
    assert dataset("customer.customer").personal
    assert "never the customers" in said
    never = kept(Stays.HISTORY, Stays.PEOPLE, Stays.FISCAL)
    assert {("sale", "Sale"), ("sale", "SaleLine"), ("staff", "Member"), ("invoice", "Invoice")} <= never
    assert not never & {(part.app, model) for part in every_dataset() for model in part.models}
    assert "never the business's history, people, PINs or fiscal data" in said


def test_the_products_csv_says_it_takes_no_photos_as_it_has_no_photo_column():
    assert "image" not in PRODUCT_HEADERS
    assert "A CSV takes no photos" in description_of(get("inventory.product.export"))
