// Types of apps/reservation/schemas/settings.py for the SDK; what they follow, in ./fields.d.ts.
import type { NoInput } from './fields';

export interface SettingsIn {
  min_party_size?: number;
  max_party_size?: number;
  min_advance_hours?: number;
  max_advance_days?: number;
  default_duration_minutes?: number;
  auto_confirm?: boolean;
  require_phone?: boolean;
  require_email?: boolean;
  no_show_window_minutes?: number;
}

export interface SettingsOut {
  min_party_size: number;
  max_party_size: number;
  min_advance_hours: number;
  max_advance_days: number;
  default_duration_minutes: number;
  auto_confirm: boolean;
  require_phone: boolean;
  require_email: boolean;
  no_show_window_minutes: number;
  timezone: string;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'reservation.settings.get': { input: NoInput; output: SettingsOut };
    'reservation.settings.update': { input: SettingsIn; output: SettingsOut };
  }
}
