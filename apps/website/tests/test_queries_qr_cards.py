"""The website's QR cards (WEBSITE-F09), the source the common QR piece prints: the card of the hub's address, or of that
address right at its catalog, on the host the request came by and in the language of whoever asks."""

import json

import pytest
from django.test import RequestFactory
from live.errors import PermissionDenied

from apps.printing.models import PrintJob
from apps.website.tests.conftest import HOST, HUB_DB, ctx_for, with_language
from apps.website.tests.test_services import run
from base.tests.qr_card_source import card_of, till

pytestmark = HUB_DB

SOURCE = "website.qr.cards"
ADDRESS = f"http://{HOST}:8000/"


def reached(role: str = "hub_manager", **more):
    return ctx_for(role, request=RequestFactory().get("/api/qr_cards/page", HTTP_HOST=f"{HOST}:8000"), **more)


def cards(answer) -> list[tuple]:
    return [(card.scan, card.title, card.detail, card.url) for card in answer.cards]


def test_the_card_of_the_website_opens_its_address():
    answer = run(SOURCE, {}, reached())
    assert answer.name == "Website QR code"
    assert cards(answer) == [("Scan to visit our website", "Website", None, ADDRESS)]


def test_the_card_of_the_catalog_opens_the_website_right_at_it():
    answer = run(SOURCE, {"target": "catalog"}, reached())
    assert answer.name == "Catalog QR code"
    assert cards(answer) == [("Scan to see our catalog", "Catalog", None, f"{ADDRESS}#catalog")]


@pytest.mark.parametrize(
    ("target", "expected"),
    [
        ("page", ("QR de la página web", "Escanea para visitar nuestra web", "Página web")),
        ("catalog", ("QR del catálogo", "Escanea para ver nuestro catálogo", "Catálogo")),
    ],
)
def test_the_cards_and_their_names_are_in_the_language_of_whoever_asks(target, expected):
    answer = run(SOURCE, {"target": target}, with_language(reached(), "es"))
    assert (answer.name, answer.cards[0].scan, answer.cards[0].title) == expected


def test_the_common_piece_prints_it_as_a_source():
    page = run("base.qr_card.page", {"source": SOURCE, "params": json.dumps({"target": "catalog"})}, reached()).html
    assert "Scan to see our catalog" in page
    assert "<title>Catalog QR code</title>" in page


def test_only_who_may_see_the_website_gets_its_cards():
    everything_but_seeing_it = ctx_for("hub_admin").permissions - {"website.view"}
    with pytest.raises(PermissionDenied):
        run(SOURCE, {}, reached(permissions=everything_but_seeing_it))


def test_the_card_sent_by_the_window_waits_in_the_queue_in_the_name_of_the_website():
    till()
    run("base.qr_card.print", {"source": SOURCE, "params": json.dumps({"target": "catalog"})}, reached("hub_admin"))
    [job] = PrintJob.objects.all()
    card = {"title": "Catalog", "scan": "Scan to see our catalog", "qr_data": f"{ADDRESS}#catalog"}
    assert (job.source_app, card_of(job)) == ("website", card)
