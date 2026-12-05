// Whom a conversation can be assigned to (EMAIL_INBOX-F15): the people who see its account, searched by name as the
// person types, by their name.
import { describe, expect, it } from 'vitest';
import { defineComponent, h } from 'vue';

import { mountInbox } from '../__tests__/mount-inbox';
import { useTeamSearch } from './useTeamSearch';

let captured: ReturnType<typeof useTeamSearch> | undefined;
const Host = defineComponent({
  setup() {
    captured = useTeamSearch(() => 'a1');
    return () => h('div');
  },
});

describe('useTeamSearch', () => {
  it('asks the people who see the account, by what is typed', async () => {
    const m = await mountInbox(Host, {
      api: () => Response.json({ rows: [{ id: 'p2', name: 'Marta', role: 'hub_employee' }], total: 1, limit: 20, offset: 0 }),
    });
    expect(await captured!('mar')).toEqual([{ id: 'p2', label: 'Marta' }]);
    expect(m.sent()).toEqual([
      { method: 'GET', path: '/api/email_inbox/agents', query: { account_id: 'a1', search: 'mar', limit: '20' }, body: undefined },
    ]);
  });
});
