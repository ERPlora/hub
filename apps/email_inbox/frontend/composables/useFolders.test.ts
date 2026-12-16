// «Drafts» and «Scheduled» in the inbox (EMAIL_INBOX-F26, F29): shown instead of the conversations while the address
// says `?folder=drafts` or `?folder=scheduled`, so a link or a reload opens it, without a step more in the history; with
// how many of each the person has, asked only for whoever may answer.
import { describe, expect, it, vi } from 'vitest';
import { defineComponent, h } from 'vue';

import { EMPLOYEE, mountInbox, READER } from '../__tests__/mount-inbox';
import { useFolders } from './useFolders';

let captured: ReturnType<typeof useFolders> | undefined;
const Host = defineComponent({
  setup() {
    captured = useFolders();
    return () => h('div');
  },
});

async function setup(path = '/email_inbox/inbox?view=other', session = EMPLOYEE) {
  const m = await mountInbox(Host, { path, session });
  if (session !== READER) await m.live();
  return { ...m, it: captured! };
}

describe('useFolders', () => {
  it('opens as the address says and keeps itself there without a step more', async () => {
    const s = await setup('/email_inbox/inbox?folder=drafts');
    expect(s.it.open.value).toBe('drafts');
    const pushed = vi.spyOn(s.router, 'push');
    await s.it.show(null);
    expect(s.router.currentRoute.value.query).toEqual({});
    expect(s.it.open.value).toBe(null);
    await s.it.show('scheduled');
    expect(s.router.currentRoute.value.query).toEqual({ folder: 'scheduled' });
    expect(s.it.open.value).toBe('scheduled');
    expect(pushed).not.toHaveBeenCalled();
  });

  it('takes no other folder from the address', async () => {
    const s = await setup('/email_inbox/inbox?folder=trash');
    expect(s.it.open.value).toBe(null);
  });

  it('counts the person’s drafts and scheduled emails', async () => {
    const s = await setup();
    expect(s.params('email_inbox.draft.list')).toEqual([{ limit: 1 }, { limit: 1, scheduled: true }]);
    await s.result('email_inbox.draft.list', { rows: [], total: 3, limit: 1, offset: 0 }, { limit: 1 });
    await s.result('email_inbox.draft.list', { rows: [], total: 2, limit: 1, offset: 0 }, { limit: 1, scheduled: true });
    expect([s.it.counts.value.drafts, s.it.counts.value.scheduled]).toEqual([3, 2]);
  });

  it('asks nothing for whoever may not answer', async () => {
    const s = await setup('/email_inbox/inbox', READER);
    expect(s.it.counts.value).toEqual({ drafts: 0, scheduled: 0 });
    expect(s.sent()).toEqual([]);
  });
});
