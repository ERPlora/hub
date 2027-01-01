"""The business's PIN pad (``base.access.settings_update``) and the person's profile (``base.profile.*``).
"""

import base64
import binascii
import hashlib
import io

from django.conf import settings
from django.core.exceptions import ValidationError
from django.core.files.base import ContentFile
from django.core.files.storage import storages
from django.core.validators import validate_email
from django.db import IntegrityError
from django.utils.translation import gettext, npgettext_lazy, pgettext_lazy
from live.assistant import choice_label
from live.confirm import Confirm
from live.context import OperationContext
from live.errors import InvalidPayload
from live.operations import atomic, operation
from live.outbox import record_event
from PIL import Image as PILImage
from PIL import UnidentifiedImageError

from base import access, chosen_language, events, queries
from base.media import AVATARS_FOLDER
from base.models.access import AccessSettings
from base.models.profile import Profile
from base.operations import hub_id
from base.permissions import ADMINISTER_HUB, VIEW_HOME
from base.schemas.access import AccessSettingsIn, AccessSettingsOut, AccessSettingsUpdateIn
from base.schemas.profile import (
    AvatarIn,
    AvatarOut,
    AvatarRemoveIn,
    PreferencesIn,
    PreferencesOut,
    ProfileIn,
    ProfileOut,
    ProfileUpdateIn,
)
from base.services.devices import _actor_label
from base.storage import hub_prefix


# The controls of the «PIN pad» card of Settings › General, by its words.
SHOW_PIN_PAD = pgettext_lazy("pin pad", "Show PIN pad")
ASK_AGAIN = pgettext_lazy("pin pad", "Ask again after inactivity")
UNTIL_SIGNING_OUT = pgettext_lazy("pin pad", "Until signing out")
MINUTES = pgettext_lazy("pin pad", "%(n)s min")
PIN_DIGITS = pgettext_lazy("pin pad", "PIN digits")
DIGITS = npgettext_lazy("pin pad", "%(n)s digit", "%(n)s digits", "n")


def _pin_pad_summary(ctx: OperationContext, arguments: dict, fields: list[dict]) -> list[dict]:
    """The card as the «PIN pad» card of Settings › General would read after the change: each of its controls that the
    change sets, with the value it will show. The minutes only show when it asks again after inactivity."""
    sent = {name: value for name, value in arguments.items() if value is not None}
    now = queries.access.access_settings()
    policy = sent.get("pin_policy", now.pin_policy)
    lines = []
    if "pin_policy" in sent:
        lines.append(_pin_pad_line("pin_pad", SHOW_PIN_PAD, policy != access.NEVER))
    if sent.keys() & {"pin_policy", "pin_inactivity_minutes"} and policy != access.NEVER:
        minutes = sent.get("pin_inactivity_minutes", now.pin_inactivity_minutes)
        again = MINUTES % {"n": minutes} if policy == access.ALWAYS else UNTIL_SIGNING_OUT
        lines.append(_pin_pad_line("ask_again", ASK_AGAIN, again))
    if "pin_length" in sent:
        lines.append(_pin_pad_line("pin_length", PIN_DIGITS, DIGITS % {"n": sent["pin_length"]}))
    return lines or fields


def _pin_pad_line(name: str, label, value) -> dict:
    if isinstance(value, bool):
        return {"name": name, "label": str(label), "kind": "bool", "value": value}
    return {"name": name, "label": str(label), "kind": "text", "value": str(value)}


@operation(
    "base.access.settings_update",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission=ADMINISTER_HUB,
    input=AccessSettingsUpdateIn,
    output=AccessSettingsOut,
    confirm=Confirm(risk="high", summary=_pin_pad_summary),
)
def access_settings_update(ctx: OperationContext, data: AccessSettingsUpdateIn) -> dict:
    """Changes how the business asks who is at the till: when the PIN pad asks, after how many idle minutes it asks
    again, and the length of new PINs.

    Only the fields sent change. PINs of the other length keep working until their owners change them, and the sessions
    already open keep the end they had."""
    changes = data.dict(exclude_none=True)
    if not changes:
        raise InvalidPayload(gettext("Nothing to change."), code="base.nothing_to_change")
    row = AccessSettings.objects.select_for_update().first()
    if row is None:
        try:
            with atomic():
                row = AccessSettings.objects.create()
        except IntegrityError:
            row = AccessSettings.objects.select_for_update().get()
    for field, value in changes.items():
        setattr(row, field, value)
    row.updated_by = _actor_label(ctx)
    row.save()
    record_event(ctx, events.ACCESS_SETTINGS_CHANGED, changes)
    return queries.access.access_settings_get(ctx, AccessSettingsIn())


def _profile(user) -> Profile:
    profile = Profile.objects.select_for_update().filter(username=user.get_username()).first()
    if profile is None:
        profile = Profile(username=user.get_username(), first_name=user.first_name[:150], last_name=user.last_name[:150])
    return profile


@operation(
    "base.profile.update",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission=VIEW_HOME,
    input=ProfileUpdateIn,
    output=ProfileOut,
)
def profile_update(ctx: OperationContext, data: ProfileUpdateIn) -> dict:
    """Changes how the person who asks appears in this business: first name, last name and contact email. The contact
    email gives and takes no access."""
    user = queries.profile.signed_in(ctx)
    email = data.contact_email.strip()
    if email:
        try:
            validate_email(email)
        except ValidationError:
            # Its own words: «Enter a valid email address.» is Django's, and other apps' catalogues translate it.
            raise InvalidPayload(
                gettext("Enter a valid contact email."), code="base.email_invalid", fields={"contact_email": "invalid"}
            ) from None
    profile = _profile(user)
    profile.first_name, profile.last_name, profile.contact_email = data.first_name.strip(), data.last_name.strip(), email
    profile.save()
    record_event(ctx, events.PROFILE_UPDATED, {})
    return queries.profile.profile_get(ctx, ProfileIn())


def _preferences_summary(ctx: OperationContext, arguments: dict, fields: list[dict]) -> list[dict]:
    """The card: each preference that is sent, an empty one by the choice «My profile» names it with (the business's),
    since a blank datum does not show."""
    return [
        {**field, "kind": "text", "value": str(choice_label("base", "profile", field["name"], ""))}
        if field["value"] == ""
        else field
        for field in fields
        if field["value"] is not None
    ]


@operation(
    "base.profile.preferences_set",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission=VIEW_HOME,
    input=PreferencesIn,
    output=PreferencesOut,
    confirm=Confirm(summary=_preferences_summary),
)
def preferences_set(ctx: OperationContext, data: PreferencesIn) -> dict:
    """Changes the language, theme or colours of the person who asks, applied at once and on any device of the business;
    an empty value returns to the business's.

    Only the fields sent change. A new language reaches another device at their next entry."""
    user = queries.profile.signed_in(ctx)
    profile = _profile(user)
    changes = data.model_dump(exclude_none=True)
    for field, value in changes.items():
        setattr(profile, field, value)
    profile.save()
    record_event(ctx, events.PROFILE_UPDATED, {})
    language = queries.profile.language_of(user.get_username(), ctx.scope.key) or settings.LANGUAGE_CODE
    if "language" in changes:
        chosen_language.choose(ctx.request, language)
    return {"language": language, "theme_mode": profile.theme_mode, "palette": profile.palette}


#: The largest photo, in bytes (before base64); the old Hub's.
MAX_AVATAR_BYTES = 2 * 1024 * 1024
_AVATAR_FORMATS = {"image/jpeg": ("JPEG", "jpg"), "image/png": ("PNG", "png"), "image/webp": ("WEBP", "webp")}


@operation(
    "base.profile.avatar_set",
    kind="command",
    permission=VIEW_HOME,
    input=AvatarIn,
    output=AvatarOut,
    not_for_models="system",
)
def avatar_set(ctx: OperationContext, data: AvatarIn) -> dict:
    """Sets the photo of the person who asks from a JPG, PNG or WebP image of 2 MB at most, shown only to the people of
    this business."""
    user = queries.profile.signed_in(ctx)
    refused = gettext("The photo could not be saved. Use a JPG, PNG or WebP of up to 2 MB.")
    try:
        raw = base64.b64decode(data.data_base64, validate=True)
    except (binascii.Error, ValueError):
        raise InvalidPayload(refused, code="base.avatar_invalid") from None
    pillow_format, extension = _AVATAR_FORMATS[data.content_type]
    if not raw or len(raw) > MAX_AVATAR_BYTES or not _is_image(raw, pillow_format):
        raise InvalidPayload(refused, code="base.avatar_invalid")
    name = f"{AVATARS_FOLDER}{hashlib.sha256(raw).hexdigest()}.{extension}"
    key = f"{hub_prefix(hub_id(ctx.scope))}/{name}"
    store = storages["hub_files"]
    if not store.exists(key):
        store.save(key, ContentFile(raw))
    profile = _profile(user)
    profile.avatar = name
    profile.save()
    record_event(ctx, events.PROFILE_UPDATED, {})
    return {"avatar_url": queries.profile.avatar_url(ctx, name)}


def _is_image(raw: bytes, pillow_format: str) -> bool:
    try:
        with PILImage.open(io.BytesIO(raw)) as image:
            if image.format != pillow_format:
                return False
            image.verify()
    except (UnidentifiedImageError, OSError, SyntaxError, PILImage.DecompressionBombError):
        return False
    return True


@operation(
    "base.profile.avatar_remove",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission=VIEW_HOME,
    input=AvatarRemoveIn,
    output=AvatarOut,
)
def avatar_remove(ctx: OperationContext, data: AvatarRemoveIn) -> dict:
    """Removes the photo of the person who asks from their profile."""
    user = queries.profile.signed_in(ctx)
    profile = _profile(user)
    profile.avatar = ""
    profile.save()
    record_event(ctx, events.PROFILE_UPDATED, {})
    return {"avatar_url": ""}
