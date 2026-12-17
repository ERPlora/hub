// The mark of a conversation with a reply being written, before its subject in the list (EMAIL_INBOX-F11, F25):
// «Draft» on the person's own, «Draft by Marta» on somebody else's, nothing without one.
import { describe, expect, it } from 'vitest';

import { ADMIN, mountInbox } from '../__tests__/mount-inbox';
import DraftMark from './DraftMark.vue';

async function mark(props: Record<string, unknown>) {
  const m = await mountInbox(DraftMark, { props });
  return m.find('email-inbox-draft-mark');
}

describe('DraftMark', () => {
  it('says whose reply is being written', async () => {
    expect((await mark({ authorId: ADMIN.user!.id, authorName: 'Lucía' })).text()).toBe('Draft');
    expect((await mark({ authorId: 'p1', authorName: 'Marta' })).text()).toBe('Draft by Marta');
    expect((await mark({ authorId: null, authorName: '' })).exists()).toBe(false);
  });
});
