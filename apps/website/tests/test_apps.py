"""The website app declares its module metadata, its menu entry, its permissions and what each role gets."""

import inspect

import pytest
from django.apps import apps
from live.meta import Category, LiveAppConfig, Nav, module_configs, permissions_for_role

from base.tenancy.tests.business import HUB_DB
from base.tests import help_videos


def website():
    return apps.get_app_config("website")


def test_website_is_a_module_with_no_requires_and_its_nav():
    config = website()
    assert isinstance(config, LiveAppConfig)
    assert config.name == "apps.website"
    assert config.kind == "app"
    assert config in module_configs()
    # The catalog of another app is read by its operation's name, never by its models (as apps.flow).
    assert config.requires == []
    [entry] = config.navigation
    assert isinstance(entry, Nav)
    assert (entry.id, str(entry.label), entry.icon, entry.path) == ("site", "Website", "ion:globe-outline", "/website")


def test_website_is_a_free_module_of_the_organization_group_sold_to_both_verticals():
    config = website()
    assert config.category is Category.ORGANIZATION
    assert config.premium is False
    assert config.icon == "ion:globe-outline"
    assert config.verticals == ["hair_salon", "restaurant"]
    assert config.listed is True
    assert 0 < len(str(config.summary)) <= 120
    assert str(config.description)


def test_permissions_and_roles():
    config = website()
    assert list(config.permissions) == ["website.view", "website.manage"]
    assert set(config.role_permissions) == {"hub_owner", "hub_admin", "hub_manager", "hub_employee"}
    assert permissions_for_role([config], "hub_owner") == {"website.view", "website.manage"}
    assert permissions_for_role([config], "hub_admin") == {"website.view", "website.manage"}
    # The website speaks for the business: a manager sees it, only the owner and the admin change or publish it.
    assert permissions_for_role([config], "hub_manager") == {"website.view"}
    assert permissions_for_role([config], "hub_employee") == set()


@pytest.mark.parametrize(
    ("role", "opens"), [("hub_owner", True), ("hub_admin", True), ("hub_manager", True), ("hub_employee", False)]
)
def test_the_screen_opens_to_whoever_may_see_the_website(role, opens):
    """A manager opens it to share the address and its QR (WEBSITE-F09), though only the owner and the admin change it."""
    [entry] = website().navigation
    assert (entry.permission in permissions_for_role([website()], role)) is opens


# The assistant's contract: every operation is one of its tools.


def website_operations():
    from live.operations import registry

    return {name: op for name, op in registry.items() if name.startswith("website.")}


def test_the_operations_of_the_app():
    operations = website_operations()
    assert {name for name, op in operations.items() if op.kind == "query"} == {
        "website.site.get",
        "website.site.preview",
        "website.qr.get",
        "website.catalog.categories",
        "website.public.site",
        "website.public.catalog",
        "website.public.reviews",
        *CARD_ONLY,
        *EXPORT_ONLY,
        *DOOR_ONLY,
        *QR_PIECE_ONLY,
    }
    assert {name for name, op in operations.items() if op.kind == "command"} == {
        "website.site.save",
        "website.site.publish",
        "website.site.unpublish",
        "website.image.upload",
    }


def test_the_public_operations_need_no_permission_and_the_rest_do():
    operations = website_operations()
    public = {name for name, op in operations.items() if op.permission is None}
    assert public == {"website.public.site", "website.public.catalog", "website.public.reviews", *DOOR_ONLY}
    assert {op.permission for name, op in operations.items() if name not in public} == {
        "website.view",
        "website.manage",
    }
    assert operations["website.site.get"].permission == "website.view"
    assert operations["website.qr.get"].permission == "website.view"
    for name in ("website.site.preview", "website.catalog.categories", "website.site.save", "website.site.publish", "website.site.unpublish", "website.image.upload"):
        assert operations[name].permission == "website.manage", name
    # An image is read by whoever sees the site; a category, as the editor's own list of them, by who changes it.
    assert operations["website.image.get"].permission == "website.view"
    assert operations["website.image.download"].permission == "website.view"
    assert operations["website.category.get"].permission == "website.manage"


#: What only the assistant's card reads, to name a record a save keeps: an image by the name of its file, a
#: category of the catalog by its name. No tool, no route, nothing live.
CARD_ONLY = {"website.image.get", "website.category.get"}
#: What only an export of the business reads, to carry each image of the page inside the file. No tool, no route.
EXPORT_ONLY = {"website.image.download"}
#: What only base's public door reads, for the business's other public pages to wear the site's look. No tool, no route.
DOOR_ONLY = {"website.public.look"}
#: What only the common QR piece reads: the cards it shows, prints and downloads as a PDF. No tool, no route.
QR_PIECE_ONLY = {"website.qr.cards"}


def test_what_visitors_read_and_the_files_of_the_screen_are_offered_to_no_model():
    told = {name: op.not_for_models for name, op in website_operations().items() if op.not_for_models}
    visitors = {"website.public.site", "website.public.catalog", "website.public.reviews"}
    files = {"website.site.preview", "website.qr.get", "website.image.upload"}
    assert told == dict.fromkeys(visitors | files, "system")


def test_saving_shows_on_its_card_what_changes_and_no_write_is_of_high_risk():
    operations = website_operations()
    assert {name for name, op in operations.items() if op.confirmation.summary} == {"website.site.save"}
    assert {name for name, op in operations.items() if op.confirmation.risk == "high"} == set()


def test_saving_says_to_read_the_whole_draft_first_and_send_it_back():
    # The save replaces the draft: what is left out goes back to empty, so it is read first.
    said = inspect.getdoc(website_operations()["website.site.save"].fn)
    assert "website.site.get" in said and "whole" in said


def test_every_field_of_the_draft_is_described_for_the_assistant():
    from apps.website.schemas import SaveIn

    schema = SaveIn.model_json_schema()
    undescribed = [
        f"{model}.{name}"
        for model, definition in [("SaveIn", schema), *schema.get("$defs", {}).items()]
        for name, field in definition.get("properties", {}).items()
        if not str(field.get("description", "")).strip()
    ]
    assert undescribed == []


def test_its_help_window_plays_the_app_s_tour_in_spanish_and_in_english():
    assert website().help.videos == {"es": "c_eaJUp0VQ4", "en": "k1rnkdX9GDU"}


#: The short video of each task, with the flows it shows: its Spanish and its English one.
TASK_VIDEOS = [
    (("WEBSITE-F01",), "JvaOnGvy-_s", "hLyBTFeITFc"),
    (("WEBSITE-F02",), "ivAQLYwuqRg", "lrgmUSOaICw"),
    (("WEBSITE-F03", "WEBSITE-F05"), "LADk7huQV5A", "LvUFTktstI4"),
    (("WEBSITE-F04", "WEBSITE-F11"), "CpHm3c5LpF8", "CJc3ij7WhNM"),
    (("WEBSITE-F07", "WEBSITE-F08", "WEBSITE-F10"), "tZQwXZW4fkM", "4PQ6LfGngyg"),
    (("WEBSITE-F09",), "gUnb_p6mwVc", "_hNFl4jyOLo"),
]


@HUB_DB
@pytest.mark.parametrize("language", ["es", "en"])
def test_each_task_of_the_help_window_shows_its_short_videos_in_the_person_s_language(language):
    assert help_videos.shown("website", language) == help_videos.by_task(TASK_VIDEOS, language)
