"""The business's logo as the receipt printer prints it: on white, in greys, made smaller (never larger) to fit 384 × 200
dots keeping its shape, its width a multiple of 8, dithered, and packed a row at a time, the highest bit first,
1 = black."""

import io

import pytest
from PIL import Image as PILImage

from base.logo_raster import MAX_HEIGHT, MAX_WIDTH, raster


def encoded(image: PILImage.Image, kind: str = "PNG") -> bytes:
    buffer = io.BytesIO()
    image.save(buffer, kind)
    return buffer.getvalue()


def pixel(rows: bytes, width: int, x: int, y: int) -> int:
    """1 when the dot at ``x``, ``y`` is black."""
    byte = rows[y * (width // 8) + x // 8]
    return (byte >> (7 - x % 8)) & 1


def test_a_small_black_logo_keeps_its_size_and_comes_out_black():
    printed = raster(encoded(PILImage.new("RGB", (16, 4), (0, 0, 0))))

    assert (printed.width, printed.height) == (16, 4)
    assert printed.rows == b"\xff\xff" * 4


def test_white_is_no_dot():
    printed = raster(encoded(PILImage.new("RGB", (8, 2), (255, 255, 255))))

    assert printed.rows == b"\x00\x00"


def test_the_bits_go_left_to_right_the_highest_first():
    image = PILImage.new("L", (8, 1), 255)
    image.putpixel((0, 0), 0)
    image.putpixel((7, 0), 0)

    assert raster(encoded(image)).rows == bytes([0b1000_0001])


def test_a_wide_logo_is_made_smaller_to_the_paper_s_width_keeping_its_shape():
    printed = raster(encoded(PILImage.new("RGB", (1200, 300), (0, 0, 0))))

    assert (printed.width, printed.height) == (MAX_WIDTH, 96)
    assert len(printed.rows) == MAX_WIDTH // 8 * 96


def test_a_large_photo_turned_by_its_camera_still_fills_the_paper_s_width():
    image = PILImage.new("RGB", (1000, 4000), (0, 0, 0))
    exif = image.getexif()
    exif[0x0112] = 6  # Seen turned: 4000 wide and 1000 high.
    buffer = io.BytesIO()
    image.save(buffer, "JPEG", exif=exif)

    printed = raster(buffer.getvalue())

    assert (printed.width, printed.height) == (MAX_WIDTH, 96)


def test_a_tall_logo_is_made_smaller_to_its_height():
    printed = raster(encoded(PILImage.new("RGB", (400, 800), (0, 0, 0))))

    assert printed.height == MAX_HEIGHT
    assert printed.width == 104  # 100 dots, padded to a multiple of 8.


def test_a_width_that_is_no_multiple_of_8_is_padded_with_white_on_both_sides():
    printed = raster(encoded(PILImage.new("RGB", (10, 1), (0, 0, 0))))

    assert printed.width == 16
    assert [pixel(printed.rows, 16, x, 0) for x in range(16)] == [0, 0, 0] + [1] * 10 + [0, 0, 0]


def test_a_transparent_logo_is_printed_on_white():
    image = PILImage.new("RGBA", (8, 1), (0, 0, 0, 0))
    image.putpixel((3, 0), (0, 0, 0, 255))

    assert raster(encoded(image)).rows == bytes([0b0001_0000])


def test_greys_are_dithered_into_a_share_of_black_dots():
    printed = raster(encoded(PILImage.new("L", (64, 64), 128)))

    black = sum(bin(byte).count("1") for byte in printed.rows)
    assert 0.35 < black / (64 * 64) < 0.65


def test_its_preview_is_a_one_bit_png_of_the_same_dots():
    printed = raster(encoded(PILImage.new("RGB", (10, 3), (0, 0, 0)), "WEBP"))

    with PILImage.open(io.BytesIO(printed.png)) as preview:
        assert (preview.format, preview.mode, preview.size) == ("PNG", "1", (16, 3))
        assert preview.getpixel((0, 0)) == 255
        assert preview.getpixel((5, 1)) == 0


def test_a_photo_turned_by_its_camera_is_printed_as_it_is_seen():
    image = PILImage.new("RGB", (40, 8), (0, 0, 0))
    exif = image.getexif()
    exif[0x0112] = 6  # Orientation: turned 90° to the right.
    buffer = io.BytesIO()
    image.save(buffer, "JPEG", exif=exif)

    printed = raster(buffer.getvalue())

    assert (printed.width, printed.height) == (8, 40)


@pytest.mark.parametrize("kind", ["JPEG", "PNG", "WEBP"])
def test_every_type_taken_is_printed(kind):
    printed = raster(encoded(PILImage.new("RGB", (24, 8), (0, 0, 0)), kind))

    assert (printed.width, printed.height) == (24, 8)
