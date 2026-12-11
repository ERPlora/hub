import { describe, expect, it } from 'vitest';

import en from '../locale/en.json';
import es from '../locale/es.json';
import { paymentLabel, paymentOptions } from './payment';

function translator(catalogue: typeof en) {
  return (key: string) => key.split('.').reduce<unknown>((node, part) => (node as Record<string, unknown>)?.[part], catalogue) as string;
}

describe('payment', () => {
  it('names a paid expense «Pagada» and an unpaid one «Pendiente»', () => {
    expect(paymentLabel(translator(es), true)).toBe('Pagada');
    expect(paymentLabel(translator(es), false)).toBe('Pendiente');
    expect(paymentLabel(translator(en), true)).toBe('Paid');
    expect(paymentLabel(translator(en), false)).toBe('Pending');
  });

  it('offers the two states as choices valued as the list address and the form keep them', () => {
    expect(paymentOptions(translator(es))).toEqual([{ value: 'true', label: 'Pagada' }, { value: 'false', label: 'Pendiente' }]);
  });
});
