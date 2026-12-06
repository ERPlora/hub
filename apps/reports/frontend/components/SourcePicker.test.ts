import { FormModal } from '@erplora/ui/components';
import { describe, expect, it } from 'vitest';

import { flush, mountReports } from '../__tests__/mount-reports';
import { SOURCES } from '../__tests__/fixtures';
import SourcePicker from './SourcePicker.vue';

async function setup(locale: 'en' | 'es' = 'en') {
  return mountReports(SourcePicker, { locale, props: { open: true, sources: SOURCES, pending: false } });
}

describe('SourcePicker', () => {
  it('asks which data to use and submits the chosen source', async () => {
    const m = await setup();
    const modal = m.wrapper.getComponent(FormModal);
    expect(modal.props('title')).toBe('With what data?');
    expect(modal.props('submitDisabled')).toBe(true);
    const select = m.find('report-source-select');
    (select.element as HTMLElement & { value: string }).value = 'products';
    select.element.dispatchEvent(new CustomEvent('ionChange', { detail: { value: 'products' } }));
    await flush();
    expect(m.wrapper.getComponent(FormModal).props('submitDisabled')).toBe(false);
    await m.wrapper.getComponent(FormModal).vm.$emit('submit');
    expect(m.wrapper.emitted('submit')).toEqual([[{ key: 'products', params: {} }]]);
  });

  it('closes without creating and speaks Spanish', async () => {
    const m = await setup('es');
    expect(m.wrapper.getComponent(FormModal).props('title')).toBe('¿Con qué datos?');
    await m.wrapper.getComponent(FormModal).vm.$emit('cancel');
    expect(m.wrapper.emitted('update:open')).toEqual([[false]]);
    expect(m.wrapper.emitted('submit')).toBeUndefined();
  });
});
