"""A template's own logo (INVOICE-F39): uploaded as the business's logo is, kept in Invoicing's public folder and shown
by the template; without one, the template shows the business's logo, and without that, none."""

import base64
import hashlib
import io
import json

import pytest
from django.apps import apps
from live import assistant as shared
from live.errors import InvalidPayload, NotFound, PermissionDenied
from live.models import OutboxEvent
from PIL import Image as PILImage

from apps.invoice.tests.conftest import HUB_DB, ctx_for, run
from base.operations import hub_id
from base.storage import hub_prefix, media_url
from base.tenancy.tests.business import A
from base.tests.assistant_context import asked, said_yes, turn
from base.tests.test_images import hub_files as hub_files

pytestmark = HUB_DB

FOLDER = "invoice/logos/"


def png(colour=(200, 40, 0)) -> bytes:
    buffer = io.BytesIO()
    PILImage.new("RGB", (60, 20), colour).save(buffer, "PNG")
    return buffer.getvalue()


def upload_of(raw: bytes, content_type: str = "image/png") -> dict:
    return {"filename": "logo.png", "content_type": content_type, "data_base64": base64.b64encode(raw).decode()}


def name_of(raw: bytes) -> str:
    return f"{hashlib.sha256(raw).hexdigest()[:16]}.png"


def served(name: str, folder: str = FOLDER) -> str:
    return media_url(hub_id(A), f"{folder}{name}")


def template(name: str = "Reformas"):
    return run("invoice.template.create", {"name": name})


def set_logo(saved, raw: bytes, ctx=None):
    return run("invoice.template.logo_set", {"template_id": str(saved.id), **upload_of(raw)}, ctx)


def remove_logo(saved, ctx=None):
    return run("invoice.template.logo_remove", {"template_id": str(saved.id)}, ctx)


def shown(saved):
    found = run("invoice.template.get", {"template_id": str(saved.id)})
    return found.logo_url, found.own_logo


def saved_events() -> int:
    return OutboxEvent.objects.filter(name="invoice.template.saved").count()


def test_its_folder_is_served_to_anyone_as_the_documents_that_show_it_are():
    config = apps.get_app_config("invoice")
    assert (config.public_media, getattr(config, "members_media", [])) == ([FOLDER], [])


def test_a_template_shows_its_own_logo_once_uploaded(hub_files):
    saved = template()
    raw = png()

    answer = set_logo(saved, raw)

    assert (answer.logo_url, answer.own_logo) == (served(name_of(raw)), True)
    assert shown(saved) == (served(name_of(raw)), True)
    assert hub_files.exists(f"{hub_prefix(hub_id(A))}/{FOLDER}{name_of(raw)}")
    assert saved_events() == 2


def test_without_its_own_logo_a_template_shows_the_businesss_and_without_that_none(hub_files):
    saved = template()
    assert shown(saved) == ("", False)

    business = png((0, 0, 0))
    run("base.business.logo_set", upload_of(business), ctx_for("hub_owner"))
    assert shown(saved) == (served(name_of(business), "logo/"), False)

    set_logo(saved, png())
    remove_logo(saved)
    assert shown(saved) == (served(name_of(business), "logo/"), False)


def test_removing_a_logo_it_does_not_have_tells_nothing(hub_files):
    saved = template()
    remove_logo(saved)
    assert saved_events() == 1


def test_a_file_that_is_not_the_image_it_claims_is_refused_and_nothing_changes(hub_files):
    saved = template()
    with pytest.raises(InvalidPayload) as refused:
        run(
            "invoice.template.logo_set",
            {"template_id": str(saved.id), **upload_of(png(), content_type="image/jpeg")},
        )
    assert set(refused.value.fields) == {"data_base64"}
    assert shown(saved) == ("", False)


def test_an_employee_neither_uploads_nor_removes_a_templates_logo(hub_files):
    saved = template()
    employee = ctx_for("hub_employee")
    with pytest.raises(PermissionDenied):
        set_logo(saved, png(), employee)
    with pytest.raises(PermissionDenied):
        remove_logo(saved, employee)


def test_the_logo_of_a_template_that_does_not_exist_is_not_found(hub_files):
    saved = template()
    run("invoice.template.delete", {"template_id": str(saved.id)})
    with pytest.raises(NotFound):
        set_logo(saved, png())


# Asked in the assistant's chat


def attached(raw: bytes) -> dict:
    url = f"data:image/png;base64,{base64.b64encode(raw).decode()}"
    photo = {"type": "image_url", "image_url": {"url": url}, "filename": "reformas.png"}
    return {"role": "user", "content": [{"type": "text", "text": "ponle este logo al modelo Reformas"}, photo]}


def called(action: str, **arguments) -> dict:
    return {"call_id": "c1", "name": shared.tool_name(f"invoice.template.{action}"), "arguments": json.dumps(arguments)}


def said(card: dict) -> list[tuple]:
    return [(field["label"], field["value"]) for field in card["fields"]]


def test_the_image_attached_in_the_chat_becomes_the_templates_logo_after_its_card(hub_files):
    owner, saved, raw = ctx_for("hub_owner", language="es"), template(), png()
    image = {"filename": "reformas.png", "content_type": "image/png", "data_base64": "reformas.png"}
    asking = called("logo_set", template_id=str(saved.id), **image)
    messages = [attached(raw), asked(asking)]

    drawn = turn(owner, messages, [asking])
    assert said(drawn["confirm"]) == [("Modelo", "Reformas"), ("Logo", "reformas.png")]
    assert shown(saved) == ("", False)

    done = said_yes(owner, messages, drawn)
    assert [(ran["name"], ran["outcome"]) for ran in done["executed"]] == [("invoice.template.logo_set", "ok")]
    assert shown(saved) == (served(name_of(raw)), True)


def test_a_templates_logo_is_removed_after_a_card_that_names_the_template(hub_files):
    owner, saved = ctx_for("hub_owner", language="es"), template()
    set_logo(saved, png())
    asking = called("logo_remove", template_id=str(saved.id))
    messages = [{"role": "user", "content": "quítale el logo al modelo Reformas"}, asked(asking)]

    drawn = turn(owner, messages, [asking])
    assert said(drawn["confirm"]) == [("Modelo", "Reformas")]

    said_yes(owner, messages, drawn)
    assert shown(saved) == ("", False)
