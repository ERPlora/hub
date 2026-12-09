// What the rules table paints of what a rule applies to (with its group), and the tax basis of a price list (an empty
// one follows the business, and says so).
import { createShellI18n } from '@erplora/ui/shell';
import { describe, expect, it } from 'vitest';

import { rule } from '../__tests__/fixtures';
import en from '../locale/en.json';
import es from '../locale/es.json';
import { appliesToLabel, taxBasisLabel } from './rules';

function translator(locale: 'en' | 'es') {
  const i18n = createShellI18n({ locale, messages: { en, es } });
  return (key: string, named?: Record<string, unknown>) => (named ? i18n.global.t(key, named) : i18n.global.t(key));
}

describe('appliesToLabel', () => {
  it('names the scope, or its target, and the group after it', () => {
    const t = translator('en');
    expect(appliesToLabel(rule(), t)).toBe('Everything');
    expect(appliesToLabel(rule({ applies_to: 'services' }), t)).toBe('All services');
    expect(appliesToLabel(rule({ applies_to: 'category', category_id: 'c1', category_name: 'Colour' }), t)).toBe('Colour');
    expect(appliesToLabel(rule({ applies_to: 'service', service_id: 's1', service_name: 'Haircut' }), t)).toBe('Haircut');
    // Inventory deleted its product or category: said until the reaction switches the rule off.
    const gone = rule({ applies_to: 'product', product_id: 'p1', product_name: 'Shampoo', target_deleted: true });
    expect(appliesToLabel(gone, t)).toBe('Shampoo (deleted)');
    expect(appliesToLabel(gone, translator('es'))).toBe('Shampoo (borrado)');
    expect(appliesToLabel(rule({ customer_group_id: 'g1', customer_group_name: 'VIP' }), t)).toBe('Everything · VIP');
    // A group deleted in Customers has no name any more: it says so.
    expect(appliesToLabel(rule({ customer_group_id: 'g1', customer_group_name: null }), t)).toBe('Everything · Deleted group');
    expect(appliesToLabel(rule({ customer_group_id: 'g1', customer_group_name: null }), translator('es'))).toBe('Todo · Grupo borrado');
  });
});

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
