"""My profile › Photo (BASE-F64): the help says what the photo field says when it refuses a photo. A photo of more than
2 MB, or of another type, never leaves the device: the image field of ``@erplora/ui`` refuses it under the picture with
its own sentence, the same one as the business's logo and the website's pictures. The Hub's own sentence is for a photo
the server does not keep. The help is the customer's part of the WORKBOOK, read inside the app, in Spanish and English.
"""

import json
import re
from pathlib import Path

import pytest

from base.catalog.workbooks import WORKBOOK, WORKBOOK_EN

REPO = Path(__file__).resolve().parents[2]
IMAGE_FIELD = REPO / "packages" / "ui" / "src" / "components" / "ImageUpload" / "locales"
#: What the profile's photo field takes (ProfilePage.vue: ``:max-bytes="2 * 1024 * 1024"`` and the field's own types).
LIMITS = {"es": {"size": "2 MB", "types": "JPEG, PNG o WebP"}, "en": {"size": "2 MB", "types": "JPEG, PNG, or WebP"}}
QUOTES = {"es": ("«", "»"), "en": ('"', '"')}


def flow(text: str) -> str:
    """BASE-F64 of a WORKBOOK, its lines joined."""
    found = re.search(r"^### BASE-F64 .*?(?=^### )", text, re.MULTILINE | re.DOTALL)
    assert found, "BASE-F64 is in the WORKBOOK"
    return " ".join(found.group(0).split())


def field_says(language: str, key: str) -> str:
    texts = json.loads((IMAGE_FIELD / f"{language}.json").read_text(encoding="utf-8"))["imageUpload"]
    return re.sub(r"\{(\w+)\}", lambda value: LIMITS[language][value.group(1)], texts[key])


@pytest.mark.parametrize(("language", "workbook"), [("es", WORKBOOK), ("en", WORKBOOK_EN)])
@pytest.mark.parametrize("key", ["tooLarge", "wrongType"])
def test_the_help_quotes_what_the_photo_field_says_when_it_refuses_a_photo(language, workbook, key):
    opening, closing = QUOTES[language]
    sentence = field_says(language, key)

    assert f"{opening}{sentence}{closing}" in flow((REPO / "base" / workbook).read_text(encoding="utf-8"))
