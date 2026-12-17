// A payment method as `payment.method.list` and `payment.method.get` give it, for the tests of its screens.
import type { MethodOut } from '../operations';

export const method = (id: string, over: Partial<MethodOut> = {}): MethodOut => ({
  id,
  name: 'BBVA account',
  method_type: 'transfer',
  bank_account_ref: '*1332',
  is_active: true,
  created_at: '2026-10-01T10:00:00Z',
  updated_at: '2026-10-01T10:00:00Z',
  ...over,
});
