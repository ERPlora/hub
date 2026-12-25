// The customer card removed from its own screen, by «Delete» (CUSTOMER-F07) or «Erase personal data» (CUSTOMER-F16): the
// live notice that it is gone races the answer to the removal, on the card and on the panels that follow it by its id.
import { toastSuccess } from '@erplora/ui/shell';
import { afterEach, describe, expect, it } from 'vitest';

import { DETAIL } from '../__tests__/fixtures';
import { errorFrame, flush, mountCustomer, subId } from '../__tests__/mount-customer';
import { raceRemoval } from '../../../../base/frontend/__tests__/removal-race';
import ErasePanel from '../components/ErasePanel.vue';
import CustomerDetailPage from './CustomerDetailPage.vue';

afterEach(() => {
  document.body.innerHTML = '';
});

const CARD = 'customer.customer.detail';

async function setup() {
  const m = await mountCustomer(CustomerDetailPage, { props: { id: 'c1' }, path: '/customer/customers/c1', attachTo: document.body });
  const call = await m.live();
  await m.result(call, CARD, DETAIL);
  const testid = (id: string) => m.wrapper.find(`[data-testid="${id}"]`);
  const click = async (id: string) => {
    await m.wrapper.get(`[data-testid="${id}"]`).trigger('click');
    await flush();
  };
  return { ...m, call, testid, click };
}

describe('CustomerDetailPage: removed from the card itself', () => {
  // The live notice that the card is gone can arrive before the answer to the removal made here or on the way back to the
  // list, and its panels (health, consent, activity) hear it before the card does.
  async function removedHere(open: string, submit: string, first: 'notice' | 'answer') {
    const s = await setup();
    await s.click(open);
    const goneShown = await raceRemoval(first, {
      net: s.net,
      saysGone: () => s.testid('customer-detail-gone').exists(),
      remove: async () => {
        (document.querySelector(`[data-testid="${submit}"]`) as HTMLElement).click();
        await flush();
      },
      record: 'c1',
      code: 'customer.customer_unavailable',
      answer: {},
      settle: flush,
      root: s.wrapper.element,
    });
    return { s, goneShown };
  }

  it.each(['notice', 'answer'] as const)('erased here with the live notice arriving first by the %s, back to the list without a failure on the card or its panels', async (first) => {
    const { s, goneShown } = await removedHere('customer-detail-erase', 'customer-erase-submit', first);
    expect(goneShown).toBe(false);
    expect(s.router.currentRoute.value.path).toBe('/customer/customers');
    expect(s.testid('customer-detail-gone').exists()).toBe(false);
    expect(toastSuccess).toHaveBeenCalledWith('Personal data erased.');
  });

  it.each(['notice', 'answer'] as const)('deleted here with the live notice arriving first by the %s, the same', async (first) => {
    const { s, goneShown } = await removedHere('customer-detail-delete', 'customer-delete-confirm-submit', first);
    expect(goneShown).toBe(false);
    expect(s.router.currentRoute.value.path).toBe('/customer/customers');
    expect(s.testid('customer-detail-gone').exists()).toBe(false);
  });

  it('a panel that fails while «Delete» is open here says so once the dialog is cancelled', async () => {
    const s = await setup();
    await s.click('customer-detail-delete');
    s.call.push(errorFrame(subId(s.client, 'customer.consent.history'), 'boom'));
    await flush();
    expect(s.testid('customer-consent-history-error').exists()).toBe(false);
    (document.querySelector('[data-testid="customer-delete-confirm-cancel"]') as HTMLElement).click();
    await flush();
    expect(s.testid('customer-consent-history-error').text()).toContain('msg boom');
  });

  it('while erasing is open here, a card gone elsewhere is not said until the panel is cancelled; its blocks stop', async () => {
    const s = await setup();
    await s.click('customer-detail-erase');
    s.call.push(errorFrame(subId(s.client, CARD), 'customer.customer_unavailable'));
    await flush();
    expect(s.testid('customer-detail-gone').exists()).toBe(false);
    expect(s.wrapper.findComponent(ErasePanel).exists()).toBe(true);
    expect(s.testid('customer-detail-blocks').exists()).toBe(false);
    await s.click('customer-erase-cancel');
    expect(s.testid('customer-detail-gone').exists()).toBe(true);
  });
});
