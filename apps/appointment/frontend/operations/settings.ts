// Types of apps/appointment/schemas/settings.py for the SDK; what they follow, in ./fields.ts.
import type { NoInput } from './fields';

export interface SettingsOut {
  default_duration: number;
  min_booking_notice: number;
  max_advance_booking: number;
  allow_overlapping: boolean;
  allow_customer_cancellation: boolean;
  cancellation_notice_hours: number;
  calendar_start_hour: number;
  calendar_end_hour: number;
  slot_interval: number;
  auto_confirm_online: boolean;
  /** Once an appointment is charged at the till, it offers to book the next one. */
  offer_rebooking: boolean;
  timezone: string;
}

export type SettingsIn = Partial<Omit<SettingsOut, 'timezone'>>;

declare module '@erplora/ui/sdk' {
  interface Operations {
    'appointment.settings.get': { input: NoInput; output: SettingsOut };
    'appointment.settings.update': { input: SettingsIn; output: SettingsOut };
  }
}
