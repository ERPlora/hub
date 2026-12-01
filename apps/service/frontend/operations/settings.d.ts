// Types of apps/service/schemas/settings.py for the SDK; what they follow, in ./fields.d.ts.
import type { NoInput } from './fields';

export interface SettingsIn {
  default_duration?: number;
  default_buffer_time?: number;
  default_tax_category_key?: string | null;
  show_prices?: boolean;
  show_duration?: boolean;
  allow_online_booking?: boolean;
}

export interface SettingsOut {
  default_duration: number;
  default_buffer_time: number;
  default_tax_category_id: string | null;
  default_tax_category_key: string | null;
  default_tax_category_name: string | null;
  show_prices: boolean;
  show_duration: boolean;
  allow_online_booking: boolean;
  updated_at: string | null;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'service.settings.get': { input: NoInput; output: SettingsOut };
    'service.settings.update': { input: SettingsIn; output: SettingsOut };
  }
}
