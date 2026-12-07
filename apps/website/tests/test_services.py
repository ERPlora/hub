"""The website's writes: save the draft, publish it (with the catalog's snapshot and a new version), take it offline
and upload an image to the hub file store."""

import base64
import hashlib
import io
import threading
import uuid
from pathlib import Path

import pytest
from django.apps import apps
from django.core.cache import cache
from live.context import Scope
from live.errors import Conflict, InvalidPayload, PermissionDenied
from live.models import OutboxEvent
from live.operations import atomic, get
from PIL import Image as PILImage

from apps.website.models import Image, Site
from apps.website.queries.public import catalog_cache_key, page_cache_key
from apps.website import reviews, services
from apps.website.tests.conftest import (
    HUB_DB,
    HUB_DB_COMMITTED,
    PLACE_ID,
    A,
    B,
    ctx_for,
    full_content,
    google_reviews,
    with_language,
)
from base import files
from base.models import Hub
from base.tenancy.context import HubContextMismatch, current_alias, use_hub
from base.tenancy.tests import hubs
from base.tenancy.tests.concurrency import in_a_thread

pytestmark = HUB_DB


def run(name: str, data: dict | None = None, ctx=None):
    op = get(name)
    return op(ctx or ctx_for(), op.input(**(data or {})))


def save(content=None, template="classic", theme=None, ctx=None):
    return run(
        "website.site.save",
        {"template": template, "theme": theme or {}, "content": full_content() if content is None else content},
        ctx,
    )


def events(name: str) -> list[OutboxEvent]:
    return list(OutboxEvent.objects.filter(name=name).order_by("created_at"))


def png_bytes(width=4, height=3, colour=(200, 30, 30), fmt="PNG") -> bytes:
    buffer = io.BytesIO()
    PILImage.new("RGB", (width, height), colour).save(buffer, format=fmt)
    return buffer.getvalue()


def upload(raw: bytes, content_type="image/png", filename="logo.png", ctx=None):
    return run(
        "website.image.upload",
        {"filename": filename, "content_type": content_type, "data_base64": base64.b64encode(raw).decode()},
        ctx,
    )


@pytest.fixture
def services_catalog(db):
    """Two offered services in «Hair» and one without a category, as Services keeps them."""
    from apps.service.models.catalog import Category, Service

    hair = Category.objects.create(name="Hair", sort_order=1)
    Service.objects.create(name="Cut", price=1500, duration_minutes=30, category=hair)
    Service.objects.create(name="Colour", price=4000, pricing_type="from", duration_minutes=90, category=hair)
    Service.objects.create(name="Consultation", price=0, pricing_type="free", duration_minutes=15)
    Service.objects.create(name="Retired", price=1000, is_active=False)
    return hair


# Save


def test_save_keeps_the_draft_and_tells_the_editor():
    out = save(template="modern", theme={"palette": "forest", "custom": {"primary": "#AA0000", "accent": "#112233"}})

    site = Site.objects.get()
    assert (site.template, site.theme["custom"]["primary"], site.content["hero"]["title"]) == ("modern", "#aa0000", "Fresh food every day")
    assert site.updated_by == "ana"
    assert (out.template, out.published_version, out.is_live, out.has_changes) == ("modern", 0, False, True)
    assert [event.payload for event in events("website.site.updated")] == [{"id": str(site.id)}]


def test_saving_the_same_draft_again_changes_nothing():
    save()
    save()
    assert len(events("website.site.updated")) == 1


def test_changing_the_template_keeps_every_text():
    save(template="classic")
    out = save(template="bold")
    assert out.template == "bold"
    assert out.content.hero.title == "Fresh food every day"
    assert out.content.about.text == "We cook **everything** at home."


def test_only_who_manages_the_website_saves_it():
    with pytest.raises(PermissionDenied):
        save(ctx=ctx_for("hub_manager"))
    assert not Site.objects.exists()


def test_an_image_of_the_draft_is_an_upload_of_this_hub_and_its_url_is_the_servers(hub_files):
    image = upload(png_bytes())
    content = full_content(hero={"cover": {"id": str(image.id), "url": "https://evil.example/x.png"}})
    out = save(content)
    assert out.content.hero.cover.url == image.url
    assert Site.objects.get().content["hero"]["cover"] == {"id": str(image.id), "url": image.url}


def test_an_image_that_is_no_upload_of_this_hub_is_refused(hub_files, hub_b):
    with pytest.raises(InvalidPayload) as refused:
        save(full_content(about={"image": {"id": str(uuid.uuid4()), "url": ""}}))
    assert set(refused.value.fields) == {"content.about.image"}
    with use_hub(hub_b):
        other_hub = upload(png_bytes(), ctx=ctx_for(scope=B))
    with pytest.raises(InvalidPayload) as refused:
        save(full_content(hero={"cover": {"id": str(other_hub.id), "url": other_hub.url}}))
    assert set(refused.value.fields) == {"content.hero.cover"}


def test_the_gallery_keeps_its_uploads_in_their_order_with_the_servers_urls(hub_files):
    first, second = upload(png_bytes(colour=(10, 20, 30))), upload(png_bytes(colour=(40, 50, 60)))
    images = [{"id": str(second.id), "url": "https://evil.example/2.png"}, {"id": str(first.id), "url": ""}]
    out = save(full_content(gallery={"images": images}))
    assert [(image.id, image.url) for image in out.content.gallery.images] == [
        (second.id, second.url),
        (first.id, first.url),
    ]
    assert Site.objects.get().content["gallery"]["images"] == [
        {"id": str(second.id), "url": second.url},
        {"id": str(first.id), "url": first.url},
    ]


def test_a_gallery_image_that_is_no_upload_of_this_hub_is_refused_at_its_place(hub_files, hub_b):
    mine = upload(png_bytes())
    with use_hub(hub_b):
        theirs = upload(png_bytes(colour=(1, 2, 3)), ctx=ctx_for(scope=B))
    images = [{"id": str(mine.id), "url": ""}, {"id": str(theirs.id), "url": ""}, {"id": str(uuid.uuid4()), "url": ""}]
    with pytest.raises(InvalidPayload) as refused:
        save(full_content(gallery={"images": images}))
    assert set(refused.value.fields) == {"content.gallery.images.1", "content.gallery.images.2"}
    assert not Site.objects.exists()


def test_the_names_of_the_images_are_written_on_every_read_and_never_kept(hub_files):
    """What the assistant sends back names each image; the server answers the name of its file and keeps none, so what
    is kept and published stays as it always was and a published draft has no changes."""
    photo = upload(png_bytes(), filename="terraza.png")
    kept = [{"id": str(photo.id), "url": photo.url}]
    out = save(full_content(gallery={"images": [{**kept[0], "name": "otra.png"}]}))
    assert [image.name for image in out.content.gallery.images] == ["terraza.png"]
    assert Site.objects.get().content["gallery"]["images"] == kept
    run("website.site.publish")
    assert Site.objects.get().published_content["content"]["gallery"]["images"] == kept
    assert run("website.site.get").has_changes is False


def test_saving_the_site_back_as_it_was_read_changes_nothing(hub_files):
    photo = upload(png_bytes(), filename="terraza.png")
    save(full_content(hero={"cover": {"id": str(photo.id), "url": photo.url}}))
    read = run("website.site.get").model_dump(mode="json")
    assert read["content"]["hero"]["cover"]["name"] == "terraza.png"  # positive control: the names were read
    save(read["content"], template=read["template"], theme=read["theme"])
    assert len(events("website.site.updated")) == 1


def test_a_published_site_keeps_every_image_unnamed_and_has_no_changes(hub_files):
    """The cover, the photo of About us and the gallery are kept and published as they always were (id and URL), so a
    site published before the reads named its images has no changes, also after sending back what it read."""
    cover, about, photo = (
        {"id": str(image.id), "url": image.url}
        for image in (upload(png_bytes(colour=(shade, 30, 30)), filename=f"photo-{shade}.png") for shade in range(3))
    )
    save(full_content(hero={"cover": cover}, about={"image": about}, gallery={"images": [photo]}))
    run("website.site.publish")
    site = Site.objects.get()
    for content in (site.content, site.published_content["content"]):
        places = [content["hero"]["cover"], content["about"]["image"]]
        assert [*places, *content["gallery"]["images"]] == [cover, about, photo]
    read = run("website.site.get").model_dump(mode="json")
    assert read["has_changes"] is False
    save(read["content"], template=read["template"], theme=read["theme"])
    assert run("website.site.get").has_changes is False


# Publish


def test_publish_copies_the_draft_with_a_catalog_snapshot_bumps_the_version_and_clears_the_cache(
    services_catalog, django_capture_on_commit_callbacks
):
    save(template="modern", theme={"palette": "forest", "mode": "dark"})
    cache.set(page_cache_key(A.key, 0, "en", "sun", "EUR"), b"stale")
    with django_capture_on_commit_callbacks(execute=True, using=current_alias()):
        out = run("website.site.publish")
    site = Site.objects.get()
    assert (out.published_version, out.is_live) == (1, True)
    assert out.published_at is not None and site.published_at == out.published_at
    published = site.published_content
    assert (published["template"], published["theme"]["palette"], published["theme"]["mode"]) == ("modern", "forest", "dark")
    assert published["content"] == site.content
    assert published["catalog"] == {
        "source": "service",
        "show_prices": True,
        "groups": [
            {
                "name": "Hair",
                "items": [
                    {"name": "Colour", "price": 4000, "price_kind": "from", "minutes": 90},
                    {"name": "Cut", "price": 1500, "price_kind": "fixed", "minutes": 30},
                ],
            },
            {"name": "", "items": [{"name": "Consultation", "price": 0, "price_kind": "free", "minutes": 15}]},
        ],
    }
    assert [event.payload for event in events("website.site.published")] == [{"id": str(site.id), "version": 1}]
    assert cache.get(page_cache_key(A.key, 0, "en", "sun", "EUR")) is None
    # A change of the draft stays out of the page until it is published again.
    save(template="bold")
    assert Site.objects.get().published_content["template"] == "modern"
    cache.set(page_cache_key(A.key, 1, "es", "wed", "EUR"), b"old")
    with django_capture_on_commit_callbacks(execute=True, using=current_alias()):
        assert run("website.site.publish").published_version == 2
    assert Site.objects.get().published_content["template"] == "bold"
    assert cache.get(page_cache_key(A.key, 1, "es", "wed", "EUR")) is None


def test_publish_snapshots_only_the_chosen_categories(services_catalog):
    save(full_content(catalog={"category_ids": [str(services_catalog.id)]}))
    run("website.site.publish")
    groups = Site.objects.get().published_content["catalog"]["groups"]
    assert [group["name"] for group in groups] == ["Hair"]


def test_publish_with_the_catalogs_app_off_leaves_an_empty_catalog_not_an_error(monkeypatch, services_catalog):
    # flow: WEBSITE-F05 — Services has offered services, but it is off in the hub: none of them is copied.
    from apps.website import queries

    real = queries.catalog.active_apps
    monkeypatch.setattr(queries.catalog, "active_apps", lambda scope: real(scope) - {"service"})
    monkeypatch.setattr(queries.public, "active_apps", lambda scope: real(scope) - {"service"})
    save()
    run("website.site.publish")
    assert Site.objects.get().published_content["catalog"] == {"source": "service", "show_prices": True, "groups": []}


def test_publishing_a_site_never_saved_publishes_the_empty_page():
    out = run("website.site.publish")
    assert (out.published_version, out.is_live) == (1, True)
    assert Site.objects.get().published_content["content"]["hero"]["title"] == ""


def test_only_who_manages_the_website_publishes_it():
    save()
    with pytest.raises(PermissionDenied):
        run("website.site.publish", ctx=ctx_for("hub_manager"))
    assert Site.objects.get().published_version == 0


# One site per business, in its own database


def test_each_hub_saves_and_publishes_its_own_site(hub_b):
    save(template="modern", ctx=ctx_for(scope=A))
    run("website.site.publish", ctx=ctx_for(scope=A))
    with use_hub(hub_b):
        save(full_content(hero={"title": "Bea's barber shop"}), template="bold", ctx=ctx_for(scope=B))
        assert run("website.site.publish", ctx=ctx_for(scope=B)).published_version == 1
        b = Site.objects.get()
    a = Site.objects.get()
    assert (a.published_content["template"], a.published_content["content"]["hero"]["title"]) == (
        "modern",
        "Fresh food every day",
    )
    assert (b.published_content["template"], b.published_content["content"]["hero"]["title"]) == (
        "bold",
        "Bea's barber shop",
    )
    assert (a.published_version, b.published_version) == (1, 1)
    with use_hub(hub_b):
        run("website.site.unpublish", ctx=ctx_for(scope=B))
        b_is_live = Site.objects.get().is_live
    assert (Site.objects.get().is_live, b_is_live) == (True, False)


@pytest.mark.usefixtures("website_manifest")
def test_the_team_of_another_hub_never_reads_nor_changes_this_hubs_site(hub_b):
    save(template="modern", ctx=ctx_for(scope=A))
    run("website.site.publish", ctx=ctx_for(scope=A))
    save(full_content(hero={"title": "Draft only"}), template="modern", ctx=ctx_for(scope=A))
    b_admin = ctx_for(scope=B)
    with use_hub(hub_b):
        seen = run("website.site.get", ctx=b_admin)
        assert (seen.template, seen.content.hero.title, seen.published_version, seen.is_live) == ("classic", "", 0, False)
        assert "Draft only" not in run("website.site.preview", ctx=b_admin).html
        save(full_content(hero={"title": "Overwritten"}), template="bold", ctx=b_admin)
        run("website.site.unpublish", ctx=b_admin)
    a = Site.objects.get()
    assert (a.template, a.content["hero"]["title"], a.published_version, a.is_live) == ("modern", "Draft only", 1, True)
    assert run("website.site.get", ctx=ctx_for(scope=A)).content.hero.title == "Draft only"


def test_the_site_kept_in_the_business_database_is_its_site():
    # The business's database holds its one site: whatever row is there is read, changed and published.
    Site.objects.create(template="bold", content=full_content(hero={"title": "Ours"}), published_version=3, is_live=True)
    seen = run("website.site.get")
    assert (seen.template, seen.content.hero.title, seen.published_version, seen.is_live) == ("bold", "Ours", 3, True)
    save(full_content(hero={"title": "Ours again"}), template="modern")
    assert (Site.objects.get().template, Site.objects.count()) == ("modern", 1)


def test_an_image_kept_in_the_business_database_is_its_upload():
    image = Image.objects.create(
        key=image_key_of(b"ours"), sha256="0" * 64, content_type="image/png", width=1, height=1, size=1
    )
    save(full_content(about={"image": {"id": str(image.id), "url": ""}}))
    assert Site.objects.get().content["about"]["image"]["id"] == str(image.id)


FORMER = {"id": "0192f7c2-6a1b-7c3d-9e4f-5a6b7c8d9e0f", "url": f"/p/media/{'c' * 32}/website/img/abc.png"}


def test_the_logo_the_site_had_of_its_own_stays_with_a_save_and_goes_with_a_publication():
    # flow: WEBSITE-F07 — the bar had a logo of its own before it took the business's: a save keeps it, and a
    # publication carries the draft's, so the page still shows it while the business has none.
    save()
    Site.objects.update(former_logo=FORMER)
    save(full_content(hero={"title": "Ours"}, topbar={"name": "Pepe", "logo": None}))
    assert (Site.objects.get().former_logo, Site.objects.get().content["topbar"]) == (FORMER, {"name": "Pepe"})
    run("website.site.publish")
    assert Site.objects.get().published_content["former_logo"] == FORMER
    Site.objects.update(former_logo={})
    run("website.site.publish")
    assert "former_logo" not in Site.objects.get().published_content


def forget(logo="0a1b2c3d4e5f6071.png", ctx=None):
    return run("website.site.forget_former_logo", {"logo": logo}, ctx)


def test_the_business_uploading_its_logo_drops_the_former_logo_of_the_draft_and_of_the_publication():
    # flow: WEBSITE-F10 — the site's logo of its own is shown only until the business uploads its own.
    save()
    Site.objects.update(former_logo=FORMER)
    run("website.site.publish")
    publication = Site.objects.get().published_content
    assert forget().forgotten is True
    site = Site.objects.get()
    assert site.former_logo == {}
    assert site.published_content == {key: value for key, value in publication.items() if key != "former_logo"}


def test_a_publication_with_the_former_logo_is_dropped_too_when_the_draft_has_none():
    save()
    run("website.site.publish")
    Site.objects.update(published_content={**Site.objects.get().published_content, "former_logo": FORMER})
    assert forget().forgotten is True
    assert "former_logo" not in Site.objects.get().published_content


def test_removing_the_business_logo_changes_no_site():
    save()
    Site.objects.update(former_logo=FORMER)
    assert forget("").forgotten is False
    assert Site.objects.get().former_logo == FORMER


def test_with_nothing_to_forget_no_site_is_created_or_written():
    assert forget().forgotten is False
    assert not Site.objects.exists()
    save()
    updated_at = Site.objects.get().updated_at
    assert forget().forgotten is False
    assert (Site.objects.get().former_logo, Site.objects.get().updated_at) == ({}, updated_at)


def test_forgetting_the_former_logo_in_one_hub_leaves_the_other_hub_s_site_as_it_was(hub_b):
    save()
    Site.objects.update(former_logo=FORMER)
    with use_hub(hub_b):
        save(ctx=ctx_for(scope=B))
        Site.objects.update(former_logo=FORMER)
        assert forget(ctx=ctx_for(scope=B)).forgotten is True
        assert Site.objects.get().former_logo == {}
    assert Site.objects.get().former_logo == FORMER


def test_taking_offline_a_site_never_saved_keeps_it_unsaved():
    out = run("website.site.unpublish")
    assert (out.published_version, out.is_live) == (0, False)
    assert not Site.objects.exists()


def test_publishing_and_taking_offline_drop_what_is_kept_in_the_business_s_currency(django_capture_on_commit_callbacks):
    # What is kept is keyed by the business's currency: dropping it asks for that currency, never the euro's.
    Hub.objects.filter(slug=A.key).update(country="PL")
    save()
    run("website.site.publish")
    cache.set(page_cache_key(A.key, 1, "en", "mon", "PLN"), b"page")
    cache.set(catalog_cache_key(A.key, 1, "es", "PLN"), {"groups": []})
    with django_capture_on_commit_callbacks(execute=True, using=current_alias()):
        run("website.site.publish")
    assert cache.get(page_cache_key(A.key, 1, "en", "mon", "PLN")) is None
    assert cache.get(catalog_cache_key(A.key, 1, "es", "PLN")) is None
    cache.set(page_cache_key(A.key, 2, "es", "sun", "PLN"), b"page")
    with django_capture_on_commit_callbacks(execute=True, using=current_alias()):
        run("website.site.unpublish")
    assert cache.get(page_cache_key(A.key, 2, "es", "sun", "PLN")) is None


# Take offline


def test_taking_the_site_offline_keeps_its_version_and_publishing_again_goes_on(django_capture_on_commit_callbacks):
    save()
    run("website.site.publish")
    cache.set(page_cache_key(A.key, 1, "en", "mon", "EUR"), b"page")
    with django_capture_on_commit_callbacks(execute=True, using=current_alias()):
        out = run("website.site.unpublish")
    assert (out.published_version, out.is_live) == (1, False)
    assert cache.get(page_cache_key(A.key, 1, "en", "mon", "EUR")) is None
    assert len(events("website.site.unpublished")) == 1
    # Already offline: nothing to do, nothing recorded.
    run("website.site.unpublish")
    assert len(events("website.site.unpublished")) == 1
    assert run("website.site.publish").published_version == 2


def test_only_who_manages_the_website_takes_it_offline():
    run("website.site.publish")
    with pytest.raises(PermissionDenied):
        run("website.site.unpublish", ctx=ctx_for("hub_manager"))


# Images


def test_image_upload_stores_a_content_hashed_key_in_hub_files(hub_files):
    raw = png_bytes(4, 3)
    image = upload(raw)
    hub = Hub.objects.get(slug=A.key)
    sha = hashlib.sha256(raw).hexdigest()
    key = f"hub-{hub.id.hex}/website/img/{sha[:16]}.png"
    assert hub_files.exists(key)
    with hub_files.open(key) as stored:
        assert stored.read() == raw
    assert image.url == f"/p/media/{hub.id.hex}/website/img/{sha[:16]}.png"
    assert (image.width, image.height, image.size, image.content_type) == (4, 3, len(raw), "image/png")
    row = Image.objects.get(id=image.id)
    assert (row.key, row.sha256, row.filename) == (key, sha, "logo.png")
    assert [event.payload for event in events("website.image.uploaded")] == [{"id": str(image.id)}]


def test_an_upload_belongs_to_its_hub(hub_files, hub_b):
    raw = png_bytes()
    a_image = upload(raw, ctx=ctx_for(scope=A))
    with use_hub(hub_b):
        b_image = upload(raw, ctx=ctx_for(scope=B))
        # The same file on each hub: each saves it with its own upload, never the other's.
        save(full_content(hero={"cover": {"id": str(b_image.id), "url": ""}}), ctx=ctx_for(scope=B))
    assert a_image.id != b_image.id
    # Each upload is kept in its own business's database only.
    assert Image.objects.filter(id=a_image.id).exists() and not Image.objects.filter(id=b_image.id).exists()
    with pytest.raises(InvalidPayload) as refused:
        save(full_content(hero={"cover": {"id": str(b_image.id), "url": ""}}), ctx=ctx_for(scope=A))
    assert set(refused.value.fields) == {"content.hero.cover"}


def test_the_same_image_twice_is_one_file_and_one_row(hub_files):
    raw = png_bytes()
    assert upload(raw).id == upload(raw, filename="again.png").id
    assert Image.objects.count() == 1
    # The name of its file is the one it was first uploaded with (hub#679: the assistant's card says it so).
    assert Image.objects.get().filename == "logo.png"


@pytest.mark.parametrize(
    "raw,content_type",
    [
        (b"not an image at all", "image/png"),
        (png_bytes(fmt="JPEG"), "image/png"),
        (png_bytes(fmt="GIF"), "image/webp"),
        (b"", "image/png"),
    ],
)
def test_an_upload_that_is_not_an_image_of_its_type_is_refused(hub_files, raw, content_type):
    with pytest.raises(InvalidPayload) as refused:
        upload(raw, content_type=content_type)
    assert set(refused.value.fields) == {"data_base64"}
    assert not Image.objects.exists()


def test_an_upload_that_is_not_base64_is_refused(hub_files):
    with pytest.raises(InvalidPayload):
        run("website.image.upload", {"filename": "x.png", "content_type": "image/png", "data_base64": "@@@"})


def test_an_upload_over_5_mb_is_refused(hub_files):
    # A valid PNG followed by padding: 5 MB and one byte, still under the input's base64 bound.
    raw = png_bytes()
    raw += b"\0" * (5 * 1024 * 1024 + 1 - len(raw))
    with pytest.raises(InvalidPayload) as refused:
        upload(raw)
    assert "5 MB" in refused.value.fields["data_base64"]


def test_an_image_too_large_in_pixels_is_refused(hub_files):
    with pytest.raises(InvalidPayload):
        upload(png_bytes(8001, 1))


def test_only_who_manages_the_website_uploads(hub_files):
    with pytest.raises(PermissionDenied):
        upload(png_bytes(), ctx=ctx_for("hub_manager"))


def test_a_scope_that_is_no_hub_has_nowhere_to_keep_images(hub_files):
    # An upload runs in its own business only: for a scope that is none, it is refused before anything is kept.
    with pytest.raises(HubContextMismatch):
        upload(png_bytes(), ctx=ctx_for(scope=Scope("host", "nohub")))
    assert not Image.objects.exists()
    assert hub_files.listdir("") == ([], [])


# Images and the plan's space for files, the same as Files (WEBSITE-F04)


def plan_space(limit: int, slug: str = A.key) -> None:
    """The SaaS's photo of ``slug`` includes ``limit`` bytes for the business's files."""
    Hub.objects.filter(slug=slug).update(state={"plan": {"max_storage_bytes": limit}})


def files_upload(content: bytes, name: str = "full.dat", ctx=None):
    """Files (``base.file.upload``) keeps ``content`` at the top of the business's files."""
    return run("base.file.upload", {"folder": "", "name": name, "content_base64": base64.b64encode(content).decode()}, ctx)


def image_key_of(raw: bytes, slug: str = A.key) -> str:
    """Where the website keeps the PNG ``raw`` of ``slug`` in the hub file store."""
    return f"hub-{Hub.objects.get(slug=slug).id.hex}/website/img/{hashlib.sha256(raw).hexdigest()[:16]}.png"


#: What Files already keeps in the tests that fill the plan's space.
KEPT = b"\0" * 1024


def test_an_image_past_the_plans_space_is_refused_with_the_reason_and_code_of_files(hub_files):
    raw = png_bytes()
    plan_space(len(KEPT) + len(raw) - 1)
    files_upload(KEPT)

    said = {}
    for language in ("en", "es"):
        with pytest.raises(Conflict) as refused:
            upload(raw, ctx=with_language(ctx_for(), language))
        with pytest.raises(Conflict) as by_files:
            files_upload(raw, "logo.png", with_language(ctx_for(), language))
        assert (refused.value.status, refused.value.code) == (409, "base.file_no_space")
        assert refused.value.message == by_files.value.message
        said[language] = refused.value.message

    assert said["en"] != said["es"]
    assert not Image.objects.exists()
    assert not hub_files.exists(image_key_of(raw))
    assert not events("website.image.uploaded")


def test_up_to_the_plans_space_the_image_is_kept_and_files_counts_it(hub_files):
    raw = png_bytes()
    plan_space(len(KEPT) + len(raw))
    files_upload(KEPT)

    image = upload(raw)

    assert Image.objects.get(id=image.id).size == len(raw)
    assert hub_files.exists(image_key_of(raw))
    with pytest.raises(Conflict) as full:
        files_upload(b"x", "one more.dat")
    assert full.value.code == "base.file_no_space"


def test_the_same_image_again_takes_no_more_space(hub_files):
    raw = png_bytes()
    plan_space(len(raw))
    first = upload(raw)

    again = upload(raw)

    assert again.id == first.id
    assert Image.objects.count() == 1


def test_an_image_whose_file_is_already_kept_takes_no_more_space(hub_files):
    # The file is in the store (named by its content) without its row: keeping the row adds nothing to the store.
    raw = png_bytes()
    hub_files.save(image_key_of(raw), io.BytesIO(raw))
    plan_space(len(raw))

    image = upload(raw)

    assert Image.objects.get(id=image.id).key == image_key_of(raw)


def test_one_business_full_does_not_refuse_another_ones_image(hub_files, hub_b):
    raw = png_bytes()
    plan_space(len(KEPT), A.key)
    plan_space(len(raw), B.key)
    files_upload(KEPT)

    with pytest.raises(Conflict):
        upload(raw)
    with use_hub(hub_b):
        image = upload(raw, ctx=ctx_for(scope=B))
        assert Image.objects.filter(id=image.id).exists()
        # And B's own space is the one that counts: its plan, exactly filled by that image, refuses one more of its
        # images (A's plan, with room to spare for it, would let it through).
        another = png_bytes(colour=(30, 200, 30))
        with pytest.raises(Conflict) as full:
            upload(another, ctx=ctx_for(scope=B))

    assert hub_files.exists(image_key_of(raw, B.key))
    assert not hub_files.exists(image_key_of(raw, A.key))
    assert full.value.code == "base.file_no_space"
    assert not hub_files.exists(image_key_of(another, B.key))


def test_without_a_space_in_its_plan_an_image_is_kept_however_full_the_store(hub_files):
    files_upload(KEPT)

    assert upload(png_bytes()).size == len(png_bytes())


def test_the_plans_space_is_base_s_one_check_and_its_sentence_is_not_the_website_s(hub_files, monkeypatch):
    # The website asks base's own check (hub#406), never a copy of Files' check and its sentence that a change of the
    # limit or of what it says would miss.
    asked = []
    monkeypatch.setattr(
        files.space, "refuse_past_the_space", lambda store, hub, size, *, limit_bytes: asked.append((hub, size, limit_bytes))
    )
    raw = png_bytes()
    plan_space(len(raw) - 1)

    upload(raw)  # base's check (here, one that lets everything in) decides: the website keeps the image

    assert asked == [(Hub.objects.get(slug=A.key).id, len(raw), len(raw) - 1)]
    catalogue = Path(apps.get_app_config("website").path, "locale", "es", "LC_MESSAGES", "django.po").read_text()
    assert 'msgid "There is no space left for that file: your plan includes %(space)s."' not in catalogue


# Two sessions of the business at once (threads, real transactions, a plan with room for both: on Free's the second
# would wait for its turn, not for the first one's row)


def while_the_first_holds(first, second):
    """Runs ``first`` in its own session, its transaction kept open once it has run, and ``second`` in another one
    meanwhile: their outcomes (an error raised is the outcome), and whether the second waited for the first's COMMIT."""
    ran, release = threading.Event(), threading.Event()

    def holding():
        with atomic():
            out = first()
            ran.set()
            release.wait(5)
        return out

    outcomes = [None, None]
    holder = in_a_thread(holding, outcomes, 0)
    holder.start()
    assert ran.wait(5), outcomes
    waiter = in_a_thread(second, outcomes, 1)
    waiter.start()
    waiter.join(0.3)
    waited = waiter.is_alive()
    release.set()
    holder.join(5)
    waiter.join(5)
    return outcomes[0], outcomes[1], waited


@HUB_DB_COMMITTED
@pytest.mark.usefixtures("plan_with_room")
def test_two_first_saves_at_once_leave_one_site_and_neither_fails():
    # The first save of a hub creates its row: another one at the same moment waits for it and saves after it,
    # never a duplicate key (a 500).
    held, second, waited = while_the_first_holds(lambda: save(template="modern"), lambda: save(template="bold"))
    assert not isinstance(held, Exception) and held.template == "modern", held
    assert not isinstance(second, Exception) and second.template == "bold", second
    assert waited, "the second save did not wait for the first one's row"
    assert Site.objects.count() == 1
    assert Site.objects.get().template == "bold"


# A hub with its own database


@pytest.mark.django_db(databases=hubs.HUB_DATABASES)
def test_in_a_hub_with_its_own_database_what_follows_a_write_waits_for_that_hubs_commit(
    hub_a, google, django_capture_on_commit_callbacks
):
    # The operation's transaction is on the hub's alias: what runs after its COMMIT (Google's reviews, dropping the
    # cached page) waits for that COMMIT, never for one of control's (``default``), which would run it at once.
    ctx = ctx_for(scope=Scope("host", hub_a.slug))
    content = full_content(reviews={"place_ref": PLACE_ID}, catalog={"source": None})
    with use_hub(hub_a):
        with (
            django_capture_on_commit_callbacks(using=hubs.HUB_A_ALIAS) as on_the_hub,
            django_capture_on_commit_callbacks() as on_control,
        ):
            save(content, ctx=ctx)
            run("website.site.publish", ctx=ctx)
            run("website.site.unpublish", ctx=ctx)

    assert on_control == []
    # The save's new place (Google), the publication's page and reviews, and taking it offline's page; the rest is
    # live's notice of each event.
    website_callbacks = [
        callback.func.__name__
        for callback in on_the_hub
        if getattr(callback, "func", None) in (services.refresh_reviews, services.forget_cached)
    ]
    assert website_callbacks == ["refresh_reviews", "forget_cached", "refresh_reviews", "forget_cached"]
    assert google == []


@HUB_DB_COMMITTED
@pytest.mark.usefixtures("plan_with_room")
def test_two_uploads_of_one_image_at_once_in_a_hub_with_its_own_database_keep_one_row_and_neither_fails(hub_files):
    # The second one's row waits for the first one's COMMIT and then finds it: its duplicate is recovered from on the
    # hub's own connection, never on control's (``default``), which would leave the hub's transaction aborted (a 500).
    raw = png_bytes()
    held, second, waited = while_the_first_holds(lambda: upload(raw), lambda: upload(raw))
    assert not isinstance(held, Exception) and held is not None, held
    assert not isinstance(second, Exception), second
    assert waited, "the second upload did not wait for the first one's row"
    assert second.id == held.id
    assert Image.objects.count() == 1


# Google's reviews


@pytest.fixture
def google(monkeypatch, settings):
    """``reviews.load`` as Google answers it (no network): the payload for the place, counting the calls."""
    settings.GOOGLE_PLACES_API_KEY = "test-key"
    calls = []

    def load(slug, ref, address):
        calls.append((slug, ref, list(address)))
        payload = google_reviews(place_ref=ref)
        cache.set(reviews.reviews_key(slug, PLACE_ID), payload, reviews.TTL)
        return payload

    monkeypatch.setattr(reviews, "load", load)
    return calls


def test_saving_a_new_place_asks_google_after_the_commit_and_keeps_the_answer_in_the_site(
    google, django_capture_on_commit_callbacks
):
    with django_capture_on_commit_callbacks(execute=True, using=current_alias()):
        out = save(full_content(reviews={"place_ref": PLACE_ID}))
    # The save answers before Google is asked (after its COMMIT); the next read of the site has the reviews.
    assert out.reviews.state == "waiting"
    assert google == [(A.key, PLACE_ID, ["Gran Vía 1", "28013 Madrid"])]
    assert Site.objects.get().reviews_snapshot["place_id"] == PLACE_ID
    status = run("website.site.get").reviews
    assert (status.state, status.rating, status.count) == ("ready", 4.7, 128)
    # Saving again with the same place does not ask again; another place does.
    with django_capture_on_commit_callbacks(execute=True, using=current_alias()):
        save(full_content(reviews={"place_ref": PLACE_ID}, hero={"title": "Other"}))
    assert len(google) == 1
    link = f"https://www.google.com/maps/place/?q=place_id:{PLACE_ID}"
    with django_capture_on_commit_callbacks(execute=True, using=current_alias()):
        save(full_content(reviews={"place_ref": link}))
    assert [ref for _slug, ref, _address in google] == [PLACE_ID, link]


def test_a_hidden_section_or_no_place_asks_google_nothing(google, django_capture_on_commit_callbacks):
    with django_capture_on_commit_callbacks(execute=True, using=current_alias()):
        save(full_content(reviews={"place_ref": PLACE_ID, "hidden": True}))
        save(full_content(reviews={"place_ref": ""}))
    assert google == []
    assert Site.objects.get().reviews_snapshot == {}


def test_publishing_drops_what_is_kept_and_asks_google_again(google, monkeypatch, django_capture_on_commit_callbacks):
    with django_capture_on_commit_callbacks(execute=True, using=current_alias()):
        save(full_content(reviews={"place_ref": PLACE_ID}))
    cache.set(reviews.reviews_key(A.key, PLACE_ID), {**google_reviews(), "count": 1}, reviews.TTL)
    forgotten = []
    real_forget = reviews.forget
    monkeypatch.setattr(reviews, "forget", lambda *args: (forgotten.append(args), real_forget(*args)))
    with django_capture_on_commit_callbacks(execute=True, using=current_alias()):
        run("website.site.publish")
    assert forgotten == [(A.key, PLACE_ID, ["Gran Vía 1", "28013 Madrid"])]
    assert len(google) == 2
    assert reviews.cached(A.key, PLACE_ID, [])["count"] == 128


def test_an_answer_already_kept_is_not_written_to_the_site_again(google, monkeypatch):
    from apps.website.services import refresh_reviews

    save(full_content(reviews={"place_ref": PLACE_ID}))
    kept = google_reviews(count=7)
    cache.set(reviews.reviews_key(A.key, PLACE_ID), kept, reviews.TTL)
    monkeypatch.setattr(reviews, "load", lambda slug, ref, address: reviews.cached(slug, ref, address))
    assert refresh_reviews(A, Site.objects.get().content) == kept
    assert Site.objects.get().reviews_snapshot == {}


def test_each_hub_keeps_its_own_reviews(google, django_capture_on_commit_callbacks, hub_b):
    with use_hub(hub_b):
        with django_capture_on_commit_callbacks(execute=True, using=current_alias()):
            save(full_content(reviews={"place_ref": PLACE_ID}), ctx=ctx_for(scope=B))
        assert Site.objects.get().reviews_snapshot["place_id"] == PLACE_ID
    assert google[0][0] == B.key

