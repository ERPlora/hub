"""A price said as what the business charges for something is a price of a price list (PRICING-F07).

With a price list «Terraza», the owner said «En la terraza la caña la cobro a 2,50 y el refresco a 3 euros.». The turn
read «cobro» only as charging a sale and offered no tool of Price lists, so the model looked the drinks up in the menu
and asked about them. Price lists says that «cobro a» and «cobramos a» followed by an amount («a 2,50») name a price,
and adding a price says it is what the list charges. Followed by a table («se la cobro a la mesa 4») they still charge
a check.

In English «I charge» is also how a check is charged («should I charge again?»), so Price lists does not claim it: the
turn reads «On the terrace I charge 2.50 for a draught beer…» as charging, and the search finds the price of a list.
"""

from django.apps import apps
from live import assistant as shared

from base.models import Membership
from base.tests.test_assistant_asks import assert_its_words_name, assert_offered_or_found

from .conftest import HUB_DB

#: The owner's words in the QA of the restaurant, and the same request in English.
REPORTED = "En la terraza la caña la cobro a 2,50 y el refresco a 3 euros."
REPORTED_EN = "On the terrace I charge 2.50 for a draught beer and 3 for a soft drink"
#: A price said as what is charged for it: by «cobro» and «cobramos», with or without the pronoun before them, from
#: less than one euro to three figures.
SAID = [
    "la caña la cobro a 2,50",
    "el café lo cobro a 0,90",
    "las tostadas las cobro a 2",
    "los zumos los cobro a 3",
    "la caña la cobramos a 2,50",
    "el café lo cobramos a 1,20",
    "cobramos a 45 el tinte",
    "el alisado lo cobro a 150 €",
]
#: Charging a table, said with the pronoun of what is charged.
ON_A_TABLE = [
    "la caña se la cobro a la mesa 4",
    "se lo cobro a la mesa 4",
    "los cafés se los cobro a la mesa 3",
    "lo cobramos a la mesa 7",
]
#: Charging a check, and raising the menu's price: no price of a list.
NO_LIST_PRICE = [
    "cóbrale la caña a la mesa 4",
    "cobra la mesa 4 con tarjeta",
    *ON_A_TABLE,
    "sube la caña a 2,50",
    "can I charge table 4 now?",
    "did that payment get recorded or should I charge again?",
]


def test_price_lists_reads_a_price_said_as_charged_as_a_price():
    """Price lists says it itself: the platform's words do not, and live alone does not either (positive control)."""
    assert_its_words_name("pricing", [(phrase, shared.stem("price")) for phrase in SAID])


def test_charging_a_check_or_raising_the_menu_price_names_no_price():
    own = apps.get_app_config("pricing").assistant_synonyms
    price = shared.stem("price")
    assert [said for said in NO_LIST_PRICE if any(price in one for one in shared.asked([said], own).concepts)] == []


@HUB_DB  # the catalogue is of the apps on in the business (base.activation)
def test_in_english_the_search_finds_where_to_add_the_price(catalog_of):
    tools = catalog_of(Membership.Role.OWNER, "en")
    assert_offered_or_found(tools, "pricing.price_item.add", REPORTED_EN, "add a price to a price list", "en")
