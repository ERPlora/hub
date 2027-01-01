// Types of apps/appointment/schemas/appointments.py for the SDK; what they follow, in ./fields.ts.
import type { Page } from '../../../../frontend/sdk-types';
import type { AppointmentSource, AppointmentStatus, DeletedOut, NoInput, PageIn } from './fields';
import type { ServiceRefIn } from './references';

export type HistoryAction =
  | 'created'
  | 'confirmed'
  | 'started'
  | 'completed'
  | 'cancelled'
  | 'no_show'
  | 'rescheduled'
  | 'staff_changed'
  | 'service_changed'
  | 'unassigned'
  | 'charged'
  | 'uncharged'
  | 'deleted'
  | 'restored';

export interface AppointmentRefIn {
  id?: string | null;
  number?: string | null;
}

export interface LineOut {
  service_id: string;
  name: string;
  price: number;
  duration_minutes: number;
}

export interface AppointmentRow {
  id: string;
  number: string;
  customer_id: string;
  customer_name: string;
  staff_id: string | null;
  staff_name: string;
  start: string;
  end: string;
  duration_minutes: number;
  status: AppointmentStatus;
  /** Its status as the screens name it, in the language of the request (what a download writes). */
  status_label: string;
  source: AppointmentSource;
  services: LineOut[];
  service_names: string;
  total: number;
  booked_by_customer: boolean;
  sale_id: string | null;
  /** The check open in the till to charge it; `null` = none. */
  order_id: string | null;
  recurring_id: string | null;
  occurrence_date: string | null;
}

export interface AppointmentOut extends AppointmentRow {
  customer_phone: string | null;
  customer_email: string | null;
  notes: string;
  internal_notes: string;
  cancelled_at: string | null;
  cancellation_reason: string;
  cancelled_by_customer: boolean;
  charged_at: string | null;
  created_at: string;
  updated_at: string;
  /** Its day ready to say, in the caller's language («martes, 5 de marzo de 2030»). */
  start_date_label: string;
  /** Its hour ready to say, in the caller's language on the business's clock («10:30 AM», «10:30»). */
  start_time_label: string;
  /** The words a card names it by: its customer, day, hour and professional. */
  label: string;
}

/** What a customer did herself: a booking or a cancellation, as the notice says it. */
export interface NoticeOut {
  kind: 'booked' | 'cancelled';
  at: string;
  id: string;
  number: string;
  /** Empty once the customer's data was erased. */
  customer_name: string;
  service_names: string;
  staff_name: string;
  start: string;
  start_date_label: string;
  start_time_label: string;
}

export interface HistoryOut {
  id: string;
  action: HistoryAction;
  at: string;
  actor: string;
  by_customer: boolean;
  by_platform: boolean;
  reason: string;
  old_value: Record<string, unknown>;
  new_value: Record<string, unknown>;
}

export interface HistoryIn extends AppointmentRefIn, PageIn {}

export interface VisitOut extends AppointmentRow {
  notes: string;
  internal_notes: string;
}

export interface ForCustomerIn extends PageIn {
  customer_id?: string | null;
  customer?: string | null;
  upcoming?: boolean;
}

export interface CountOut {
  count: number;
  earliest: string | null;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'appointment.appointment.get': { input: AppointmentRefIn; output: AppointmentOut };
    'appointment.appointment.history': { input: HistoryIn; output: Page<HistoryOut> };
    'appointment.appointment.list_for_customer': { input: ForCustomerIn; output: Page<VisitOut> };
    'appointment.appointment.count_active_for_service': { input: ServiceRefIn; output: CountOut };
    'appointment.appointment.count_to_confirm': { input: NoInput; output: CountOut };
    'appointment.appointment.notices': { input: { since?: string | null; limit?: number }; output: { rows: NoticeOut[] } };
    'appointment.appointment.confirm': { input: AppointmentRefIn; output: AppointmentOut };
    'appointment.appointment.start': { input: AppointmentRefIn; output: AppointmentOut };
    'appointment.appointment.complete': { input: AppointmentRefIn; output: AppointmentOut };
    'appointment.appointment.mark_no_show': { input: AppointmentRefIn; output: AppointmentOut };
    'appointment.appointment.delete': { input: AppointmentRefIn; output: DeletedOut };
  }
}
