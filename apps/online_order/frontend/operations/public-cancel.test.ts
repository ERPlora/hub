// A table's customer cancelling, from its page, an order nobody of the staff has decided yet, as the server takes and
// answers it (apps/online_order/schemas/public_cancel.py). Checked by the type checker.
import type { InputOf, OutputOf } from '@erplora/ui/sdk';
import { describe, expectTypeOf, it } from 'vitest';

import type {} from '../../../../frontend/generated/operation-types/online_order';

describe('cancelling an order from the table’s page', () => {
  it('names the order with the table’s code, and answers it cancelled', () => {
    expectTypeOf<InputOf<'online_order.public.cancel'>>().toEqualTypeOf<{ code: string; id: string }>();
    expectTypeOf<OutputOf<'online_order.public.cancel'>>().toEqualTypeOf<{ id: string; status: 'cancelled' }>();
  });
});
