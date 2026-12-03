// The facts of a conversation in its window (EMAIL_INBOX-F15, F16, F18): «Customer» with its card, «Assigned to» and
// «Status», each under its name; the card's changes go up to the window.
import { describe, expect, it } from 'vitest';
import { h } from 'vue';

import { conversation, mountInbox, words } from '../__tests__/mount-inbox';
import ConversationFacts from './ConversationFacts.vue';
import CustomerLink from './CustomerLink.vue';

async function mountFacts() {
  return mountInbox({
    render: () =>
      h(
        ConversationFacts,
        { conversation: conversation(), onLink: (change: unknown) => linked.push(change) },
        { assignee: () => h('span', 'Marta'), status: () => h('span', 'Open') },
      ),
  });
}
const linked: unknown[] = [];

describe('ConversationFacts', () => {
  it('names each fact', async () => {
    const { find } = await mountFacts();
    expect(words(find('email-inbox-fact-customer').element)).toContain('Customer');
    expect(words(find('email-inbox-fact-assignee').element)).toBe('Assigned to Marta');
    expect(words(find('email-inbox-fact-status').element)).toBe('Status Open');
  });

  it('hands up a change of the card', async () => {
    const { wrapper } = await mountFacts();
    wrapper.findComponent(CustomerLink).vm.$emit('link', { create: true });
    expect(linked).toEqual([{ create: true }]);
  });
});
