"""An image of the hub file store inside a page that loads nothing else (the A4 of an invoice, ``live.pdf``): a ``data:``
image made smaller to what paper shows, and nothing, with a word in the log, when the file is missing or broken."""

import base64
import io
import logging

import pytest
from botocore.exceptions import ClientError
from django.core.files.base import ContentFile
from django.core.files.storage import storages
from PIL import Image as PILImage
from PIL import ImageFile

from base import images, page_images
from base.operations import hub_id
from base.storage import hub_prefix
from base.tenancy.context import use_hub
from base.tenancy.tests.business import HUB_DB, A, B, in_business_a
from base.tests.test_images import hub_files as hub_files

__all__ = ["in_business_a"]

pytestmark = HUB_DB

NAME = "logo/1234567890abcdef.png"
START = "data:image/webp;base64,"


def picture(size: tuple[int, int], mode: str = "RGB", fmt: str = "PNG", colour=(200, 40, 0)) -> bytes:
    buffer = io.BytesIO()
    PILImage.new(mode, size, colour).save(buffer, fmt)
    return buffer.getvalue()


def keep(raw: bytes, name: str = NAME, scope=A) -> None:
    storages["hub_files"].save(f"{hub_prefix(hub_id(scope))}/{name}", ContentFile(raw))


def shown(name: str = NAME) -> PILImage.Image:
    uri = page_images.embedded(name)
    assert uri.startswith(START)
    return PILImage.open(io.BytesIO(base64.b64decode(uri.removeprefix(START))))


def test_an_image_is_inside_the_page_as_a_data_image_made_smaller_with_its_shape(hub_files):
    keep(picture((3000, 1000)))

    image = shown()

    assert (image.format, image.size) == ("WEBP", (page_images.SIDE, page_images.SIDE // 3))


def test_an_image_smaller_than_paper_shows_is_never_made_larger(hub_files):
    keep(picture((60, 20)))

    assert shown().size == (60, 20)


def test_a_logo_with_transparency_keeps_it(hub_files):
    keep(picture((900, 900), mode="RGBA", colour=(200, 40, 0, 0)))

    assert shown().convert("RGBA").getpixel((5, 5))[3] == 0


def test_a_logo_of_few_colours_is_made_smaller_smoothly(hub_files):
    """A palette has no colour between two of its own: made smaller as it comes, its edges break."""
    striped = PILImage.new("P", (2000, 2000))
    striped.putpalette([0, 0, 0, 255, 255, 255])
    striped.putdata([x % 2 for _ in range(2000) for x in range(2000)])
    buffer = io.BytesIO()
    striped.save(buffer, "PNG")
    keep(buffer.getvalue())

    red, _, _ = shown().convert("RGB").getpixel((300, 300))

    assert 60 < red < 195


@pytest.mark.parametrize(
    "broken",
    [
        pytest.param(b"not an image", id="no image"),
        pytest.param(picture((600, 600))[:20], id="cut short"),
    ],
)
# WeasyPrint, once imported, has Pillow read an image cut short as far as it goes.
@pytest.mark.parametrize("read_as_far_as_it_goes", [False, True])
def test_a_broken_image_is_left_out_and_said_in_the_log(hub_files, caplog, monkeypatch, broken, read_as_far_as_it_goes):
    monkeypatch.setattr(ImageFile, "LOAD_TRUNCATED_IMAGES", read_as_far_as_it_goes)
    keep(broken)

    with caplog.at_level(logging.WARNING, logger="base.page_images"):
        assert page_images.embedded(NAME) == ""
    assert [record.args[0] for record in caplog.records] == [f"{hub_prefix(hub_id(A))}/{NAME}"]


def test_a_missing_file_is_left_out_and_said_in_the_log(hub_files, caplog):
    with caplog.at_level(logging.WARNING, logger="base.page_images"):
        assert page_images.embedded(NAME) == ""
    assert len(caplog.records) == 1


def test_a_store_that_does_not_answer_leaves_the_page_without_it(hub_files, monkeypatch, caplog):
    def down(name, mode="rb"):
        raise ClientError({"Error": {"Code": "SlowDown"}}, "GetObject")

    monkeypatch.setattr(storages["hub_files"], "open", down)

    with caplog.at_level(logging.WARNING, logger="base.page_images"):
        assert page_images.embedded(NAME) == ""
    assert len(caplog.records) == 1


def test_an_image_of_more_pixels_than_the_server_decodes_is_left_out(hub_files, monkeypatch, caplog):
    keep(picture((200, 100)))
    monkeypatch.setattr(images, "MAX_PIXELS", 200 * 100)
    assert shown().size == (200, 100)

    monkeypatch.setattr(images, "MAX_PIXELS", 200 * 100 - 1)
    with caplog.at_level(logging.WARNING, logger="base.page_images"):
        assert page_images.embedded(NAME) == ""
    assert len(caplog.records) == 1


def test_no_image_is_nothing_to_read_nor_to_say(hub_files, caplog):
    with caplog.at_level(logging.WARNING, logger="base.page_images"):
        assert page_images.embedded("") == ""
    assert caplog.records == []


def test_one_business_never_shows_another_s_image(hub_files, hub_b):
    keep(picture((60, 20)), scope=B)

    assert page_images.embedded(NAME) == ""
    with use_hub(hub_b):
        assert shown().size == (60, 20)
