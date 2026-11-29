// Types of apps/customer/schemas/merging.py for the SDK; what they follow, in ./fields.d.ts.
import type { CustomerDetailOut } from './cards';
import type { CustomerRefIn } from './fields';

declare module '@erplora/ui/sdk' {
  interface Operations {
    'customer.customer.merge': {
      input: CustomerRefIn & { absorbed_id?: string; absorbed?: string };
      output: CustomerDetailOut;
    };
  }
}
