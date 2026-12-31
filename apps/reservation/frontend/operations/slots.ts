// Types of apps/reservation/schemas/slots.py for the SDK; what they follow, in ./fields.ts.
import type { Page, Weekday } from '../../../../frontend/sdk-types';
import type { DeletedOut, PageIn } from './fields';

export interface TimeSlotListIn extends PageIn {
  day_of_week?: Weekday;
  sort?: string;
}

export interface TimeSlotIn {
  day_of_week: Weekday;
  start_time: string;
  end_time: string;
  max_reservations?: number;
  max_covers?: number | null;
}

export interface TimeSlotRefIn {
  id?: string | null;
  day_of_week?: Weekday | null;
  start_time?: string | null;
}

export interface TimeSlotOut {
  id: string;
  day_of_week: Weekday;
  start_time: string;
  end_time: string;
  max_reservations: number;
  max_covers: number | null;
}

export interface TimeSlotDetailOut extends TimeSlotOut {
  label: string;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'reservation.time_slot.list': { input: TimeSlotListIn; output: Page<TimeSlotOut> };
    'reservation.time_slot.get': { input: TimeSlotRefIn; output: TimeSlotDetailOut };
    'reservation.time_slot.create': { input: TimeSlotIn; output: TimeSlotOut };
    'reservation.time_slot.delete': { input: TimeSlotRefIn; output: DeletedOut };
  }
}
