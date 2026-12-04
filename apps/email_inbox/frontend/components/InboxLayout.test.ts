// The inbox's two columns: the accounts at the side, the conversations taking the rest (one column on a phone, where
// the accounts are a selector above the list).
import { describe, expect, it } from 'vitest';
import { h } from 'vue';

import { mountInShell } from '../../../../base/frontend/__tests__/mount-in-shell';
import { ADMIN } from '../__tests__/mount-inbox';
import InboxLayout from './InboxLayout.vue';

describe('InboxLayout', () => {
  it('puts the accounts beside the conversations, in that order', async () => {
    const { wrapper } = await mountInShell(
      { render: () => h(InboxLayout, null, { accounts: () => h('p', { id: 'a' }, 'accounts'), default: () => h('p', { id: 'l' }, 'list') }) },
      {},
      { path: '/', session: ADMIN, messages: { en: {}, es: {} } },
    );
    const layout = wrapper.find('[data-testid="email-inbox-layout"]');
    expect(layout.classes()).toContain('page-fill');
    expect(layout.find('.ei-layout__side #a').exists()).toBe(true);
    expect(layout.find('.ei-layout__main #l').exists()).toBe(true);
    expect(layout.find('.ei-layout__main').classes()).toContain('page-fill');
  });
});
