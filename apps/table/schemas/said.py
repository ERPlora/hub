"""Schemas of the reads that find what a write of Tables takes by the words a person said, each with the names that
write gives its data: the assistant's card reads them by those names, and the write checks them before its card."""

from uuid import UUID

from ninja import Field, Schema
from pydantic import model_validator

from apps.table.schemas.fields import SAY_WHICH_TABLE, In, Said, _named
from apps.table.schemas.sessions import SAY_WHERE_TO, SAY_WHICH_TARGET


class TableSaidIn(In):
    table_id: UUID | None = Field(None, description="The table's id.")
    table: Said | None = Field(None, description="The table's number (or its name), when its id is not known.")
    zone: Said | None = Field(None, description="Its zone, when the same number is in several zones.")

    @model_validator(mode="after")
    def _said(self):
        _named(self.table_id, self.table, SAY_WHICH_TABLE)
        return self


class DestinationSaidIn(In):
    to_table_id: UUID | None = Field(None, description="The table a check moves to.")
    to_table: Said | None = Field(None, description="The number of the table a check moves to.")
    to_zone: Said | None = Field(None, description="That table's zone, when its number repeats.")

    @model_validator(mode="after")
    def _said(self):
        _named(self.to_table_id, self.to_table, SAY_WHERE_TO)
        return self


class MergeTargetSaidIn(In):
    into_session_id: UUID | None = Field(None, description="The check that stays.")
    into_table_id: UUID | None = Field(None, description="The table whose check stays.")
    into_table: Said | None = Field(None, description="The number of the table whose check stays.")
    into_zone: Said | None = Field(None, description="That table's zone, when its number repeats.")

    @model_validator(mode="after")
    def _said(self):
        if self.into_session_id is None:
            _named(self.into_table_id, self.into_table, SAY_WHICH_TARGET)
        return self


class ZoneSaidIn(In):
    zone_id: UUID | None = Field(None, description="The zone's id.")
    zone: Said | None = Field(None, description="The zone's name, when its id is not known.")


class NewZoneSaidIn(In):
    move_to_zone_id: UUID | None = Field(None, description="The zone a table moves to.")
    move_to_zone: Said | None = Field(None, description="The name of the zone a table moves to.")


class CustomerSaidIn(In):
    customer_id: UUID | None = Field(None, description="The customer's id.")
    customer: Said | None = Field(None, description="The customer's name or phone, when the id is not known.")


class TableFoundOut(Schema):
    id: UUID = Field(description="The table's id; the check's, when the check was named by its id.")
    label: str = Field(description="Where it is, in the reader's language: the table with its zone («5 (Terrace)»).")
    zone_name: str | None = Field(description="Its zone's name.")


class FoundOut(Schema):
    id: UUID | None = Field(description="Its id; none when nothing was said.")
    name: str = Field(description="Its name; empty when nothing was said.")
