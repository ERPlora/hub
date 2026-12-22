// A phone on screen: the Hub keeps it in E.164 (`+34600111222`, CUSTOMER-F11) and a person reads it with its calling
// code apart and the digits in groups («+34 600 111 222»). What is not E.164 (an old value, a masked number, a name) is
// shown as stored. The server writes the same (`base/phone_display.py`), so both are held to the same cases.
import { describe, expect, it } from 'vitest';

import { formatPhone } from './phone-display';
import cases from './phone-display.cases.json';

describe('formatPhone', () => {
  it.each(cases)('writes «%s» as «%s»', (stored, shown) => {
    expect(formatPhone(stored)).toBe(shown);
  });

  it('writes nothing for no phone', () => {
    expect([formatPhone(null), formatPhone(undefined)]).toEqual(['', '']);
  });
});
