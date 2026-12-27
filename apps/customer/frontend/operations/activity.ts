// Types of apps/customer/schemas/activity.py for the SDK; what they follow, in ./fields.ts.
import type { CustomerOfIn, CustomerPageOf, PageIn } from './fields';

export interface ActivityRow {
  id: string;
  customer_id: string;
  kind: string;
  title: string;
  text: string;
  data: Record<string, unknown>;
  /** The decimals of the currency its data carries (2 in EUR, 0 in JPY); `null` when it carries none. */
  currency_decimals: number | null;
  related_id: string;
  related_type: string;
  actor: string;
  /** No person did it: the platform (the system, an automation, a recovery). */
  by_platform: boolean;
  created_at: string;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'customer.activity.list': {
      input: CustomerOfIn & PageIn & { search?: string };
      output: CustomerPageOf<ActivityRow>;
    };
    'customer.activity.add': {
      input: CustomerOfIn & {
        kind: string;
        title: string;
        text?: string;
        data?: Record<string, unknown>;
        related_id?: string;
        related_type?: string;
      };
      output: ActivityRow;
    };
    'customer.note.add': {
      /** `attempt_key`: the same on a retry, which answers with the note the first try added. */
      input: CustomerOfIn & { content: string; title?: string; author_name?: string; attempt_key?: string };
      output: ActivityRow;
    };
  }
}
