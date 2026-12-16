// What the composer shows of the draft the Hub keeps (EMAIL_INBOX-F24, F25, F27): a reply on its way, the person's own
// or somebody else's, is read in its place and locked, so nobody starts another one; one that came back from its way
// says why it did not leave; a new email's account is part of what is kept, so changing it is a change.
import { describe, expect, it } from 'vitest';
import { ref } from 'vue';

import { onDraftClock, replyDraft, setupDraft, wait } from '../__tests__/draft-host';
import { draftOut, LUCIA } from '../__tests__/draft-out';

onDraftClock();

describe('draftState', () => {
  it('shows a reply on its way in the composer’s place, locked, whoever sends it, until it leaves', async () => {
    const s = await replyDraft({}, draftOut({ status: 'sending', send_at: '2026-12-03T12:00:10Z', text: 'Sale ya' }));
    expect([s.it.onItsWay.value?.id, s.it.form.value.text, s.it.locked.value, s.it.other.value]).toEqual(['d1', 'Sale ya', true, null]);
    const theirs = await replyDraft({}, draftOut({ status: 'sending', mine: false, author_name: 'Marta' }));
    expect([theirs.it.onItsWay.value?.author_name, theirs.it.locked.value]).toEqual(['Marta', true]);
    await s.result('email_inbox.draft.for_conversation', { draft: null, reply_to: [LUCIA] }, {}, 2);
    expect([s.it.onItsWay.value, s.it.locked.value, s.it.form.value.text]).toEqual([null, false, '']);
  });

  it('keeps nothing while locked', async () => {
    const s = await replyDraft({}, draftOut({ status: 'sending' }));
    s.it.form.value.text = 'Otra';
    await wait(2100);
    expect(s.calls('save')).toHaveLength(0);
  });

  it('says why one back from its way did not leave', async () => {
    const s = await replyDraft({}, draftOut({ error: 'The account no longer accepts its password.' }));
    expect(s.it.error.value).toBe('The account no longer accepts its password.');
  });

  it('counts the account of a new email as a change: chosen again, it is kept with it', async () => {
    const account = ref('a1');
    const s = await setupDraft({ accountId: () => account.value, draftId: 'd1' }, { '/api/email_inbox/drafts/detail': [200, draftOut({ conversation_id: null, subject: 'Pedido' })] });
    await wait(10);
    account.value = 'a2';
    await wait(2100);
    expect(s.calls('save').map((call) => call.body)).toEqual([expect.objectContaining({ account_id: 'a2', subject: 'Pedido', version: 1 })]);
  });
});
