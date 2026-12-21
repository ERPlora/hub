import { describe, expect, it } from 'vitest';

import { addressList, fieldError } from './addresses';

describe('addressList', () => {
  it('takes the addresses separated by commas or semicolons, without blanks', () => {
    expect(addressList(' ana@gestoria.example, luis@gestoria.example;; ')).toEqual(['ana@gestoria.example', 'luis@gestoria.example']);
    expect(addressList('')).toEqual([]);
  });
});

describe('fieldError', () => {
  it('says the refusal of a field, or of one of its addresses', () => {
    expect(fieldError({ subject: 'Write the subject.' }, 'subject')).toBe('Write the subject.');
    expect(fieldError({ 'to.1': 'Enter a valid email address.' }, 'to')).toBe('Enter a valid email address.');
    expect(fieldError({ total: 'x' }, 'to')).toBe('');
  });
});
