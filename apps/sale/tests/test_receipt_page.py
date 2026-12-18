"""The page a sale's receipt is printed from as a PDF says what the receipt printer prints under a line and under the
payment: the options and the note of a dish, the dishes of a menu, what a line sold by a measure weighed and at what
price, and what another app added to the payment (a tip)."""

import re

from apps.sale.queries.receipt_pdf import receipt_page
from apps.sale.tests.conftest import ctx_for


def paper(items: list[dict], **more) -> dict:
    """A ticket's document as ``receipt_paper`` gives it, with ``items`` as its lines."""
    return {
        "business_name": "Bar Ana",
        "receipt_id": "T-7",
        "date": "18/12/2026 13:05",
        "duplicate": False,
        "items": items,
        "subtotal": 20.0,
        "tax_amount": 2.0,
        "tax_label": "VAT",
        "tax_breakdown": [],
        "total": 22.0,
        "payment_method": "Card",
        "paid": 22.0,
        "change": 0.0,
        **more,
    }


def said(document: dict) -> str:
    """The words of the page, without its marks."""
    page = receipt_page(ctx_for(), "receipt", document, None, "EUR")
    return " ".join(re.sub(r"<[^>]+>", " ", page).split())


def test_a_line_says_its_options_the_dishes_of_its_menu_and_its_note():
    steak = {"name": "Steak", "quantity": 1.0, "total": 12.0, "modifiers": ["Rare", "Cheese"], "notes": "No onion"}
    menu = {"name": "Menu of the day", "quantity": 1.0, "total": 16.5, "components": ["Lentils", "2× Coffee"]}

    page = said(paper([steak, menu]))

    assert "1x Steak Rare Cheese No onion €12.00" in page
    assert "1x Menu of the day Lentils 2× Coffee €16.50" in page


def test_a_line_sold_by_a_measure_says_what_it_weighed_and_the_price_of_its_measure():
    prawns = {"name": "Prawns", "quantity": 0.35, "unit": "kg", "unit_price": 32.0, "price_per": "kg", "total": 11.2}

    assert "Prawns 0.35 kg × €32.00 / kg €11.20" in said(paper([prawns]))


def test_what_another_app_added_to_the_payment_goes_under_it():
    coffee = {"name": "Coffee", "quantity": 2.0, "total": 3.0}

    page = said(paper([coffee], added=[{"label": "Tip", "amount": 1.5}]))

    assert "Card €22.00 Tip €1.50" in page
