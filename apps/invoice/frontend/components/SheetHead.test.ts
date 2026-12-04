import { describe, expect, it } from 'vitest';
import { defineComponent, h } from 'vue';

import { mountInvoice } from '../__tests__/mount-invoice';
import SheetHead from './SheetHead.vue';

async function setup(extra: Record<string, unknown> = {}, slots: Record<string, () => unknown> = {}) {
  const Host = defineComponent(() => () => h(SheetHead, { brand: 'ERPlora Cloud SL', number: 'PRE-2026-000042', ...extra }, slots));
  return mountInvoice(Host);
}

describe('SheetHead', () => {
  it('heads the sheet with the business, «Quote» and its number', async () => {
    const s = await setup();
    expect(s.find('sheet-brand').text()).toBe('ERPlora Cloud SL');
    expect(s.find('sheet-heading').text()).toBe('Quote');
    expect(s.find('sheet-number').text()).toBe('PRE-2026-000042');
  });

  it('shows the logo it is given over the business, as its A4 does, and none without one', async () => {
    const s = await setup({ logo: '/p/media/hub/logo/a.png' });
    const logo = s.find('sheet-logo');
    expect([logo.attributes('src'), logo.attributes('alt'), logo.classes()]).toEqual(['/p/media/hub/logo/a.png', '', ['invoice-paper__logo']]);
    expect(logo.element.compareDocumentPosition(s.find('sheet-brand').element) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect((await setup()).find('sheet-logo').exists()).toBe(false);
  });

  it('a logo that cannot be shown leaves no broken picture', async () => {
    const s = await setup({ logo: '/p/media/hub/logo/gone.png' });
    await s.find('sheet-logo').trigger('error');
    expect(s.find('sheet-logo').exists()).toBe(false);
  });

  it('a new document has no number until it is saved or issued', async () => {
    const s = await setup({ number: '' });
    expect(s.find('sheet-number').text()).toBe('—');
  });

  it('heads another document with its own heading, says what it hands under the number and what it puts below', async () => {
    const s = await setup(
      { number: '', heading: 'Invoice' },
      { meta: () => [h('dt', 'Series'), h('dd', { 'data-testid': 'head-series' }, 'FACT')], default: () => h('div', { 'data-testid': 'head-terms' }) },
    );
    expect(s.find('sheet-heading').text()).toBe('Invoice');
    expect(s.find('head-series').text()).toBe('FACT');
    expect(s.find('head-terms').exists()).toBe(true);
  });
});
