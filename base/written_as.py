"""Data kept as they were written (an automation's steps, a run's log), whose shape the API's document tells.

They go out untouched, so their field stays open: a datum left out is not filled in, and one of before is not refused.
``WrittenAs`` names the shape they are written with for the API's document and the types of the pages made from it
(``config.openapi``); what the assistant reads of them stays as it is.
"""

from typing import Any

from pydantic import GetCoreSchemaHandler, TypeAdapter
from pydantic_core import CoreSchema

WRITTEN_AS = "written_as"


class WrittenAs:
    def __init__(self, written: Any) -> None:
        self.written = written

    def __get_pydantic_core_schema__(self, source: Any, handler: GetCoreSchemaHandler) -> CoreSchema:
        kept = handler(source)
        kept["metadata"] = kept.get("metadata", {}) | {WRITTEN_AS: TypeAdapter(self.written).core_schema}
        return kept
