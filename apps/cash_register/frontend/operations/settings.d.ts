// Types of apps/cash_register/schemas/settings.py for the SDK; what they follow, in ./fields.d.ts.
import type { EmptyIn } from './fields';

export interface SettingsFields {
  enable_cash_register: boolean;
  require_opening_balance: boolean;
  require_closing_balance: boolean;
  allow_negative_balance: boolean;
  require_blind_count: boolean;
  auto_close_enabled: boolean;
  /** «04:00»: a whole hour. */
  auto_close_time: string;
}

export interface SettingsOut extends SettingsFields {
  updated_at: string | null;
}

export type SettingsPatchIn = Partial<SettingsFields>;

declare module '@erplora/ui/sdk' {
  interface Operations {
    'cash_register.settings.get': { input: EmptyIn; output: SettingsOut };
    'cash_register.settings.update': { input: SettingsPatchIn; output: SettingsOut };
  }
}
