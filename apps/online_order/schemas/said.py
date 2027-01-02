"""The table a regeneration gives a new QR code to, said as Tables says it, with the marks the assistant's card reads it
by: said by its number and zone, the card names the table ``online_order.qr_code.table`` finds, the same read the
regeneration checks it with before the card."""

from ninja import Field
from pydantic import ConfigDict

from apps.table.schemas.fields import Said
from apps.table.schemas.tables import TableRefIn
from base.schemas.assistant import names

A_QR_TABLE_SAID = names(
    "online_order.qr_code.table", by="table", within=("zone",), name=("label",), as_said=True, unless=("id",)
)
A_QR_TABLE_ZONE_SAID = names(
    "online_order.qr_code.table", by="zone", within=("table",), name=("zone_name",), as_said=True, unless=("id",)
)

_TABLE = TableRefIn.model_fields["table"]
_ZONE = TableRefIn.model_fields["zone"]


class QrTableRefIn(TableRefIn):
    model_config = ConfigDict(json_schema_extra={"examples": [{"table": "4", "zone": "Terrace"}]})

    table: Said | None = Field(None, description=_TABLE.description, json_schema_extra={"name_of": "id", **A_QR_TABLE_SAID})
    zone: Said | None = Field(None, description=_ZONE.description, json_schema_extra=A_QR_TABLE_ZONE_SAID)
