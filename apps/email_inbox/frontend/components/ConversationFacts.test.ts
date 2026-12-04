// The facts of a conversation in its window (EMAIL_INBOX-F15, F16, F18): «Customer» with its card, then the shared
// pieces for who it is assigned to and its status, which carry their own names; the card's changes go up to the window.
import { describe, expect, it } from 'vitest';
import { h } from 'vue';

import { conversation, mountInbox, words } from '../__tests__/mount-inbox';
import ConversationFacts from './ConversationFacts.vue';
import CustomerLink from './CustomerLink.vue';

const linked: unknown[] = [];

async function mountFacts() {
  return mountInbox({
    render: () =>
      h(
        ConversationFacts,
        { conversation: conversation(), onLink: (change: unknown) => linked.push(change) },
        { assignee: () => h('p', { 'data-testid': 'assignee' }, 'Assigned to Marta'), status: () => h('p', { 'data-testid': 'status' }, 'Status Open') },
      ),
  });
}

describe('ConversationFacts', () => {
  it('names the customer’s line, and puts the assignment and the status under it as they come', async () => {
    const { find, wrapper } = await mountFacts();
    expect(words(find('email-inbox-fact-customer').element)).toContain('Customer No card');
    const lines = wrapper.findAll('[data-testid="email-inbox-fact-customer"], [data-testid="assignee"], [data-testid="status"]');
    expect(lines.map((line) => line.attributes('data-testid'))).toEqual(['email-inbox-fact-customer', 'assignee', 'status']);
    expect(wrapper.text()).not.toContain('Assigned toAssigned to');
  });

  it('hands up a change of the card', async () => {
    const { wrapper } = await mountFacts();
    wrapper.findComponent(CustomerLink).vm.$emit('link', { create: true });
    expect(linked).toEqual([{ create: true }]);
  });
});
