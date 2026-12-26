// What the booking panel sends to the server, and where the server's refusals go back in it.
import type { FormModalError } from '@erplora/ui/components';
import type { ApiError } from '@erplora/ui/sdk';

import { refusalWithFields } from '../../../../base/frontend/lib/refusal-fields';
import type { AppointmentOut, AppointmentRow } from '../operations/appointments';
import type { AppointmentCreateIn } from '../operations/booking';
import type { UpdateIn } from '../operations/changes';
import type { RecurringUpdateIn } from '../operations/series';
import { dayOf, wallInput } from './clock';

/** What the panel holds. */
export interface Chosen {
  day: string;
  /** `HH:MM`. */
  time: string;
  /** The minutes the person set (what was typed, when it is no whole number, for the server to refuse); `null` while
   *  the services decide the length. */
  minutes: number | string | null;
  staffId: string | null;
  serviceIds: string[];
  notes: string;
  internalNotes: string;
}

/** What a drag or a stretch of the agenda asks for. */
export interface Move {
  /** The new start, business wall clock (`2026-10-19T11:00`); `undefined` keeps it, so a stretch sends the length alone. */
  start?: string;
  /** The new professional; `undefined` keeps it, as `null` (nobody) does in the server. */
  staffId?: string | null;
  /** The new length in minutes; `undefined` keeps it. */
  durationMinutes?: number;
}

/** What changes of an appointment's slot: time, length, professional, services. */
export type SlotChange = Pick<UpdateIn, 'start' | 'duration_minutes' | 'staff_id' | 'services'>;

const refs = (ids: readonly string[]) => ids.map((id) => ({ service_id: id }));

export function newBooking(chosen: Chosen, customerId: string | null, confirmOverlap: boolean): AppointmentCreateIn {
  return {
    customer_id: customerId,
    services: refs(chosen.serviceIds),
    staff_id: chosen.staffId,
    start: wallInput(chosen.day, chosen.time),
    ...(chosen.minutes ? { duration_minutes: chosen.minutes as number } : {}),
    notes: chosen.notes,
    internal_notes: chosen.internalNotes,
    confirm_overlap: confirmOverlap,
  };
}

/** What an edit of the panel changes of the appointment's slot. */
export function slotChanges(booked: AppointmentOut, chosen: Chosen): SlotChange {
  const out: SlotChange = {};
  const start = wallInput(chosen.day, chosen.time);
  if (start !== booked.start.slice(0, 16)) out.start = start;
  if (chosen.minutes && chosen.minutes !== booked.duration_minutes) out.duration_minutes = chosen.minutes as number;
  if (chosen.staffId && chosen.staffId !== booked.staff_id) out.staff_id = chosen.staffId;
  if (chosen.serviceIds.join() !== booked.services.map((line) => line.service_id).join()) out.services = refs(chosen.serviceIds);
  return out;
}

/** What a drag or a stretch changes of the appointment's slot. */
export function movedSlot(row: AppointmentRow, move: Move): SlotChange {
  const out: SlotChange = {};
  if (move.start && move.start !== row.start.slice(0, 16)) out.start = move.start;
  if (move.durationMinutes && move.durationMinutes !== row.duration_minutes) out.duration_minutes = move.durationMinutes;
  if (move.staffId && move.staffId !== row.staff_id) out.staff_id = move.staffId;
  return out;
}

/** Whether changing `slot` of `booked` asks «This appointment only» or «This and all following». */
export function asksScope(booked: AppointmentRow, slot: SlotChange): boolean {
  return !!booked.recurring_id && !!booked.occurrence_date && Object.keys(slot).length > 0;
}

export function noteChanges(booked: AppointmentOut, chosen: Chosen): Partial<UpdateIn> {
  const out: Partial<UpdateIn> = {};
  if (chosen.notes !== booked.notes) out.notes = chosen.notes;
  if (chosen.internalNotes !== booked.internal_notes) out.internal_notes = chosen.internalNotes;
  return out;
}

/** «This and all following»: `slot`, for the series of `booked` from its date. */
export function seriesChange(booked: AppointmentRow, slot: SlotChange): RecurringUpdateIn {
  const change: RecurringUpdateIn = { id: booked.recurring_id ?? '', from_date: booked.occurrence_date ?? '' };
  if (slot.start) {
    change.time = slot.start.slice(11);
    if (dayOf(slot.start) !== dayOf(booked.start)) change.moves_to = dayOf(slot.start);
  }
  if (slot.duration_minutes) change.duration_minutes = slot.duration_minutes;
  if (slot.staff_id) change.staff_id = slot.staff_id;
  if (slot.services) change.services = slot.services;
  return change;
}

const FIELD_OF: Record<string, string> = { duration_minutes: 'minutes', staff_id: 'staff', customer_id: 'customer' };

/** The refusal with each reason under the panel's own field (`services.0` under the services). */
export function refusedFields(error: ApiError | null): FormModalError | null {
  if (!error?.fields) return error;
  const fields = Object.fromEntries(Object.entries(error.fields).map(([key, message]) => [FIELD_OF[key] ?? key.split('.')[0], message]));
  return refusalWithFields(error, fields);
}
