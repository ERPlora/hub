"""What a write of VeriFactu takes by the number a person said, found as that write finds it (BASE-F97): the record a
correction, a cancellation, a send, a reconciliation or a retry takes by its invoice's number (its latest record), and
the invoice a record is sealed for by its number. The assistant's card names what each one finds, and the write checks
it with the same read before its card: a number no record or invoice has draws no card. Each asks for what the writes
it checks ask for, never for viewing the records. No tool and no route."""

from live.context import OperationContext
from live.operations import INTERNAL, operation

from apps.verifactu.schemas.fields import RecordRefIn
from apps.verifactu.schemas.records import InvoiceFoundOut, RecordCreateIn, RecordFoundOut
from base.permissions import require_any

from .records import find_invoice, find_record

#: What correcting, cancelling, sending, reconciling and retrying a record ask for: the read of the one they take, any.
ON_A_RECORD = ("verifactu.correct_record", "verifactu.transmit_record")
SEAL = "verifactu.add_record"


@operation(
    "verifactu.record.find",
    kind="query",
    permission=None,  # any of ON_A_RECORD, checked below
    input=RecordRefIn,
    output=RecordFoundOut,
    ai=INTERNAL,
)
def find_said_record(ctx: OperationContext, data: RecordRefIn) -> dict:
    require_any(ctx, ON_A_RECORD)
    record = find_record(data.record_id, data.invoice_number)
    return {"id": record.id, "invoice_number": record.invoice_number}


@operation(
    "verifactu.record.invoice",
    kind="query",
    permission=SEAL,
    input=RecordCreateIn,
    output=InvoiceFoundOut,
    ai=INTERNAL,
)
def find_said_invoice(ctx: OperationContext, data: RecordCreateIn) -> dict:
    invoice = find_invoice(data.invoice_id, data.number)
    return {"id": invoice.id, "number": invoice.number}
