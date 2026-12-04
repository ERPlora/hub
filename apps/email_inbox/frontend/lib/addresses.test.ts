// The addresses typed in «To» and «Cc», as the server takes them, and the refusal of a list said under its field.
import { describe, expect, it } from 'vitest';

import { addressList, fieldError } from './addresses';

describe('addressList', () => {
  it('splits by commas or semicolons, without blanks', () => {
    expect(addressList(' ana@x.example, luis@y.example;; marta@z.example ')).toEqual(['ana@x.example', 'luis@y.example', 'marta@z.example']);
    expect(addressList('  ')).toEqual([]);
  });
});

describe('fieldError', () => {
  it('says the refusal of a field, or of one of its addresses', () => {
    expect(fieldError({ subject: 'Write the subject.' }, 'subject')).toBe('Write the subject.');
    expect(fieldError({ 'to.1': 'Enter a valid email address.' }, 'to')).toBe('Enter a valid email address.');
    expect(fieldError({ total: 'x' }, 'to')).toBe('');
  });
});
