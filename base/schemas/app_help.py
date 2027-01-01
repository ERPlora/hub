"""The help of an app (``base.help.get``), a module's or the Hub's own screens': what goes in and what comes out."""

from ninja import Schema
from pydantic import Field

from base.schemas.assistant import ReadOn
from base.schemas.profile import LANGUAGE_LIST


class AppHelpIn(Schema):
    """``base.help.get``: the app whose help is asked for, whole or one task of it."""

    app: str = Field(
        max_length=100,
        description=(
            "The app's id, as its screens' addresses start (e.g. «table»), or «base» for the Hub's own screens (Home, "
            "Employees, Files, Apps, System, Settings, My profile)."
        ),
        examples=["table", "base"],
    )
    flow: str = Field(
        "",
        max_length=60,
        description=(
            "The id of one task of that app, as the whole help or its manual gives it, to read it alone: its steps, "
            "what happens if it fails and the tools that do it. Empty: every task, without their tools."
        ),
        examples=["TABLE-F01"],
    )
    offset: ReadOn = 0


class HelpScreenOut(Schema):
    """One tab of the module (its menu entry) or one of the Hub's own screens the person can see (its route, the
    parameters unread, with the hash of its tab) and, in ``text``, the summary of its section of the WORKBOOK (what goes
    before the section's first window), in markdown."""

    id: str = Field(description="The screen's id: its menu entry's, or the Hub screen's.", examples=["tables"])
    title: str = Field(description="Its title, in the help's language.", examples=["Mesas"])
    path: str = Field(description="Its address in the app.", examples=["/table/tables"])
    text: str = Field(description="What the screen is for, in markdown.")


class HelpFlowOut(Schema):
    """How a task is done: its title, the tabs or screens it happens on, its steps and what happens if it fails, in
    markdown; ``videos``, the YouTube video ids of its short videos, none when it has no videos. Of the Hub's own screens,
    only what the person may do. ``tools``, only of a task asked for alone: the tools of the assistant that do it among
    the ones this person has, by the names it calls them by."""

    id: str = Field(description="The task's id, to read it alone.", examples=["TABLE-F01"])
    title: str = Field(
        description="The task, in the help's language.", examples=["Crear y ordenar las zonas del local"]
    )
    screens: list[str] = Field(description="The screens it happens on, by their id.", examples=[["zones"]])
    steps: str = Field(description="Its steps, in markdown.")
    failure: str = Field(description="What happens if it fails, in markdown.")
    videos: list[str] = Field(description="The YouTube ids of its short videos; none without videos.")
    tools: list[str] = Field(
        description="Only of a task asked for alone: the tools of the assistant this person has that do it.",
        examples=[["table__zone__create"]],
    )


class AppHelpOut(Schema):
    """The app's help in ``language``, the person's own or else the WORKBOOK's source language; ``video`` is the
    YouTube video id of the app, when it has one."""

    app: str = Field(description="The app's id.", examples=["table"])
    name: str = Field(description="The app's name, in the help's language.", examples=["Mesas"])
    language: str = Field(description="The language the help is in.", examples=["es"], json_schema_extra=LANGUAGE_LIST)
    video: str | None = Field(description="The YouTube id of the app's video; null without one.")
    purpose: str = Field(description="What the app is for, in markdown.")
    screens: list[HelpScreenOut] = Field(description="The screens the person can see; none when read from an offset.")
    flows: list[HelpFlowOut] = Field(description="Its tasks the person does, from the offset on.")
