// Types of apps/appointment/schemas/availability.py for the SDK, the free times of a day among them; what they
// follow, in ./fields.d.ts.

export interface SlotsIn {
  date: string;
  service_ids?: string[] | null;
  services?: string[] | null;
  duration_minutes?: number | null;
  staff_id?: string | null;
  staff?: string | null;
  exclude_id?: string | null;
  for_customer?: boolean;
}

export interface CheckIn extends Omit<SlotsIn, 'date'> {
  start: string;
}

export interface SlotOut {
  start: string;
  end: string;
  within_notice: boolean;
  staff_ids: string[];
}

// A span of the day the professional works; blocks and appointments do not cut it.
export interface WindowOut {
  start: string;
  end: string;
}

export interface SlotsOut {
  date: string;
  timezone: string;
  duration_minutes: number;
  windows: WindowOut[];
  slots: SlotOut[];
}

export interface ConflictOut {
  id: string;
  number: string;
  customer_name: string;
  start: string;
  end: string;
}

export interface CheckOut {
  available: boolean;
  code: string | null;
  message: string;
  conflicts: ConflictOut[];
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'appointment.availability.slots': { input: SlotsIn; output: SlotsOut };
    'appointment.availability.check': { input: CheckIn; output: CheckOut };
  }
}
