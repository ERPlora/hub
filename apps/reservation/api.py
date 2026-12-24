"""Ninja routes of the reservation app: each route calls exactly one operation and holds no logic.

No path parameters (as ``apps.demo``): a record travels in the input (query string on GET, body on POST), by
its id or as a person says it. The reactions to Customers (the platform's own writes) have no route.
"""

from live.ninja import bind, run_operation
from ninja import Query, Router

from apps.reservation import queries, services
from apps.reservation.schemas.availability import DayIn, TablesIn
from apps.reservation.schemas.blocked_dates import BlockedDateIn, BlockedDateListIn, BlockedDateRefIn
from apps.reservation.schemas.reservations import (
    CancelIn,
    ReservationIn,
    ReservationListIn,
    ReservationPatchIn,
    ReservationRefIn,
)
from apps.reservation.schemas.settings import SettingsIn
from apps.reservation.schemas.slots import TimeSlotIn, TimeSlotListIn, TimeSlotRefIn
from apps.reservation.schemas.waitlist import (
    WaitlistConvertIn,
    WaitlistIn,
    WaitlistListIn,
    WaitlistPatchIn,
    WaitlistRefIn,
)

router = Router(tags=["reservation"])


# Reservations


@bind(router, "reservation.reservation.list", "/reservation/reservations")
async def reservation_list(request, params: Query[ReservationListIn]):
    return await run_operation(request, queries.reservations.list_reservations, params)


@bind(router, "reservation.reservation.get", "/reservation/reservations/detail")
async def reservation_get(request, params: Query[ReservationRefIn]):
    return await run_operation(request, queries.reservations.get_reservation, params)


@bind(router, "reservation.reservation.create", "/reservation/reservations", status=201)
async def reservation_create(request, data: ReservationIn):
    return await run_operation(request, services.reservations.create_reservation, data)


@bind(router, "reservation.reservation.update", "/reservation/reservations/update")
async def reservation_update(request, data: ReservationPatchIn):
    return await run_operation(request, services.reservations.update_reservation, data)


@bind(router, "reservation.reservation.confirm", "/reservation/reservations/confirm")
async def reservation_confirm(request, data: ReservationRefIn):
    return await run_operation(request, services.lifecycle.confirm_reservation, data)


@bind(router, "reservation.reservation.seat", "/reservation/reservations/seat")
async def reservation_seat(request, data: ReservationRefIn):
    return await run_operation(request, services.lifecycle.seat_reservation, data)


@bind(router, "reservation.reservation.complete", "/reservation/reservations/complete")
async def reservation_complete(request, data: ReservationRefIn):
    return await run_operation(request, services.lifecycle.complete_reservation, data)


@bind(router, "reservation.reservation.cancel", "/reservation/reservations/cancel")
async def reservation_cancel(request, data: CancelIn):
    return await run_operation(request, services.lifecycle.cancel_reservation, data)


@bind(router, "reservation.reservation.no_show", "/reservation/reservations/no_show")
async def reservation_no_show(request, data: ReservationRefIn):
    return await run_operation(request, services.lifecycle.no_show_reservation, data)


@bind(
    router, "reservation.reservation.delete", "/reservation/reservations/delete",
    description="Deletes a reservation from the book for good (by id, or by its guest and day); its table is freed. "
    "Cancelling it (reservation.reservation.cancel) keeps it in the book with its reason.",
)
async def reservation_delete(request, data: ReservationRefIn):
    return await run_operation(request, services.lifecycle.delete_reservation, data)


@bind(
    router,
    "reservation.reservation.release_unconfirmed",
    "/reservation/reservations/release_unconfirmed",
)
async def reservation_release_unconfirmed(request):
    return await run_operation(request, services.lifecycle.release_unconfirmed)


# Availability


@bind(router, "reservation.availability.day", "/reservation/availability/day")
async def availability_day(request, params: Query[DayIn]):
    return await run_operation(request, queries.availability.day_availability, params)


@bind(router, "reservation.availability.tables", "/reservation/availability/tables")
async def availability_tables(request, params: Query[TablesIn]):
    return await run_operation(request, queries.availability.free_tables, params)


# Slots


@bind(router, "reservation.time_slot.list", "/reservation/time_slots")
async def time_slot_list(request, params: Query[TimeSlotListIn]):
    return await run_operation(request, queries.slots.list_slots, params)


@bind(router, "reservation.time_slot.create", "/reservation/time_slots", status=201)
async def time_slot_create(request, data: TimeSlotIn):
    return await run_operation(request, services.slots.create_slot, data)


@bind(router, "reservation.time_slot.get", "/reservation/time_slots/detail")
async def time_slot_get(request, params: Query[TimeSlotRefIn]):
    return await run_operation(request, queries.slots.get_slot, params)


@bind(router, "reservation.time_slot.delete", "/reservation/time_slots/delete")
async def time_slot_delete(request, data: TimeSlotRefIn):
    return await run_operation(request, services.slots.delete_slot, data)


# Blocked dates


@bind(router, "reservation.blocked_date.list", "/reservation/blocked_dates")
async def blocked_date_list(request, params: Query[BlockedDateListIn]):
    return await run_operation(request, queries.blocked_dates.list_blocked, params)


@bind(
    router, "reservation.blocked_date.create", "/reservation/blocked_dates", status=201
)
async def blocked_date_create(request, data: BlockedDateIn):
    return await run_operation(request, services.blocked_dates.create_blocked, data)


@bind(router, "reservation.blocked_date.get", "/reservation/blocked_dates/detail")
async def blocked_date_get(request, params: Query[BlockedDateRefIn]):
    return await run_operation(request, queries.blocked_dates.get_blocked, params)


@bind(router, "reservation.blocked_date.delete", "/reservation/blocked_dates/delete")
async def blocked_date_delete(request, data: BlockedDateRefIn):
    return await run_operation(request, services.blocked_dates.delete_blocked, data)


# Waitlist


@bind(router, "reservation.waitlist.list", "/reservation/waitlist")
async def waitlist_list(request, params: Query[WaitlistListIn]):
    return await run_operation(request, queries.waitlist.list_waitlist, params)


@bind(router, "reservation.waitlist.get", "/reservation/waitlist/detail")
async def waitlist_get(request, params: Query[WaitlistRefIn]):
    return await run_operation(request, queries.waitlist.get_entry, params)


@bind(router, "reservation.waitlist.create", "/reservation/waitlist", status=201)
async def waitlist_create(request, data: WaitlistIn):
    return await run_operation(request, services.waitlist.create_entry, data)


@bind(router, "reservation.waitlist.update", "/reservation/waitlist/update")
async def waitlist_update(request, data: WaitlistPatchIn):
    return await run_operation(request, services.waitlist.update_entry, data)


@bind(router, "reservation.waitlist.convert", "/reservation/waitlist/convert")
async def waitlist_convert(request, data: WaitlistConvertIn):
    return await run_operation(request, services.waitlist.convert_entry, data)


@bind(router, "reservation.waitlist.delete", "/reservation/waitlist/delete")
async def waitlist_delete(request, data: WaitlistRefIn):
    return await run_operation(request, services.waitlist.delete_entry, data)


# Settings


@bind(router, "reservation.settings.get", "/reservation/settings")
async def settings_get(request):
    return await run_operation(request, queries.settings.get_settings)


@bind(router, "reservation.settings.update", "/reservation/settings")
async def settings_update(request, data: SettingsIn):
    return await run_operation(request, services.settings.update_settings, data)
