// Types of apps/table/schemas/settings.py for the SDK; what they follow, in ./fields.d.ts.
import type { NoInput } from './fields';

export interface SettingsOut {
  prompt_guests_on_seat: boolean;
  timer_warning_minutes: number;
  timer_critical_minutes: number;
  reserved_lead_minutes: number;
  timezone: string;
}

export interface SettingsIn {
  prompt_guests_on_seat?: boolean;
  timer_warning_minutes?: number;
  timer_critical_minutes?: number;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'table.settings.get': { input: NoInput; output: SettingsOut };
    'table.settings.update': { input: SettingsIn; output: SettingsOut };
  }
}
