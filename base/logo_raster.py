"""The business's logo as a receipt printer prints it: one bit a dot, made once when the logo is uploaded so that printing
never opens an image.

On white (a transparent logo prints on the paper's colour), in greys, made smaller but never larger to fit
:data:`MAX_WIDTH` × :data:`MAX_HEIGHT` dots keeping its shape, its width padded with white on both sides to a multiple of
8 (a row is whole bytes) and dithered with Floyd–Steinberg, as ESC/POS raster images are printed. The rows are packed
from left to right, the highest bit first, 1 = black: ``GS v 0``'s own layout. No ORM here.
"""

import io
from dataclasses import dataclass

from PIL import Image as PILImage
from PIL import ImageOps

#: The dots of an 80 mm receipt printer's line at 203 dpi, the narrowest the Hub prints on.
MAX_WIDTH = 384
#: Up to 25 mm of paper: a logo on top of the header, not a poster.
MAX_HEIGHT = 200
#: What an upload is first made smaller to, before it is turned upright and into greys: a box that still holds the
#: paper's size whichever way a camera turned it, so a photo of 8000 pixels a side is never converted at its size.
_FIRST_BOX = (2 * MAX_WIDTH, 2 * MAX_WIDTH)


@dataclass(frozen=True)
class Raster:
    """The logo in dots: its size, its packed rows and a 1-bit PNG of the same dots for the screen."""

    width: int
    height: int
    rows: bytes
    png: bytes


def raster(raw: bytes) -> Raster:
    """``raw`` (a JPG, PNG or WebP that ``base.public_images`` already took) as the printer prints it."""
    with PILImage.open(io.BytesIO(raw)) as opened:
        opened.thumbnail(_FIRST_BOX, PILImage.Resampling.LANCZOS)
        image = ImageOps.exif_transpose(opened).convert("RGBA")
    white = PILImage.new("RGBA", image.size, (255, 255, 255, 255))
    grey = PILImage.alpha_composite(white, image).convert("L")
    grey = _fitted(grey)
    padded = PILImage.new("L", (-(-grey.width // 8) * 8, grey.height), 255)
    padded.paste(grey, ((padded.width - grey.width) // 2, 0))
    dots = padded.convert("1", dither=PILImage.Dither.FLOYDSTEINBERG)
    preview = io.BytesIO()
    dots.save(preview, "PNG")
    # «1;I» packs the inverted bits: 1 is a black dot.
    return Raster(dots.width, dots.height, dots.tobytes("raw", "1;I"), preview.getvalue())


def _fitted(image: PILImage.Image) -> PILImage.Image:
    scale = min(1.0, MAX_WIDTH / image.width, MAX_HEIGHT / image.height)
    if scale == 1.0:
        return image
    size = (max(1, round(image.width * scale)), max(1, round(image.height * scale)))
    return image.resize(size, PILImage.Resampling.LANCZOS)
