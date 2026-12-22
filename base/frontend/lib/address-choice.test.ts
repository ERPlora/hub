// A choice a list makes beside its table's filters (Taxes' Status, the segment of the room's checks) kept in the address
// under its own parameter: a reload, Back or a link shows the list as it was left. The first value is the one it begins
// with and leaves the address clean, and what else the address says of the list stays.
import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, type Ref } from 'vue';

import { browserAt } from '../__tests__/browser-history';
import { useAddressChoice } from './address-choice';

const STATES = ['active', 'inactive', 'all'] as const;
const LIST = '/tax/rules';
const settle = () => new Promise((resolve) => setTimeout(resolve));

async function at(address: string) {
  const { router } = await browserAt(address);
  let choice!: Ref<string>;
  mount(defineComponent({ setup: () => ((choice = useAddressChoice('status', STATES)), () => h('div')) }), { global: { plugins: [router] } });
  return { router, choice, address: () => router.currentRoute.value.fullPath };
}

afterEach(() => vi.restoreAllMocks());

describe('useAddressChoice', () => {
  it('reads its value from the address, and the first one when it says none or one that is not offered', async () => {
    expect((await at(`${LIST}?status=inactive`)).choice.value).toBe('inactive');
    expect((await at(LIST)).choice.value).toBe('active');
    expect((await at(`${LIST}?status=archived`)).choice.value).toBe('active');
  });

  it('a pick replaces the entry and keeps the rest of the address; the first value leaves it without the parameter', async () => {
    const s = await at(`${LIST}?search=food&tax_type=vat#top`);
    const push = vi.spyOn(s.router, 'push');
    s.choice.value = 'inactive';
    await settle();
    expect([s.choice.value, s.address()]).toEqual(['inactive', `${LIST}?search=food&tax_type=vat&status=inactive#top`]);
    s.choice.value = 'active';
    await settle();
    expect([s.choice.value, s.address()]).toEqual(['active', `${LIST}?search=food&tax_type=vat#top`]);
    expect(push).not.toHaveBeenCalled();
  });

  it('a screen kept under another one keeps its value, whatever that one’s address says', async () => {
    const s = await at(`${LIST}?status=inactive`);
    expect(s.choice.value).toBe('inactive');
    await s.router.push('/invoice/invoices?status=all');
    expect(s.choice.value).toBe('inactive');
  });
});
