// «Drafts» in the inbox (EMAIL_INBOX-F26): shown instead of the conversations while the address says `?folder=drafts`,
// so a link or a reload opens it, without a step more in the history; with how many drafts the person has, asked only
// for whoever may answer.
import { describe, expect, it, vi } from 'vitest';
import { defineComponent, h } from 'vue';

import { EMPLOYEE, mountInbox, READER } from '../__tests__/mount-inbox';
import { useDraftsFolder } from './useDraftsFolder';

let captured: ReturnType<typeof useDraftsFolder> | undefined;
const Host = defineComponent({
  setup() {
    captured = useDraftsFolder();
    return () => h('div');
  },
});

async function setup(path = '/email_inbox/inbox?view=other', session = EMPLOYEE) {
  const m = await mountInbox(Host, { path, session });
  if (session !== READER) await m.live();
  return { ...m, it: captured! };
}

describe('useDraftsFolder', () => {
  it('opens as the address says and keeps itself there without a step more', async () => {
    const s = await setup('/email_inbox/inbox?folder=drafts');
    expect(s.it.open.value).toBe(true);
    const pushed = vi.spyOn(s.router, 'push');
    await s.it.show(false);
    expect(s.router.currentRoute.value.query).toEqual({});
    expect(s.it.open.value).toBe(false);
    await s.it.show(true);
    expect(s.router.currentRoute.value.query).toEqual({ folder: 'drafts' });
    expect(pushed).not.toHaveBeenCalled();
  });

  it('counts the person’s drafts', async () => {
    const s = await setup();
    expect(s.params('email_inbox.draft.list')).toEqual([{ limit: 1 }]);
    await s.result('email_inbox.draft.list', { rows: [], total: 3, limit: 1, offset: 0 });
    expect(s.it.count.value).toBe(3);
  });

  it('asks nothing for whoever may not answer', async () => {
    const s = await setup('/email_inbox/inbox', READER);
    expect(s.it.count.value).toBe(0);
    expect(s.sent()).toEqual([]);
  });
});
