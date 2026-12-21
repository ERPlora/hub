// The refusal of a list said under its field.
import { describe, expect, it } from 'vitest';

import { fieldError } from './addresses';

describe('fieldError', () => {
  it('says the refusal of a field, or of one of its addresses', () => {
    expect(fieldError({ subject: 'Write the subject.' }, 'subject')).toBe('Write the subject.');
    expect(fieldError({ 'to.1': 'Enter a valid email address.' }, 'to')).toBe('Enter a valid email address.');
    expect(fieldError({ total: 'x' }, 'to')).toBe('');
  });
});
