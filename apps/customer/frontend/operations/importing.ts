// Types of apps/customer/schemas/importing.py for the SDK; what they follow, in ./fields.ts.

/** A CSV row as text: the server checks each one on its own. */
export interface ImportRowIn {
  name?: string;
  email?: string;
  phone?: string;
  tax_id?: string;
  company_name?: string;
  address?: string;
  city?: string;
  postal_code?: string;
  country?: string;
  avatar?: string;
  birthday?: string;
  anniversary?: string;
  lifecycle_stage?: string;
  source?: string;
  preferred_channel?: string;
  notes?: string;
}

export interface ImportRowOut {
  index: number;
  id: string | null;
  already: string | null;
  errors: Record<string, string>;
  warnings: Record<string, string>;
}

export interface ImportOut {
  created: number;
  skipped: number;
  rows: ImportRowOut[];
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'customer.customer.import': { input: { rows: ImportRowIn[] }; output: ImportOut };
  }
}
