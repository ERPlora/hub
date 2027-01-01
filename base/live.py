"""Live queries of base: the Home's three and the device's notices, re-run after the events the modules' hooks name;
and the way in's: the grid of «Switch user», the devices, the PIN pad's dial and «My profile».

Each step, panel and counter names in ``refresh_on`` the events that change it; base
follows the union of them per query, fixed from the start like every declaration. The SaaS's photo
(``base.hub.state_applied``) re-runs the three: it may turn apps on or off and change the country or the vertical. What
Settings › Data does to the business (a load, an undo, a reset) re-runs them too, and its own queries: the copies of
its data follow each step of a reset, which the worker tells after its COMMIT in control.
"""

from live.live_registry import live
from live.meta import module_configs

from base import events
from base.events import (
    APP_EVENTS,
    DATA_EVENTS,
    FAILED_EVENT_CREATED,
    FAILED_EVENT_DISCARDED,
    FAILED_EVENT_RETRIED,
    FILE_EVENTS,
    HUB_DATA_RESET,
    HUB_REGISTERED,
    HUB_RESET_PROGRESSED,
    HUB_STATE_APPLIED,
    HUB_USAGE_MEASURED,
)

#: What changes the failed events: the relay gives one up, who runs the business resends or discards one.
FAILED_EVENTS = [FAILED_EVENT_CREATED, FAILED_EVENT_RETRIED, FAILED_EVENT_DISCARDED]


def events_of(hook: str) -> list[str]:
    """The events that re-run base's query of ``hook`` (``setup``, ``widgets``, ``bell`` or ``notices``): an app
    turned on or off (by the business, or by the photo's rights) brings its hooks or takes them away."""
    named = {event for config in module_configs() for item in getattr(config, hook) for event in item.refresh_on}
    return sorted(named | {HUB_STATE_APPLIED, *APP_EVENTS})


live("base.setup.status", on=sorted({*events_of("setup"), *DATA_EVENTS}))
live("base.widget.list", on=sorted({*events_of("widgets"), *DATA_EVENTS}))
# The failed events of System change the bell's row of them too, the roles of the business the one to review them, and
# what support answers a person, or they read of it, their own.
live(
    "base.bell.counters",
    on=sorted(
        {*events_of("bell"), *DATA_EVENTS, *FAILED_EVENTS, *events.ROLE_EVENTS, *events.SUPPORT_CHAT_EVENTS}
    ),
)
live("base.notice.list", on=sorted({*events_of("notices"), *events.SUPPORT_CHAT_EVENTS}))

# ── Apps ───────────────────────────────────────────────────────────────────────────────────────────────────────
# The SaaS's photo gives or takes the right to a paid module (base.entitlement) and carries the plan's limit of apps;
# the business turns apps on and off (base.activation): the Apps screen follows both.
live("base.app.list", on=sorted([HUB_STATE_APPLIED, *APP_EVENTS]))
# The plan and the members come in the photo too: «Usage and plan» follows it, and the size of the business's own
# database the nightly measurement keeps (base.usage).
live("base.plan.usage", on=[HUB_STATE_APPLIED, HUB_USAGE_MEASURED])

# ── Data: blueprints, imports and reset ───────────────
# A load, an undo or a reset re-runs the Home (above: the Home up to date without reloading), the catalogue
# (the Home's card asks whether the business is still empty) and the list of loads of Settings › Data.
live("base.blueprint.list", on=sorted({HUB_STATE_APPLIED, *DATA_EVENTS}))
# A load that waits for an app says how its setup goes: the list follows the apps too.
live("base.import.list", on=sorted({*DATA_EVENTS, *APP_EVENTS}))
# The copies of the business's data and its last reset: each step of a reset the worker takes (copying, emptying,
# failed; a copy made), and the reset done.
live("base.hub.dumps", on=sorted([HUB_RESET_PROGRESSED, HUB_DATA_RESET]))

# ── Business settings and the hub's context ───────────────
# The SaaS registers the business again when its owner changes its name, time zone or language on erplora.com, and
# whoever runs it changes its logo here: Settings › Business follows both without reloading.
live("base.business.get", on=[HUB_REGISTERED, events.BUSINESS_LOGO_CHANGED])

# ── System ─────────────────────────────────────────────────────────────────────────────────────────────────────
# The failed events follow the relay, who resends or discards them, and the photo (it turns their app on or off).
live("base.failed_event.list", on=sorted([HUB_STATE_APPLIED, *FAILED_EVENTS, *APP_EVENTS]))
# The cards the apps on put in «Usage and plan»: an app turned on or off brings its cards or takes them away.
live("base.system.cards", on=sorted([HUB_STATE_APPLIED, *APP_EVENTS]))
# The status: the photo, and every reconnection of the stream (a deploy) sends it again with the new release.
live("base.system.status", on=[HUB_STATE_APPLIED])
# The log: what a new event brings shows when the tab opens again; a failed event changes the level of its row at once.
live("base.event.list", on=sorted([HUB_STATE_APPLIED, *FAILED_EVENTS]))

# ── Files ──────────────────────────────────────────────────────────────────────────────────────────────────────
# Files' listing follows every write of the business's files (from any device) and the photo (the plan's space).
live("base.file.list", on=sorted([HUB_STATE_APPLIED, *FILE_EVENTS]))

# The way in: the grid of «Switch user» follows the PINs, the people (the photo), the dial and the devices.
_DEVICES = [events.DEVICE_MODE_CHANGED, events.DEVICE_RENAMED, events.DEVICE_REMOVED, events.DEVICES_PRUNED]
live(
    "base.access.faces",
    on=sorted(
        {events.PIN_SET, HUB_STATE_APPLIED, events.ACCESS_SETTINGS_CHANGED, events.PROFILE_UPDATED, *_DEVICES}
        # A PIN taken away leaves the grid.
        | {events.PERSON_PIN_REMOVED}
    ),
)
live("base.device.list", on=sorted(_DEVICES))
# What this device is: shared or personal, or gone.
_THIS_DEVICE = [events.DEVICE_MODE_CHANGED, events.DEVICE_REMOVED, events.DEVICES_PRUNED]
live("base.device.current", on=sorted(_THIS_DEVICE))
live("base.access.settings", on=[events.ACCESS_SETTINGS_CHANGED])
# An open till's idle lock follows the business's «Ask again after inactivity» and this device's own mode, and its
# «Switch user» also who has a PIN: one chosen or taken away, and people who come or go in the photo.
_PIN_HOLDERS = [events.PIN_SET, events.PERSON_PIN_REMOVED, HUB_STATE_APPLIED]
live("base.session.idle", on=sorted({events.ACCESS_SETTINGS_CHANGED, *_THIS_DEVICE, *_PIN_HOLDERS}))
live("base.profile.get", on=sorted({events.PROFILE_UPDATED, events.PIN_SET, events.ACCESS_SETTINGS_CHANGED}))

# ── People and permissions ─────────────────────────────────────────────────────────────────────────────────────────
# Employees › Personal and a person's page follow the ways in (a PIN chosen or taken away, a badge), the names of «My
# profile», the photo (erplora.com's people and roles, and the plan's places) and the business's own roles (one given to
# a person, or renamed).
_PEOPLE = sorted({events.PIN_SET, events.PROFILE_UPDATED, HUB_STATE_APPLIED, *events.PERSON_EVENTS, *events.ROLE_EVENTS})
live("base.person.list", on=_PEOPLE)
live("base.person.detail", on=_PEOPLE)
# The roles and what each allows: the photo brings the basic ones and their people, the business makes its own, and an
# app turned on or off adds or takes away its panel and what a role of the business has left to review.
_ROLES = sorted({HUB_STATE_APPLIED, *APP_EVENTS, *events.ROLE_EVENTS})
live("base.role.list", on=_ROLES)
live("base.role.detail", on=_ROLES)
# The business's own fields, and the records of the apps that are on.
live("base.record_field.list", on=sorted([HUB_STATE_APPLIED, *APP_EVENTS, *events.CUSTOM_FIELD_EVENTS]))
live("base.record_field.entities", on=sorted([HUB_STATE_APPLIED, *APP_EVENTS]))
# «No access» names who can give it: the photo brings the people and their roles, «My profile» their names.
live("base.access.grantors", on=sorted({HUB_STATE_APPLIED, events.PROFILE_UPDATED}))
# A device's own access: erplora.com's photo brings the roles, and the device reads its session again when it changes.
live("base.session.access", on=[HUB_STATE_APPLIED])
# The keys follow their own making, rotating and revoking; the apps a key may reach, the photo (a paid app comes or goes).
live("base.api_key.list", on=sorted({HUB_STATE_APPLIED, *events.API_KEY_EVENTS, *APP_EVENTS}))
# Approvals follow each approval given, each pass spent and each action done without needing one; who may approve, the
# ways in, the photo and the business's own roles (the roles).
live("base.approval.list", on=sorted(events.APPROVAL_EVENTS))
# The API's documentation: shown or hidden. The document itself is asked once (far bigger than a live result may be).
live("base.api_doc.settings", on=[events.API_DOC_SETTINGS_CHANGED])
# Support access: turned on or off, and each entry of support.
live("base.support_access.get", on=sorted({events.SUPPORT_ACCESS_CHANGED, events.SUPPORT_ACCESS_ENTERED}))
# What support answered the person and they have not read: an open conversation reads itself again by it.
live("base.support.unread", on=sorted(events.SUPPORT_CHAT_EVENTS))
_APPROVERS = {events.PIN_SET, events.PROFILE_UPDATED, HUB_STATE_APPLIED, *events.PERSON_EVENTS, *events.ROLE_EVENTS}
live("base.approval.approvers", on=sorted(_APPROVERS))
