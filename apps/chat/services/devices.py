"""Remembering a customer's device: made with its cookie the first time it writes or opens a link, and joined to the
conversations it may see."""

from live.context import OperationContext

from apps.chat.keys import COOKIE, COOKIE_AGE, hash_key, new_device_key
from apps.chat.models import Conversation, Device, DeviceConversation
from apps.chat.queries.devices import device_of
from base.public_door import keep_cookie


def remembered(ctx: OperationContext) -> Device:
    """This browser's device; a new one, whose cookie the answer leaves, if its cookie names none."""
    device = device_of(ctx)
    if device is not None:
        return device
    key = new_device_key()
    device = Device.objects.create(key_hash=hash_key(key))
    keep_cookie(ctx.request, COOKIE, key, COOKIE_AGE)
    return device


def hold(device: Device, conversation: Conversation) -> None:
    DeviceConversation.objects.get_or_create(device=device, conversation=conversation)
