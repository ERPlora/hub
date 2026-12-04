// The customer card of a conversation (EMAIL_INBOX-F18): without one, «No card» with «Link to a card» (Customers' own
// search, in a window) and «Create card»; with one, its name, «View card» and «Unlink».
import { describe, expect, it } from 'vitest';

import CustomerPicker from '../../../customer/frontend/components/CustomerPicker.vue';
import { click, conversation, mountInbox, words } from '../__tests__/mount-inbox';
import CustomerLink from './CustomerLink.vue';

describe('CustomerLink', () => {
  it('offers to link a card or to create one when the conversation has none', async () => {
    const { find, wrapper } = await mountInbox(CustomerLink, { props: { conversation: conversation() } });
    expect(find('email-inbox-no-customer').text()).toBe('No card');
    await click(find('email-inbox-create-card').element);
    expect(wrapper.emitted('link')).toEqual([[{ create: true }]]);
  });

  it('links the card picked in Customers’ search', async () => {
    const { find, wrapper } = await mountInbox(CustomerLink, { props: { conversation: conversation() } });
    await click(find('email-inbox-link-card').element);
    expect(find('email-inbox-customer-picker').exists()).toBe(true);
    wrapper.findComponent(CustomerPicker).vm.$emit('pick', { id: 'k7', name: 'Carmen Ruiz' });
    expect(wrapper.emitted('link')).toEqual([[{ customer_id: 'k7' }]]);
  });

  it('keeps Customers’ search window before what changes once a card is linked', async () => {
    // Ionic moves a window it presented out of its place: what is mounted after it would be inserted before a node that
    // is no longer there.
    const { find } = await mountInbox(CustomerLink, { props: { conversation: conversation() } });
    const card = find('email-inbox-customer-link').element;
    expect(card.firstElementChild?.getAttribute('data-testid')).toBe('email-inbox-customer-picker');
  });

  it('names the card, leads to it and unlinks it', async () => {
    const { find, wrapper } = await mountInbox(CustomerLink, {
      props: { conversation: conversation({ customer_id: 'k1', customer_name: 'Carmen Ruiz' }) },
    });
    expect(words(find('email-inbox-customer').element)).toBe('Carmen Ruiz');
    expect(find('email-inbox-view-card').attributes('href')).toBe('/customer/customers/k1');
    await click(find('email-inbox-unlink').element);
    expect(wrapper.emitted('link')).toEqual([[{ unlink: true }]]);
  });
});
