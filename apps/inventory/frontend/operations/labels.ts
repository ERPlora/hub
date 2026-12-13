// Types of apps/inventory/schemas/labels.py for the SDK; what they follow, in ./fields.ts.
import type { ProductRefIn } from './fields';

/** INVENTORY-F25: the label in Printing's queue; `printer_name` null = no printer has the «Label» function. */
export interface PrintLabelOut {
  job_id: string;
  printer_name: string | null;
  /** Queued, but no device that prints its printer is on now: it waits in the queue. */
  waits_for_device: boolean;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'inventory.product.print_label': { input: ProductRefIn; output: PrintLabelOut };
  }
}
