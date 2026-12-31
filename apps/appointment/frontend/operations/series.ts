// Types of apps/appointment/schemas/series.py for the SDK; what they follow, in ./fields.ts.
import type { Page, Weekday } from '../../../../frontend/sdk-types';
import type { PageIn } from './fields';
import type { ServiceRefIn } from './references';

export type Frequency = 'daily' | 'weekly' | 'biweekly' | 'monthly';

export interface RecurringLineOut {
  service_id: string;
  name: string;
}

export interface RecurringOut {
  id: string;
  customer_id: string;
  customer_name: string;
  staff_id: string | null;
  staff_name: string;
  services: RecurringLineOut[];
  service_names: string;
  frequency: Frequency;
  day_of_week: Weekday | null;
  /** `HH:MM:SS`. */
  time: string;
  duration_minutes: number;
  start_date: string;
  end_date: string | null;
  max_occurrences: number | null;
  /** When it ends, in words: after so many appointments, its last day or never. */
  ends: string;
  is_active: boolean;
  split_from_id: string | null;
  created_at: string;
}

export interface RecurringDetailOut extends RecurringOut {
  next_date: string | null;
  /** What an edit from the date asked on changes, and what it leaves alone. */
  upcoming: number;
  charged: number;
  open_check: number;
  started: number;
  /** How a person names it, as the series list titles one (customer · repetition · weekday · hour). */
  label: string;
}

export interface RecurringListIn extends PageIn {
  search?: string;
  is_active?: boolean | null;
  frequency?: Frequency | null;
  staff_id?: string | null;
  sort?: string;
}

export interface RecurringCreateIn {
  customer_id?: string | null;
  customer?: string | null;
  services: ServiceRefIn[];
  staff_id?: string | null;
  staff?: string | null;
  frequency: Frequency;
  day_of_week?: Weekday | null;
  start_date: string;
  time: string;
  duration_minutes?: number | null;
  end_date?: string | null;
  max_occurrences?: number | null;
  /** The same on a retry, which answers with the series the first try made. */
  attempt_key?: string;
}

export interface RecurringUpdateIn {
  id: string;
  from_date: string;
  /** The day that date is taken to, when it changes day. */
  moves_to?: string | null;
  frequency?: Frequency | null;
  day_of_week?: Weekday | null;
  time?: string | null;
  duration_minutes?: number | null;
  staff_id?: string | null;
  staff?: string | null;
  services?: ServiceRefIn[] | null;
  end_date?: string | null;
  max_occurrences?: number | null;
}

export interface SkippedOut {
  occurrence_date: string;
  code: string;
  message: string;
}

export interface MaterializeOut {
  recurring: RecurringOut;
  booked: number;
  already_booked: number;
  skipped: SkippedOut[];
  next_from: string | null;
  to: string;
  upcoming_date: string | null;
}

export interface RecurringUpdatedOut {
  recurring: RecurringOut;
  moved: number;
  cancelled: number;
  /** Left alone in all: the three below. */
  locked: number;
  charged: number;
  open_check: number;
  started: number;
  skipped: SkippedOut[];
  booked: number;
  /** New dates that could not be booked. */
  not_booked: SkippedOut[];
  /** New dates are left to book from this one on: a run books at most 50. */
  next_from: string | null;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'appointment.recurring.list': { input: RecurringListIn; output: Page<RecurringOut> };
    'appointment.recurring.get': { input: { id: string; from_date?: string | null }; output: RecurringDetailOut };
    'appointment.recurring.create': { input: RecurringCreateIn; output: MaterializeOut };
    'appointment.recurring.materialize': {
      input: { id: string; from_date?: string | null; to_date?: string | null };
      output: MaterializeOut;
    };
    'appointment.recurring.update': { input: RecurringUpdateIn; output: RecurringUpdatedOut };
    'appointment.recurring.activate': { input: { id: string }; output: RecurringOut };
    'appointment.recurring.deactivate': { input: { id: string }; output: RecurringOut };
    'appointment.recurring.delete': { input: { id: string }; output: { id: string } };
  }
}
