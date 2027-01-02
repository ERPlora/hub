"""The test of the route to the AEAT and the test invoice."""

import datetime as dt
from uuid import UUID

from ninja import Field, Schema

from apps.verifactu.schemas.fields import EXAMPLE_INVOICE_ID, EnvironmentCode, RouteCode, WaitOut
from apps.verifactu.schemas.records import RecordSummaryOut


class DiagnosticOut(Schema):
    ran_at: dt.datetime = Field(description="When it ran: ISO 8601, in UTC.")
    environment: EnvironmentCode = Field(description="The environment tested.", examples=["testing"])
    route: RouteCode = Field(description="The route tested.", examples=["erplora"])
    issuer_ready: bool = Field(description="Invoicing's issuer is set.", examples=[True])
    route_ready: bool = Field(description="The route can file in this environment.", examples=[True])
    gateway_configured: bool = Field(description="This server has ERPlora's gateway.", examples=[True])
    gateway_ready: bool | None = Field(
        description="The gateway's answer: it can present now (none: not asked).", examples=[True]
    )
    gateway_detail: str = Field(description="What the gateway said.")
    can_send: bool = Field(description="Everything is ready to send.", examples=[True])
    reasons: list[WaitOut] = Field(description="What is missing.")


class DiagnosticLastOut(Schema):
    result: DiagnosticOut | None = Field(description="The last test, or none.")


class TestInvoiceOut(Schema):
    invoice_id: UUID = Field(description="Id of the test invoice, in Invoicing.", examples=[EXAMPLE_INVOICE_ID])
    number: str = Field(description="Its number.", examples=["TICKET-2026-000001"])
    record: RecordSummaryOut = Field(description="Its record.")
