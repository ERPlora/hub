"""Schemas of resetting the business's data (``base.hub.reset``, ``base.hub.reset_apply``)."""

from typing import Literal

from django.utils.translation import gettext_noop
from ninja import Schema
from pydantic import Field

from base.schemas.assistant import SYSTEM_DATUM
from base.schemas.blueprints import BlueprintPartOut, RemovalOut


class HubResetIn(Schema):
    apps: list[str] = Field(
        title=gettext_noop("Apps"),
        default_factory=list,
        max_length=200,
        description="The sections (apps) to empty.",
        examples=[["inventory", "customer"]],
    )
    confirm: str = Field(
        "",
        json_schema_extra=SYSTEM_DATUM,
        max_length=200,
        description="The business's name, typed exactly.",
        examples=["Bar Manolo"],
    )
    dry_run: bool = Field(
        False,
        title=gettext_noop("Only say what it would do"),
        description="True: only the plan, nothing is removed.",
        examples=[True],
    )


class ResetDatasetOut(BlueprintPartOut):
    pass


class ResetSectionOut(Schema):
    id: str = Field(description="The section's app, by id.", examples=["inventory"])
    label: str = Field(description="Its name, in the person's language.", examples=["Inventario"])
    rows: int = Field(description="Rows it would lose.", examples=[128])
    datasets: list[ResetDatasetOut] = Field(description="What it would lose, by dataset.")


class HubResetOut(Schema):
    dry_run: bool = Field(description="Only the plan: nothing was asked.", examples=[True])
    confirm_with: str = Field(
        description="What to type to confirm: the business's name (its address without one).", examples=["Bar Manolo"]
    )
    sections: list[ResetSectionOut] = Field(description="The apps with rows: what each one would lose.")
    apps: list[RemovalOut] = Field(
        description="Always empty: the worker empties the sections after copying the data (base.hub.dumps says how it "
        "went)."
    )
    status: Literal["planned", "copying"] = Field(
        description="planned: only the plan (dry_run). copying: asked; the business's data is being copied, then the "
        "sections chosen are emptied.",
        examples=["planned"],
    )



class HubResetApplyIn(Schema):
    """The worker's emptying of a reset it already copied (``base.hub.reset_apply``)."""

    apps: list[str] = Field(min_length=1, max_length=200, description="The sections (apps) to empty.")


class HubResetApplyOut(Schema):
    apps: list[RemovalOut] = Field(description="What was removed of each section, and what could not be.")

