// Types of apps/appointment/schemas/booking.py for the SDK; what they follow, in ./fields.d.ts.
import type { AppointmentOut } from './appointments';
import type { AppointmentSource } from './fields';
import type { ServiceRefIn } from './references';

export interface AppointmentCreateIn {
  customer_id?: string | null;
  customer?: string | null;
  services: ServiceRefIn[];
  staff_id?: string | null;
  staff?: string | null;
  start: string;
  duration_minutes?: number | null;
  notes?: string;
  internal_notes?: string;
  source?: AppointmentSource;
  confirm_overlap?: boolean;
}

export interface BulkCreateIn extends Omit<AppointmentCreateIn, 'start' | 'source' | 'internal_notes'> {
  starts: string[];
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'appointment.appointment.create': { input: AppointmentCreateIn; output: AppointmentOut };
    'appointment.appointment.bulk_create': { input: BulkCreateIn; output: { rows: AppointmentOut[] } };
  }
}
