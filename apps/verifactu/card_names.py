"""How the assistant's card names the records the writes of VeriFactu take (base/assistant/cards.py ``REFERS``), read as
whoever asks, never by their id: a record by the number of its invoice, as the records' list and the record's own page
name it; the invoice a record is sealed for by its number, as Invoicing names it.

A number a person says is read as the write will find it (``queries/said.py``), and the write checks it with that same
read before its card; beside the id the write takes instead, it is neither read nor shown."""

from apps.invoice.schemas.fields import AN_INVOICE
from base.schemas.assistant import names

A_RECORD = names("verifactu.record.get", by="record_id", name=("invoice_number",))
A_RECORD_SAID = {
    "name_of": "record_id",
    **names(
        "verifactu.record.find", by="invoice_number", name=("invoice_number",), as_said=True, unless=("record_id",)
    ),
}
AN_INVOICE_SAID = {
    "name_of": "invoice_id",
    **names("verifactu.record.invoice", by="number", name=("number",), as_said=True, unless=("invoice_id",)),
}

__all__ = ["AN_INVOICE", "AN_INVOICE_SAID", "A_RECORD", "A_RECORD_SAID"]
