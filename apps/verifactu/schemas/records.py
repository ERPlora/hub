"""The records of VeriFactu: their rows, the record with everything, and what creates, corrects, cancels, sends and
reconciles one."""

import datetime as dt
from typing import Literal
from uuid import UUID

from django.utils.translation import gettext_lazy as _
from django.utils.translation import gettext_noop
from ninja import Field, Schema
from pydantic import ConfigDict, model_validator

from apps.verifactu import card_names
from apps.verifactu.schemas.events import EventOut
from apps.verifactu.schemas.fields import (
    CENTS,
    D_SEALED_AT,
    D_STATUS,
    EXAMPLE_INVOICE_ID,
    EXAMPLE_INVOICE_NUMBER,
    EXAMPLE_RECORD_ID,
    SEARCH,
    CorrectionStatusCode,
    Direction,
    EnvironmentCode,
    InvoiceTypeCode,
    OptionalText,
    PageIn,
    RecordRefIn,
    StatusCode,
    TypeCode,
    WaitOut,
    _text,
)


WHICH_INVOICE = _("Say which invoice: its id or its number.")


class InvoiceRefOut(Schema):
    issuer_nif: str = Field(description="Its issuer's tax ID.")
    number: str = Field(description="Its number.")
    issue_date: dt.date = Field(description="Its issue date.")


class RecordRowOut(Schema):
    id: UUID = Field(description="Id of the record.")
    sequence: int = Field(description="Its number in its chain.")
    record_type: TypeCode = Field(
        description="alta (registration) or anulacion (cancellation)."
    )
    invoice_id: UUID = Field(description="Id of its invoice.")
    invoice_number: str = Field(description="Number of its invoice.")
    issue_date: dt.date = Field(description="Issue date of its invoice (YYYY-MM-DD).")
    invoice_type: str = Field(
        description="F1 (invoice), F2 (simplified invoice or ticket), F3 (invoice replacing tickets) or R1–R5 "
        "(rectifying); empty in a cancellation."
    )
    issuer_name: str = Field(description="Issuer's legal name.")
    issuer_nif: str = Field(description="Issuer's tax ID.")
    total_amount: int | None = Field(
        description=f"Total {CENTS}, taxes included (none in a cancellation).", json_schema_extra={"money": True}
    )
    environment: EnvironmentCode = Field(
        description="testing or production: the AEAT it goes to."
    )
    status: StatusCode = Field(description=D_STATUS)
    correction: bool = Field(description="Whether it is a correction (subsanación).")
    correction_status: CorrectionStatusCode = Field(
        description="A registration the AEAT rejected or accepted with errors: pending (not corrected yet) or corrected "
        "(a newer record corrects it: corrected_by_id); not_applicable for every other record."
    )
    corrected_by_id: UUID | None = Field(
        description="The record that corrects this one (its subsanación); none while it is not corrected."
    )
    qr_url: str = Field(description="The AEAT's verification link (its QR).")
    created_at: dt.datetime = Field(description=D_SEALED_AT)


class RecordOut(RecordRowOut):
    operation_date: dt.date | None = Field(
        description="Operation date (YYYY-MM-DD) when it is not the issue date."
    )
    rectification_kind: str = Field(
        description="I (by differences) or S in a rectifying invoice."
    )
    rectified: list[InvoiceRefOut] = Field(
        description="Invoices it rectifies: issuer_nif, number, issue_date."
    )
    substituted: list[InvoiceRefOut] = Field(
        description="Tickets it replaces: issuer_nif, number, issue_date."
    )
    description: str = Field(description="DescripcionOperacion.")
    recipient_name: str = Field(description="Customer's name.")
    recipient_tax_id: str = Field(description="Customer's tax ID.")
    recipient_country: str = Field(description="Customer's country (ISO 3166-1).")
    base_amount: int | None = Field(
        description=f"Taxable base {CENTS}, before taxes.", json_schema_extra={"money": True}
    )
    tax_amount: int | None = Field(description=f"Tax {CENTS}.", json_schema_extra={"money": True})
    previous_rejection: str = Field(
        description="RechazoPrevio: X when the AEAT holds no registration of the invoice, S when it holds one and "
        "a later correction was rejected (or an earlier cancellation), N for the usual correction; empty otherwise."
    )
    corrects_id: UUID | None = Field(description="The record this correction corrects.")
    cancels_id: UUID | None = Field(
        description="The registration this cancellation cancels."
    )
    previous_fingerprint: str = Field(
        description="The previous record's fingerprint (empty: first of the chain)."
    )
    previous_number: str = Field(description="The previous record's invoice number.")
    generated_at: str = Field(
        description="FechaHoraHusoGenRegistro, as it entered the fingerprint."
    )
    fingerprint: str = Field(description="Its SHA-256 fingerprint.")
    qr_svg: str = Field(description="The QR as an SVG data URI.")
    envelope: str = Field(
        description="The XML as it travels alone (empty until it can be built)."
    )
    attempts: int = Field(description="Failed sends so far.")
    next_attempt_at: dt.datetime | None = Field(
        description="Next send attempt, while it is in the queue: ISO 8601, in UTC."
    )
    transmitted_at: dt.datetime | None = Field(description="When it was last sent: ISO 8601, in UTC.")
    transmission_id: UUID | None = Field(
        description="Id of the submission that carried it."
    )
    envelope_digest: str = Field(description="SHA-256 of that submission's envelope.")
    incident: bool = Field(
        description="Whether it went out declared as late (Incidencia = S)."
    )
    csv: str = Field(description="The AEAT's CSV.")
    aeat_code: str = Field(description="The AEAT's response code.")
    aeat_message: str = Field(description="The AEAT's response message.")
    waiting: list[WaitOut] = Field(
        description="Why it is not in the AEAT yet (empty when it is, or rejected)."
    )
    can_transmit: bool = Field(description="Whether «Send now» applies.")
    can_correct: bool = Field(description="Whether «Correct» (subsanar) applies.")
    can_cancel: bool = Field(description="Whether «Cancel record» applies.")
    events: list[EventOut] = Field(description="Its latest audit events.")


class RecordSummaryOut(Schema):
    id: UUID = Field(description="Id of the record.", examples=[EXAMPLE_RECORD_ID])
    invoice_id: UUID = Field(description="Id of its invoice.", examples=[EXAMPLE_INVOICE_ID])
    invoice_number: str = Field(description="Number of its invoice.", examples=[EXAMPLE_INVOICE_NUMBER])
    record_type: TypeCode = Field(
        description="alta (registration) or anulacion (cancellation).", examples=["alta"]
    )
    invoice_type: str = Field(description="F1…R5; empty in a cancellation.", examples=["F2"])
    sequence: int = Field(description="Its number in its chain.", examples=[12])
    environment: EnvironmentCode = Field(description="testing or production.", examples=["testing"])
    status: StatusCode = Field(description=D_STATUS, examples=["pending"])
    fingerprint: str = Field(description="Its fingerprint.")
    qr_url: str = Field(description="The AEAT's verification link.")
    qr_svg: str = Field(description="The QR as an SVG data URI.")
    csv: str = Field(description="The AEAT's CSV, once accepted; empty before.")


class RecordCreateOut(Schema):
    record: RecordSummaryOut = Field(description="The record.")
    already: bool = Field(
        description="True when it existed already (nothing new was sealed).", examples=[False]
    )


class ByInvoiceOut(Schema):
    record: RecordSummaryOut | None = Field(
        description="The invoice's latest record, or none."
    )


class RecordListIn(PageIn):
    """The records, the last sealed first unless sorted otherwise."""

    search: OptionalText(120) = Field(
        None, description=SEARCH + " Invoice number, sequence, issuer's name or tax ID.", examples=["TICKET-2026"]
    )
    status: StatusCode | None = Field(None, description="Only this status. " + D_STATUS, examples=["rejected"])
    record_type: TypeCode | None = Field(
        None, description="Only alta or only anulacion.", examples=["alta"]
    )
    invoice_type: InvoiceTypeCode | None = Field(
        None, description="Only this invoice type.", examples=["F2"]
    )
    environment: EnvironmentCode | None = Field(
        None, description="Only testing or only production.", examples=["production"]
    )
    issue_date_from: dt.date | None = Field(
        None, description="Invoices issued on this day (YYYY-MM-DD) or later.", examples=["2026-12-01"]
    )
    issue_date_to: dt.date | None = Field(
        None, description="Invoices issued on this day (YYYY-MM-DD) or earlier.", examples=["2026-12-31"]
    )
    total_amount_from: int | None = Field(
        None,
        description=f"Total of at least this much, {CENTS}, taxes included.",
        json_schema_extra={"money": True},
        examples=[2000],
    )
    total_amount_to: int | None = Field(
        None,
        description=f"Total of at most this much, {CENTS}, taxes included.",
        json_schema_extra={"money": True},
        examples=[15000],
    )
    correction_status: Literal["pending", "corrected"] | None = Field(
        None,
        description="Only the registrations the AEAT rejected or accepted with errors that are not corrected yet "
        "(pending) or that a newer record already corrects (corrected).",
        examples=["pending"],
    )
    sort: (
        Literal[
            "created_at",
            "sequence",
            "invoice_number",
            "issue_date",
            "invoice_type",
            "issuer_name",
            "total_amount",
            "environment",
            "status",
        ]
        | None
    ) = Field(None, description="Column to sort by (the last sealed first by default).", examples=["issue_date"])
    dir: Direction = Field("desc", description="asc or desc.", examples=["desc"])


class RecordGetIn(RecordRefIn):
    """A record with everything: its invoice, its chain, its QR, its XML, its answer and why it waits."""


class ByInvoiceIn(Schema):
    invoice_id: UUID = Field(description="Id of the invoice, in Invoicing.", examples=[EXAMPLE_INVOICE_ID])


class RecordCreateIn(Schema):
    """The issued invoice (also the payload of ``invoice.invoice.issued``, whose other keys are ignored)."""

    model_config = ConfigDict(extra="ignore")

    invoice_id: UUID | None = Field(
        None,
        description="Id of the issued invoice, in Invoicing.",
        json_schema_extra=card_names.AN_INVOICE,
        examples=[EXAMPLE_INVOICE_ID],
    )
    number: OptionalText(60) = Field(
        None,
        title=gettext_noop("Invoice number"),
        description="Number of the issued invoice, instead of its id.",
        json_schema_extra=card_names.AN_INVOICE_SAID,
        examples=[EXAMPLE_INVOICE_NUMBER],
    )

    @model_validator(mode="after")
    def _one_of_them(self):
        if self.invoice_id is None and not self.number:
            raise ValueError(str(WHICH_INVOICE))
        return self


class RecordCorrectIn(RecordRefIn):
    """A rejected or accepted-with-errors registration to correct with a new record."""


class RecordCancelIn(RecordRefIn):
    reason: _text(500, min_length=1) = Field(
        description="Why the invoice was issued by error.",
        examples=["The ticket of table 4 was issued twice by mistake."],
    )


class RecordTransmitIn(RecordRefIn):
    """A record to send now, with the earlier ones of its chain."""


class RecordReconcileIn(RecordRefIn):
    """A record of the queue to ask the AEAT about."""


class RecordFoundOut(Schema):
    id: UUID = Field(description="Id of the record.")
    invoice_number: str = Field(description="Number of its invoice.")


class InvoiceFoundOut(Schema):
    id: UUID = Field(description="Id of the invoice.")
    number: str = Field(description="Its number.")


class ReconcileOut(Schema):
    held: bool = Field(
        description="True when the AEAT already held this very record (same fingerprint): it left the queue.",
        examples=[True],
    )
    record: RecordSummaryOut = Field(description="The record, with its status now.")
