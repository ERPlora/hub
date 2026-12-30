"""What layer 1 of the assistant's QA does not say of Invoicing: how many tools it offers, what an employee and a
manager are never offered, that the owner's requests of the real-model QA, in the owner's own words, are offered their
existing operation, that the Hub reads a «pagada» invoice as a paid one, and that each tool's asks, not only its name,
bring what a person says in words of their own.

Every ask of every tool of invoice bringing its tool among the first ten, role by role, in both languages, is
``base/tests/test_assistant_asks.py``'s (invoice is listed in ``LIVE_ASSISTANT_ASKS_REQUIRED``), as ``live.E020`` over
the asks and the guard that no ask copies a probe of layer 2. That a write's description never sends the model to
answer in the chat before its card is ``tests/test_guardrails_assistant.py``'s, for every app of the Hub.
"""

import json
from pathlib import Path

import pytest
from django.apps import apps
from django.conf import settings
from live import assistant as shared
from live.operations import AI, registry

from apps.invoice.tests.conftest import HUB_DB, in_hubs
from base import assistant
from base.models import Membership
from base.tests.test_assistant_asks import assert_its_words_name, assert_offered_with_room
from base.tests.test_assistant_asks import assert_reported_are_owner_probes, offered_place, offered_to, without_its_asks
from base.tests.test_assistant_asks import english_words_test, own_words_test, said_in_spanish_too_test

#: Invoicing's assistant tools: its reads (invoices, their A4 page, its PDF, its emails, the PDF each one carried and
#: what a sale or a refund has, a manual line's rate, the rectification it would issue, the issuer, the numbering and its
#: series) and its writes (issue by hand or from a sale, replace a ticket, mark paid, print, email, rectify by hand, from
#: a refund or from a void, the issuer, the payment details and the series). What only the platform does (the hub of ERPlora's own invoices, the issuer from the account) is
#: ``INTERNAL``.
TOOLS = {
    "invoice.invoice.list",
    "invoice.invoice.export",
    "invoice.invoice.revenue",
    "invoice.invoice.revenue_breakdown",
    "invoice.invoice.get",
    "invoice.invoice.document",
    "invoice.invoice.pdf",
    "invoice.invoice.by_source",
    "invoice.invoice.line_defaults",
    "invoice.catalog_item.search",
    "invoice.invoice.rectification_preview",
    "invoice.refund.get",
    "invoice.issuer.get",
    "invoice.numbering.allocations",
    "invoice.numbering.gaps",
    "invoice.numbering.status",
    "invoice.series.list",
    "invoice.series.get",
    "invoice.series.peek_next",
    "invoice.invoice.create",
    "invoice.invoice.create_from_sale",
    "invoice.invoice.substitute",
    "invoice.invoice.mark_paid",
    "invoice.invoice.print",
    "invoice.email.send",
    "invoice.email.list",
    "invoice.email.copy",
    "invoice.invoice.rectify",
    "invoice.invoice.rectify_from_refund",
    "invoice.invoice.rectify_from_void",
    "invoice.issuer.update",
    "invoice.payment_details.update",
    "invoice.series.create",
    "invoice.series.update",
    "invoice.quote.list",
    "invoice.quote.get",
    "invoice.quote.create",
    "invoice.quote.update",
    "invoice.quote.accept",
    "invoice.quote.reject",
    "invoice.quote.mark_sent",
    "invoice.quote.convert",
    "invoice.quote.pdf",
    "invoice.quote_email.send",
    "invoice.quote_email.list",
    "invoice.quote_email.copy",
    "invoice.quote_numbering.get",
    "invoice.quote_numbering.update",
    "invoice.template.list",
    "invoice.template.get",
    "invoice.template.create",
    "invoice.template.update",
    "invoice.template.delete",
}
#: What rectifies an invoice, decides how the documents are numbered and who issues them, or downloads everyone's
#: (``invoice.rectify_invoice``, ``invoice.manage_series``, ``invoice.manage_issuer``, ``invoice.view_all_invoices``;
#: WORKBOOK «Quién puede qué»), none of them a write a manager approves: an employee's assistant is never offered them,
#: as the screens give an employee no «Rectificar», no series, no issuer nor payment details and no «Descargar en Excel».
#: The quotes' numbering and the templates of quotes and invoices are kept by who keeps the series, too.
NOT_THE_EMPLOYEES = {
    "invoice.quote_numbering.update",
    "invoice.template.create",
    "invoice.template.update",
    "invoice.template.delete",
    "invoice.invoice.export",
    "invoice.invoice.revenue",
    "invoice.invoice.revenue_breakdown",
    "invoice.invoice.rectification_preview",
    "invoice.invoice.rectify",
    "invoice.invoice.rectify_from_refund",
    "invoice.invoice.rectify_from_void",
    "invoice.issuer.update",
    "invoice.payment_details.update",
    "invoice.series.create",
    "invoice.series.update",
}
#: The issuer and the payment details are set by who runs the business and an administrator only
#: (``invoice.manage_issuer``).
NOT_THE_MANAGERS = {"invoice.issuer.update", "invoice.payment_details.update"}

#: The owner's requests of the real-model QA (``tests/e2e/qa/probes/owner-es-invoice-2026-11-08.json``) as they were
#: said, and nothing of the tools' ``asks``: before Invoicing said its asks, marking an invoice paid and replacing a
#: ticket were not among the tools a turn offers (``MAX_TOOLS``), so the model found the invoice and said it could not
#: mark it, and the rectification was offered fifth, behind its preview.
REPORTED = [
    (
        "invoice.invoice.mark_paid",
        "marca como cobrada la factura de Cliente Factura QA, sin tocar caja ni cambiar importes",
    ),
    (
        "invoice.invoice.rectify",
        "rectifica la factura de Cliente Factura QA con una R1 porque el precio estaba equivocado",
    ),
    (
        "invoice.invoice.substitute",
        "convierte el tique de la venta 20261109-0001 en factura completa para Ana QA, con NIF 12345678Z y Calle "
        "Mayor 1",
    ),
]
#: How far down the tools a turn offers the reported requests bring theirs: among the first eight, the three
#: ``ALWAYS`` in front, so the model sees the write it was asked for near the top and calls it.
NEAR_THE_TOP = 8
#: The reported requests, each with its tool: the owner's words («marca como cobrada la FACT-2026-000001», «rectifícala
#: con una R1») and the two QA probes that reported them. In «sin tocar caja ni cambiar importes» live reads the
#: «cambiar» after «ni» as not asked, as the infinitive right after «sin», so marking the invoice paid is no longer
#: behind the writes that change something (12th before, 5th since).
THE_ISSUES = [
    pytest.param("invoice.invoice.mark_paid", "marca como cobrada la FACT-2026-000001", id="mark_paid-said"),
    pytest.param("invoice.invoice.rectify", "rectifícala con una R1", id="rectify-said"),
    pytest.param(*REPORTED[0], id="mark_paid-probe"),
    pytest.param(*REPORTED[1], id="rectify-probe"),
]
WITH_A_TEMPLATE = [
    ("es", "invoice.quote.create", "hazle un presupuesto a Bodas Mar con el modelo Obras: 10 horas a 40 €"),
    ("en", "invoice.quote.create", "make a quote for Bodas Mar with the Works template: 10 hours at 40 €"),
    ("es", "invoice.quote.update", "pon el presupuesto PRE-2026-000007 con el modelo Obras"),
    ("en", "invoice.quote.update", "use the Works template on quote PRE-2026-000007"),
    ("es", "invoice.invoice.create", "hazle una factura a Bodas Mar con el modelo Obras: 10 horas a 40 €"),
    ("en", "invoice.invoice.create", "make an invoice for Bodas Mar with the Works template: 10 hours at 40 €"),
]
#: Every probe of layer 2 of Invoicing, the owner's real phrases of the QA: the three above and the ones the model got
#: right, some of them 22nd to 40th before Invoicing said its asks.
PROBES = [
    probe
    for path in sorted((Path(settings.BASE_DIR) / "tests" / "e2e" / "qa" / "probes").glob("*-es-invoice-*.json"))
    for probe in json.loads(path.read_text(encoding="utf-8"))["probes"]
]
ROLES = {"owner": Membership.Role.OWNER, "employee": Membership.Role.EMPLOYEE}

#: A paid invoice in Invoicing's own words (its ``assistant_synonyms``): «pagada» or «pagado», as «paid», and one marked
#: «como cobrada», by its phrases; «cobrar» and «cobro» alone stay a sale's charge (live's own group of a sale).
PAID = (
    "pagada", "pagadas", "pagado", "pagados", "paid", "como cobrada", "como cobradas", "como cobrado", "como cobrados",
)

#: What a person says in words of their own, neither an ask nor a probe of layer 2 (nor an ask with a word changed), one
#: per tool and language: it is their asks that bring each among the first ten (``assert_its_asks_bring``), so asks
#: that stop reading as people speak fail. None shares more than two stems with any one ask or probe of its tool, nor
#: half of its own. Language, tool, phrase.
OWN_WORDS = [
    ("es", "invoice.invoice.list", "busca lo que le hemos emitido a Talleres Mercedes"),
    ("en", "invoice.invoice.list", "anything still pending from Talleres Mercedes?"),
    ("es", "invoice.catalog_item.search", "el champú de siempre, ¿cómo entraría en lo de Talleres Mercedes?"),
    ("en", "invoice.catalog_item.search", "the hair dye and the shampoo for the Talleres Mercedes bill"),
    ("es", "invoice.invoice.export", "mándale a la asesoría un Excel con lo emitido en marzo"),
    ("en", "invoice.invoice.export", "my accountant needs a spreadsheet of the March billing"),
    ("es", "invoice.invoice.revenue", "¿qué cifra llevamos facturada en diciembre?"),
    ("en", "invoice.invoice.revenue", "what figure have we billed so far in December?"),
    ("es", "invoice.invoice.revenue_breakdown", "¿cuánta base llevamos a cada tipo de IVA?"),
    ("en", "invoice.invoice.revenue_breakdown", "how much taxable base do we have at each VAT rate?"),
    ("es", "invoice.invoice.get", "quiero ver por dentro la FACT-2025-000412"),
    ("en", "invoice.invoice.get", "read me FACT-2025-000412 from top to bottom"),
    ("es", "invoice.invoice.document", "¿cómo se ve en hoja lo que le dimos a Talleres Mercedes?"),
    ("en", "invoice.invoice.document", "how does the sheet we handed to Talleres Mercedes look?"),
    ("es", "invoice.invoice.pdf", "quiero guardar la de Talleres Mercedes"),
    ("en", "invoice.invoice.pdf", "let me save the Talleres Mercedes one and keep it"),
    ("es", "invoice.invoice.by_source", "lo que vendimos esta mañana en la 20261111-0007, ¿con qué papel quedó?"),
    ("en", "invoice.invoice.by_source", "this morning's 20261111-0007: which paper did it end up with?"),
    ("es", "invoice.invoice.line_defaults", "si meto a mano una línea de unas gafas, ¿qué porcentaje le sale?"),
    ("en", "invoice.invoice.line_defaults", "typing glasses in manually, what percentage would you put on them?"),
    (
        "es",
        "invoice.invoice.rectification_preview",
        "quiero ver antes cómo quedaría lo de Talleres Mercedes si lo corrijo",
    ),
    (
        "en",
        "invoice.invoice.rectification_preview",
        "before I fix the Talleres Mercedes one, what would come out of it, without issuing anything?",
    ),
    ("es", "invoice.refund.get", "del reintegro de ayer a Mercedes, ¿qué número le salió?"),
    ("en", "invoice.refund.get", "Mercedes was reimbursed yesterday: which number did her rectifying one get?"),
    ("es", "invoice.issuer.get", "¿qué CIF y domicilio figuran como nuestros en lo que emitimos?"),
    ("en", "invoice.issuer.get", "whose name and tax number head our documents?"),
    ("es", "invoice.numbering.allocations", "¿a qué se le dio el 000123 en el libro?"),
    ("en", "invoice.numbering.allocations", "who got 000123, according to the ledger?"),
    ("es", "invoice.numbering.gaps", "¿nos hemos saltado alguno al numerar?"),
    ("en", "invoice.numbering.gaps", "was any number skipped somewhere along the way?"),
    ("es", "invoice.numbering.status", "¿podemos empezar a emitir en 2027 o falta preparar algo?"),
    ("en", "invoice.numbering.status", "come January, are all our numbers ready to roll?"),
    ("es", "invoice.series.list", "¿con qué prefijos y letras numeramos este año cada cosa que emitimos?"),
    ("en", "invoice.series.list", "what letters go in front of each number we hand out this year?"),
    ("es", "invoice.series.get", "quiero el detalle de la FACT de este año, sin tocar nada"),
    ("en", "invoice.series.get", "tell me the details of this year's FACT, without touching anything"),
    ("es", "invoice.series.peek_next", "sin gastarlo todavía, ¿qué número va después en la FACT?"),
    ("en", "invoice.series.peek_next", "without spending it yet, which one follows in FACT?"),
    (
        "es",
        "invoice.invoice.create",
        "a Talleres Mercedes le debemos una por la reparación de ayer: hazla a mano, 120 €",
    ),
    ("en", "invoice.invoice.create", "bill Talleres Mercedes by hand for yesterday's repair, 120 €"),
    (
        "es",
        "invoice.invoice.create_from_sale",
        "la de esta mañana, la 20261111-0007, se quedó sin documento: genéralo ya",
    ),
    ("en", "invoice.invoice.create_from_sale", "this morning's one never got its paper: issue it now"),
    ("es", "invoice.invoice.substitute", "ese tique de ayer pásalo a nombre de Talleres Mercedes"),
    ("en", "invoice.invoice.substitute", "the man from yesterday wants his simplified receipt as a full one"),
    ("es", "invoice.invoice.mark_paid", "Talleres Gómez ya nos ha abonado la FACT-2025-000412"),
    ("en", "invoice.invoice.mark_paid", "Talleres Gómez settled what they owed us yesterday"),
    ("es", "invoice.invoice.print", "saca en papel la FACT-2025-000412"),
    ("en", "invoice.invoice.print", "FACT-2025-000412 on paper for the binder, please"),
    ("es", "invoice.email.send", "hazle llegar a Talleres Mercedes la FACT-2025-000412 a su email"),
    ("en", "invoice.email.send", "Talleres Mercedes want theirs dropped into their inbox"),
    ("es", "invoice.email.list", "el correo de Talleres Mercedes, ¿ha fallado o les llegó?"),
    ("en", "invoice.email.list", "what we mailed Talleres Mercedes yesterday, did it bounce?"),
    ("es", "invoice.email.copy", "necesito el fichero que recibió Talleres Mercedes adjunto a su factura"),
    ("en", "invoice.email.copy", "I need the very file Talleres Mercedes received attached to their invoice"),
    ("es", "invoice.invoice.rectify", "la de Talleres Mercedes tiene un error en el importe: hazle su negativo"),
    ("en", "invoice.invoice.rectify", "the Talleres Mercedes one has the wrong amount: fix it with an R1"),
    (
        "es",
        "invoice.invoice.rectify_from_refund",
        "a lo que le devolvimos a Mercedes le falta el documento que lo resta",
    ),
    (
        "en",
        "invoice.invoice.rectify_from_refund",
        "what we gave back to Mercedes this morning still has no negative document",
    ),
    ("es", "invoice.invoice.rectify_from_void", "la 20261111-0003 la anulé y aún no tiene su negativo"),
    ("en", "invoice.invoice.rectify_from_void", "I voided this morning's one and it still has nothing to show for it"),
    ("es", "invoice.issuer.update", "ya no estamos en la calle de antes: el domicilio ahora es Avenida Castilla 8"),
    ("en", "invoice.issuer.update", "our company moved to Avenida Castilla 8: change where it is"),
    ("es", "invoice.payment_details.update", "que los clientes nos abonen con Bizum al 600 111 222 a partir de ahora"),
    ("en", "invoice.payment_details.update", "from now on we get paid through Bizum at 600 111 222"),
    ("es", "invoice.series.create", "para la feria de 2027 quiero una numeración propia, aparte de la normal"),
    ("en", "invoice.series.create", "we open at the airport next month: it needs a separate numbering"),
    ("es", "invoice.series.update", "renombra la de Obras como Reformas"),
    ("en", "invoice.series.update", "please rename the Obras one: Reformas suits it better"),
    ("es", "invoice.quote.list", "¿Reformas Lema todavía no nos ha contestado?"),
    ("en", "invoice.quote.list", "anything Reformas Lema hasn't answered yet?"),
    ("es", "invoice.quote.get", "dime qué pusimos en el presupuesto PRE-2026-000007"),
    ("en", "invoice.quote.get", "what's included in PRE-2025-000317?"),
    ("es", "invoice.quote.create", "prepárale a Talleres Mercedes un presupuesto de pintar la nave, 3 días a 300 €"),
    (
        "en",
        "invoice.quote.create",
        "write up an estimate for Talleres Mercedes: painting the warehouse, 24 hours of work at 25 €",
    ),
    ("es", "invoice.quote.update", "alarga un mes la validez del PRE-2026-000007"),
    ("en", "invoice.quote.update", "push the validity of PRE-2025-000317 to the end of January"),
    ("es", "invoice.quote.accept", "Talleres Mercedes nos ha dicho que sí al presupuesto PRE-2026-000007"),
    ("en", "invoice.quote.accept", "Talleres Mercedes agreed to the estimate"),
    ("es", "invoice.quote.reject", "Talleres Mercedes no quiere el presupuesto PRE-2026-000007, márcalo así"),
    ("en", "invoice.quote.reject", "Talleres Mercedes turned PRE-2025-000317 down"),
    ("es", "invoice.quote.mark_sent", "el PRE-2026-000007 ya se lo di en mano a Talleres Mercedes"),
    ("en", "invoice.quote.mark_sent", "I handed PRE-2025-000317 to Talleres Mercedes this morning"),
    ("es", "invoice.quote_numbering.get", "¿con qué número saldrá el siguiente presupuesto que hagamos?"),
    ("en", "invoice.quote_numbering.get", "what will our next estimate be called?"),
    ("es", "invoice.quote_numbering.update", "quiero que la numeración de los presupuestos lleve OFE delante"),
    ("en", "invoice.quote_numbering.update", "I want OFE at the beginning of every estimate"),
    ("es", "invoice.quote.convert", "Talleres Mercedes ya ha aceptado el PRE-2026-000007: hazle ya su factura"),
    ("en", "invoice.quote.convert", "Talleres Mercedes said yes to PRE-2025-000317, so bill it now"),
    ("es", "invoice.quote.pdf", "necesito el PRE-2026-000007 en un archivo PDF para imprimirlo"),
    ("en", "invoice.quote.pdf", "save PRE-2025-000317 as a PDF for me, I'll print it"),
    ("es", "invoice.quote_email.send", "hazle llegar a Talleres Mercedes el presupuesto PRE-2026-000007 a su email"),
    ("en", "invoice.quote_email.send", "Talleres Mercedes want their estimate dropped into their inbox"),
    ("es", "invoice.quote_email.list", "el PRE-2026-000007 que mandamos a Talleres Mercedes, ¿les llegó o falló?"),
    ("en", "invoice.quote_email.list", "did PRE-2025-000317 reach Talleres Mercedes or did it bounce?"),
    (
        "es",
        "invoice.quote_email.copy",
        "recupera el PDF del presupuesto PRE-2026-000007 tal cual se lo enviamos a Talleres Mercedes",
    ),
    ("en", "invoice.quote_email.copy", "get back the PDF of PRE-2025-000317 just as Talleres Mercedes received it"),
    ("es", "invoice.template.list", "¿cuántos modelos hay guardados para los documentos?"),
    ("en", "invoice.template.list", "which layouts are stored for the paperwork?"),
    ("es", "invoice.template.get", "enséñame lo que pone el modelo Obras al pie"),
    ("en", "invoice.template.get", "read me the footer of the Works layout"),
    ("es", "invoice.template.create", "guárdame como modelo nuevo uno llamado Obras"),
    ("en", "invoice.template.create", "I need one more layout for my paperwork, named Building"),
    ("es", "invoice.template.update", "el modelo Obras, que pase a llamarse Construcción"),
    ("en", "invoice.template.update", "change the name of the Works layout to Building"),
    ("es", "invoice.template.delete", "elimina el modelo Obras para siempre"),
    ("en", "invoice.template.delete", "the Works layout is no longer used, get rid of it"),
]


def test_invoice_offers_its_fifty_three_tools():
    """Invoicing's assistant tools (``AI``, never ``INTERNAL``): a silent drop of a tool fails."""
    tools = {name for name, op in registry.items() if op.app_label == "invoice" and assistant.tools.is_tool(op)}
    assert all(isinstance(registry[name].ai_spec(), AI) for name in tools)
    assert tools == TOOLS


@HUB_DB  # the catalogue is of the apps on in the business (base.activation) and of the person's role
def test_an_employee_is_never_offered_what_rectifies_numbers_or_names_who_issues(catalog_of):
    for role, lacked in (
        (Membership.Role.OWNER, set()),
        (Membership.Role.ADMIN, set()),
        (Membership.Role.MANAGER, NOT_THE_MANAGERS),
        (Membership.Role.EMPLOYEE, NOT_THE_EMPLOYEES),
    ):
        offered = {name for name in catalog_of(role, "es") if name.startswith("invoice.")}
        assert offered == TOOLS - lacked, role
    # Positive control: an employee marks an invoice paid and replaces a ticket (INVOICE-F05, INVOICE-F19).
    assert {"invoice.invoice.mark_paid", "invoice.invoice.substitute"} <= TOOLS - NOT_THE_EMPLOYEES


def test_the_reported_requests_are_the_probes_of_layer_2():
    assert_reported_are_owner_probes(REPORTED)
    assert {probe["tool"] for probe in PROBES} >= {name for name, _ in REPORTED}  # the probes below include them


@HUB_DB  # the catalogue is of the apps on in the business (base.activation)
@pytest.mark.parametrize(("name", "phrase"), REPORTED, ids=[name for name, _ in REPORTED])
def test_the_reported_invoice_request_offers_its_existing_operation(catalog_of, name, phrase):
    assert_offered_with_room(catalog_of(Membership.Role.OWNER, "es"), name, phrase)


@HUB_DB  # the catalogue is of the apps on in the business (base.activation)
@pytest.mark.parametrize(("name", "phrase"), THE_ISSUES)
def test_the_request_of_the_issue_offers_its_write_near_the_top(catalog_of, name, phrase):
    """The owner asks to mark an invoice paid or to rectify it, and the write is among the first eight a turn
    offers, so the model calls it and its card comes (INVOICE-F08, INVOICE-F19)."""
    assert_offered_with_room(catalog_of(Membership.Role.OWNER, "es"), name, phrase, room=NEAR_THE_TOP)


@HUB_DB  # the catalogue is of the apps on in the business (base.activation)
@pytest.mark.parametrize("role", [Membership.Role.OWNER, Membership.Role.EMPLOYEE])
@pytest.mark.parametrize(("language", "name", "phrase"), WITH_A_TEMPLATE)
def test_a_document_asked_for_with_a_template_offers_its_write_near_the_top(catalog_of, role, language, name, phrase):
    """Naming a template brings the write of the document too, not only the templates' own tools (INVOICE-F39)."""
    assert_offered_with_room(catalog_of(role, language), name, phrase, language, room=NEAR_THE_TOP)


@HUB_DB  # the catalogue is of the apps on in the business (base.activation)
@pytest.mark.parametrize("probe", PROBES, ids=[probe["id"] for probe in PROBES])
def test_every_probe_of_invoicing_offers_its_tool_without_being_one_of_its_asks(catalog_of, probe):
    """The owner's twenty-five phrases of layer 2, the ones the model answered right too: a tool of Invoicing that a
    new ask elsewhere pushes out of the first twenty fails here before the real-model QA sees it."""
    assert (probe["app"], probe["language"]) == ("invoice", "es")
    tools = catalog_of(ROLES[probe["role"]], "es")
    assert_offered_with_room(tools, probe["tool"], probe["phrase"])


@pytest.mark.parametrize("words", [words for words in PAID if words != "paid"])  # «paid» is its own stem already
def test_the_hub_reads_a_paid_invoice_as_paid(words):
    own_words = apps.get_app_config("invoice").assistant_synonyms
    phrase = f"la factura de Talleres Mercedes {words}"
    paid = shared.stem("paid")
    assert any(paid in concept for concept in shared.asked(["the invoice is paid"]).concepts)  # positive control
    assert any(paid in concept for concept in shared.asked([phrase], own_words).concepts), phrase
    assert not any(paid in concept for concept in shared.asked([phrase]).concepts), phrase


@pytest.mark.parametrize("phrase", ["cobra la mesa 4 en efectivo", "¿cuánto hemos cobrado hoy?", "el cobro de ayer"])
def test_a_charge_of_the_till_is_never_read_as_a_paid_invoice(phrase):
    """«cobrar» and «cobro» alone are a sale's charge (live's group of a sale): only «como cobrada» marks one paid."""
    sale = shared.stem("sale")
    concepts = shared.asked([phrase], assistant.relevance.synonyms()).concepts
    assert any(sale in concept for concept in concepts)  # positive control: it names a sale
    assert not any(shared.stem("paid") in concept for concept in concepts)


def without_the_paid_group():
    """The Hub's words (``base.assistant.relevance.synonyms``) without the group of a paid invoice."""
    every = assistant.relevance.synonyms()
    kept = tuple(group for group in every if not set(PAID) & set(group))
    assert len(kept) == len(every) - 1  # positive control: the group is there, and only one
    return kept


@HUB_DB  # the catalogue is of the apps on in the business (base.activation)
def test_an_invoice_said_paid_brings_marking_it_paid_by_the_hubs_words(catalog_of):
    """«marca como cobrada la FACT-2026-000001»: with the Hub's words of a paid invoice, marking it paid is among the
    first eight; without them, behind the reads and writes of the sale a «cobrada» names, it is not."""
    tools = catalog_of(Membership.Role.OWNER, "es")
    phrase = "marca como cobrada la FACT-2026-000001"
    offered = offered_to(tools, phrase)
    assert "invoice.invoice.mark_paid" in offered[:NEAR_THE_TOP], offered[:NEAR_THE_TOP]
    unnamed = offered_to(tools, phrase, synonyms=without_the_paid_group())
    assert "invoice.invoice.mark_paid" not in unnamed[:NEAR_THE_TOP], unnamed[:NEAR_THE_TOP]


#: The owner's English words above that call a quote what US English calls it, an «estimate».
SAID_AS_AN_ESTIMATE = [phrase for language, _, phrase in OWN_WORDS if language == "en" and "estimate" in phrase]


def test_the_hub_reads_an_estimate_as_a_quote():
    assert SAID_AS_AN_ESTIMATE  # positive control: the owner still says it
    assert_its_words_name("invoice", [(phrase, shared.stem("quote")) for phrase in SAID_AS_AN_ESTIMATE])


def without_the_estimate_group():
    """The Hub's words (``base.assistant.relevance.synonyms``) without the group of an estimate."""
    every = assistant.relevance.synonyms()
    kept = tuple(group for group in every if "estimate" not in group)
    assert len(kept) == len(every) - 1  # positive control: the group is there, and only one
    return kept


#: The apps whose names say «inbox»: WhatsApp's and the email's.
INBOXES = {"whatsapp_inbox", "email_inbox"}


@HUB_DB  # the catalogue is of the apps on in the business (base.activation)
def test_an_inbox_said_beside_an_estimate_brings_no_inbox_tool_before_emailing_the_quote(catalog_of):
    """Read as a quote, the estimate is the thing the phrase names, so «inbox», a word of both inboxes' names, only
    breaks ties among their tools: none comes before emailing the quote. Read as nothing, the phrase names no thing of
    the catalogue and every tool of both inboxes takes «inbox», its app's name, for its own (positive control)."""
    tools = catalog_of(Membership.Role.OWNER, "en")
    phrase, tool = "Talleres Mercedes want their estimate dropped into their inbox", "invoice.quote_email.send"

    def inboxes_first(offered: list[str]) -> list[str]:
        place = offered.index(tool) if tool in offered else len(offered)
        return [name for name in offered[:place] if name.split(".")[0] in INBOXES]

    assert inboxes_first(offered_to(tools, phrase, "en")) == []
    assert inboxes_first(offered_to(tools, phrase, "en", synonyms=without_the_estimate_group()))  # positive control


def test_each_tool_of_invoicing_has_its_own_words_in_each_language():
    """One phrase per tool and language: only the asks of the language a phrase is said in bring it, so a tool with
    words of its own in one language only leaves its asks in the other unmeasured."""
    assert sorted((name, language) for language, name, _ in OWN_WORDS) == sorted(
        (name, language) for name in TOOLS for language in ("en", "es")
    )


test_a_request_in_the_persons_own_words_reaches_its_tool_by_its_asks = in_hubs(
    own_words_test(OWN_WORDS, ids=[f"{name}-{language}" for language, name, _ in OWN_WORDS])
)


#: A given month or year (INVOICE-F46) in the owner's own words, neither an ask nor a probe of layer 2: the revenue's
#: asks that name a month and a year bring it, and without them it is not offered.
GIVEN_PERIOD_WORDS = [
    ("es", "invoice.invoice.revenue", "¿qué facturación tuvimos el pasado octubre?"),
    ("es", "invoice.invoice.revenue", "dime lo facturado el año anterior"),
    ("en", "invoice.invoice.revenue", "what was our billing for last October?"),
]
test_a_given_month_or_year_in_the_persons_own_words_reaches_the_revenue_by_its_asks = in_hubs(
    own_words_test(GIVEN_PERIOD_WORDS, ids=["october-es", "last-year-es", "october-en"])
)


#: What the owner says in English in words of their own for the three tools of Invoicing whose English words above
#: their English asks do not lift (the Spanish asks say the same), neither an ask nor a probe of layer 2: here they
#: do (``assert_its_asks_lift``).
OWN_WORDS_EN = [
    ("invoice.invoice.get", "who's FACT-2025-000412 made out to?"),
    ("invoice.invoice.line_defaults", "if I type glasses by hand, which rate do they get today?"),
    ("invoice.series.peek_next", "which comes after in FACT, without using it?"),
]
test_a_request_in_english_is_lifted_by_its_english_asks = in_hubs(english_words_test(OWN_WORDS_EN))
#: The tools whose English asks say nothing their Spanish asks or description do not: no English phrase depends
#: on them, so what sees them change is that they keep saying nothing else.
SAID_IN_SPANISH_TOO = ["invoice.invoice.print", "invoice.series.update"]
test_the_english_asks_that_say_nothing_new_keep_saying_nothing_new = said_in_spanish_too_test(SAID_IN_SPANISH_TOO)


#: The tools of Sales whose asks speak of an invoice, by language: printing a sale's copy and what a sale issues by
#: default. Said as «she wants a copy of the invoice» and «quiero que salga factura por defecto» they tied with the
#: thirteen ``invoice.invoice.*`` and lost by name (invoice < sale): ninth and seventh, places the ten of
#: ``base/tests/test_assistant_asks.py`` still allow, so nothing else sees them go back.
SALES_OF_AN_INVOICE = [("en", "sale.sale.print", "invoice"), ("es", "sale.settings.update", "factura")]


@HUB_DB  # the catalogue is of the apps on in the business (base.activation)
@pytest.mark.parametrize(("language", "name", "word"), SALES_OF_AN_INVOICE, ids=[n for _, n, _ in SALES_OF_AN_INVOICE])
def test_invoicings_asks_take_no_place_from_the_asks_of_sales_that_speak_of_an_invoice(
    catalog_of, language, name, word
):
    """An ask of Sales that says «factura» or «invoice» brings its tool to the very place it has without the asks of
    Invoicing: the words of the twenty-five tools here push no request of the till down."""
    tools = catalog_of(Membership.Role.OWNER, language)
    unasked = tools
    for tool in TOOLS:
        unasked = without_its_asks(unasked, tool)
    asks = [ask for ask in shared.asks_of(tools[name])[language] if word in ask]
    assert asks  # positive control: Sales still speaks of an invoice there
    places = {
        ask: (offered_place(tools, name, ask, language), offered_place(unasked, name, ask, language)) for ask in asks
    }
    assert {ask: place for ask, place in places.items() if place[0] is None or place[0] != place[1]} == {}
