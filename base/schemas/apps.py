"""Schemas of the business's apps (``base.app.*``)."""

from typing import Annotated, Literal

from ninja import Schema
from pydantic import Field

from base.schemas.assistant import names

#: An app's state, as the Apps screen says it.
AppState = Annotated[Literal["on", "off", "blocked", "creating", "failed"], Field(json_schema_extra={"choices_of": "app_state"})]


#: What an app is for, as the apps page of a restaurant in Spanish says it.
SUMMARY_EXAMPLE = (
    "Tu libro de reservas de mesa: franjas, cubiertos, la mesa guardada para cada cliente y una lista de espera."
)


# ── Apps ───────────────────────────────────────────────────────────────────────────────────────────────────────


class AppListIn(Schema):
    """No input: the business's apps, all of them (the modules of the deployment, a short fixed list)."""


class AppOut(Schema):
    """A module as the Apps screen paints it, with the business's right to it."""

    id: str = Field(description="The app's id.", examples=["reservation"])
    name: str = Field(description="The app's name, in the reader's language.", examples=["Reservas"])
    icon: str = Field(description="The app's icon, an Iconify name.", examples=["ion:calendar-outline"])
    category: str = Field(
        description="The group of the apps page: sales, catalog, people, restaurant or organization.",
        examples=["restaurant"],
    )
    category_label: str = Field(description="The group's name, in the reader's language.", examples=["Restaurante"])
    summary: str = Field(
        description="What it is for, in one sentence in the reader's language.",
        examples=[SUMMARY_EXAMPLE],
    )
    premium: bool = Field(description="Paid apart on erplora.com, whose store has its price.", examples=[False])
    right: Literal["free", "plan", "purchase", "required", "missing"] = Field(
        description="Where the business's right to it comes from: free, its plan, a purchase, required by an app that "
        "needs it, or missing.",
        examples=["plan"],
    )
    state: AppState = Field(
        description="on; off (turned off, or never on); blocked while the business has no right to it; creating while "
        "its tables are made; failed when making them failed (base.app.retry tries again).",
        examples=["on"],
    )
    chosen: bool = Field(
        description="The business turned it on itself, which the plan's limit counts; not when it came along with "
        "another app.",
        examples=[True],
    )
    path: str | None = Field(
        description="The first screen of its menu this person may open; null when it cannot be opened.",
        examples=["/reservation/reservations"],
    )
    requires: list[str] = Field(
        description="The apps it needs, directly or not, by id: they come along when it is turned on.",
        examples=[["table", "customer", "schedule"]],
    )
    required_by: list[str] = Field(
        description="The apps on that need it, by id: they go off first.", examples=[["online_booking"]]
    )
    refusal: str | None = Field(
        description="Why flipping its switch is refused now, in the reader's language; null when nothing refuses it."
    )
    along_said: str = Field(
        description="What else flipping its switch turns on or off, as its question says it before the yes, in the "
        "reader's language; empty when it changes only this app.",
        examples=["Mesas se desactiva con ella: solo la necesitaba Reservas."],
    )
    mandatory: bool = Field(
        description="The business's country requires it: once on there, it never goes off.", examples=[False]
    )


class AppListOut(Schema):
    apps: list[AppOut] = Field(description="Every app of the business, on or not.")
    country_name: str = Field(
        description="The business's country by its name in the reader's language; Spain for one without a country.",
        examples=["España"],
    )
    store_url: str = Field(
        description="erplora.com's store of this business's apps, where a paid one is bought; empty in ERPlora's own "
        "business.",
        examples=["https://erplora.com/dashboard/store/modules?business=0190f1c2-3b4a-7d5e-8f60-718293a4b5c6"],
    )
    plan_url: str = Field(
        description="erplora.com's plans of this business, where a higher limit is bought.",
        examples=["https://erplora.com/dashboard/store/plans?business=0190f1c2-3b4a-7d5e-8f60-718293a4b5c6"],
    )
    max_apps: int | None = Field(
        description="How many apps the plan lets the business choose; null: no limit.", examples=[10]
    )
    enabled: int = Field(
        description="How many it chose and are on: what the limit counts, not what came along with them.",
        examples=[6],
    )


#: An app as the person names it (BASE-F23, F24; hub#539): ``base.queries.apps.find_app`` resolves it.
APP_SAID = (
    "The app: its name as the person says it (e.g. «Reservas»), or its id. A name that fits several apps is refused "
    "naming them: ask the person which one."
)


class AppRefIn(Schema):
    """``base.app.get``: one app of the business, by its name or its id."""

    app: str = Field(max_length=100, description=APP_SAID, examples=["Reservas", "inventory"])


class AppRefOut(Schema):
    """Which app a name names: its id, its name in the reader's language, its state and whether the business's country
    requires it, as the Apps screen says them (``AppOut.state``: ``creating`` and ``failed`` while a hub's own database
    gets its tables; ``AppOut.mandatory``)."""

    id: str = Field(description="The app's id.", examples=["reservation"])
    name: str = Field(description="The app's name, in the reader's language.", examples=["Reservas"])
    summary: str = Field(
        description="What it is for, as the apps page says it.",
        examples=[SUMMARY_EXAMPLE],
    )
    state: AppState = Field(
        description="on, off, blocked (no right to it), creating (being set up) or failed (it could not be set up).",
        examples=["off"],
    )
    mandatory: bool = Field(description="The business's country requires it: once on, it never goes off.")


class AppChangeIn(Schema):
    """``base.app.enable`` and ``base.app.disable``: one app of the business, by its name or its id; the assistant's
    card names it as ``base.app.get`` reads it, never by its id."""

    app: str = Field(
        max_length=100,
        description=APP_SAID,
        examples=["Reservas", "inventory"],
        json_schema_extra=names("base.app.get", by="app"),
    )


class AppNameOut(Schema):
    id: str = Field(description="The app's id.", examples=["table"])
    name: str = Field(description="The app's name, in the reader's language.", examples=["Mesas"])


class AppChangeOut(Schema):
    """The app as it is now, and the apps that went on (or off) with it. ``creating``: its tables are being made in the
    hub's own database (202); the Apps screen follows it until it is on (``base.app.list``)."""

    app: str = Field(description="The app's id.", examples=["reservation"])
    state: Literal["on", "off", "creating"] = Field(
        description="on, off, or creating while its tables are made (answered with 202): on in a moment.",
        examples=["on"],
    )
    chosen: bool = Field(description="The business turned it on itself, which the plan's limit counts.")
    along: list[AppNameOut] = Field(
        description="Turned on with it because it needs them, or off with it because nothing else needs them any more."
    )
    already: bool = Field(
        description="It was on already (turning it on) or off already (turning it off): nothing went on or off."
    )


class AppActivationSettleIn(Schema):
    """The worker's step after making a hub's tables (``base.worker``): the apps it took and how it went."""

    apps: list[str] = Field(description="The apps whose tables it made, or tried to.")
    #: ``created``: ``ensure_schema`` ended; ``failed``: it raised (``error``, why); ``locked``: another run held the
    #: hub's schema; ``newer_code``: the request is of a newer code than the worker's.
    outcome: Literal["created", "failed", "locked", "newer_code"]
    error: str = ""


class AppActivationSettleOut(Schema):
    on: list[str]
    failed: list[str]
    waiting: list[str]



class CloseRequiresIn(Schema):
    """``manage.py close_requires`` in one business: whether it only says what it would turn on."""

    dry_run: bool


class BroughtAppOut(Schema):
    app: str
    #: ``off`` in a dry run; else ``on``, or ``creating`` while the worker makes its tables.
    state: Literal["off", "on", "creating"]
    #: The apps on that need it, directly or through another one.
    needed_by: list[str]


class CloseRequiresOut(Schema):
    apps: list[BroughtAppOut]
