// Types of apps/customer/schemas/exports.py for the SDK; what they follow, in ./fields.d.ts.
import type { CustomerFilters } from './cards';

export interface ExportOut {
  filename: string;
  content_type: string;
  rows: number;
  csv: string;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'customer.customer.export': { input: CustomerFilters; output: ExportOut };
  }
}
