// What the inbox asks the server (EMAIL_INBOX-F09, F11): the conversations of the chosen account (or all of them) and
// view, with the search, the filters and the order, 50 a page, live; anything that changes which rows there are starts
// again from the first page; and the unread conversations of each view for the chosen account (or every account).
import { describe, expect, it } from 'vitest';
import { defineComponent, h } from 'vue';

import { account, conversation, conversationPage, flush, mountInbox } from '../__tests__/mount-inbox';
import type { EmailAccountOut } from '../../../../frontend/generated/operation-types/email_inbox';
import { useInboxList } from './useInboxList';

const OP = 'email_inbox.conversation.list';

const TWO: EmailAccountOut[] = [account(), account({ id: 'a2' })];

let captured: ReturnType<typeof useInboxList> | undefined;
let known: EmailAccountOut[] | undefined;

const Host = defineComponent({
  setup() {
    captured = useInboxList(() => known);
    return () => h('div');
  },
});

async function setup({ accountsKnown = true, path = '/email_inbox/inbox' } = {}) {
  known = accountsKnown ? TWO : undefined;
  const m = await mountInbox(Host, { path });
  await m.live();
  return { ...m, inbox: captured! };
}

describe('useInboxList', () => {
  it('asks the important conversations of every account, the newest first, 50 at a time', async () => {
    const s = await setup();
    expect(s.params(OP)).toEqual([{ view: 'important', order: 'newest', limit: 50, offset: 0 }]);
  });

  it('asks the chosen account, view, search, filters and order, from the first page again', async () => {
    const s = await setup();
    s.inbox.windows.goToPage(2);
    // Each pick is a click of its own, once the address has the one before.
    s.inbox.accountId.value = 'a1';
    await flush();
    s.inbox.view.value = 'other';
    await flush();
    s.inbox.order.value = 'oldest';
    await flush();
    s.inbox.search.value = '  boda ';
    s.inbox.filters.value = { status: 'open', assigned: 'me', received_since: '2026-12-01' };
    await s.reopen();
    expect(s.params(OP)).toEqual([
      { account_id: 'a1', view: 'other', search: 'boda', order: 'oldest', status: 'open', assigned: 'me', received_since: '2026-12-01', limit: 50, offset: 0 },
    ]);
    expect(s.inbox.filtered.value).toBe(true);
  });

  it('asks at once for the account its address says, before the person’s accounts are known', async () => {
    const s = await setup({ accountsKnown: false, path: '/email_inbox/inbox?account=a2' });
    expect(s.params(OP)).toEqual([{ account_id: 'a2', view: 'important', order: 'newest', limit: 50, offset: 0 }]);
  });

  it('says the list is narrowed only by a search or a filter', async () => {
    const s = await setup();
    expect(s.inbox.filtered.value).toBe(false);
    s.inbox.view.value = 'other';
    await flush();
    expect(s.inbox.filtered.value).toBe(false);
    s.inbox.search.value = 'x';
    expect(s.inbox.filtered.value).toBe(true);
  });

  it('counts the unread conversations of each view, of the chosen account or of all of them', async () => {
    const s = await setup();
    await s.result(
      OP,
      conversationPage([conversation()], {
        unread: [
          { account_id: 'a1', important: 2, other: 1 },
          { account_id: 'a2', important: 3, other: 0 },
        ],
      }),
    );
    expect(s.inbox.unread.value).toEqual({ important: 5, other: 1 });
    s.inbox.accountId.value = 'a2';
    await flush();
    expect(s.inbox.unread.value).toEqual({ important: 3, other: 0 });
  });
});
