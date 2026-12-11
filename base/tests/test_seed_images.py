"""The Hub's templates bring every product and service with an image of the shared library (INVENTORY-F33 step 3,
SERVICE-F34): ``base/seeds/<vertical>.<language>.json``.

Each row of ``inventory.product`` and ``service.service`` names an image with ``catalog:<folder>/<name>``: the
restaurant's from ``hospitality/``, the hair salon's from ``beauty_hair/``. The reference must be in the real manifest of
ERPlora/blueprints (``img/catalog.json``), checked out beside this repo (CI clones it there): without it these tests
fail, they never skip. An image shows what the product is: one of the names the library gives the drawing (its title or
a search word, every word of it) is in what the product is called, in Spanish or in English. A product the library has
no picture of loads without one, and says here why: the library holds one drawing per file and never shows one
product's drawing under another's name (ERPlora/blueprints), and a near thing (another fish, a shop's carton for a
juice squeezed at the bar) is another product's drawing.
"""

import json
from pathlib import Path

import pytest
from django.conf import settings

from base import image_catalog
from base.blueprint.seeds import SEEDS_DIR

#: The datasets whose rows show an image on the till.
WITH_IMAGE = ("inventory.product", "service.service")
#: Rows the library has no honest picture of yet, and why: they load without an image until it has one.
WITHOUT_IMAGE = {
    ("restaurant.es", "ENT-02"): "The library has no patatas bravas, and French fries are another dish.",
    ("restaurant.en", "STA-02"): "The library has no patatas bravas, and French fries are another dish.",
    ("restaurant.es", "PRI-02"): "The library has no sea bass, nor any grilled fish but sardines on a skewer.",
    ("restaurant.en", "MAI-02"): "The library has no sea bass, nor any grilled fish but sardines on a skewer.",
    ("restaurant.es", "BEB-03"): "The library's only orange juice is a shop's carton, not a glass squeezed at the bar.",
    ("restaurant.en", "DRI-03"): "The library's only orange juice is a shop's carton, not a glass squeezed at the bar.",
    ("distribution.es", "CER-03"): "The library's alcohol-free beer is a brand's bottle, which it drops.",
    ("distribution.en", "CER-03"): "The library's alcohol-free beer is a brand's bottle, which it drops.",
    ("distribution.es", "REF-01"): "The library's colas are brands' bottles, which it drops.",
    ("distribution.en", "REF-01"): "The library's colas are brands' bottles, which it drops.",
    ("distribution.es", "REF-02"): "The library's orange soda is a brand's, which it drops.",
    ("distribution.en", "REF-02"): "The library's orange soda is a brand's, which it drops.",
    ("distribution.es", "DES-01"): "The library has no paper cups.",
    ("distribution.en", "DES-01"): "The library has no paper cups.",
    ("distribution.es", "DES-02"): "The library has no napkins: its kitchen roll is another product.",
    ("distribution.en", "DES-02"): "The library has no napkins: its kitchen roll is another product.",
    ("distribution.es", "FRE-01"): "The library has no raw pork loin: its pork is chops in a shop's pack or a sandwich.",
    ("distribution.en", "FRE-01"): "The library has no raw pork loin: its pork is chops in a shop's pack or a sandwich.",
    ("distribution.es", "FRE-02"): "The library has no hake, nor any raw fish.",
    ("distribution.en", "FRE-02"): "The library has no hake, nor any raw fish.",
    ("distribution.es", "FRE-03"): "The library has no raw tomatoes but a shop's pack, which it drops.",
    ("distribution.en", "FRE-03"): "The library has no raw tomatoes but a shop's pack, which it drops.",
}
#: The library's folder each vertical's template shows: a dish or a drink served at the table is drawn in
#: ``hospitality/``, never as a shop's pack of ``retail/``.
FOLDER_OF = {"restaurant": "hospitality", "hair_salon": "beauty_hair", "distribution": "hospitality"}
#: Pictures of a third party's product (its brand, label, pack or trade dress, such as the Coca-Cola contour bottle),
#: which ERPlora/blueprints drops: no seed may point at one, whether the manifest at hand still lists it or not.
THIRD_PARTY_BRANDS = frozenset(
    {
        "hospitality/coca_cola",
        "hospitality/sprite",
        "hospitality/coca_cola_zero",
        "hospitality/aquarius",
        "hospitality/fanta_limon",
        "hospitality/fanta_naranja",
        "hospitality/cerveza_sin",
        "retail/coca_cola_2l",
        "retail/detergente",
        "retail/gel_ducha",
        "retail/pasta_dientes",
        "retail/yogur_natural",
        "retail/carne_picada",
        "retail/desodorante",
        "retail/tomates_kg",
    }
)


def seeds() -> dict[str, dict]:
    return {path.stem: json.loads(path.read_text(encoding="utf-8")) for path in sorted(SEEDS_DIR.glob("*.json"))}


def rows_with_image():
    for key, seed in seeds().items():
        for dataset in WITH_IMAGE:
            for row in seed["data"].get(dataset, []):
                yield key, dataset, row


def references(value) -> list[str]:
    """Every ``catalog:<folder>/<name>`` a seed names, as ``<folder>/<name>``, wherever in the seed it is."""
    if isinstance(value, dict):
        return [found for item in value.values() for found in references(item)]
    if isinstance(value, list):
        return [found for item in value for found in references(item)]
    parsed = image_catalog.parse_reference(value) if isinstance(value, str) else None
    return ["/".join(parsed)] if parsed else []


def row_key(dataset: str, row: dict) -> str:
    return row["sku"] if dataset == "inventory.product" else row["name"]


def real_library() -> image_catalog.Library:
    """The manifest of the ERPlora/blueprints checkout this deployment reads (``CATALOG_DIR``)."""
    root = Path(settings.CATALOG_DIR or settings.BASE_DIR.parent / "blueprints" / "img")
    if not (root / image_catalog.MANIFEST).is_file():
        pytest.fail(
            f"The shared image library is not at {root}: clone ERPlora/blueprints beside this repo "
            "(git clone https://github.com/ERPlora/blueprints.git ../blueprints) or point CATALOG_DIR at its img/."
        )
    return image_catalog._parse((root / image_catalog.MANIFEST).read_bytes())


def words(text: str) -> frozenset[str]:
    """The words of ``text`` as the library matches them: no accents, case, plural «s» or words that say nothing."""
    return image_catalog._tokens(image_catalog.fold(text))


def is_called(name: str, image: image_catalog.CatalogImage, language: str) -> bool:
    """Whether a product called ``name`` is what ``image`` shows: every word of one of the names the library gives it in
    ``language`` (its title or a search word) is in ``name``. «Repair shampoo» is a «shampoo»; «Grilled sea bass» is no
    «grilled sardines», though both are grilled."""
    said = image.words[language]
    return any(label and label <= words(name) for label in map(words, (said.title, *said.tags)))


def pairs():
    """Each row with an image beside the same row of the template in the other language, by vertical and dataset."""
    by_key = seeds()
    for vertical in sorted({key.split(".")[0] for key in by_key}):
        for dataset in WITH_IMAGE:
            rows = [by_key[f"{vertical}.{language}"]["data"].get(dataset, []) for language in image_catalog.LANGUAGES]
            for row_en, row_es in zip(*rows, strict=True):
                yield vertical, dataset, {"en": row_en, "es": row_es}


def test_no_product_is_left_without_an_image():
    missing = {(key, row_key(dataset, row)) for key, dataset, row in rows_with_image() if not row.get("image")}

    assert missing == set(WITHOUT_IMAGE)
    assert len(list(rows_with_image())) == 16 + 16 + 16 + 16 + 13 + 13


def test_every_seed_image_reference_exists_in_the_manifest():
    library = real_library()

    unknown = [
        (key, row_key(dataset, row), row["image"])
        for key, dataset, row in rows_with_image()
        if row.get("image")
        and ((parsed := image_catalog.parse_reference(row["image"])) is None or library.get(*parsed) is None)
    ]

    assert unknown == []


def test_no_seed_points_at_a_third_party_brand():
    branded = [
        (key, reference) for key, seed in seeds().items() for reference in references(seed) if reference in THIRD_PARTY_BRANDS
    ]

    assert branded == [], (
        f"These seed images show a third party's brand (its product, label or trade dress), which the library drops: "
        f"{branded}. Pick a generic picture of the same thing."
    )


def test_the_brand_check_finds_a_reference_anywhere_in_a_seed():
    seed = {
        "data": {"inventory.product": [{"image": "catalog:hospitality/coca_cola"}], "other": {"x": ["catalog:retail/detergente"]}}
    }

    assert references(seed) == ["hospitality/coca_cola", "retail/detergente"]


def test_each_template_shows_only_its_verticals_folder():
    shown = [
        (key, row_key(dataset, row), row["image"])
        for key, dataset, row in rows_with_image()
        if row.get("image") and image_catalog.parse_reference(row["image"])[0] != FOLDER_OF[key.split(".")[0]]
    ]

    assert shown == [], f"A template shows only its vertical's folder of the library ({FOLDER_OF})."


def test_a_template_is_the_same_business_in_spanish_and_in_english():
    different = [
        (vertical, dataset, rows["en"]["name"], rows["es"]["name"])
        for vertical, dataset, rows in pairs()
        if rows["en"].get("image", "") != rows["es"].get("image", "")
    ]

    assert different == []


def test_each_image_is_what_the_product_is_called_in_spanish_or_in_english():
    library = real_library()
    unexplained = []
    for vertical, _, rows in pairs():
        reference = rows["es"].get("image")
        if not reference:
            continue
        image = library.get(*image_catalog.parse_reference(reference))
        if not any(is_called(rows[language]["name"], image, language) for language in image_catalog.LANGUAGES):
            unexplained.append((vertical, rows["es"]["name"], rows["en"]["name"], reference))

    assert unexplained == [], "These products show another thing's drawing: pick the drawing of what they are, or none."


#: Drawings as the library's manifest describes them, written here because the library's checks only keep it from
#: dropping a drawing a template or an e2e test of the Hub names: one no template shows, like the sardine skewer,
#: can leave it at any time.
SHAMPOO = {
    "folder": "beauty_hair",
    "name": "champu_profesional",
    "title": {"en": "Professional shampoo", "es": "Champú profesional"},
    "tags": {"en": ["shampoo", "hair wash", "shampoo bottle"], "es": ["champú", "lavado", "bote de champú"]},
}
KIDS_CUT = {
    "folder": "beauty_hair",
    "name": "corte_nino",
    "title": {"en": "Kids' haircut", "es": "Corte de niño"},
    "tags": {"en": ["children's haircut", "kids cut", "boy haircut"], "es": ["corte infantil", "corte de niños", "niño"]},
}
SARDINES = {
    "folder": "hospitality",
    "name": "espeto_sardinas",
    "title": {"en": "Sardine skewer", "es": "Espeto de sardinas"},
    "tags": {"en": ["grilled sardines", "sardines", "espeto"], "es": ["sardinas", "sardinas asadas", "espeto"]},
}
PRAWNS = {
    "folder": "hospitality",
    "name": "gambas_plancha",
    "title": {"en": "Grilled prawns", "es": "Gambas a la plancha"},
    "tags": {"en": ["prawns", "shrimp", "king prawns"], "es": ["gambas", "langostinos", "gambas plancha"]},
}


@pytest.mark.parametrize(
    ("name", "drawing", "language", "called"),
    [
        ("Repair shampoo", SHAMPOO, "en", True),
        ("Corte infantil", KIDS_CUT, "es", True),
        ("Lubina a la plancha", SARDINES, "es", False),
        ("Grilled sea bass", SARDINES, "en", False),
        ("Lubina a la plancha", PRAWNS, "es", False),
    ],
)
def test_a_product_is_called_what_its_image_shows_by_a_whole_name_of_it(name, drawing, language, called):
    image = image_catalog._image(drawing)

    assert is_called(name, image, language) is called
