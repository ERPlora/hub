// The customer card removed from its own screen, by «Delete» (CUSTOMER-F07) or «Erase personal data» (CUSTOMER-F16): the
// live notice that it is gone races the answer to the removal, on the card and on the panels that follow it by its id.
import { toastSuccess } from '@erplora/ui/shell';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { DETAIL } from '../__tests__/fixtures';
import { errorFrame, flush, subId } from '../__tests__/mount-customer';
import { CARD, openCard } from '../__tests__/open-card';
import { browserAt } from '../../../../base/frontend/__tests__/browser-history';
import { raceRemoval } from '../../../../base/frontend/__tests__/removal-race';
import ErasePanel from '../components/ErasePanel.vue';

afterEach(() => {
  document.body.innerHTML = '';
});

async function setup() {
  const s = await openCard();
  await s.show(DETAIL);
  return s;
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

  it.each([
    ['deleted', 'customer-detail-delete', 'customer-delete-confirm-submit'],
    ['erased', 'customer-detail-erase', 'customer-erase-submit'],
  ])('opened from a search of the list, %s here goes back to the list with its search', async (_, open, submit) => {
    const list = '/customer/customers?search=zzqa';
    const { router } = await browserAt(list, '/customer/customers/c1');
    const s = await openCard({ router });
    await s.show(DETAIL);
    s.net.onApi(() => Response.json({}));
    await s.click(open);
    (document.querySelector(`[data-testid="${submit}"]`) as HTMLElement).click();
    await vi.waitFor(() => expect(router.currentRoute.value.fullPath).toBe(list));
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
