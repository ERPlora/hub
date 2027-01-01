"""Schemas of blueprints, imports and datasets (``base.blueprint.*``, ``base.import.*``, ``base.dataset.list``)."""

import datetime as dt
from typing import Annotated, Literal
from uuid import UUID

from django.utils.translation import gettext_noop
from ninja import Schema
from pydantic import Field

from base.schemas.assistant import AN_ATTACHED_FILE, names
from base.schemas.profile import LANGUAGE_LIST
from base.who_acted import says_platform

LOAD_STATUS = {"choices_of": "load_status"}


# ── Data: blueprints, imports and reset ───────────────

#: A file uploaded in base64: 20 MB of zip (``base.blueprint.archive.MAX_FILE_BYTES``) is 27 962 028 characters.
FILE_BASE64_MAX = 28_000_000
BlueprintPurpose = Annotated[Literal["backup", "template"], Field(json_schema_extra={"choices_of": "blueprint_purpose"})]
#: How a dataset of a load went: «applied», «partial», «already» (it was there), «failed», «empty» (nothing to copy)
#: or «discarded» (personal data in a template).
DatasetStatus = Literal["applied", "partial", "already", "failed", "empty", "discarded"]
#: How an app of a load went: a dataset's statuses, or «inactive» (not on here), «unknown» (this hub does not have it)
#: or «not_selected».
AppLoadStatus = Literal[
    "applied",
    "partial",
    "already",
    "failed",
    "empty",
    "discarded",
    "inactive",
    "unknown",
    "not_selected",
    "waiting",
    "setup_failed",
]
ImportStatus = Literal["complete", "partial", "failed"]


class BlueprintListIn(Schema):
    """No input: the catalogue for this person and this hub."""


class BlueprintAppOut(Schema):
    id: str = Field(description="The app's id.", examples=["inventory"])
    label: str = Field(description="The app's name as the person reads it.", examples=["Inventario"])


class BlueprintPartOut(Schema):
    key: str = Field(description="«<app>.<what>»: a dataset, e.g. «inventory.product».", examples=["inventory.product"])
    label: str = Field(description="The dataset's name, in the person's language.", examples=["Productos"])
    rows: int = Field(description="How many rows it has.", examples=[16])


class TemplateOut(Schema):
    key: str = Field(description="«<vertical>.<language>».", examples=["restaurant.es"])
    name: str = Field(description="The template's name, in its language.", examples=["Restaurante"])
    description: str = Field(description="What it brings, in its language.")
    language: str = Field(description="The language of its texts.", examples=["es"], json_schema_extra=LANGUAGE_LIST)
    country: str = Field(description="ISO 3166 code: the country its taxes and prices are for.", examples=["ES"])
    vertical: str = Field(
        description="The kind of business it is for: restaurant, hair_salon, distribution or invoicing.",
        examples=["restaurant"],
    )
    version: str = Field(description="The template's version.", examples=["1"])
    apps: list[BlueprintAppOut] = Field(description="The apps it turns on: its vertical's.")
    contents: list[BlueprintPartOut] = Field(description="What it brings, by dataset.")


class BlueprintListOut(Schema):
    templates: list[TemplateOut] = Field(
        description=(
            "One per kind of business, in the business's language (the person's when it has none; English when a "
            "kind of business has none in it): the hub's country first, then the hub's vertical."
        )
    )
    empty: bool = Field(description="Nothing a template brings is in the business yet (the Home offers one).")


class BlueprintSourceIn(Schema):
    """A template of the catalogue or a .blueprint.zip of the person, exactly one of them."""

    template: str = Field(
        "",
        max_length=80,
        title=gettext_noop("Template"),
        description="«<vertical>.<language>» of the catalogue.",
        examples=["restaurant.es", "hair_salon.es"],
    )
    file_base64: str = Field(
        "",
        max_length=FILE_BASE64_MAX,
        title=gettext_noop("File"),
        description="A .blueprint.zip in base64 (20 MB at most); from the chat, the name of the one the person attached.",
        examples=["UEsDBBQAAAAIAA..."],
        json_schema_extra=AN_ATTACHED_FILE,
    )


class BlueprintDatasetOut(BlueprintPartOut):
    personal: bool = Field(description="Personal data: it travels in a backup only.")
    travels: bool = Field(description="False: it is left out of this load (personal data in a template).")


class BlueprintAppSummaryOut(BlueprintAppOut):
    status: Literal["on", "turns_on", "inactive", "unknown"] = Field(
        json_schema_extra={"choices_of": "review_status"},
        description="«on»; «turns_on»: off in this hub, the load turns it on first (with the apps it needs) and then "
        "loads it; «inactive»: off and left off (only its data names it, the plan gives no right to it or the app does "
        "not go on in this business), nothing of it loads; «unknown»: this hub does not have it.",
        examples=["turns_on"],
    )
    datasets: list[BlueprintDatasetOut] = Field(description="What it brings of this app, by dataset.")


class BlueprintSummaryOut(Schema):
    name: str = Field(description="The blueprint's name.", examples=["Restaurante"])
    language: str = Field(description="The language of its texts.", examples=["es"], json_schema_extra=LANGUAGE_LIST)
    country: str = Field(description="ISO 3166 code: the country its taxes and prices are for.", examples=["ES"])
    purpose: BlueprintPurpose = Field(
        description="backup (one business, its customers too) or template (to share, never personal data).",
        examples=["template"],
    )
    created_at: str = Field(description="When the file was made; empty for a template of the catalogue.")
    version: str = Field(description="The template's version; empty for a file.")
    source: Literal["catalog", "file"] = Field(
        description="catalog: a template of the catalogue; file: a file uploaded.", examples=["catalog"]
    )
    apps: list[BlueprintAppSummaryOut] = Field(description="Its apps, with what of each would load here.")
    dropped: list[str] = Field(description="Parts of the file this hub never loads (people, fiscal data…).")


class BlueprintImportIn(BlueprintSourceIn):
    apps: list[Annotated[str, Field(json_schema_extra=names("base.app.get", by="app"))]] | None = Field(
        None,
        max_length=200,
        title=gettext_noop("Apps to load"),
        description="The apps to load; none = every app of the blueprint.",
        examples=[["inventory", "table"]],
    )
    retry_of: UUID | None = Field(
        None,
        description="A load that did not go in whole: load again what did not, from the same template.",
        examples=["0190f5c6-1a2b-7c3d-8e4f-5a6b7c8d9e0f"],
        json_schema_extra=names("base.import.detail"),
    )


class DatasetLoadOut(Schema):
    key: str = Field(description="«<app>.<what>»: the dataset.", examples=["inventory.product"])
    label: str = Field(description="The dataset's name, in the person's language.", examples=["Productos"])
    status: DatasetStatus = Field(
        description="applied; partial; already (it was there); failed; empty (nothing to copy); discarded (personal "
        "data in a template).",
        examples=["applied"],
        json_schema_extra=LOAD_STATUS,
    )
    rows: int = Field(description="Rows the blueprint brings.", examples=[16])
    created: int = Field(description="Rows it created.", examples=[14])
    already: int = Field(description="Rows already there: left as they were.", examples=[2])
    failed: int = Field(description="Rows that could not be created.", examples=[0])
    problems: list[str] = Field(description="What went wrong, the first ones, in the person's language.")


class AppLoadOut(Schema):
    id: str = Field(description="The app's id.", examples=["inventory"])
    label: str = Field(description="The app's name, in the person's language.", examples=["Inventario"])
    status: AppLoadStatus = Field(
        description="A dataset's statuses, or inactive (not on here), unknown (this hub does not have it), "
        "not_selected, waiting (being set up) or setup_failed.",
        examples=["applied"],
        json_schema_extra=LOAD_STATUS,
    )
    reason: str = Field(
        "",
        description="Why an app of the blueprint that was off could not be turned on («inactive»: the plan's limit of "
        "apps, no right to it…), or how the one the load waits for goes («waiting»: being set up, its data comes by "
        "itself; «setup_failed»: it could not be set up yet), in the person's language; empty otherwise.",
    )
    datasets: list[DatasetLoadOut] = Field(description="How each of its datasets went.")


class LoadReportOut(Schema):
    status: ImportStatus = Field(
        description="complete: all went in; partial: some did not; failed: nothing did.", examples=["complete"]
    )
    apps: list[AppLoadOut] = Field(description="How each app went.")
    dropped: list[str] = Field(description="Parts of the file this hub never loads.")


class ImportOut(Schema):
    id: UUID = Field(description="The load's id.", examples=["0190f5c6-1a2b-7c3d-8e4f-5a6b7c8d9e0f"])
    name: str = Field(description="The blueprint's name.", examples=["Restaurante"])
    source: Literal["catalog", "file"] = Field(
        description="catalog: a template of the catalogue; file: a file uploaded.", examples=["catalog"]
    )
    template_key: str = Field(
        description="«<vertical>.<language>» of a template; empty for a file.", examples=["restaurant.es"]
    )
    status: ImportStatus = Field(
        description="complete: all went in; partial: some did not; failed: nothing did.", examples=["complete"]
    )
    created_at: dt.datetime = Field(description="When it was loaded, ISO 8601 with its UTC offset.")
    created_by: str = Field(description="Who loaded it, by name.", examples=["Manolo García"])
    by_platform: bool = says_platform("created_by")
    rows: int = Field(description="Rows it created.", examples=[34])
    undone: bool = Field(description="Its rows were removed.", examples=[False])
    undoable: bool = Field(description="It created rows and was not undone.")
    retry: bool = Field(description="What did not go in can be loaded again.")
    retry_blocked: Literal["", "file", "version_gone", "complete", "undone", "waiting"] = Field(
        description="Why it cannot be retried: «file» (uploaded by hand), «version_gone» (the template changed), "
        "«complete» (nothing missing), «undone», «waiting» (an app is being set up: what is missing comes by itself)."
    )
    report: LoadReportOut = Field(description="How each app and dataset went.")


class ImportListIn(Schema):
    """No input: the loads of this hub, newest first."""


class ImportListOut(Schema):
    imports: list[ImportOut] = Field(description="Newest first, at most the last 50.")
    unfinished: ImportOut | None = Field(
        description="The last load, when it did not go in whole and was not undone: shown before the catalogue."
    )


class BlueprintExportIn(Schema):
    """What an export takes, flat, as a query string: the apps it registers, the ones whose data travels and, of
    those, which datasets (an app none of whose datasets is named takes all of them)."""

    name: str = Field(
        min_length=1, max_length=120, description="The name of the file and of the blueprint.", examples=["Bar Manolo"]
    )
    language: str = Field(
        min_length=2, max_length=8, description="The language of its texts (a code: «es»).", examples=["es"]
    )
    purpose: BlueprintPurpose = Field(
        description="«backup» (this business, its customers too) or «template» (to share: never personal data).",
        examples=["backup"],
    )
    apps: list[str] = Field(
        default_factory=list,
        max_length=200,
        description="Apps on in this hub it registers.",
        examples=[["inventory", "table", "sale"]],
    )
    data: list[str] = Field(
        default_factory=list,
        max_length=200,
        description="Of those apps, the ones whose data travels too.",
        examples=[["inventory", "table"]],
    )
    datasets: list[str] = Field(
        default_factory=list,
        max_length=200,
        description="Of those, the datasets chosen; an app none of whose datasets is named takes all.",
        examples=[["inventory.category", "inventory.product"]],
    )


class BlueprintFileOut(Schema):
    filename: str = Field(description="The file's name.", examples=["bar-manolo_es.blueprint.zip"])
    content_type: str = Field(description="The file's type.", examples=["application/zip"])
    content_base64: str = Field(description="The file itself, in base64.")


class DatasetListIn(Schema):
    """No input: the apps on of this hub and what of each can travel."""


class DatasetCountOut(BlueprintPartOut):
    personal: bool = Field(description="Personal data: it travels in a backup only.", examples=[False])


class AppDatasetsOut(Schema):
    id: str = Field(description="The app's id.", examples=["inventory"])
    label: str = Field(description="The app's name, in the person's language.", examples=["Inventario"])
    icon: str = Field(description="Its icon, an Iconify name.", examples=["ion:cube-outline"])
    datasets: list[DatasetCountOut] = Field(description="Empty: the app travels without data of its own.")
    keeps_data: bool = Field(
        description=(
            "It has data of its own that does not travel in the file: its history, its people, fiscal data, its "
            "settings or what is bound to something outside the business."
        )
    )


class DatasetListOut(Schema):
    apps: list[AppDatasetsOut] = Field(description="By name.")


class ImportIdIn(Schema):
    """A load of this business, by its id."""

    id: UUID = Field(
        title=gettext_noop("Import"),
        description="The load's id, as the list of loads gives it.",
        examples=["0190f5c6-1a2b-7c3d-8e4f-5a6b7c8d9e0f"],
        json_schema_extra=names("base.import.detail"),
    )


class ImportUndoIn(ImportIdIn):
    """A load to undo: the rows it created go."""


class RemovalOut(Schema):
    id: str = Field(description="The app's id.", examples=["inventory"])
    label: str = Field(description="The app's name, in the person's language.", examples=["Inventario"])
    removed: int = Field(description="Rows of the load removed.", examples=[22])
    failed: int = Field(description="Rows whose app refused to remove them; the reasons in problems.", examples=[0])
    problems: list[str] = Field(description="What went wrong, the first ones, in the person's language.")


class ImportUndoOut(Schema):
    id: UUID = Field(description="The load undone.")
    apps: list[RemovalOut] = Field(description="What went, app by app.")

