"""Prints a PDF inside the image and checks that its fonts draw what a business writes: Chinese, Japanese and Korean
characters, emoji, and italics in the same family as the rest of the page. image.test.sh runs it.

A character without a font is still in the PDF's text, so the text says nothing: what is compared is the drawing.
Every missing character is drawn as the same empty box, so two different ones that look alike have no font.
"""

import sys

import pypdfium2
from live.pdf import render_pdf

# The families of the invoice's and the lists' stylesheets.
FAMILIES = "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"
PAIRS = {"Chinese": "王伟", "Japanese": "ひカ", "Korean": "한국", "emoji": "📸🎨"}
WORDS = "Milli cursiva"


def drawing(content: str):
    """What ``content`` looks like, alone on a page, cut to its ink."""
    page = f'<html lang="es"><body style="margin: 0; font: 40px {FAMILIES}">{content}</body></html>'
    image = pypdfium2.PdfDocument(render_pdf(page))[0].render(scale=2).to_pil().convert("RGB")
    ink = image.convert("L").point(lambda level: 255 if level < 250 else 0)
    return image.crop(ink.getbbox())


def failures() -> list[str]:
    found = [f"{name}: drawn as empty boxes" for name, (one, other) in PAIRS.items()
             if drawing(one).tobytes() == drawing(other).tobytes()]
    for weight in ("normal", "bold"):
        upright, italic = (drawing(f'<span style="font-style: {style}; font-weight: {weight}">{WORDS}</span>')
                           for style in ("normal", "italic"))
        if upright.tobytes() == italic.tobytes():
            found.append(f"{weight} italics are drawn upright")
        # The slanted face of a family keeps the widths of the upright one; another family, such as a monospaced, does not.
        elif abs(upright.width - italic.width) > upright.width * 0.03:
            found.append(f"{weight} italics are drawn in another family: {italic.width} px wide, not {upright.width}")
    return found


if __name__ == "__main__":
    sys.exit("\n".join(failures()) or None)
