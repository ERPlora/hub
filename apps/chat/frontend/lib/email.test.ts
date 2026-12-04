// Whether what a customer wrote is an email address, as the browser's own email field judges it.
import { describe, expect, it } from 'vitest';

import { isEmailAddress } from './email';

describe('isEmailAddress', () => {
  it.each(['carmen@example.com', 'c.ruiz+chat@salon-aurora.es', ' carmen@example.com '])('takes %s', (value) => {
    expect(isEmailAddress(value)).toBe(true);
  });

  it.each(['', 'carmen', 'carmen@', '@example.com', 'carmen example@x.com'])('refuses %j', (value) => {
    expect(isEmailAddress(value)).toBe(false);
  });
});
