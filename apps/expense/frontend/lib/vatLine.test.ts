import { describe, expect, it } from 'vitest';

import type { TaxLineDraft } from './expenseDraft';
import { vatOf, withChange } from './vatLine';

const EUR = { currency: 'EUR', decimals: 2 };

function change(line: TaxLineDraft, field: keyof TaxLineDraft, value: string, locale = 'en'): TaxLineDraft {
  return withChange(line, { [field]: value }, { locale, money: EUR });
}

describe('vatOf', () => {
  it('is the base at the rate, in minor units, rounded half up', () => {
    expect(vatOf('100', '21', EUR)).toBe(2100);
    expect(vatOf('0.50', '21', EUR)).toBe(11);
    expect(vatOf('1', '10.5', EUR)).toBe(11);
    expect(vatOf('121.00', '0', EUR)).toBe(0);
    expect(vatOf('1500', '10', { currency: 'JPY', decimals: 0 })).toBe(150);
  });

  it('is nothing while the base or the rate is not one', () => {
    for (const [base, rate] of [['', '21'], ['ten', '21'], ['100', ''], ['100', 'x'], ['100', '-1'], ['100', '101']]) {
      expect(vatOf(base, rate, EUR), `${base} at ${rate}`).toBeNull();
    }
  });
});

describe('withChange', () => {
  it('works the VAT out of the base and the rate while the person has not written it, also at 0 %', () => {
    let line = change({ base: '', rate: '21', tax: '' }, 'base', '100');
    expect(line).toEqual({ base: '100', rate: '21', tax: '21.00' });
    line = change(line, 'rate', '');
    expect(line.tax).toBe('');
    line = change(line, 'rate', '0');
    expect(line).toEqual({ base: '100', rate: '0', tax: '0.00' });
    expect(change({ base: '', rate: '21', tax: '' }, 'base', '100', 'es').tax).toBe('21,00');
  });

  it('keeps the VAT the person or the document wrote', () => {
    const written = change({ base: '100.00', rate: '21', tax: '21.00' }, 'tax', '20.99');
    expect(written.tax).toBe('20.99');
    expect(change(written, 'base', '200').tax).toBe('20.99');
    expect(change(written, 'rate', '10').tax).toBe('20.99');
  });

  it('clears a VAT it worked out once the base stops being an amount', () => {
    expect(change({ base: '100.00', rate: '21', tax: '21.00' }, 'base', '')).toEqual({ base: '', rate: '21', tax: '' });
  });
});
