// Types of apps/staff/schemas/availability.py for the SDK; what they follow, in ./fields.d.ts.

export interface AvailabilityIn {
  member_id?: string | null;
  member?: string | null;
  date_from: string;
  date_to: string;
}

export interface IntervalOut {
  start: string;
  end: string;
}

export interface AvailabilityDayOut {
  date: string;
  schedule_id: string | null;
  shifts: IntervalOut[];
  time_off: { is_full_day: boolean; start_time: string | null; end_time: string | null }[];
  available: IntervalOut[];
}

export interface AvailabilityOut {
  member_id: string;
  days: AvailabilityDayOut[];
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'staff.availability.for_member': { input: AvailabilityIn; output: AvailabilityOut };
  }
}
