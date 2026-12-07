"""Events of the website app (``<app>.<entity>.<fact>``): recorded by services.py, cited by live.py; and its one
reaction to another app's event, which the outbox relay runs after the business uploads its logo."""

from typing import Any

from live.context import Scope

from base.reactions import react_with

SITE_UPDATED = "website.site.updated"
SITE_PUBLISHED = "website.site.published"
SITE_UNPUBLISHED = "website.site.unpublished"
IMAGE_UPLOADED = "website.image.uploaded"

ALL = [SITE_UPDATED, SITE_PUBLISHED, SITE_UNPUBLISHED, IMAGE_UPLOADED]
#: Event of another app → the operation of this app that reacts to it: once the business uploads a logo, the site
#: drops for good the one it had of its own (``apps.website.logo``).
REACTIONS = {"base.business.logo_changed": "website.site.forget_former_logo"}


def react(scope: Scope, name: str, payload: dict[str, Any]):
    """Run this app's reaction to the event ``name`` of ``scope`` as the system; ``None`` if it has none."""
    return react_with(REACTIONS, scope, name, payload)
