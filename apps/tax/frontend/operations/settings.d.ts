// Types of apps/tax/schemas/settings.py for the SDK (the business's tax settings, TAX-F11); what they follow, in
// ./fields.d.ts.
import type { TerritoryTaxKind } from './jurisdiction';

export interface TaxSettingsIn {
  /** ISO 3166-2 (`ES-CN`); `null` = the whole country. */
  region_code: string | null;
}

export interface TaxSettingsOut {
  country_code: string;
  region_code: string | null;
  /** The regions with taxes of their own the business may keep, in its country. */
  regions: string[];
  /** The tax the business's sales are declared with, its territory's: the one source every app names it by. */
  tax_kind: TerritoryTaxKind;
  updated_at: string | null;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'tax.settings.get': { input: Record<string, never>; output: TaxSettingsOut };
    'tax.settings.update': { input: TaxSettingsIn; output: TaxSettingsOut };
  }
}
