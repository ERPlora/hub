"""Schemas of the Home (``base.setup.status``, ``base.widget.list``, ``base.system.cards``, ``base.notice.list``)."""

from typing import Annotated, Any, Literal

from live.meta import WidgetKind
from ninja import Schema
from pydantic import Field

from base.written_as import WrittenAs


# --- The Home: base.setup.status, base.widget.list ------------------------------------------------------------


class SetupStatusIn(Schema):
    """No input: the list of this hub, as the person of the request may be told about it."""


class SetupItemOut(Schema):
    key: str = Field(
        description="«<app>.<step>»: «base.apps», «base.mandatory.<app>» (turn on an app mandatory in the business's "
        "country), «base.team» or a module's own step.",
        examples=["cash_register.drawer"],
    )
    app: str = Field(
        description="The app that declares the step («base» for the platform's).", examples=["cash_register"]
    )
    state: Literal["done", "pending", "unavailable"] = Field(
        json_schema_extra={"choices_of": "setup_state"},
        description="«unavailable»: ours, not the person's task (nothing could be turned on).",
        examples=["pending"],
    )
    level: Literal["legal", "functional", "recommended"] = Field(
        description="«legal» (needed to invoice) is base's list; else the module's «required».",
        examples=["functional"],
    )
    required: bool = Field(description="The module marks it as needed to work.", examples=[False])
    actionable: bool = Field(description="False: a pending ⛔ that the person cannot set up (an administrator must).")
    title: str = Field(description="The step's title, in the person's language.", examples=["Tu caja"])
    description: str = Field(description="What the step sets up, in the person's language.")
    icon: str = Field(description="Its icon, an Iconify name.", examples=["ion:cash-outline"])
    route: str = Field(description="The screen that completes it.", examples=["/cash_register/settings"])
    order: int = Field(description="Its place in the list, lowest first.", examples=[90])


class SetupStatusOut(Schema):
    title: str = Field(description="The list's title as the Home shows it, in the person's language.")
    total: int = Field(description="Steps in the list.", examples=[8])
    pending: int = Field(description="Steps still to do.", examples=[3])
    unavailable: int = Field(description="Steps that are not the person's task.", examples=[0])
    blocking_pending: int = Field(
        description="Pending ⛔ steps: the invoice is refused until they are done.", examples=[1]
    )
    items: list[SetupItemOut] = Field(description="The steps, in order.")


class WidgetListIn(Schema):
    """No input: the panels this person may put on the dashboard of this hub."""


class WidgetOut(Schema):
    key: str = Field(
        description="«<app>.<panel>»; «<app>.<panel>.<row>» for a panel its app shows once per row.",
        examples=["sale.today"],
    )
    app: str = Field(description="The app of the panel, by id.", examples=["sale"])
    title: str = Field(description="The panel's title, in the person's language.", examples=["Ventas hoy"])
    icon: str = Field(description="Its icon, an Iconify name.", examples=["ion:cash-outline"])
    category: str = Field(description="The group of the picker: the panel's own, or its app's name.")
    size: Literal["sm", "md", "lg"] = Field(
        description="Its width on the board: small, medium or large.", examples=["sm"]
    )
    default: bool = Field(description="On by default, before the person chooses.")
    kind: Annotated[str | None, WrittenAs(WidgetKind | None)] = Field(
        description="How it renders without a component of its own (kpi, stat, sparkline…).", examples=["kpi"]
    )
    operation: str | None = Field(
        description="The query that feeds it, followed live by the SPA.", examples=["sale.sale.today"]
    )
    params: dict[str, Any] = Field(
        description="Its operation's input; a panel of its own component gets them as its props."
    )
    map: dict[str, str] = Field(
        description="Prop of the panel → field of the operation's result.", examples=[{"value": "total"}]
    )
    options: dict[str, Any] = Field(
        description="Literal props of the panel.", examples=[{"format": "currency", "tone": 1}]
    )
    component: str | None = Field(description="A Vue component of the app's frontend/components/, without «.vue».")
    framed: bool = Field(
        description="Its component sits in the board's frame, its icon and title above it; else it paints its whole card.",
    )
    refresh_on: list[str] = Field(
        description="The events after which it reads again.",
        examples=[["sale.sale.completed", "sale.sale.voided", "sale.sale.refunded"]],
    )
    live: bool = Field(description="Its operation is a live query: the SPA follows it, else it asks once.")


class WidgetListOut(Schema):
    widgets: list[WidgetOut] = Field(description="The panels this person may put on the board.")


class SystemCardsIn(Schema):
    """No input: the cards the apps on in this hub put in System › «Usage and plan» for this person (hub#683)."""


class SystemCardOut(Schema):
    key: str = Field(description="«<app>.<card>».", examples=["printing.printer"])
    app: str = Field(description="The app of the card, by id.", examples=["printing"])
    component: str = Field(
        description="The Vue component of the app's frontend/components/ that paints it, without .vue.",
        examples=["SystemPrinterCard"],
    )


class SystemCardsOut(Schema):
    cards: list[SystemCardOut] = Field(description="The cards this person may see, of the apps on.")


class NoticeListIn(Schema):
    """No input: what the modules on tell this person's device, of the rows their queries give them."""


class DeviceNoticeOut(Schema):
    key: str = Field(description="«<app>.<notice>».", examples=["email_inbox.awaiting_reply"])
    app: str = Field(description="The app that tells it, by id.", examples=["email_inbox"])
    id: str = Field(description="The id of what happened, as the module's row says it.")
    at: str = Field(description="The instant it happened, as the module's row says it: with key and id, told once.")
    title: str = Field(description="Its title, in the person's language.")
    body: str = Field(description="Empty when none of its parts is filled in.")
    route: str = Field(description="The screen a tap opens; empty when a field of it is empty.")


class NoticeListOut(Schema):
    notices: list[DeviceNoticeOut] = Field(description="The newest first.")
    sources: list[str] = Field(
        description="«<app>.<notice>» of every notice this person hears, told or not: with none, nothing to ask for."
    )

