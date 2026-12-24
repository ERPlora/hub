"""What every page the Hub frames (an invoice's or a quote's A4, the QR cards) tells the browser of a phone."""

#: Safari on an iPhone enlarges the text of a page laid out wider than the screen, as the A4 its frame shrinks, unless
#: the page asks it to keep the size written. Only on screen: a PDF has no such browser.
TEXT_AT_ITS_SIZE = "@media screen { html { -webkit-text-size-adjust: 100%; text-size-adjust: 100%; } }"


def keeps_its_text_size(page: str) -> bool:
    return TEXT_AT_ITS_SIZE in page
