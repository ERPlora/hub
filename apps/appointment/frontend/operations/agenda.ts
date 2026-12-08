// Types of apps/appointment/schemas/agenda.py for the SDK; what they follow, in ./fields.ts.
import type { Page } from '../../../../frontend/sdk-types';
import type { AppointmentRow } from './appointments';
import type { AppointmentStatus, PageIn } from './fields';

export interface AppointmentPage extends Page<AppointmentRow> {
  timezone: string;
}

export interface AppointmentListIn extends PageIn {
  date_from: string;
  date_to?: string | null;
  staff_id?: string | null;
  staff?: string | null;
  unassigned?: boolean | null;
  customer_id?: string | null;
  status?: AppointmentStatus | null;
  search?: string;
  sort?: string;
}

export interface ToConfirmListIn extends PageIn {
  search?: string;
  sort?: string;
}

export interface LaneOut {
  staff_id: string;
  name: string;
  color: string;
  takes_bookings: boolean;
}

export interface LanesIn {
  date_from: string;
  date_to?: string | null;
}

export interface LanesOut {
  rows: LaneOut[];
  unassigned: number;
  own_staff_id: string | null;
  sees_everyone: boolean;
  timezone: string;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'appointment.appointment.list': { input: AppointmentListIn; output: AppointmentPage };
    // The agenda's list of the bookings to confirm: every booking still pending and not started, of any day, soonest
    // first.
    'appointment.appointment.list_to_confirm': { input: ToConfirmListIn; output: AppointmentPage };
    'appointment.agenda.lanes': { input: LanesIn; output: LanesOut };
  }
}
