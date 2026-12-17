// The mark of a conversation before its subject in the list (EMAIL_INBOX-F11, F25, F28, F30): «Draft» on the person's
// own reply being written, «Draft by Marta» on somebody else's; without one, «Scheduled» when an email is scheduled in it,
// or «Not sent» when one could not leave; nothing otherwise.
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

  it('says an email is scheduled, or was not sent, when no reply is being written', async () => {
    const scheduled = await mark({ authorId: null, authorName: '', scheduledState: 'scheduled' });
    expect([scheduled.text(), scheduled.classes()]).toEqual(['Scheduled', expect.arrayContaining(['ei-draft-mark--scheduled'])]);
    const failed = await mark({ authorId: null, authorName: '', scheduledState: 'failed' });
    expect([failed.text(), failed.classes()]).toEqual(['Not sent', expect.arrayContaining(['ei-draft-mark--failed'])]);
    expect((await mark({ authorId: 'p1', authorName: 'Marta', scheduledState: 'failed' })).text()).toBe('Draft by Marta');
    expect((await mark({ authorId: null, authorName: '', scheduledState: '' })).exists()).toBe(false);
  });
});
