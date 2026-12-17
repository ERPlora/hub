// The Status filter of Rules and Categories: an ion-select beside the table's funnel, «Active» to begin with, then
// «Deactivated» and «All»; anything else it is handed reads as «Active».
import { describe, expect, it } from 'vitest';

import { flush, mountTax } from '../__tests__/mount-tax';
import StatusSelect from './StatusSelect.vue';

async function setup(locale: 'en' | 'es' = 'en') {
  const m = await mountTax(StatusSelect, { props: { modelValue: 'active', testid: 'tax-things-status' }, locale });
  const select = () => m.find('tax-things-status');
  async function choose(value: unknown) {
    select().element.dispatchEvent(new CustomEvent('ionChange', { detail: { value } }));
    await flush();
  }
  return { ...m, select, choose };
}

describe('StatusSelect', () => {
  it('is an ion-select named «Filter by status» with Active, Deactivated and All', async () => {
    const s = await setup();
    const select = s.select().element as HTMLElement & { value?: unknown };
    expect([select.tagName, select.value, select.getAttribute('aria-label')]).toEqual(['ION-SELECT', 'active', 'Filter by status']);
    expect(s.select().findAll('ion-select-option').map((option) => option.text())).toEqual(['Active', 'Deactivated', 'All']);
  });

  it('says the status chosen, and anything else as «Active»', async () => {
    const s = await setup();
    await s.choose('inactive');
    await s.choose('all');
    await s.choose('archived');
    expect(s.wrapper.emitted('update:modelValue')).toEqual([['inactive'], ['all'], ['active']]);
  });

  it('speaks Spanish', async () => {
    const s = await setup('es');
    expect(s.select().attributes('aria-label')).toBe('Filtrar por estado');
    expect(s.select().findAll('ion-select-option').map((option) => option.text())).toEqual(['Activas', 'Desactivadas', 'Todas']);
  });
});
