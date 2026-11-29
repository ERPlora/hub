// Types of apps/customer/schemas/erasing.py for the SDK; what they follow, in ./fields.d.ts.
import type { CustomerRefIn } from './fields';

declare module '@erplora/ui/sdk' {
  interface Operations {
    'customer.customer.erase': { input: CustomerRefIn & { reason?: string }; output: { id: string } };
  }
}
