"""The look of the A4 the customer gets (INVOICE-F18, F25, F33, F39): the logo and the colour of its document's template
as they are today, whichever door it comes out of. A document without one takes the look of the template used for new
documents and, without that, the business's logo and the documents' colour. The look never changes what it says."""

import base64
import io
import json
import re

import pytest
from django.core.files.storage import storages
from live.assistant import MAX_RESULT_CHARS
from live.context import system_context
from live.operations import get
from PIL import Image as PILImage

from apps.invoice.models import Invoice, Quote
from apps.invoice.models_template import DOCUMENT_COLOR, LOGO_FOLDER
from apps.invoice.queries.pdf import printed
from apps.invoice.tests.conftest import A, B, HUB_DB, ctx_for, deliver, run
from apps.invoice.tests.manual import RECIPIENT, manual, stored
from apps.invoice.tests.quoted import decide, make_quote
from apps.invoice.tests.printed import A4, MARGIN, out_of_the_margins, overlap, placed
from apps.invoice.tests.test_document_template_logo import name_of, png, set_logo, upload_of
from apps.invoice.tests.test_pages import printed_from
from apps.invoice.tests.test_platform import BODY
from apps.invoice.tests.test_platform_invoices import issue, system
from apps.invoice.tests.test_platform_invoices import platform_hub as platform_hub
from apps.printing.models import PrintJob
from base import assistant, page_images
from base.operations import hub_id
from base.storage import hub_prefix
from base.tenancy.context import use_hub
from base.tests.test_images import hub_files as hub_files

pytestmark = HUB_DB

OURS, THEIRS, OTHER = png((0, 0, 0)), png((200, 40, 0)), png((0, 80, 0))


def embedded(raw: bytes, folder: str = LOGO_FOLDER) -> str:
    return page_images.embedded(f"{folder}{name_of(raw)}")


def look(html: str) -> tuple[str, str | None]:
    """The colour and the logo an A4 shows, if it shows one."""
    [title] = re.findall(r"\.doc-title \{[^}]*\bcolor: ([^;]+);", html)
    [total] = re.findall(r"\.summary \.grand td\.num \{ color: ([^;]+);", html)
    assert title == total
    logos = re.findall(r'<img class="logo" src="([^"]*)"', html)
    assert len(logos) <= 1
    return title, logos[0] if logos else None


def words(html: str) -> str:
    """What an A4 says, without its styles and its logo."""
    return re.sub(r'<style>.*?</style>|<img class="logo"[^>]*>', "", html, flags=re.S)


def business_logo(raw: bytes = OURS, ctx=None) -> None:
    run("base.business.logo_set", upload_of(raw), ctx or ctx_for("hub_owner"))


def template(name: str, color: str, logo: bytes | None = None, *, is_default: bool = False, ctx=None):
    made = run("invoice.template.create", {"name": name, "color": color, "is_default": is_default}, ctx)
    if logo is not None:
        set_logo(made, logo, ctx)
    return made


@pytest.fixture
def renovations(hub_files):
    """The template used for new documents, with a logo of its own."""
    return template("Reformas", "#aa3300", THEIRS, is_default=True)


RENOVATIONS = ("#aa3300", THEIRS)
UPKEEP = ("#006644", OTHER)
STANDARD = (DOCUMENT_COLOR, OURS)


def shows(html: str, expected: tuple[str, bytes], folder: str = LOGO_FOLDER) -> None:
    color, logo = expected
    assert look(html) == (color, embedded(logo, folder))


def page_of(invoice) -> str:
    return run("invoice.invoice.page", {"invoice_id": str(invoice.id)}).html


def page_of_quote(quote) -> str:
    return run("invoice.quote.page", {"quote_id": str(quote.id)}).html


# Every door the A4 comes out of


def queued_for_the_system_printer(invoice, monkeypatch) -> str:
    run("printing.printer.create", {"name": "Office", "kind": "system", "usage": "receipt"})
    run("invoice.invoice.print", {"invoice_id": str(invoice.id)})
    return PrintJob.objects.get().html


def downloaded(invoice, monkeypatch) -> str:
    return printed_from(monkeypatch, lambda: run("invoice.invoice.pdf", {"invoice_id": str(invoice.id)}))


def sent(invoice, monkeypatch) -> str:
    """What the email attaches and the fiscal archive keeps."""
    return printed_from(monkeypatch, lambda: printed(system_context(A), stored(invoice)))


def read(invoice, monkeypatch) -> str:
    return run("invoice.invoice.document", {"number": invoice.number}).html


def framed(invoice, monkeypatch) -> str:
    return page_of(invoice)


@pytest.mark.parametrize("door", [read, framed, downloaded, sent, queued_for_the_system_printer])
def test_an_invoices_a4_shows_its_templates_logo_and_colour(issuer, renovations, monkeypatch, door):
    upkeep = template("Mantenimiento", *UPKEEP)
    invoice = manual(template_id=str(upkeep.id))

    shows(door(invoice, monkeypatch), UPKEEP)


@pytest.mark.parametrize("state", [None, "mark_sent", "accept"])
def test_a_quotes_a4_shows_its_templates_logo_and_colour(renovations, monkeypatch, state):
    quote = make_quote()
    if state:
        decide(state, quote)

    shows(page_of_quote(quote), RENOVATIONS)
    shows(printed_from(monkeypatch, lambda: run("invoice.quote.pdf", {"number": quote.number})), RENOVATIONS)


def test_an_invoice_of_the_platform_shows_the_look_of_its_business(renovations, platform_hub):
    issue()

    shows(run("invoice.invoice.platform_document", {"id": BODY["id"]}, system()).html, RENOVATIONS)


def test_the_assistant_reads_the_whole_a4_without_its_logo(issuer, renovations):
    """A logo is longer than everything else the model hears of an answer."""
    buffer = io.BytesIO()
    PILImage.effect_noise((700, 700), 90).convert("RGB").save(buffer, "PNG")
    set_logo(renovations, buffer.getvalue())
    invoice = manual()
    assert len(read(invoice, None)) > 2 * MAX_RESULT_CHARS

    outcome = assistant.tools.run(ctx_for(), get("invoice.invoice.document"), json.dumps({"number": invoice.number}))

    told = json.loads(outcome.content)["html"]
    assert "data:image" not in told
    assert "€12.10" in told and told.rstrip().endswith("</html>")


# Which look it takes


def test_without_any_template_it_shows_the_businesss_logo_and_the_documents_colour(issuer, hub_files):
    business_logo()

    for html in (page_of(manual()), page_of_quote(make_quote())):
        shows(html, STANDARD, "logo/")


def test_without_any_template_nor_logo_it_is_as_before(issuer, hub_files):
    for html in (page_of(manual()), page_of_quote(make_quote())):
        assert look(html) == (DOCUMENT_COLOR, None)


def test_a_template_without_a_logo_of_its_own_shows_the_businesss(issuer, hub_files):
    business_logo()
    template("Reformas", "#aa3300", is_default=True)

    for html in (page_of(manual()), page_of_quote(make_quote())):
        shows(html, ("#aa3300", OURS), "logo/")


def test_a_document_without_a_template_takes_the_look_of_the_one_for_new_documents(issuer, hub_files):
    """Also one made before the business had any."""
    business_logo()
    invoice, quote = manual(), make_quote()
    template("Mantenimiento", *UPKEEP)
    for html in (page_of(invoice), page_of_quote(quote)):
        shows(html, STANDARD, "logo/")

    template("Reformas", "#aa3300", THEIRS, is_default=True)

    assert Invoice.objects.get().template_id is None and Quote.objects.get().template_id is None
    for html in (page_of(invoice), page_of_quote(quote)):
        shows(html, RENOVATIONS)


def test_the_documents_of_a_deleted_template_take_the_look_of_the_one_for_new_documents(issuer, renovations):
    business_logo()
    upkeep = template("Mantenimiento", *UPKEEP)
    invoice, quote = manual(template_id=str(upkeep.id)), make_quote(template_id=str(upkeep.id))

    run("invoice.template.delete", {"template_id": str(upkeep.id)})
    for html in (page_of(invoice), page_of_quote(quote)):
        shows(html, RENOVATIONS)

    run("invoice.template.delete", {"template_id": str(renovations.id)})
    for html in (page_of(invoice), page_of_quote(quote)):
        shows(html, STANDARD, "logo/")


def test_the_documents_of_a_sale_and_the_ones_that_correct_them_take_the_look_of_the_one_for_new_documents(
    issuer, renovations, charge, product
):
    product()
    charge("look-ticket")
    ticket = deliver("sale.sale.completed").invoice
    substitute = run("invoice.invoice.substitute", {"number": ticket.number, **RECIPIENT}).invoice
    upkeep = template("Mantenimiento", *UPKEEP)
    original = manual(template_id=str(upkeep.id))
    rectifying = run("invoice.invoice.rectify", {"number": original.number, "reason": "Wrong price"}).invoice

    for document in (ticket, substitute, rectifying):
        shows(page_of(document), RENOVATIONS)
    shows(page_of(original), UPKEEP)


def test_one_business_never_shows_another_s_look(issuer, hub_files, hub_b):
    with use_hub(hub_b):
        owner = ctx_for("hub_owner", scope=B)
        business_logo(THEIRS, owner)
        template("Reformas", "#aa3300", OTHER, is_default=True, ctx=owner)

    for html in (page_of(manual()), page_of_quote(make_quote())):
        assert look(html) == (DOCUMENT_COLOR, None)


# What it says


def test_an_issued_invoice_printed_again_has_todays_look_and_says_the_same(issuer, renovations):
    invoice = manual()
    before, row = page_of(invoice), Invoice.objects.values().get()

    run("invoice.template.update", {"template_id": str(renovations.id), "color": "#006644"})
    set_logo(renovations, OTHER)

    after = page_of(invoice)
    shows(before, RENOVATIONS)
    shows(after, UPKEEP)
    assert words(after) == words(before)
    assert Invoice.objects.values().get() == row


@pytest.mark.parametrize("broken", ["missing", "not an image"])
def test_a_logo_that_cannot_be_read_is_left_out_and_the_document_is_still_made(issuer, renovations, hub_files, caplog, broken):
    business_logo()
    key = f"{hub_prefix(hub_id(A))}/{LOGO_FOLDER}{name_of(THEIRS)}"
    hub_files.delete(key)
    if broken != "missing":
        storages["hub_files"].save(key, io.BytesIO(b"not an image"))
    invoice = manual()

    assert look(page_of(invoice)) == ("#aa3300", None)
    assert key in caplog.text
    out = run("invoice.invoice.pdf", {"invoice_id": str(invoice.id)})
    assert base64.b64decode(out.content_base64).startswith(b"%PDF-")


# On paper


def drawn(size: tuple[int, int]) -> bytes:
    buffer = io.BytesIO()
    PILImage.new("RGB", size, (200, 40, 0)).save(buffer, "PNG")
    return buffer.getvalue()


SHAPES = {"wide": (1800, 200), "square": (900, 900), "very tall": (120, 1800), "small": (60, 20)}
KINDS = ("invoice", "quote", "rectifying")
#: A millimetre, in points.
MM = 72 / 25.4


def a4(kind: str):
    if kind == "quote":
        return run("invoice.quote.pdf", {"number": make_quote().number})
    invoice = manual()
    if kind == "rectifying":
        invoice = run("invoice.invoice.rectify", {"number": invoice.number, "reason": "Wrong price"}).invoice
    return run("invoice.invoice.pdf", {"invoice_id": str(invoice.id)})


@pytest.mark.parametrize("kind", KINDS)
@pytest.mark.parametrize("shape", SHAPES)
def test_the_logo_is_on_the_paper_whole_in_its_shape_and_over_nothing(issuer, hub_files, shape, kind):
    template("Reformas", "#aa3300", drawn(SHAPES[shape]), is_default=True)

    out = a4(kind)

    [logo], others = placed(out)
    left, bottom, right, top = logo
    width, height = right - left, top - bottom
    assert MARGIN - 1 <= left and right <= A4[0] - MARGIN + 1 and top <= A4[1] - MARGIN + 1
    assert width / height == pytest.approx(SHAPES[shape][0] / SHAPES[shape][1], rel=0.05)
    assert width <= 60 * MM + 1 and height <= 22 * MM + 1
    assert [box for box in others if overlap(box, logo)] == []
    assert out_of_the_margins(out) == []
