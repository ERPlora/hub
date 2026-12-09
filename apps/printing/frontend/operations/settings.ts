// Types of apps/printing/schemas/settings.py for the SDK; what they follow, in ./fields.ts.
import type { EmptyIn } from './fields';

export interface SettingsOut {
  print_receipt_on_sale: boolean;
  open_drawer_on_sale: boolean;
  print_logo: boolean;
  any_device_prints_receipts: boolean;
  receipt_copies: number;
  receipt_printer_id: string | null;
  kitchen_printer_id: string | null;
  bar_printer_id: string | null;
  label_printer_id: string | null;
  updated_at: string | null;
}

/** What changes; a printer by its id or name, `null` = the first active one of its function. */
export interface SettingsPatchIn {
  print_receipt_on_sale?: boolean;
  open_drawer_on_sale?: boolean;
  print_logo?: boolean;
  any_device_prints_receipts?: boolean;
  receipt_copies?: number;
  receipt_printer?: string | null;
  kitchen_printer?: string | null;
  bar_printer?: string | null;
  label_printer?: string | null;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'printing.settings.get': { input: EmptyIn; output: SettingsOut };
    'printing.settings.update': { input: SettingsPatchIn; output: SettingsOut };
  }
}
