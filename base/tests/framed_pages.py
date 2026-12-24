"""What every page the Hub frames (an invoice's or a quote's A4, the QR cards) tells the browser of a phone."""

import re

#: Safari on an iPhone enlarges the text of a page laid out wider than the screen, as the A4 its frame shrinks, unless
#: the page asks it to keep the size written. Only on screen: a PDF has no such browser.
TEXT_AT_ITS_SIZE = "@media screen { html { -webkit-text-size-adjust: 100%; text-size-adjust: 100%; } }"


def keeps_its_text_size(page: str) -> bool:
    """The rule is one of the page's styles, not just text somewhere in it."""
    return any(TEXT_AT_ITS_SIZE in look for look in re.findall(r"<style>(.*?)</style>", page, re.S))


#: Safari on an iPhone links a run of digits as a phone number, as the middle of an IBAN, unless the page says it holds
#: none; it reads that while it parses, so before the text, in the head.
NO_PHONE_NUMBERS = '<meta name="format-detection" content="telephone=no">'


def turns_no_number_into_a_call(page: str) -> bool:
    head, _, _ = page.partition("<body")
    return NO_PHONE_NUMBERS in head
