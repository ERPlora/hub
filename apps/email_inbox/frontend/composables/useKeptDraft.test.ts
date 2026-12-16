// The draft as the Hub keeps it: a reply's, followed live with whom a reply goes to (unless the person may not see the
// address); a new email's, read once by its id; ready once known, also when reading it failed.
import { describe, expect, it } from 'vitest';
import { defineComponent, h } from 'vue';

import { draftOut, LUCIA } from '../__tests__/draft-out';
import { flush, mountInbox } from '../__tests__/mount-inbox';
import type { DraftTarget } from './draftState';
import { useKeptDraft } from './useKeptDraft';

let captured: ReturnType<typeof useKeptDraft> | undefined;

async function setup(target: DraftTarget, answer: [number, unknown] = [200, draftOut()]) {
  const Host = defineComponent({
    setup() {
      captured = useKeptDraft(target);
      return () => h('div');
    },
  });
  const m = await mountInbox(Host, { api: () => Response.json(answer[1], { status: answer[0] }) });
  return { ...m, it: captured! };
}

describe('useKeptDraft', () => {
  it('follows a reply’s draft and whom a reply goes to, ready once they are known', async () => {
    const s = await setup({ conversationId: 'c1' });
    await s.live();
    expect(s.it.ready.value).toBe(false);
    await s.result('email_inbox.draft.for_conversation', { draft: draftOut(), reply_to: [LUCIA] });
    expect([s.it.ready.value, s.it.server.value?.id, s.it.replyTo.value, s.it.replyHidden.value]).toEqual([true, 'd1', [LUCIA], false]);
    await s.result('email_inbox.draft.for_conversation', { draft: null, reply_to: null }, {}, 2);
    expect([s.it.server.value, s.it.replyTo.value, s.it.replyHidden.value]).toEqual([null, [], true]);
  });

  it('reads a new email’s draft once by its id, and says why when it is gone', async () => {
    const s = await setup({ accountId: () => 'a1', draftId: 'd1' });
    await flush();
    expect([s.it.ready.value, s.it.server.value?.id]).toEqual([true, 'd1']);
    const gone = await setup({ accountId: () => 'a1', draftId: 'd9' }, [404, { error: { code: 'email_inbox.draft_gone', message: 'This draft is no longer here.' } }]);
    await flush();
    expect([gone.it.ready.value, gone.it.server.value, gone.it.loadError.value]).toEqual([true, null, 'This draft is no longer here.']);
  });
});
