// The tax basis of a price list: an empty one follows the business, and says so; and the record a rule's scope names.
import { createShellI18n } from '@erplora/ui/shell';
import { describe, expect, it } from 'vitest';

import en from '../locale/en.json';
import es from '../locale/es.json';
import { rule } from '../__tests__/fixtures';
import { TARGETS, targetOf, taxBasisLabel } from './rules';

function translator(locale: 'en' | 'es') {
  const i18n = createShellI18n({ locale, messages: { en, es } });
  return (key: string, named?: Record<string, unknown>) => (named ? i18n.global.t(key, named) : i18n.global.t(key));
}

describe('taxBasisLabel', () => {
  it('says the business default for an empty one', () => {
    const t = translator('es');
    expect([null, true, false].map((value) => taxBasisLabel(value, t))).toEqual([
      'Según el negocio',
      'Impuesto incluido',
      'Impuesto no incluido',
    ]);
  });
});

describe('the target of a rule', () => {
  it('names the field of the record each scope that names one takes', () => {
    expect(TARGETS).toEqual({ category: 'category_id', product: 'product_id', service: 'service_id' });
  });

  it('is the record its scope names, said by its name, and none for a scope that names no record', () => {
    const t = translator('en');
    const onShampoo = rule({ applies_to: 'product', product_id: 'p1', product_name: 'Shampoo' });
    expect(targetOf(onShampoo, t)).toEqual({ id: 'p1', label: 'Shampoo' });
    expect(targetOf(rule({ applies_to: 'category', category_id: 'c1', category_name: null }), t)).toEqual({ id: 'c1', label: '—' });
    expect(targetOf(rule({ applies_to: 'all' }), t)).toBeNull();
  });
});
