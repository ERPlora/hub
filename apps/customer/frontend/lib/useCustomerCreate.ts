// Makes a customer's card (CUSTOMER-F01, F18). When the answer never comes, whether the card was made is unknown: the
// error says so, and trying again is the same attempt, which the server answers with the card it had made.
import { ApiError, useCommand } from '@erplora/ui/sdk';

import { attemptAt } from '../../../../base/frontend/lib/attempt';

import type { CustomerCreateIn, CustomerDetailOut } from '../../../../frontend/generated/operation-types/customer';
import { useCustomerI18n } from './useCustomerI18n';

export function useCustomerCreate() {
  const { t } = useCustomerI18n();
  const { run, pending, error } = useCommand('customer.customer.create');
  const attempt = attemptAt('customer');

  /** Another card is about to be written. */
  function start(): void {
    attempt.done();
    error.value = null;
  }

  async function create(card: CustomerCreateIn): Promise<CustomerDetailOut> {
    try {
      const made = await run({ ...card, attempt_key: attempt.key() });
      attempt.done();
      return made;
    } catch (reason) {
      if (attempt.lost(reason)) error.value = new ApiError(error.value?.status ?? 0, 'answer_lost', t('customer.create.unknown'));
      throw reason;
    }
  }

  return { create, start, pending, error };
}
