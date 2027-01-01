"""The signed authorisation (VERIFACTU-F05, F06): as the account tells it, and its model to sign
(``verifactu.representation.model``)."""

import base64
import datetime as dt

from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import OperationError
from live.operations import operation

from apps.verifactu import erplora_route, representation
from apps.verifactu.models.audit import Event
from apps.verifactu.models.config import Config
from apps.verifactu.schemas.authorisation import RepresentationModelOut
from apps.verifactu.schemas.fields import NoInput
from base import outbound

from .route import issuer_model_details

CONFIGURE = "verifactu.configure"
SAAS_UNREACHABLE = _(
    "ERPlora could not handle this right now. Try again in a few minutes."
)
MODEL_FILENAME = "anexo-i-otorgamiento-representacion-erplora.pdf"
#: The audit trail's lines about the authorisation (``Event.message_key``) and the state each one tells.
REPRESENTATION_STEPS = {
    "representation_submitted": Config.Representation.SUBMITTED,
    "representation_under_review": Config.Representation.SUBMITTED,
    "representation_approved": Config.Representation.APPROVED,
    "representation_returned": Config.Representation.RETURNED,
    "representation_revoked": Config.Representation.REVOKED,
    "representation_none": Config.Representation.NONE,
}
REPRESENTATION_HISTORY_SHOWN = 20


def _instant(value, default: dt.datetime) -> dt.datetime:
    try:
        return dt.datetime.fromisoformat(value) if isinstance(value, str) else default
    except ValueError:
        return default


def representation_out(config: Config, issuer_nif: str) -> dict:
    """The authorisation as the account says it, plus what this Hub sent and the steps it has been told."""
    steps = Event.objects.filter(message_key__in=REPRESENTATION_STEPS).order_by(
        "-created_at", "-id"
    )
    sent = steps.filter(message_key="representation_submitted")
    # Two sent at once may be kept in the other order: the last one is the one ERPlora numbered last.
    last = sent.order_by("-params__version").first()
    # The account may tell that one is under review before what was sent is kept: it is the same step.
    steps = steps.exclude(
        message_key="representation_under_review",
        params__at__in=list(sent.values_list("params__submitted_at", flat=True)),
    )
    submission = None
    if last is not None:
        submission = {
            "version": last.params.get("version"),
            "submitted_at": _instant(last.params.get("submitted_at"), last.created_at),
            "document_type": last.params.get("document_type"),
            "documents": last.params.get("documents", []),
        }
    return {
        "status": config.representation_status,
        "updated_at": config.representation_updated_at,
        "reason": config.representation_reason,
        "linked": config.hub_id is not None,
        "company": representation.is_legal_person_nif(issuer_nif),
        "submission": submission,
        "history": [
            {
                "status": REPRESENTATION_STEPS[step.message_key],
                "at": _instant(step.params.get("at"), step.created_at),
                "version": step.params.get("version"),
                "reason": step.params.get("note", ""),
            }
            for step in steps[:REPRESENTATION_HISTORY_SHOWN]
        ],
    }


def saas_unreachable() -> OperationError:
    return OperationError(str(SAAS_UNREACHABLE), code="verifactu.saas_unreachable", status=503)


@operation(
    "verifactu.representation.model",
    kind="query",
    permission=CONFIGURE,
    input=NoInput,
    output=RepresentationModelOut,
    ai={
        "description": "The official model of the representation authorisation (Anexo I of the AEAT's Convenio "
        "17) for ERPlora to file on the business's behalf, with its legal name, tax ID and address from Invoicing "
        "already written in: a PDF the business signs by hand, or with AutoFirma, then attaches with a copy of the "
        "signer's identity document on VeriFactu › Configuration, in the tab where ERPlora files for the business, "
        "and sends it for review; a person at ERPlora reviews it. Only on a server where ERPlora files on behalf of "
        "businesses: there the Home's step to set up VeriFactu (base.setup.status) offers signing it and "
        "verifactu.config.get says erplora_route_available. Where that step asks only for the business "
        "certificate, ERPlora does not file on behalf of businesses for now: that is the answer, the business files "
        "with its own certificate (VeriFactu › Configuration, in the tab of its own certificate), and the "
        "authorisation is not offered.",
        "asks": {
            "en": (
                "download the representation form filled in with our details",
                "give me the Anexo I to sign for ERPlora",
            ),
            "es": (
                "descarga el modelo de apoderamiento para ERPlora relleno",
                "dame el Anexo I con nuestros datos para firmarlo",
            ),
        },
    },
    # erplora.com prepares the model: no transaction holds the business's database meanwhile.
    database=False,
)
def representation_model(ctx: OperationContext, data: NoInput) -> RepresentationModelOut:
    """Gives the official model of the representation authorisation (Anexo I of the AEAT's Convenio 17) as a PDF, with
    Invoicing's issuer already written in.

    The business signs it, by hand or with AutoFirma, and sends it with verifactu.representation.submit. It is
    refused on a server where ERPlora does not file on behalf of businesses (verifactu.config.get says so in
    erplora_route_available)."""
    taxpayer = outbound.apart(_taxpayer, ctx)
    try:
        content = representation.model_pdf(taxpayer)
    except representation.SaasUnreachable:
        raise saas_unreachable() from None
    return RepresentationModelOut(
        filename=MODEL_FILENAME,
        content_type="application/pdf",
        content_base64=base64.b64encode(content).decode("ascii"),
    )


def _taxpayer(ctx: OperationContext) -> dict[str, str]:
    erplora_route.refuse_unavailable(ctx.scope)
    return issuer_model_details()
