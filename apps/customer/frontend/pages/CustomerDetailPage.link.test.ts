// A customer's card is a record opened in its own page (CUSTOMER-F02): its address is `/customer/customers/:id`, which a
// reload, a link or a new tab opens again, and «Copy link» in the bar copies it for whoever sees the card. A card still
// loading, or a link to one no longer there, has nothing to copy.
import { CopyLinkButton } from '@erplora/ui/components';
import { AppPage } from '@erplora/ui/shell';
import { afterEach, describe, expect, it } from 'vitest';

import { DETAIL } from '../__tests__/fixtures';
import { errorFrame, flush, type MountOptions, mountCustomer, subId, VIEWER } from '../__tests__/mount-customer';
import CustomerDetailPage from './CustomerDetailPage.vue';

afterEach(() => {
  document.body.innerHTML = '';
});

const CARD = 'customer.customer.detail';

async function setup(options: MountOptions = {}) {
  const m = await mountCustomer(CustomerDetailPage, { props: { id: 'c1' }, path: '/customer/customers/c1', attachTo: document.body, ...options });
  const call = await m.live();
  const copy = () => m.wrapper.findComponent(AppPage).findComponent(CopyLinkButton);
  return { ...m, call, copy };
}

describe('CustomerDetailPage: the card at its own address', () => {
  it('«Copy link» is in the bar once the card is on screen, also for whoever only sees customers', async () => {
    const s = await setup({ session: VIEWER });
    expect(s.copy().exists()).toBe(false);
    await s.result(s.call, CARD, DETAIL);
    expect(s.copy().attributes('data-testid')).toBe('customer-detail-copy-link');
  });

  it('a link to a card that is no longer there has nothing to copy', async () => {
    const s = await setup();
    s.call.push(errorFrame(subId(s.client, CARD), 'customer.customer_unavailable', 'That card no longer exists.'));
    await flush();
    expect(s.copy().exists()).toBe(false);
  });
});
