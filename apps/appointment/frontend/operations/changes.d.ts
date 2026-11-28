// Types of apps/appointment/schemas/changes.py for the SDK; what they follow, in ./fields.d.ts.
import type { AppointmentOut, AppointmentRefIn } from './appointments';
import type { ServiceRefIn } from './references';

export interface RescheduleIn extends AppointmentRefIn {
  start?: string | null;
  duration_minutes?: number | null;
  staff_id?: string | null;
  staff?: string | null;
  services?: ServiceRefIn[] | null;
  reason?: string;
  confirm_overlap?: boolean;
  on_behalf_of_customer?: boolean;
  customer_id?: string | null;
  customer?: string | null;
}

export interface UpdateIn extends AppointmentRefIn {
  notes?: string | null;
  internal_notes?: string | null;
  customer_phone?: string | null;
  customer_email?: string | null;
  start?: string | null;
  duration_minutes?: number | null;
  staff_id?: string | null;
  staff?: string | null;
  services?: ServiceRefIn[] | null;
  confirm_overlap?: boolean;
}

export interface CancelIn extends AppointmentRefIn {
  reason?: string;
  on_behalf_of_customer?: boolean;
  customer_id?: string | null;
  customer?: string | null;
}

export interface ChargeOut {
  appointment_id: string;
  order_id: string;
  label: string;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'appointment.appointment.reschedule': { input: RescheduleIn; output: AppointmentOut };
    'appointment.appointment.update': { input: UpdateIn; output: AppointmentOut };
    'appointment.appointment.cancel': { input: CancelIn; output: AppointmentOut };
    'appointment.appointment.bulk_delete': { input: { ids: string[] }; output: { deleted: string[] } };
    'appointment.appointment.charge': { input: AppointmentRefIn; output: ChargeOut };
  }
}
