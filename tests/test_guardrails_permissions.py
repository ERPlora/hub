"""Guardrail of the permissions: no operation of the Hub is open to every employee by omission.

``live.operations.Operation`` checks ``ctx.has(op.permission)`` before it runs, and ``OperationContext.has(None)`` is
``True``: an ``@operation(..., permission=None)`` runs for anyone with a context on the business (any role, and on a
route with ``auth=None`` nobody at all). Forgetting ``permission=`` therefore opens an operation to every employee. Here
every operation of the Hub without one must be in :data:`OPEN_OPERATIONS`, closed and with its reason; what the list
names must still exist and still be open, so it never rots; and each kind of reason is held to what it promises (an open
command is the platform's alone, refused to a business's owner with every permission; what checks its permissions
itself refuses without them).

The second half pins that ERPlora's staff (``is_staff``/``is_superuser``: maintenance and support, in the Hub admin on
the platform host ``hubs.erplora.com/admin`` and nowhere else) is no customer: a business's ``admin``/``owner`` is a
role of its ``Membership``, never ``is_staff``. Already pinned elsewhere, not repeated here:

- the customer's door never makes nor leaves a staff or superuser copy: ``base/tests/test_services.py`` (
  ``test_the_local_copy_of_a_customer_is_never_staff``, ``test_a_local_copy_raised_to_staff_is_lowered_on_its_next_entry``,
  ``test_one_account_at_both_doors_has_a_separate_local_user_at_each``) and ``base/tests/test_auth_views.py``
  (``TestCallback::test_a_platform_role_never_opens_a_customer_session``);
- the admin is 404 off the platform host for an anonymous visitor and a superuser without a noted host:
  ``base/tests/test_middleware.py`` (``test_the_admin_is_not_found_outside_the_platform_host``).
"""

import pytest
from django.contrib.auth import get_user_model
from django.contrib.auth.models import AnonymousUser
from django.contrib.sessions.middleware import SessionMiddleware
from django.test import RequestFactory
from live.context import OperationContext
from live.errors import PermissionDenied
from live.operations import registry

from base.auth import RedeemedUser
from base.models import Membership
from base.permissions import access_for
from base.registry import REGISTRY_SCOPE
from base.services.sessions import open_admin_session_from_saas, open_session_from_saas
from base.tenancy.context import HubContextMissing, use_hub
from base.tenancy.tests.business import A, HUB_DB, on_hub_a
from control.models.hubs import Hub

# ── Why an operation may have no permission ───────────────────────────────────────────────────────────────────────

#: The business's public website, read by its anonymous visitors (``auth=None``): nothing hidden leaves the Hub.
PUBLIC = "public website"
#: What the caller's own session says about itself, and nothing about anyone else.
OWN_SESSION = "own session"
#: The way in of a shared device of the business, shown before anyone is in.
DEVICE_DOOR = "device door"
#: The platform's alone (the SaaS through the signed ``/internal``, the worker, a ``manage.py`` command, the Hub
#: admin): the operation refuses anyone else itself (``base.registry.internal_only``).
PLATFORM = "platform"
#: It needs one of several permissions, which one operation cannot name: it checks them itself, first.
CHECKED_INSIDE = "checked inside"

#: Every operation of the Hub without a permission, with its reason: ``name → (kind, why)``. Closed on purpose: a new
#: one is either given its permission or added here with a reason a reviewer can weigh.
OPEN_OPERATIONS: dict[str, tuple[str, str]] = {
    "appointment.appointment.find": (
        CHECKED_INSIDE,
        "appointment.change_own_appointment or appointment.delete_appointment, what the writes on one appointment it "
        "checks before the assistant's card ask for (APPOINTMENT-F03 to F05, F07 to F09, F11, F17, F22); no route and no "
        "assistant tool.",
    ),
    "appointment.service.find": (
        CHECKED_INSIDE,
        "appointment.add_own_appointment or appointment.change_own_appointment, what booking and changing "
        "appointments ask for: the assistant's card names each service of theirs by it (APPOINTMENT-F01, F04, F12, F14, "
        "F21); no route and no assistant tool.",
    ),
    "appointment.service.find_all": (
        CHECKED_INSIDE,
        "appointment.add_own_appointment or appointment.change_own_appointment, what the bookings and changes it checks "
        "before the assistant's card ask for (APPOINTMENT-F01, F04, F12, F14, F21); no route and no assistant tool.",
    ),
    "appointment.staff.find": (
        CHECKED_INSIDE,
        "appointment.add_own_appointment, appointment.change_own_appointment or appointment.manage_schedule, what the "
        "bookings, changes and blocked periods it checks before the assistant's card ask for (APPOINTMENT-F01, F04, F12, "
        "F14, F16, F21); no route and no assistant tool.",
    ),
    "base.access.door": (
        DEVICE_DOOR,
        "The PIN pad of a trusted shared device, before anyone signs in: names and initials of who may "
        "enter with a PIN there, never an email or an account; anyone else hears it with nobody in it.",
    ),
    "base.demo.code_create": (PLATFORM, "The SaaS asks for the one-time entry code of a demo (/internal)."),
    "base.demo.create": (PLATFORM, "The SaaS opens a demo (/internal)."),
    "base.demo.expire": (
        PLATFORM,
        "manage.py demo_expire, and the Hub admin's «Expire now» for the platform's admins (staff and superuser).",
    ),
    "base.demo.get": (PLATFORM, "manage.py demo_expire reads the demo's status once done."),
    "base.demo.purge": (PLATFORM, "The worker's reaper and manage.py demo_expire purge an ended demo."),
    "base.hub.by_slugs": (PLATFORM, "seed_local_hubs --check reads the registry's status of a and b."),
    "base.hub.cancel": (PLATFORM, "The SaaS cancels a business (/internal)."),
    "base.hub.dump_list": (
        PLATFORM,
        "The SaaS reads the copies of a business's data and their links of 15 minutes (/internal/hubs/{id}/dumps).",
    ),
    "base.hub.get": (PLATFORM, "The SaaS reads a registry row it never heard ready from (/internal)."),
    "base.hub.register": (PLATFORM, "The SaaS registers or renames a business (/internal)."),
    "base.hub.reset_apply": (
        PLATFORM,
        "The worker empties the sections of a reset whose copy it kept (base.worker), in the business's own database.",
    ),
    "base.hub.purge": (PLATFORM, "The worker leaves the tombstone of a business past its 90 days."),
    "base.hub.restore": (PLATFORM, "The SaaS restores a cancelled business (/internal)."),
    "base.hub.platform_rename": (PLATFORM, "manage.py create_platform_hub --rename; internal_only refuses anyone else."),
    "base.hub.seed_local": (PLATFORM, "seed_local_hubs registers a and b, in local development only (DEBUG)."),
    "base.hub.state_apply": (PLATFORM, "The SaaS's photo of a business: plan, apps, members and roles (/internal)."),
    "base.hub_user.sync": (PLATFORM, "Inside the photo's own transaction: the people of the business's database."),
    "base.list.export": (
        CHECKED_INSIDE,
        "The download of a list (BASE-F138) asks the permission of the list it reads, by calling that list with the "
        "caller's context; a name that is no list is refused before anything is read.",
    ),
    **{
        name: (
            CHECKED_INSIDE,
            "The common QR piece (BASE-F141) asks the permission of the source whose cards it shows or downloads, by "
            "calling that source with the caller's context; a name that is no source of cards is refused before "
            "anything is read.",
        )
        for name in ("base.qr_card.page", "base.qr_card.pdf")
    },
    "base.session.me": (
        OWN_SESSION,
        "The SPA's own session, read at start: an anonymous visitor gets no user and no permission (the login).",
    ),
    "base.session.revoke": (PLATFORM, "The SaaS ends an account's sessions (/internal, back-channel logout)."),
    "base.support_access.enter": (
        PLATFORM,
        "/auth/callback notes the entry of a person of ERPlora's support, before there is an actor, when the business "
        "lets support in.",
    ),
    "base.support.receive": (PLATFORM, "The SaaS tells that support answered a person of the business (/internal)."),
    "base.app.activation_settle": (
        PLATFORM,
        "The worker turns on, or marks failed, the apps whose tables it has just made in the business's own database "
        "(base.worker); internal_only refuses anyone else.",
    ),
    "base.app.close_requires": (
        PLATFORM,
        "manage.py close_requires turns on, in each business, what an app on needs and is off; internal_only refuses "
        "anyone else.",
    ),
    "base.hub.cut_finish": (
        PLATFORM,
        "The last step of manage.py cut_shared_hubs: a business that shared control's database gets its own "
        "in control's registry; internal_only refuses anyone else.",
    ),
    "base.usage.list": (
        PLATFORM,
        "The SaaS's collect_hub_usage reads what each business used on a day, measured that night (/internal/usage).",
    ),
    "cart_checkout.cart.find": (
        CHECKED_INSIDE,
        "cart_checkout.manage_cart or cart_checkout.checkout, what the writes it checks before the assistant's card "
        "ask for (CART_CHECKOUT-F02, F04, F05, F06, F08); no route and no assistant tool.",
    ),
    "cash_register.session.find": (
        CHECKED_INSIDE,
        "cash_register.add_count, cash_register.add_movement or cash_register.close_session, what the three writes it "
        "checks before the assistant's card ask for (CASH_REGISTER-F05, CASH_REGISTER-F06, CASH_REGISTER-F09); no route "
        "and no assistant tool.",
    ),
    "control.cluster.close": (
        PLATFORM,
        "The Hub admin's «Close to new hubs» on a database cluster, for the platform's admins (staff and superuser).",
    ),
    "control.cluster.create": (
        PLATFORM,
        "The Hub admin registers a database cluster, for the platform's admins (staff and superuser).",
    ),
    "control.cluster.delete": (
        PLATFORM,
        "The Hub admin deletes a database cluster no hub is on, for the platform's admins (staff and superuser).",
    ),
    "control.cluster.sizes": (
        PLATFORM,
        "The Hub admin's sizes of the hubs' databases on a cluster, for the platform's staff (support only reads).",
    ),
    "control.cluster.update": (
        PLATFORM,
        "The Hub admin edits a database cluster, for the platform's admins (staff and superuser).",
    ),
    "control.copy.recover": (
        PLATFORM,
        "The Hub admin's «Recover into the business…» on a separate copy, for the platform's admins (staff and "
        "superuser); the worker creates what the business lacks by each app's own operation.",
    ),
    "control.freeze.get": (
        PLATFORM,
        "The Hub admin's freeze switch, read by the platform's staff (support only reads): frozen, since when, by whom.",
    ),
    "control.freeze.set": (
        PLATFORM,
        "The Hub admin freezes or lifts the platform for a database upgrade, for the platform's admins (staff and "
        "superuser); the worker and migrate_hubs read it.",
    ),
    "control.hub.move": (
        PLATFORM,
        "The Hub admin's «Move to cluster…», for the platform's admins (staff and superuser); the worker moves it.",
    ),
    "control.hub.move_cancel": (
        PLATFORM,
        "The Hub admin's «Cancel the move», for the platform's admins (staff and superuser); the worker undoes it.",
    ),
    "control.hub.restore": (
        PLATFORM,
        "The Hub admin puts a hub back as it was at a moment, for the platform's admins (staff and superuser); the "
        "worker restores it.",
    ),
    "control.hub.restore_aside": (
        PLATFORM,
        "The Hub admin's «Restore to a separate copy…», for the platform's admins (staff and superuser); the worker "
        "makes the copy next to the business, which is never closed nor changed.",
    ),
    "customer.customer.duplicate": (
        CHECKED_INSIDE,
        "customer.merge or customer.view, what merging two cards asks for and, since a manager approves it, what the "
        "person who asks for that approval holds (CUSTOMER-F13); no route and no assistant tool.",
    ),
    "customer.customer.find": (
        CHECKED_INSIDE,
        "customer.manage, customer.delete or customer.erase, what the writes that take a card by its id or its words "
        "ask for before the assistant's card (CUSTOMER-F04, F06, F07, F16); no route and no assistant tool.",
    ),
    "customer.customer.merge_target": (
        CHECKED_INSIDE,
        "customer.merge or customer.view, as customer.customer.duplicate, for the card that stays in a merge "
        "(CUSTOMER-F13); no route and no assistant tool.",
    ),
    "customer.customer.said": (
        CHECKED_INSIDE,
        "customer.manage or customer.record_activity, what the writes that hang a note, an activity or a consent from "
        "a card, or put it on an order, ask for before the assistant's card (CUSTOMER-F05, F14, F15, F19, F24); no "
        "route and no assistant tool.",
    ),
    "customer.field.find": (
        CHECKED_INSIDE,
        "customer.configure or customer.view, what changing and deleting a custom field ask for and, since a manager "
        "approves them, what the person who asks for that approval holds (CUSTOMER-F29); no route and no assistant "
        "tool.",
    ),
    "customer.group.find": (
        CHECKED_INSIDE,
        "customer.configure, customer.delete or customer.view, what changing (approved by a manager) and deleting a "
        "group ask for (CUSTOMER-F27); no route and no assistant tool.",
    ),
    "customer.tag.find": (
        CHECKED_INSIDE,
        "customer.configure, customer.delete or customer.view, what changing (approved by a manager) and deleting a "
        "tag ask for (CUSTOMER-F28); no route and no assistant tool.",
    ),
    "email_inbox.conversation.find": (
        CHECKED_INSIDE,
        "email_inbox.view or email_inbox.reply, what the writes on a conversation it checks before the assistant's card "
        "ask for (EMAIL_INBOX-F07, F09, F15, F16, F17, F18); no route and no assistant tool.",
    ),
    "inventory.product.check": (
        CHECKED_INSIDE,
        "inventory.adjust_stock or inventory.change_product, what the writes it checks before the assistant's card ask "
        "for (a count and a write-off, INVENTORY-F14 and F15; putting a product in a category or taking it out, "
        "INVENTORY-F08); no route and no assistant tool.",
    ),
    "invoice.invoice.customer": (
        CHECKED_INSIDE,
        "invoice.add_invoice, what issuing an invoice asks for, and converting a quote too, which issues one: checked "
        "inside, so that the card of a quote's conversion never lends it to whoever may only make quotes "
        "(INVOICE-F03, F05, F35); no route and no assistant tool.",
    ),
    "invoice.invoice.find": (
        CHECKED_INSIDE,
        "invoice.add_invoice, invoice.view_invoice or invoice.rectify_invoice, what the writes that take an invoice by "
        "its number ask before the assistant's card (emailing, marking paid, replacing, printing, rectifying); no route "
        "and no assistant tool.",
    ),
    "online_booking.booking.find": (
        CHECKED_INSIDE,
        "online_booking.confirm_booking, change_booking or delete_booking, what the five writes of the inbox it checks "
        "before the assistant's card ask for (ONLINE_BOOKING-F02 to F06); no route and no assistant tool.",
    ),
    "payment.payment.find": (
        CHECKED_INSIDE,
        "payment.approve_payment or payment.add_payment, what approving and cancelling, and sending and completing, "
        "the writes it checks before the assistant's card, ask for (PAYMENT-F03, PAYMENT-F04, PAYMENT-F05); no route "
        "and no assistant tool.",
    ),
    "printing.printer.find": (
        CHECKED_INSIDE,
        "printing.print or printing.manage_settings, what the writes it checks before the assistant's card ask for "
        "(PRINTING-F16): testing a printer or its drawer, and changing it; no route and no assistant tool.",
    ),
    "reservation.reservation.named": (
        CHECKED_INSIDE,
        "reservation.change_reservation or reservation.delete_reservation, what the writes it checks before the "
        "assistant's card ask for (RESERVATION-F07, F10 to F12, F20); no route and no assistant tool.",
    ),
    "sale.order_line.dish": (
        CHECKED_INSIDE,
        "sale.add_sale, sale.take_payment or sale.discount_over_limit, what each write of a check's lines asks, for "
        "the assistant's card to name a dish of a menu it finds inside the menu of its line (SALE-F12); no route and "
        "no assistant tool.",
    ),
    "sale.order_line.menu": (
        CHECKED_INSIDE,
        "sale.add_sale, sale.take_payment or sale.discount_over_limit, what each write of a check's lines asks, for "
        "the assistant's card to name the menu of a line, and what adding a menu to a check checks before it "
        "(SALE-F12); no route and no assistant tool.",
    ),
    "schedule.override.find": (
        CHECKED_INSIDE,
        "schedule.change or schedule.delete, what the two writes it checks before the assistant's card ask for "
        "(SCHEDULE-F06, SCHEDULE-F13); no route and no assistant tool.",
    ),
    "schedule.special_day.find": (
        CHECKED_INSIDE,
        "schedule.change or schedule.delete, what the two writes it checks before the assistant's card ask for "
        "(SCHEDULE-F06, SCHEDULE-F13); no route and no assistant tool.",
    ),
    "staff.account.check": (
        CHECKED_INSIDE,
        "staff.add_member or staff.change_member, what the two writes it checks before the assistant's card ask for "
        "(STAFF-F01, STAFF-F03); no route and no assistant tool.",
    ),
    "staff.member.find": (
        CHECKED_INSIDE,
        "staff.change_member or staff.delete_member, what the writes it checks before the assistant's card ask for "
        "(STAFF-F02, STAFF-F05, STAFF-F06); no route and no assistant tool.",
    ),
    "staff.member.holder": (
        CHECKED_INSIDE,
        "staff.manage_settings or staff.manage_time_off, what the writes it checks before the assistant's card ask for "
        "(STAFF-F13, STAFF-F17); no route and no assistant tool.",
    ),
    "staff.member.current": (
        OWN_SESSION,
        "The caller's own staff record, its id and name only, never the pay: a cashier who does not see the team "
        "still sells as herself (SALE-F16).",
    ),
    "verifactu.record.find": (
        CHECKED_INSIDE,
        "verifactu.correct_record or verifactu.transmit_record, what correcting, cancelling, sending, reconciling and "
        "retrying a record ask for: it finds the record they take by its invoice's number before the assistant's card "
        "(VERIFACTU-F22, F24, F25, F27, F30, BASE-F97); no route and no assistant tool.",
    ),
    "website.public.catalog": (PUBLIC, "The published website's catalogue, for its visitors."),
    "website.public.look": (
        PUBLIC,
        "The published website's look, which base's public door hands the business's other public pages with their "
        "HTML; no route and no assistant tool.",
    ),
    "website.public.reviews": (PUBLIC, "The published website's reviews, for its visitors."),
    "website.public.site": (PUBLIC, "The published website, for its visitors."),
    "whatsapp_inbox.conversation.find": (
        CHECKED_INSIDE,
        "whatsapp_inbox.view, whatsapp_inbox.reply or whatsapp_inbox.erase, what the writes on a conversation it checks "
        "before the assistant's card ask for (WHATSAPP_INBOX-F05, F07, F10, F20, F32, F35, F36, F37); no route and no "
        "assistant tool.",
    ),
}

KINDS = frozenset({PUBLIC, OWN_SESSION, DEVICE_DOOR, PLATFORM, CHECKED_INSIDE})

HOW_TO_FIX = (
    "Give each the permission its callers must hold (`permission=\"<app>.<action>\"`, declared in the app's "
    "`permissions` and granted in its `role_permissions`). Only if anyone with a session on the business, or the "
    "public, may run it on purpose, add it to OPEN_OPERATIONS in tests/test_guardrails_permissions.py with its kind "
    "and its reason."
)


def open_in_the_registry() -> set[str]:
    return {name for name, op in registry.items() if op.permission is None}


def of_kind(kind: str) -> list[str]:
    return sorted(name for name, (listed_kind, _) in OPEN_OPERATIONS.items() if listed_kind == kind)


def test_every_operation_without_a_permission_is_listed_with_its_reason():
    unlisted = sorted(open_in_the_registry() - OPEN_OPERATIONS.keys())
    assert not unlisted, (
        f"These operations run for any employee of the business (or anyone, on a public route): {unlisted}. "
        + HOW_TO_FIX
    )


def test_the_list_names_only_operations_that_exist_and_are_still_open():
    gone = sorted(name for name in OPEN_OPERATIONS if name not in registry)
    closed = sorted(name for name in OPEN_OPERATIONS if name in registry and registry[name].permission is not None)
    assert not gone, f"OPEN_OPERATIONS names operations that no longer exist: {gone}. Take them out of the list."
    assert not closed, f"These operations have a permission now: {closed}. Take them out of OPEN_OPERATIONS."


def test_every_reason_says_its_kind_and_why():
    for name, (kind, why) in OPEN_OPERATIONS.items():
        assert kind in KINDS, f"{name}: {kind!r} is no kind of reason ({sorted(KINDS)})."
        assert why.strip(), f"{name}: say why it needs no permission."


def test_an_open_command_is_the_platform_s_alone():
    # Anyone may read what is theirs or public; nobody but the platform writes without a permission.
    writes = sorted(
        name
        for name, (kind, _) in OPEN_OPERATIONS.items()
        if name in registry and registry[name].kind != "query" and kind != PLATFORM
    )
    assert not writes, f"These commands would let any employee write: {writes}. " + HOW_TO_FIX


def an_owner_of_a() -> object:
    user = get_user_model().objects.create_user(username="saas:1")
    Membership.objects.create(user=user, host=A.key, role=Membership.Role.OWNER)
    return user


@HUB_DB
@pytest.mark.parametrize("name", of_kind(PLATFORM))
def test_the_platform_s_operations_refuse_a_business_s_owner_with_every_permission(name, hub_a):
    # The worst case on a business's host: its owner, holding every permission there is.
    op = registry[name]
    ctx = OperationContext(scope=A, actor=an_owner_of_a(), permissions=frozenset({"*"}))
    with use_hub(hub_a), pytest.raises(PermissionDenied) as refused:
        op(ctx, op.input.model_construct())
    assert refused.value.code == "base.internal_only"


@HUB_DB
@pytest.mark.parametrize("name", of_kind(CHECKED_INSIDE))
def test_what_checks_its_permissions_itself_refuses_without_them(name, hub_a):
    # The positive side (who holds one of them reads) is each app's own test (apps/staff/tests/test_queries_accounts.py).
    op = registry[name]
    employee = get_user_model().objects.create_user(username="saas:2")
    Membership.objects.create(user=employee, host=A.key, role=Membership.Role.EMPLOYEE)
    ctx = OperationContext(scope=A, actor=employee, permissions=frozenset())
    with use_hub(hub_a), pytest.raises(PermissionDenied):
        op(ctx, op.input.model_construct())


# ── ERPlora's staff is no customer ────────────────────────────────────────────────────────────────────────────────

HUB_HOST = f"{A.key}.localhost:8000"
PLATFORM_HOST = "hubs.localhost:8000"
#: One SaaS account that is both the platform's admin and the owner of a business.
ROOT_AS_STAFF = RedeemedUser(user_id="7", email="root@erplora.com", name="Root", locale="en", role="platform_admin")
ROOT_AS_OWNER = RedeemedUser(user_id="7", email="root@erplora.com", name="Root", locale="en", role="hub_owner")


def door_request(host: str) -> object:
    """The callback's request on ``host``, with its session, as ``base.middleware`` leaves it."""
    request = RequestFactory().post("/auth/callback", HTTP_HOST=host)
    SessionMiddleware(lambda r: None).process_request(request)
    request.session.save()
    request.user = AnonymousUser()
    request.platform_host = host == PLATFORM_HOST
    if not request.platform_host:
        request.hub = Hub.objects.get(slug=A.key)
    return request


def with_the_session_of(client, request) -> None:
    request.session.save()
    client.cookies["sessionid"] = request.session.session_key


def staff_session(client) -> object:
    """``client`` with the staff's session of the Hub admin, opened on the platform host as the SaaS vouched."""
    request = door_request(PLATFORM_HOST)
    user = open_admin_session_from_saas(request, ROOT_AS_STAFF)
    with_the_session_of(client, request)
    return user


def customer_session(client) -> object:
    """``client`` with the owner's session of business A, opened on its host as the SaaS vouched."""
    request = door_request(HUB_HOST)
    with use_hub(request.hub):
        user = open_session_from_saas(request, ROOT_AS_OWNER, A.key)
    with_the_session_of(client, request)
    return user


def me(client, host=HUB_HOST) -> dict:
    return client.get("/api/me", HTTP_HOST=host).json()


@on_hub_a
def test_a_staff_session_on_a_business_s_host_is_anonymous_and_never_holds_everything(client, settings):
    settings.SAAS_URL = "http://localhost:8001"
    staff = staff_session(client)
    assert (staff.is_staff, staff.is_superuser) == (True, True)
    assert client.get("/admin/", HTTP_HOST=PLATFORM_HOST).status_code == 200  # it is a session where it was opened

    assert client.get("/api/demo/items", HTTP_HOST=HUB_HOST).status_code == 401
    assert (me(client)["user"], me(client)["permissions"]) == (None, [])
    page = client.get("/demo/items", HTTP_HOST=HUB_HOST, HTTP_ACCEPT="text/html")
    assert (page.status_code, b'id="hub-jump"' in page.content) == (200, True)  # the jump to the SaaS's login


@HUB_DB
def test_on_a_business_s_host_a_superuser_holds_only_what_its_membership_there_gives(hub_a):
    staff = get_user_model().objects.create_user("saas-staff:7", is_staff=True, is_superuser=True)
    assert access_for(staff, A) == frozenset()

    raised = get_user_model().objects.create_user("saas:7", is_staff=True, is_superuser=True)
    Membership.objects.create(user=raised, host=A.key, role=Membership.Role.EMPLOYEE)
    plain = get_user_model().objects.create_user("saas:8")
    Membership.objects.create(user=plain, host=A.key, role=Membership.Role.EMPLOYEE)
    with use_hub(hub_a):
        assert access_for(raised, A) == access_for(plain, A)
        assert "*" not in access_for(raised, A)


@HUB_DB
def test_outside_a_business_what_a_person_who_is_not_its_owner_may_do_is_refused_not_guessed(hub_a):
    """The role a business gave a person is in that business's own database: with none entered there is no telling
    whether they hold one, so the answer is a failure and never the wider role of their invitation."""
    manager = get_user_model().objects.create_user("saas:9")
    Membership.objects.create(user=manager, host=A.key, role=Membership.Role.MANAGER)

    with pytest.raises(HubContextMissing):
        access_for(manager, A)


@pytest.mark.django_db
def test_the_superuser_s_wildcard_is_the_platform_s_alone():
    staff = get_user_model().objects.create_user("saas-staff:7", is_staff=True, is_superuser=True)
    assert access_for(staff, REGISTRY_SCOPE) == {"*"}
    assert access_for(get_user_model().objects.create_user("saas:8"), REGISTRY_SCOPE) == frozenset()


@on_hub_a
def test_a_staff_session_from_before_the_host_rule_holds_nothing_on_a_business_s_host(client):
    # A session with no host noted (opened before the host rule) stays valid where it is used until it expires: on a
    # business's host the staff copy is one more user without a Membership there.
    staff = get_user_model().objects.create_user("saas-staff:7", is_staff=True, is_superuser=True)
    client.force_login(staff)

    assert client.get("/api/demo/items", HTTP_HOST=HUB_HOST).status_code == 403
    assert me(client)["permissions"] == []


@on_hub_a
@pytest.mark.parametrize("path", ["/admin/", "/admin/base/membership/", "/admin/hub/a/"])
def test_the_admin_is_not_found_on_a_business_s_host_with_a_customer_s_or_the_staff_s_session(client, path):
    customer_session(client)
    assert client.get("/api/demo/items", HTTP_HOST=HUB_HOST).status_code == 200  # the owner's session works there
    for method in (client.get, client.post):
        response = method(path, HTTP_HOST=HUB_HOST)
        assert (response.status_code, response.has_header("Location")) == (404, False)

    staff_session(client)
    for method in (client.get, client.post):
        response = method(path, HTTP_HOST=HUB_HOST)
        assert (response.status_code, response.has_header("Location")) == (404, False)
