import { describe, expect, it, vi } from 'vitest';

import { useCustomerChoice } from './useCustomerChoice';

const ANA = { id: 'c1', name: 'Ana' } as never;

describe('useCustomerChoice', () => {
  it('starts with nobody, keeps the customer chosen and says each change, so her refusal goes', () => {
    const changed = vi.fn();
    const { customer, chooseCustomer } = useCustomerChoice(changed);
    expect(customer.value).toBeNull();
    chooseCustomer(ANA);
    expect(customer.value).toEqual(ANA);
    chooseCustomer(null);
    expect(customer.value).toBeNull();
    expect(changed).toHaveBeenCalledTimes(2);
  });
});
