// Types of apps/customer/schemas/memberships.py for the SDK; what they follow, in ./fields.d.ts.
import type { CustomerDetailOut } from './cards';
import type { CustomerRefIn } from './fields';

declare module '@erplora/ui/sdk' {
  interface Operations {
    'customer.customer.set_groups': {
      input: CustomerRefIn & { group_ids?: string[]; groups?: string[] };
      output: CustomerDetailOut;
    };
    'customer.customer.set_tags': {
      input: CustomerRefIn & { tag_ids?: string[]; tags?: string[] };
      output: CustomerDetailOut;
    };
  }
}
